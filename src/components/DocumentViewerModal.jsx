import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Download,
  Loader2,
  FileText,
  FileCode,
  Image as ImageIcon,
  ExternalLink,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Moon,
  Sun,
  Maximize2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { getMoodleFileUrl, downloadMoodleFile, shouldUseDevProxy } from '../services/moodle/api';
import { getCachedFileBlob, cacheFileBlob } from '../services/offlineCache';
import { cleanPersianText, formatFileSizeFa, toFaDigits } from '../utils/persianUtils';

try {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;
} catch {}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = String(reader.result || '');
      const comma = res.indexOf(',');
      resolve(comma >= 0 ? res.slice(comma + 1) : res);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function PdfPageItem({
  pageNumber,
  engine,
  pdfDoc,
  nativeSessionId,
  scale,
  rotation,
  nightMode,
  baseWidth,
  onVisible,
  registerRef,
}) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const renderTaskRef = useRef(null);
  const [isVisible, setIsVisible] = useState(pageNumber <= 2);
  const [nativeSrc, setNativeSrc] = useState('');
  const [pageDims, setPageDims] = useState({ width: baseWidth, height: Math.round(baseWidth * 1.414) });
  const [rendering, setRendering] = useState(false);

  useEffect(() => {
    if (registerRef) registerRef(pageNumber, containerRef.current);
  }, [pageNumber, registerRef]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setIsVisible(true);
            if (entry.intersectionRatio >= 0.35 && onVisible) {
              onVisible(pageNumber);
            }
          }
        }
      },
      { rootMargin: '400px 0px', threshold: [0.05, 0.35, 0.65] }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [pageNumber, onVisible]);

  // رندر صفحه با موتور pdf.js
  useEffect(() => {
    if (!isVisible || engine !== 'pdfjs' || !pdfDoc || !canvasRef.current) return;
    let active = true;

    async function renderPdfJsPage() {
      try {
        setRendering(true);
        if (renderTaskRef.current) {
          try {
            renderTaskRef.current.cancel();
          } catch {}
        }
        const page = await pdfDoc.getPage(pageNumber);
        if (!active) return;

        const baseViewport = page.getViewport({ scale: 1, rotation });
        const fitScale = (baseWidth / Math.max(1, baseViewport.width)) * scale;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const cssViewport = page.getViewport({ scale: fitScale, rotation });
        const renderViewport = page.getViewport({ scale: fitScale * dpr, rotation });

        setPageDims({
          width: Math.round(cssViewport.width),
          height: Math.round(cssViewport.height),
        });

        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.width = Math.round(renderViewport.width);
        canvas.height = Math.round(renderViewport.height);
        canvas.style.width = `${Math.round(cssViewport.width)}px`;
        canvas.style.height = `${Math.round(cssViewport.height)}px`;

        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const task = page.render({ canvasContext: ctx, viewport: renderViewport });
        renderTaskRef.current = task;
        await task.promise;
      } catch (err) {
        if (err?.name !== 'RenderingCancelledException') {
          console.warn(`PDF page ${pageNumber} render error:`, err);
        }
      } finally {
        if (active) setRendering(false);
      }
    }

    renderPdfJsPage();
    return () => {
      active = false;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {}
      }
    };
  }, [isVisible, engine, pdfDoc, pageNumber, scale, rotation, baseWidth]);

  // رندر صفحه با موتور نیتیو اندروید PdfRenderer
  useEffect(() => {
    if (!isVisible || engine !== 'native' || !nativeSessionId) return;
    let active = true;
    setRendering(true);

    const timer = setTimeout(() => {
      try {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetPx = Math.round(baseWidth * scale * dpr);
        const dataUrl = window.NativeNotifier.renderPdfPage(nativeSessionId, pageNumber - 1, targetPx);
        if (active && dataUrl) {
          setNativeSrc(dataUrl);
        }
      } catch (err) {
        console.warn(`Native PdfRenderer page ${pageNumber} error:`, err);
      } finally {
        if (active) setRendering(false);
      }
    }, 10);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [isVisible, engine, nativeSessionId, pageNumber, scale, baseWidth]);

  const targetWidthPx = Math.round(baseWidth * scale);

  return (
    <div
      ref={containerRef}
      data-page={pageNumber}
      className="mx-auto relative flex flex-col items-center justify-center shrink-0"
      style={{
        minWidth: `${targetWidthPx}px`,
        minHeight: engine === 'pdfjs' ? `${pageDims.height}px` : undefined,
      }}
    >
      <div
        className="relative rounded-xl shadow-lg border border-base-500/25 bg-white overflow-hidden"
        style={{
          filter: nightMode ? 'invert(0.92) hue-rotate(180deg)' : 'none',
          transition: 'filter 0.2s ease',
        }}
      >
        {engine === 'native' ? (
          nativeSrc ? (
            <img
              src={nativeSrc}
              alt={`صفحه ${pageNumber}`}
              style={{
                width: `${targetWidthPx}px`,
                height: 'auto',
                transform: rotation ? `rotate(${rotation}deg)` : undefined,
                display: 'block',
              }}
              className="select-none"
            />
          ) : (
            <div
              style={{ width: `${targetWidthPx}px`, height: `${Math.round(targetWidthPx * 1.414)}px` }}
              className="flex items-center justify-center bg-white text-neutral text-xs"
            >
              <Loader2 className="w-5 h-5 animate-spin text-primary" />
            </div>
          )
        ) : (
          <canvas ref={canvasRef} className="block bg-white" />
        )}

        {rendering && (
          <div className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/55 text-white text-[10px] font-bold flex items-center gap-1">
            <Loader2 className="w-3 h-3 animate-spin" />
            <span>{toFaDigits(pageNumber)}</span>
          </div>
        )}
      </div>
      <span className="mt-1.5 text-[10px] font-bold text-neutral">
        صفحه {toFaDigits(pageNumber)}
      </span>
    </div>
  );
}

