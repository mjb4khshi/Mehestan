import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Camera,
  ImagePlus,
  RotateCw,
  ChevronRight,
  ChevronLeft,
  Trash2,
  ZoomIn,
  Sparkles,
  Loader2,
  Eye,
  Download,
  Paperclip,
  FileCheck2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  convertImagesToPdf,
  SCAN_FILTERS,
  PDF_QUALITY_PRESETS,
} from '../utils/imageToPdf';
import { downloadMoodleFile } from '../services/moodle/api';
import DocumentViewerModal from './DocumentViewerModal';
import { formatFileSizeFa, toFaDigits } from '../utils/persianUtils';

export default function PhotoToPdfStudioModal({
  isOpen,
  onClose,
  onAttachPdf,
  defaultFilename = 'assignment_scan.pdf',
  token = '',
}) {
  const [pages, setPages] = useState([]); // { id, file, url, rotation }
  const [scanFilter, setScanFilter] = useState('readable');
  const [qualityPreset, setQualityPreset] = useState('balanced');
  const [pageSize, setPageSize] = useState('a4');
  const [filename, setFilename] = useState(defaultFilename);
  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [generatedPdf, setGeneratedPdf] = useState(null);
  const [previewPdf, setPreviewPdf] = useState(false);
  const [zoomedPage, setZoomedPage] = useState(null);
  const [error, setError] = useState('');
  const [savingDownload, setSavingDownload] = useState(false);

  const pagesRef = useRef(pages);
  pagesRef.current = pages;

  useEffect(() => {
    if (defaultFilename) setFilename(defaultFilename);
  }, [defaultFilename]);

  useEffect(() => {
    return () => {
      pagesRef.current.forEach((p) => {
        if (p.url) URL.revokeObjectURL(p.url);
      });
    };
  }, []);

  if (!isOpen) return null;

  const addFiles = (fileList) => {
    const incoming = Array.from(fileList || []).filter((f) => f.type?.startsWith('image/') || /\.(png|jpe?g|webp|heic)$/i.test(f.name || ''));
    if (incoming.length === 0) return;
    const mapped = incoming.map((file) => ({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      file,
      url: URL.createObjectURL(file),
      rotation: 0,
    }));
    setPages((prev) => [...prev, ...mapped]);
    setGeneratedPdf(null);
    setError('');
  };

  const removePage = (id) => {
    setPages((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target?.url) URL.revokeObjectURL(target.url);
      return prev.filter((p) => p.id !== id);
    });
    setGeneratedPdf(null);
  };

  const rotatePage = (id) => {
    setPages((prev) =>
      prev.map((p) => (p.id === id ? { ...p, rotation: (p.rotation + 90) % 360 } : p))
    );
    setGeneratedPdf(null);
  };

  const movePage = (index, delta) => {
    setPages((prev) => {
      const targetIdx = index + delta;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(targetIdx, 0, item);
      return copy;
    });
    setGeneratedPdf(null);
  };

  const clearAllPages = () => {
    pages.forEach((p) => {
      if (p.url) URL.revokeObjectURL(p.url);
    });
    setPages([]);
    setGeneratedPdf(null);
  };

  const handleGeneratePdf = async () => {
    if (pages.length === 0 || generating) return;
    setGenerating(true);
    setError('');
    setProgress({ current: 0, total: pages.length });
    try {
      let safeName = (filename || '').trim() || defaultFilename;
      if (!safeName.toLowerCase().endsWith('.pdf')) safeName += '.pdf';
      safeName = safeName.replace(/[/\\?%*:|"<>]/g, '_');

      const pdfFile = await convertImagesToPdf(
        pages.map((p) => ({ file: p.file, rotation: p.rotation, filter: scanFilter })),
        safeName,
        {
          filter: scanFilter,
          qualityPreset,
          pageSize,
          onProgress: (current, total) => setProgress({ current, total }),
        }
      );
      setGeneratedPdf(pdfFile);
    } catch (err) {
      setError(err?.message || 'خطا در ساخت فایل PDF');
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveToDownloads = async () => {
    if (!generatedPdf || savingDownload) return;
    setSavingDownload(true);
    try {
      await downloadMoodleFile('', generatedPdf.name, token, {
        blob: generatedPdf,
        mimetype: 'application/pdf',
      });
    } catch (err) {
      setError(err?.message || 'خطا در ذخیره فایل در دانلودها');
    } finally {
      setSavingDownload(false);
    }
  };

  const handleAttach = () => {
    if (!generatedPdf) return;
    if (onAttachPdf) onAttachPdf(generatedPdf);
    onClose();
  };

  const modalNode = (
    <AnimatePresence>
      <div className="fixed inset-0 z-[105] flex items-center justify-center p-2.5 sm:p-5">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-black/80 backdrop-blur-md"
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 16 }}
          className="relative w-full max-w-3xl max-h-[92vh] rounded-3xl shadow-2xl border border-base-500/40 bg-base text-base-content flex flex-col overflow-hidden z-10"
          dir="rtl"
        >
          {/* هدر استودیو */}
          <div className="p-3.5 sm:p-4 border-b border-base-500/25 bg-base-100 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-primary/15 text-primary grid place-items-center shrink-0">
                <Sparkles className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-black text-base-content truncate">
                  استودیوی اسکن و ساخت PDF تکلیف
                </h3>
                <p className="text-[10.5px] text-neutral truncate">
                  تصویربرداری، چرخش، فیلتر خواناسازی برگه و خروجی استاندارد A4
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-neutral hover:text-base-content hover:bg-base-500/20 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* بدنه اسکرول‌شونده */}
          <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-4">
            {/* دکمه‌های افزودن عکس از دوربین و گالری */}
            <div className="grid grid-cols-2 gap-2.5">
              <label className="p-3 rounded-2xl border border-dashed border-primary/50 bg-primary/5 hover:bg-primary/10 transition flex items-center justify-center gap-2 cursor-pointer text-xs font-black text-primary">
                <Camera className="w-4 h-4" />
                <span>گرفتن عکس با دوربین</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => {
                    addFiles(e.target.files);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </label>

              <label className="p-3 rounded-2xl border border-dashed border-secondary/50 bg-secondary/5 hover:bg-secondary/10 transition flex items-center justify-center gap-2 cursor-pointer text-xs font-black text-secondary">
                <ImagePlus className="w-4 h-4" />
                <span>انتخاب چندتایی از گالری</span>
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={(e) => {
                    addFiles(e.target.files);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </label>
            </div>

            {/* لیست صفحات انتخاب‌شده */}
            {pages.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-base-content">
                    صفحات اسکن ({toFaDigits(pages.length)} صفحه)
                  </span>
                  <button
                    type="button"
                    onClick={clearAllPages}
                    className="text-danger text-[11px] hover:underline cursor-pointer"
                  >
                    حذف همه صفحات
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                  {pages.map((page, idx) => (
                    <div
                      key={page.id}
                      className="rounded-2xl bg-base-100 border border-base-500/25 p-2 flex flex-col gap-1.5 shadow-xs"
                    >
                      <div className="relative h-28 rounded-xl bg-base-500/15 overflow-hidden flex items-center justify-center">
                        <img
                          src={page.url}
                          alt={`صفحه ${idx + 1}`}
                          style={{
                            transform: `rotate(${page.rotation}deg)`,
                            filter:
                              scanFilter === 'bw'
                                ? 'grayscale(1) contrast(1.6)'
                                : scanFilter === 'readable'
                                ? 'contrast(1.22) brightness(1.06)'
                                : 'none',
                          }}
                          className="max-h-full max-w-full object-contain transition-transform duration-200"
                        />
                        <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-black/65 text-white text-[10px] font-bold">
                          {toFaDigits(idx + 1)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setZoomedPage(page)}
                          className="absolute bottom-1.5 left-1.5 p-1 rounded-lg bg-black/55 text-white hover:bg-black/80 cursor-pointer"
                          title="بزرگ‌نمایی"
                        >
                          <ZoomIn className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => movePage(idx, -1)}
                          className="p-1 rounded-lg bg-base-500/15 hover:bg-base-500/30 disabled:opacity-30 cursor-pointer"
                          title="جابه‌جایی به راست (صفحه قبل)"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => rotatePage(page.id)}
                          className="p-1 rounded-lg bg-base-500/15 hover:bg-base-500/30 text-primary cursor-pointer"
                          title="چرخش ۹۰ درجه"
                        >
                          <RotateCw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === pages.length - 1}
                          onClick={() => movePage(idx, 1)}
                          className="p-1 rounded-lg bg-base-500/15 hover:bg-base-500/30 disabled:opacity-30 cursor-pointer"
                          title="جابه‌جایی به چپ (صفحه بعد)"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removePage(page.id)}
                          className="p-1 rounded-lg bg-danger/10 hover:bg-danger/20 text-danger cursor-pointer"
                          title="حذف صفحه"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* تنظیمات فیلتر، کیفیت و اندازه صفحه */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-2xl bg-base-100 border border-base-500/25 space-y-2">
                <span className="text-[11px] font-black text-base-content block">
                  فیلتر خواناسازی اسکن
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {SCAN_FILTERS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        setScanFilter(f.id);
                        setGeneratedPdf(null);
                      }}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer transition ${
                        scanFilter === f.id
                          ? 'bg-primary text-primary-content shadow-xs'
                          : 'bg-base-500/15 text-neutral hover:text-base-content'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-base-100 border border-base-500/25 space-y-2">
                <span className="text-[11px] font-black text-base-content block">
                  کیفیت و حجم خروجی
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {Object.values(PDF_QUALITY_PRESETS).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setQualityPreset(p.id);
                        setGeneratedPdf(null);
                      }}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer transition ${
                        qualityPreset === p.id
                          ? 'bg-primary text-primary-content shadow-xs'
                          : 'bg-base-500/15 text-neutral hover:text-base-content'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* نام فایل و اندازه صفحه */}
            <div className="p-3 rounded-2xl bg-base-100 border border-base-500/25 space-y-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-[11px] font-black text-base-content">نام فایل خروجی PDF</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setPageSize('a4');
                      setGeneratedPdf(null);
                    }}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold cursor-pointer ${
                      pageSize === 'a4' ? 'bg-primary/15 text-primary' : 'text-neutral'
                    }`}
                  >
                    صفحه‌بندی A4
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPageSize('fit');
                      setGeneratedPdf(null);
                    }}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold cursor-pointer ${
                      pageSize === 'fit' ? 'bg-primary/15 text-primary' : 'text-neutral'
                    }`}
                  >
                    ابعاد اصلی تصویر
                  </button>
                </div>
              </div>
              <input
                type="text"
                value={filename}
                onChange={(e) => setFilename(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-base-500/10 border border-base-500/30 text-xs font-mono text-base-content focus:outline-none focus:border-primary text-left"
                dir="ltr"
              />
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-danger/10 border border-danger/30 text-danger text-xs font-bold">
                {error}
              </div>
            )}

            {/* نتیجه فایل PDF ساخته‌شده */}
            {generatedPdf && (
              <div className="p-3.5 rounded-2xl bg-success-soft border border-success/35 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileCheck2 className="w-5 h-5 text-success shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-black text-base-content truncate" dir="ltr">
                        {generatedPdf.name}
                      </p>
                      <p className="text-[10.5px] text-neutral">
                        حجم نهایی: {formatFileSizeFa(generatedPdf.size)} • {toFaDigits(pages.length)} صفحه A4
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setPreviewPdf(true)}
                    className="px-3 py-1.5 rounded-xl bg-base-100 border border-base-500/30 text-xs font-bold text-base-content flex items-center gap-1.5 cursor-pointer hover:bg-base-500/15"
                  >
                    <Eye className="w-3.5 h-3.5 text-primary" />
                    <span>پیش‌نمایش PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveToDownloads}
                    disabled={savingDownload}
                    className="px-3 py-1.5 rounded-xl bg-base-100 border border-base-500/30 text-xs font-bold text-base-content flex items-center gap-1.5 cursor-pointer hover:bg-base-500/15 disabled:opacity-50"
                  >
                    {savingDownload ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Download className="w-3.5 h-3.5 text-primary" />
                    )}
                    <span>ذخیره در دانلودها</span>
                  </button>
                  {onAttachPdf && (
                    <button
                      type="button"
                      onClick={handleAttach}
                      className="px-3.5 py-1.5 rounded-xl bg-success text-white text-xs font-black flex items-center gap-1.5 cursor-pointer hover:brightness-110 shadow-xs"
                    >
                      <Paperclip className="w-3.5 h-3.5" />
                      <span>پیوست به تکلیف</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* فوتر اکشن ساخت PDF */}
          <div className="p-3.5 border-t border-base-500/25 bg-base-100 flex items-center justify-between gap-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-base-500/20 text-xs font-bold text-base-content cursor-pointer"
            >
              بستن
            </button>
            <button
              type="button"
              disabled={pages.length === 0 || generating}
              onClick={handleGeneratePdf}
              className="px-5 py-2 rounded-xl bg-primary text-primary-content text-xs font-black flex items-center gap-2 cursor-pointer hover:brightness-110 disabled:opacity-50 shadow-sm"
            >
              {generating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>
                    در حال ساخت PDF ({toFaDigits(progress.current)}/{toFaDigits(progress.total)})...
                  </span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>{generatedPdf ? 'بازسازی فایل PDF' : 'تولید فایل PDF'}</span>
                </>
              )}
            </button>
          </div>
        </motion.div>

        {/* پیش‌نمایش بزرگ‌نمایی یک عکس */}
        {zoomedPage && (
          <div
            className="fixed inset-0 z-[115] bg-black/90 flex items-center justify-center p-4"
            onClick={() => setZoomedPage(null)}
          >
            <img
              src={zoomedPage.url}
              alt="بزرگ‌نمایی"
              style={{ transform: `rotate(${zoomedPage.rotation}deg)` }}
              className="max-w-full max-h-full object-contain rounded-xl"
            />
          </div>
        )}

        {previewPdf && generatedPdf && (
          <DocumentViewerModal
            file={generatedPdf}
            token={token}
            onClose={() => setPreviewPdf(false)}
          />
        )}
      </div>
    </AnimatePresence>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalNode, document.body);
  }
  return modalNode;
}
