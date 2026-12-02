/**
 * مبدل پیشرفته عکس به فایل PDF درون مرورگر (Client-side Images to PDF Studio Engine)
 * پشتیبانی از فیلترهای اسکن، چرخش، صفحه‌بندی استاندارد A4 و ۳ سطح کیفیت و حجم
 */

export const SCAN_FILTERS = [
  { id: 'original', label: 'اصلی' },
  { id: 'readable', label: 'اسکن خوانا (پیشنهادی)' },
  { id: 'bw', label: 'سیاه‌وسفید جوهر' },
];

export const PDF_QUALITY_PRESETS = {
  compact: { id: 'compact', label: 'کم‌حجم (زیر ۲ مگابایت)', maxDim: 1200, quality: 0.65 },
  balanced: { id: 'balanced', label: 'متعادل و استاندارد', maxDim: 1600, quality: 0.82 },
  high: { id: 'high', label: 'کیفیت بالا', maxDim: 2200, quality: 0.92 },
};

/**
 * اعمال فیلتر اسکن روی پیکسل‌های ImageData
 */
export function applyScanFilterToPixels(data, filter = 'readable') {
  if (!data || filter === 'original') return data;

  if (filter === 'readable') {
    // افزایش کنتراست و روشن‌سازی پس‌زمینه کاغذ با حفظ وضوح نوشته
    const contrast = 1.28;
    const brightness = 16;
    for (let i = 0; i < data.length; i += 4) {
      for (let c = 0; c < 3; c++) {
        let v = (data[i + c] - 128) * contrast + 128 + brightness;
        if (v > 225) v = 255;
        else if (v < 0) v = 0;
        data[i + c] = v;
      }
    }
    return data;
  }

  if (filter === 'bw') {
    // سیاه‌وسفید جوهر با کنتراست بالا
    for (let i = 0; i < data.length; i += 4) {
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      let out;
      if (lum > 175) out = 255;
      else if (lum < 95) out = 18;
      else out = Math.max(0, Math.min(255, (lum - 135) * 2.8 + 128));
      data[i] = out;
      data[i + 1] = out;
      data[i + 2] = out;
    }
    return data;
  }

  return data;
}

/**
 * تبدیل آرایه‌ای از فایل‌ها یا آبجکت‌های صفحه ({ file, rotation, filter }) به یک فایل PDF
 * @param {Array<File|{file: File, rotation?: number, filter?: string}>} items
 * @param {string} outputFileName
 * @param {{ filter?: string, qualityPreset?: 'compact'|'balanced'|'high', pageSize?: 'a4'|'fit', onProgress?: Function }} options
 * @returns {Promise<File>}
 */
export async function convertImagesToPdf(
  items,
  outputFileName = 'assignment_submission.pdf',
  options = {}
) {
  if (!items || items.length === 0) {
    throw new Error('حداقل یک تصویر باید انتخاب شود.');
  }

  const preset = PDF_QUALITY_PRESETS[options.qualityPreset] || PDF_QUALITY_PRESETS.balanced;
  const defaultFilter = options.filter || 'readable';
  const pageSize = options.pageSize || 'a4';
  const onProgress = typeof options.onProgress === 'function' ? options.onProgress : null;

  const processedPages = [];
  for (let i = 0; i < items.length; i++) {
    const rawItem = items[i];
    const file = rawItem instanceof Blob ? rawItem : rawItem.file;
    const rotation = rawItem instanceof Blob ? 0 : Number(rawItem.rotation || 0);
    const filter = rawItem instanceof Blob ? defaultFilter : (rawItem.filter || defaultFilter);

    const pageData = await processImageFileToJpeg(file, {
      rotation,
      filter,
      maxDim: preset.maxDim,
      quality: preset.quality,
    });
    processedPages.push(pageData);
    if (onProgress) onProgress(i + 1, items.length);
  }

  const pdfBlob = buildPdfFromJpegPages(processedPages, { pageSize });
  return new File([pdfBlob], outputFileName, { type: 'application/pdf' });
}

