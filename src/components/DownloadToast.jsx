import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, Eye, ExternalLink, X } from 'lucide-react';
import DocumentViewerModal from './DocumentViewerModal';
import { cleanPersianText } from '../utils/persianUtils';

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = String(reader.result || '');
      const idx = res.indexOf(',');
      resolve(idx >= 0 ? res.slice(idx + 1) : res);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export default function DownloadToast({ token }) {
  const [toastData, setToastData] = useState(null);
  const [previewTarget, setPreviewTarget] = useState(null);

  useEffect(() => {
    let timer = null;
    const onDownloaded = (e) => {
      const detail = e?.detail;
      if (!detail) return;
      setToastData(detail);
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        setToastData(null);
      }, 6500);
    };
    window.addEventListener('mehestanFileDownloaded', onDownloaded);
    return () => {
      window.removeEventListener('mehestanFileDownloaded', onDownloaded);
      if (timer) clearTimeout(timer);
    };
  }, []);

  const handleOpenWithApp = async () => {
    if (!toastData) return;
    if (toastData.uri && window.NativeNotifier?.openSavedUri) {
      window.NativeNotifier.openSavedUri(toastData.uri, toastData.mimetype || '*/*');
      return;
    }
    if (toastData.blob && window.NativeNotifier?.openFileWithApp) {
      try {
        const b64 = await blobToBase64(toastData.blob);
        window.NativeNotifier.openFileWithApp(
          b64,
          toastData.savedName || toastData.filename || 'file',
          toastData.mimetype || '*/*'
        );
      } catch {}
    }
  };

  const canOpenNative =
    typeof window !== 'undefined' &&
    Boolean(
      (toastData?.uri && window.NativeNotifier?.openSavedUri) ||
        (toastData?.blob && window.NativeNotifier?.openFileWithApp)
    );

  return (
    <>
      <AnimatePresence>
        {toastData && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            className="fixed bottom-20 left-3 right-3 sm:left-auto sm:right-5 sm:w-[360px] z-[95] rounded-2xl bg-base-100 border border-success/40 shadow-2xl p-3.5 text-right"
          >
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-success-soft text-success grid place-items-center shrink-0">
                <CheckCircle2 className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-black text-base-content truncate">
                  {cleanPersianText(toastData.savedName || toastData.filename)}
                </p>
                <p className="text-[10.5px] text-neutral mt-0.5 truncate">
                  {toastData.displayPath
                    ? `ذخیره شد در ${toastData.displayPath}`
                    : 'فایل ذخیره و برای مشاهده آفلاین آماده شد'}
                </p>
                <div className="flex items-center gap-1.5 mt-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewTarget({
                        filename: toastData.savedName || toastData.filename,
                        fileurl: toastData.fileUrl,
                        blob: toastData.blob,
                        mimetype: toastData.mimetype,
                        filesize: toastData.size,
                      });
                      setToastData(null);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-primary text-primary-content text-[11px] font-bold flex items-center gap-1 cursor-pointer hover:brightness-110"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>نمایش فایل</span>
                  </button>
                  {canOpenNative && (
                    <button
                      type="button"
                      onClick={handleOpenWithApp}
                      className="px-2.5 py-1 rounded-lg bg-base-500/20 text-base-content text-[11px] font-bold flex items-center gap-1 cursor-pointer hover:bg-base-500/35"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-primary" />
                      <span>باز کردن با برنامه</span>
                    </button>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setToastData(null)}
                className="p-1 rounded-lg text-neutral hover:text-base-content cursor-pointer"
                title="بستن"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {previewTarget && (
        <DocumentViewerModal
          file={previewTarget}
          token={token}
          onClose={() => setPreviewTarget(null)}
        />
      )}
    </>
  );
}