function PdfCanvasViewer({ blob, onOpenExternal }) {
  const [engine, setEngine] = useState('loading'); // 'native' | 'pdfjs' | 'error' | 'loading'
  const [pdfDoc, setPdfDoc] = useState(null);
  const [nativeSessionId, setNativeSessionId] = useState(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  const [scale, setScale] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [nightMode, setNightMode] = useState(false);
  const [renderError, setRenderError] = useState(null);
  const [baseWidth, setBaseWidth] = useState(640);

  const scrollContainerRef = useRef(null);
  const pageRefs = useRef(new Map());
  const pinchRef = useRef({ active: false, startDist: 0, startScale: 1, latestScale: 1 });
  const [livePinchRatio, setLivePinchRatio] = useState(1);

  const getTouchDistance = (touches) => {
    if (!touches || touches.length < 2) return 0;
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.hypot(dx, dy);
  };

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const onTouchStart = (e) => {
      if (e.touches.length === 2) {
        const dist = getTouchDistance(e.touches);
        if (dist > 10) {
          pinchRef.current = {
            active: true,
            startDist: dist,
            startScale: scale,
            latestScale: scale,
          };
        }
      }
    };

    const onTouchMove = (e) => {
      if (!pinchRef.current.active || e.touches.length !== 2) return;
      e.preventDefault();
      const dist = getTouchDistance(e.touches);
      if (dist <= 0 || pinchRef.current.startDist <= 0) return;
      const rawScale = pinchRef.current.startScale * (dist / pinchRef.current.startDist);
      const clamped = Math.max(0.75, Math.min(3.0, +rawScale.toFixed(2)));
      pinchRef.current.latestScale = clamped;
      setLivePinchRatio(clamped / pinchRef.current.startScale);
    };

    const onTouchEnd = (e) => {
      if (pinchRef.current.active && e.touches.length < 2) {
        const finalScale = pinchRef.current.latestScale;
        pinchRef.current.active = false;
        setLivePinchRatio(1);
        if (finalScale !== scale) {
          setScale(finalScale);
        }
      }
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchEnd, { passive: true });

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [scale]);

  useEffect(() => {
    const updateWidth = () => {
      const w = scrollContainerRef.current?.clientWidth || window.innerWidth;
      setBaseWidth(Math.max(280, Math.min(w - 28, 860)));
    };
    updateWidth();
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  useEffect(() => {
    let active = true;
    let openedNativeId = null;
    let openedPdfDoc = null;

    async function loadPdf() {
      setEngine('loading');
      setRenderError(null);
      setPdfDoc(null);
      setNativeSessionId(null);

      // ۱. تلاش با موتور نیتیو اندروید PdfRenderer برای رندر دقیق فونت‌های فارسی
      if (typeof window !== 'undefined' && window.NativeNotifier?.openPdfSession && blob) {
        try {
          const b64 = await blobToBase64(blob);
          const rawRes = window.NativeNotifier.openPdfSession(b64);
          const parsed = JSON.parse(rawRes || '{}');
          if (parsed.ok && parsed.sessionId && parsed.pageCount > 0) {
            if (!active) {
              window.NativeNotifier.closePdfSession(parsed.sessionId);
              return;
            }
            openedNativeId = parsed.sessionId;
            setNativeSessionId(parsed.sessionId);
            setNumPages(parsed.pageCount);
            setCurrentPage(1);
            setPageInput('1');
            setEngine('native');
            return;
          }
        } catch (err) {
          console.warn('Native PdfRenderer init failed, falling back to pdf.js:', err);
        }
      }

      // ۲. موتور آفلاین محلی pdfjs-dist 4.x با CMap و فونت‌های استاندارد محلی (بدون CDN)
      try {
        const arrayBuffer = await blob.arrayBuffer();
        const loadingTask = pdfjsLib.getDocument({
          data: arrayBuffer,
          cMapUrl: '/pdfjs/cmaps/',
          cMapPacked: true,
          standardFontDataUrl: '/pdfjs/standard_fonts/',
          useSystemFonts: true,
        });
        const doc = await loadingTask.promise;
        if (!active) {
          doc.destroy().catch(() => {});
          return;
        }
        openedPdfDoc = doc;
        setPdfDoc(doc);
        setNumPages(doc.numPages);
        setCurrentPage(1);
        setPageInput('1');
        setEngine('pdfjs');
      } catch (err) {
        if (!active) return;
        console.warn('PDF load error:', err);
        setRenderError('امکان پردازش داخلی این سند PDF وجود ندارد.');
        setEngine('error');
      }
    }

    if (blob) loadPdf();
    return () => {
      active = false;
      if (openedNativeId && window.NativeNotifier?.closePdfSession) {
        try {
          window.NativeNotifier.closePdfSession(openedNativeId);
        } catch {}
      }
      if (openedPdfDoc) {
        openedPdfDoc.destroy().catch(() => {});
      }
    };
  }, [blob]);

  const registerPageRef = useCallback((pageNo, el) => {
    if (el) pageRefs.current.set(pageNo, el);
    else pageRefs.current.delete(pageNo);
  }, []);

  const handlePageVisible = useCallback((pageNo) => {
    setCurrentPage(pageNo);
    setPageInput(String(pageNo));
  }, []);

  const jumpToPage = (target) => {
    const n = Math.max(1, Math.min(numPages, Number(target) || 1));
    setCurrentPage(n);
    setPageInput(String(n));
    const el = pageRefs.current.get(n);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  if (engine === 'loading') {
    return (
      <div className="flex flex-col items-center justify-center gap-3 p-8 rounded-2xl bg-base-100 text-neutral text-xs shadow-md">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
        <span className="font-bold text-base-content">در حال آماده‌سازی و رندر صفحات PDF...</span>
      </div>
    );
  }

  if (engine === 'error' || renderError) {
    return (
      <div className="max-w-md p-6 rounded-2xl bg-base-500/15 border border-base-500/25 text-center space-y-3">
        <p className="text-xs text-neutral leading-relaxed">
          {renderError || 'پیش‌نمایش داخلی PDF در دسترس نیست.'}
        </p>
        {onOpenExternal && (
          <button
            type="button"
            onClick={onOpenExternal}
            className="px-4 py-2 rounded-xl bg-primary text-primary-content text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ExternalLink className="w-4 h-4" />
            <span>باز کردن با برنامه‌های گوشی</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col select-none overflow-hidden">
      {/* نوار ابزار مدرن PDF */}
      <div className="shrink-0 w-full mb-2 px-2 py-1.5 rounded-2xl bg-base-100 border border-base-500/30 flex items-center justify-between flex-wrap text-xs gap-1.5 shadow-xs">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            jumpToPage(pageInput);
          }}
          className="flex items-center gap-1.5"
        >
          <span className="text-[11px] font-bold text-neutral">صفحه</span>
          <input
            type="number"
            min={1}
            max={numPages}
            value={pageInput}
            onChange={(e) => setPageInput(e.target.value)}
            onBlur={() => jumpToPage(pageInput)}
            className="w-11 px-1.5 py-1 rounded-lg bg-base-500/15 border border-base-500/30 text-center text-[11px] font-bold text-base-content focus:outline-none focus:border-primary"
            dir="ltr"
          />
          <span className="text-[11px] font-bold text-neutral">از {toFaDigits(numPages)}</span>
        </form>

        <div className="flex items-center gap-1 flex-wrap">
          <button
            type="button"
            onClick={() => setScale((s) => Math.max(0.75, +(s - 0.25).toFixed(2)))}
            className="p-1.5 rounded-lg bg-base-500/20 hover:bg-base-500/35 cursor-pointer"
            title="کوچک‌نمایی"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-[10.5px] font-mono font-bold px-1 text-base-content min-w-[38px] text-center">
            {toFaDigits(Math.round(scale * 100))}%
          </span>
          <button
            type="button"
            onClick={() => setScale((s) => Math.min(3, +(s + 0.25).toFixed(2)))}
            className="p-1.5 rounded-lg bg-base-500/20 hover:bg-base-500/35 cursor-pointer"
            title="بزرگ‌نمایی"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setScale(1)}
            className="px-2 py-1 rounded-lg bg-base-500/20 hover:bg-base-500/35 cursor-pointer text-[10px] font-bold flex items-center gap-1"
            title="تنظیم با عرض صفحه"
          >
            <Maximize2 className="w-3 h-3" />
            <span className="hidden sm:inline">عرض صفحه</span>
          </button>
          <button
            type="button"
            onClick={() => setRotation((r) => (r + 90) % 360)}
            className="p-1.5 rounded-lg bg-base-500/20 hover:bg-base-500/35 cursor-pointer"
            title="چرخش ۹۰ درجه"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setNightMode((m) => !m)}
            className={`p-1.5 rounded-lg cursor-pointer transition ${
              nightMode ? 'bg-primary text-primary-content' : 'bg-base-500/20 hover:bg-base-500/35'
            }`}
            title="حالت مطالعه شب"
          >
            {nightMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
          {onOpenExternal && (
            <button
              type="button"
              onClick={onOpenExternal}
              className="p-1.5 rounded-lg bg-base-500/20 hover:bg-base-500/35 cursor-pointer text-primary"
              title="باز کردن در برنامه گوشی"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* کانتینر پیوسته عمودی و افقی با رفع برش هنگام زوم و پشتیبانی از ژست پینچ */}
      <div
        ref={scrollContainerRef}
        className="flex-1 w-full overflow-auto p-2 sm:p-3 space-y-4"
        style={{ touchAction: 'pan-x pan-y' }}
        dir="ltr"
      >
        <div
          className="min-w-full w-max flex flex-col items-center gap-4 mx-auto transition-transform duration-75"
          style={
            livePinchRatio !== 1
              ? { transform: `scale(${livePinchRatio})`, transformOrigin: 'top center' }
              : undefined
          }
        >
          {Array.from({ length: numPages }, (_, idx) => idx + 1).map((pageNo) => (
            <PdfPageItem
              key={pageNo}
              pageNumber={pageNo}
              engine={engine}
              pdfDoc={pdfDoc}
              nativeSessionId={nativeSessionId}
              scale={scale}
              rotation={rotation}
              nightMode={nightMode}
              baseWidth={baseWidth}
              onVisible={handlePageVisible}
              registerRef={registerPageRef}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function DocumentViewerModal({ file, token, onClose }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [rawBlob, setRawBlob] = useState(null);
  const [blobUrl, setBlobUrl] = useState(null);
  const [textContent, setTextContent] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);

  const filename = file?.filename || file?.name || 'document';
  const lowerName = filename.toLowerCase();
  const isPdf = lowerName.endsWith('.pdf') || file?.mimetype?.includes('pdf');
  const isImage =
    /\.(png|jpe?g|gif|webp|svg)$/i.test(lowerName) || file?.mimetype?.startsWith('image/');
  const isText =
    /\.(txt|md|py|c|cpp|java|js|jsx|ts|tsx|json|html|css|xml|sql)$/i.test(lowerName) ||
    file?.mimetype?.startsWith('text/');

  useEffect(() => {
    let active = true;
    let createdUrl = null;

    async function loadFile() {
      if (file instanceof File || file?.blob) {
        const targetBlob = file instanceof File ? file : file.blob;
        setRawBlob(targetBlob);
        createdUrl = URL.createObjectURL(targetBlob);
        setBlobUrl(createdUrl);
        setLoading(false);
        return;
      }

      if (file?.fileurl && file.fileurl.startsWith('blob:')) {
        setBlobUrl(file.fileurl);
        setLoading(false);
        return;
      }

      if (!file?.fileurl) {
        setError('پیوند فایل یافت نشد.');
        setLoading(false);
        return;
      }

      setLoading(true);
      setError('');

      try {
        const cached = await getCachedFileBlob(file.fileurl);
        if (cached?.blob && active) {
          setRawBlob(cached.blob);
          createdUrl = URL.createObjectURL(cached.blob);
          setBlobUrl(createdUrl);
          setLoading(false);
          return;
        }

        if (!token || token.startsWith('demo_') || file.fileurl.includes('/demo/')) {
          if (isText) {
            setTextContent(
              `// محتوای پیش‌نمایش فایل تستی مهستان\n// نام فایل: ${filename}\n\nfunction calculateGrade() {\n  return 20;\n}\n\nconsole.log("پیش‌نمایش با موفقیت انجام شد.");`
            );
          } else {
            const dummyBlob = new Blob(
              [`پیش‌نمایش درون‌برنامه‌ای مهستان برای فایل: ${filename}`],
              { type: 'text/plain;charset=utf-8' }
            );
            setRawBlob(dummyBlob);
            createdUrl = URL.createObjectURL(dummyBlob);
            setBlobUrl(createdUrl);
          }
          setLoading(false);
          return;
        }

        const authenticatedUrl = getMoodleFileUrl(file.fileurl, token);
        const fetchUrl = shouldUseDevProxy()
          ? `/api/moodle-proxy?url=${encodeURIComponent(authenticatedUrl)}`
          : authenticatedUrl;

        const res = await fetch(fetchUrl);
        if (!res.ok) {
          throw new Error(`خطای دریافت پیش‌نمایش (${res.status})`);
        }

        if (isText) {
          const text = await res.text();
          if (active) setTextContent(text);
        } else {
          const blob = await res.blob();
          if (active) {
            setRawBlob(blob);
            cacheFileBlob(file.fileurl, filename, blob).catch(() => {});
            createdUrl = URL.createObjectURL(blob);
            setBlobUrl(createdUrl);
          }
        }
      } catch (err) {
        if (active) {
          console.error('Preview load failed:', err);
          setError('امکان بارگذاری پیش‌نمایش آنلاین این فایل وجود ندارد. می‌توانید آن را مستقیماً دانلود نمایید.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadFile();

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [file, token]);

  const handleOpenExternal = async () => {
    if (typeof window !== 'undefined' && window.NativeNotifier?.openFileWithApp && rawBlob) {
      try {
        const b64 = await blobToBase64(rawBlob);
        window.NativeNotifier.openFileWithApp(b64, filename, isPdf ? 'application/pdf' : 'application/octet-stream');
        return;
      } catch (e) {
        console.warn('Native open failed:', e);
      }
    }
    handleDownload();
  };

  const handleDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      await downloadMoodleFile(file?.fileurl || '', filename, token, rawBlob ? { blob: rawBlob, mimetype: file?.mimetype } : undefined);
    } catch (err) {
      console.error('Download error:', err);
    } finally {
      setDownloading(false);
    }
  };

  const hasNativeOpener = typeof window !== 'undefined' && Boolean(window.NativeNotifier?.openFileWithApp);

  const modalNode = (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-2.5 sm:p-5">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-black/80 backdrop-blur-md"
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ type: 'spring', damping: 28, stiffness: 320 }}
          className="relative w-full max-w-4xl h-[90vh] max-h-[880px] rounded-3xl shadow-2xl border border-base-500/50 flex flex-col overflow-hidden z-10 bg-base text-base-content"
        >
          {/* هدر پیش‌نمایش */}
          <div className="p-3 sm:p-4 border-b border-base-500/30 flex items-center justify-between gap-2.5 shrink-0 bg-base-100">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className="w-9 h-9 rounded-xl bg-primary/15 text-primary flex items-center justify-center shrink-0">
                {isImage ? (
                  <ImageIcon className="w-4 h-4" />
                ) : isText ? (
                  <FileCode className="w-4 h-4" />
                ) : (
                  <FileText className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-xs sm:text-sm font-black text-base-content truncate">
                  {cleanPersianText(filename)}
                </h3>
                <span className="text-[10px] text-neutral">
                  {isPdf ? 'سند رسمی PDF' : isImage ? 'تصویر' : isText ? 'متن / کد' : 'فایل پیوست'}
                  {file?.filesize ? ` • ${formatFileSizeFa(file.filesize)}` : ''}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {isImage && (
                <div className="hidden sm:flex items-center gap-1 bg-base-500/20 p-1 rounded-xl mr-2">
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.min(z + 0.25, 3))}
                    className="p-1 rounded text-neutral hover:text-base-content cursor-pointer"
                    title="بزرگ‌نمایی"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.max(z - 0.25, 0.5))}
                    className="p-1 rounded text-neutral hover:text-base-content cursor-pointer"
                    title="کوچک‌نمایی"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setRotation((r) => (r + 90) % 360)}
                    className="p-1 rounded text-neutral hover:text-base-content cursor-pointer"
                    title="چرخش تصویر"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {hasNativeOpener && rawBlob && (
                <button
                  type="button"
                  onClick={handleOpenExternal}
                  className="px-2.5 py-1.5 rounded-xl bg-base-500/20 hover:bg-base-500/35 text-base-content text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border border-base-500/30"
                  title="باز کردن با برنامه‌های گوشی"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-primary" />
                  <span className="hidden sm:inline">باز کردن با برنامه</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleDownload}
                disabled={downloading}
                className="px-3 py-1.5 rounded-xl bg-primary text-primary-content text-xs font-bold hover:brightness-110 active:scale-95 transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {downloading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span className="hidden sm:inline">دانلود فایل</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl text-neutral hover:text-base-content hover:bg-base-500/20 transition cursor-pointer"
                title="بستن پیش‌نمایش"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* بدنه محتوای سند */}
          <div className="flex-1 overflow-hidden relative flex items-center justify-center p-2 sm:p-4 bg-base">
            {loading ? (
              <div className="flex flex-col items-center justify-center gap-3 p-6 rounded-2xl bg-base-100 border border-base-500/30 text-neutral text-xs shadow-md">
                <Loader2 className="w-6 h-6 animate-spin text-primary" />
                <span className="font-bold text-base-content">در حال آماده‌سازی و خواندن سند...</span>
              </div>
            ) : error ? (
              <div className="max-w-md p-6 rounded-2xl bg-base-500/15 border border-base-500/25 text-center space-y-3">
                <p className="text-xs text-neutral leading-relaxed">{error}</p>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="px-4 py-2 rounded-xl bg-primary text-primary-content text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>دانلود مستقیم فایل</span>
                </button>
              </div>
            ) : isPdf && rawBlob ? (
              <PdfCanvasViewer blob={rawBlob} onOpenExternal={handleOpenExternal} />
            ) : isImage && blobUrl ? (
              <div className="w-full h-full overflow-auto flex items-center justify-center p-2">
                <img
                  src={blobUrl}
                  alt={filename}
                  style={{
                    transform: `scale(${zoom}) rotate(${rotation}deg)`,
                    transition: 'transform 0.2s ease',
                  }}
                  className="max-h-full object-contain rounded-xl shadow-lg"
                />
              </div>
            ) : isText && textContent !== null ? (
              <div className="w-full h-full overflow-auto rounded-2xl bg-base-100 border border-base-500/30 p-4 text-left" dir="ltr">
                <pre className="text-xs font-mono text-base-content whitespace-pre-wrap break-words leading-relaxed">
                  {textContent}
                </pre>
              </div>
            ) : (
              <div className="max-w-md p-6 rounded-2xl bg-base-100 border border-base-500/30 text-center space-y-3 shadow-md">
                <FileText className="w-10 h-10 text-primary mx-auto opacity-80" />
                <h4 className="text-sm font-black text-base-content">پیش‌نمایش این فرمت پشتیبانی نمی‌شود</h4>
                <p className="text-xs text-neutral leading-relaxed">
                  می‌توانید فایل را در پوشه دانلودها ذخیره کنید یا با برنامه‌های گوشی باز نمایید.
                </p>
                <div className="flex items-center justify-center gap-2 pt-2">
                  {hasNativeOpener && rawBlob && (
                    <button
                      type="button"
                      onClick={handleOpenExternal}
                      className="px-4 py-2 rounded-xl bg-base-500/20 text-base-content text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <ExternalLink className="w-4 h-4 text-primary" />
                      <span>باز کردن با برنامه</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="px-4 py-2 rounded-xl bg-primary text-primary-content text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>دانلود فایل</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalNode, document.body);
  }
  return modalNode;
}