function processImageFileToJpeg(file, { rotation = 0, filter = 'readable', maxDim = 1600, quality = 0.82 }) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const normRot = ((rotation % 360) + 360) % 360;
        const swapDims = normRot === 90 || normRot === 270;

        let srcW = img.width;
        let srcH = img.height;
        if (srcW > maxDim || srcH > maxDim) {
          if (srcW > srcH) {
            srcH = Math.round((srcH * maxDim) / srcW);
            srcW = maxDim;
          } else {
            srcW = Math.round((srcW * maxDim) / srcH);
            srcH = maxDim;
          }
        }

        const outW = swapDims ? srcH : srcW;
        const outH = swapDims ? srcW : srcH;

        const canvas = document.createElement('canvas');
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, outW, outH);

        ctx.save();
        ctx.translate(outW / 2, outH / 2);
        ctx.rotate((normRot * Math.PI) / 180);
        ctx.drawImage(img, -srcW / 2, -srcH / 2, srcW, srcH);
        ctx.restore();

        if (filter && filter !== 'original') {
          try {
            const imgData = ctx.getImageData(0, 0, outW, outH);
            applyScanFilterToPixels(imgData.data, filter);
            ctx.putImageData(imgData, 0, 0);
          } catch (filterErr) {
            console.warn('Scan filter skipped:', filterErr);
          }
        }

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              return reject(new Error('خطا در فشرده‌سازی تصویر'));
            }
            const blobReader = new FileReader();
            blobReader.onload = () => {
              const uint8 = new Uint8Array(blobReader.result);
              resolve({ width: outW, height: outH, jpegBytes: uint8 });
            };
            blobReader.onerror = reject;
            blobReader.readAsArrayBuffer(blob);
          },
          'image/jpeg',
          quality
        );
      };
      img.onerror = () => reject(new Error(`امکان بارگذاری تصویر ${file?.name || ''} وجود ندارد.`));
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * ساخت ساختار باینری PDF 1.4 با پشتیبانی از صفحه‌بندی A4 و DCTDecode (JPEG)
 */
export function buildPdfFromJpegPages(pages, { pageSize = 'a4' } = {}) {
  const chunks = [];
  const xrefOffsets = [];
  const encoder = new TextEncoder();

  function write(str) {
    chunks.push(encoder.encode(str));
  }

  function writeBytes(uint8) {
    chunks.push(uint8);
  }

  function currentOffset() {
    return chunks.reduce((acc, c) => acc + c.byteLength, 0);
  }

  write('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

  const pageCount = pages.length;
  const pageObjIds = [];
  for (let i = 0; i < pageCount; i++) {
    pageObjIds.push(3 + i * 3);
  }

  xrefOffsets[1] = currentOffset();
  write('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  xrefOffsets[2] = currentOffset();
  const kidsStr = pageObjIds.map((id) => `${id} 0 R`).join(' ');
  write(`2 0 obj\n<< /Type /Pages /Kids [ ${kidsStr} ] /Count ${pageCount} >>\nendobj\n`);

  for (let i = 0; i < pageCount; i++) {
    const p = pages[i];
    const pageId = 3 + i * 3;
    const contentId = 3 + i * 3 + 1;
    const imageId = 3 + i * 3 + 2;

    let ptWidth;
    let ptHeight;
    let drawW;
    let drawH;
    let drawX = 0;
    let drawY = 0;

    if (pageSize === 'a4') {
      const isLandscape = p.width > p.height;
      ptWidth = isLandscape ? 842 : 595;
      ptHeight = isLandscape ? 595 : 842;
      const margin = 20;
      const availW = ptWidth - margin * 2;
      const availH = ptHeight - margin * 2;
      const ratio = Math.min(availW / Math.max(1, p.width), availH / Math.max(1, p.height));
      drawW = +(p.width * ratio).toFixed(2);
      drawH = +(p.height * ratio).toFixed(2);
      drawX = +((ptWidth - drawW) / 2).toFixed(2);
      drawY = +((ptHeight - drawH) / 2).toFixed(2);
    } else {
      ptWidth = Math.round((p.width / 96) * 72);
      ptHeight = Math.round((p.height / 96) * 72);
      drawW = ptWidth;
      drawH = ptHeight;
    }

    xrefOffsets[pageId] = currentOffset();
    write(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptWidth} ${ptHeight}] /Resources << /XObject << /Im1 ${imageId} 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );

    const streamContent = `q ${drawW} 0 0 ${drawH} ${drawX} ${drawY} cm /Im1 Do Q\n`;
    const streamLen = encoder.encode(streamContent).byteLength;
    xrefOffsets[contentId] = currentOffset();
    write(`${contentId} 0 obj\n<< /Length ${streamLen} >>\nstream\n${streamContent}endstream\nendobj\n`);

    xrefOffsets[imageId] = currentOffset();
    write(
      `${imageId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpegBytes.length} >>\nstream\n`
    );
    writeBytes(p.jpegBytes);
    write('\nendstream\nendobj\n');
  }

  const startXref = currentOffset();
  const totalObjs = 2 + pageCount * 3 + 1;
  write(`xref\n0 ${totalObjs}\n`);
  write('0000000000 65535 f \n');
  for (let id = 1; id < totalObjs; id++) {
    const off = String(xrefOffsets[id] || 0).padStart(10, '0');
    write(`${off} 00000 n \n`);
  }

  write(`trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${startXref}\n%%EOF\n`);

  return new Blob(chunks, { type: 'application/pdf' });
}
