import test from 'node:test';
import assert from 'node:assert/strict';

// Mock browser globals for Node test environment
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
};

globalThis.window = {
  dispatchEvent: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
};
globalThis.CustomEvent = class CustomEvent {
  constructor(type, init) {
    this.type = type;
    this.detail = init?.detail;
  }
};

const {
  getSarvestanCourses,
  matchCourseWithSarvestan,
  saveSyncedSarvestanData,
  getDisplayUserName,
} = await import('../src/services/sarvestanBridge.js');

const {
  applyScanFilterToPixels,
  buildPdfFromJpegPages,
  convertImagesToPdf,
} = await import('../src/utils/imageToPdf.js');

test('getSarvestanCourses merges duplicate courses and prefers non-TA over TA', () => {
  localStorage.clear();
  localStorage.setItem(
    'sarvestan_live_schedule',
    JSON.stringify({
      saturday: [
        {
          code: '6660102',
          name: 'ساختمان داده ها',
          classType: 'ta',
          professor: 'حل تمرین',
          daySlots: [{ day: 'شنبه', time: '۱۰-۱۲' }],
          hall: 'کلاس ۱۰۲',
        },
        {
          code: '6660102',
          name: 'ساختمان داده‌ها',
          professor: 'دکتر احمدی',
          units: '3',
          day: 'دوشنبه',
          time: '۰۸-۱۰',
          room: 'کلاس ۲۰۵',
        },
      ],
    })
  );

  const courses = getSarvestanCourses();
  assert.equal(courses.length, 1);
  assert.equal(courses[0].professor, 'دکتر احمدی');
  assert.equal(courses[0].units, '3');
  assert.equal(courses[0].room, 'کلاس ۲۰۵');
  assert.ok(courses[0].classTime.length > 0);
});

test('matchCourseWithSarvestan strips term codes and distinguishes Physics 1 vs 2 and Lab', () => {
  const sarvCourses = [
    { code: '14042-1110101', name: 'فیزیک ۱', professor: 'دکتر الف' },
    { code: '14042-1110102', name: 'فیزیک ۲', professor: 'دکتر ب' },
    { code: '14042-1110103', name: 'آزمایشگاه فیزیک ۱', professor: 'دکتر ج' },
  ];

  const m1 = matchCourseWithSarvestan({ shortname: '4041-1110101-01', fullname: 'فیزیک ۱' }, sarvCourses);
  assert.equal(m1?.professor, 'دکتر الف');

  const m2 = matchCourseWithSarvestan({ shortname: '14042-1110102', fullname: 'فیزیک ۲' }, sarvCourses);
  assert.equal(m2?.professor, 'دکتر ب');

  const mLab = matchCourseWithSarvestan({ fullname: 'آزمایشگاه فیزیک ۱' }, sarvCourses);
  assert.equal(mLab?.professor, 'دکتر ج');

  // Name-only collision check: Physics 2 should NOT match Physics 1
  const mByName2 = matchCourseWithSarvestan({ fullname: 'فیزیک ۲' }, [sarvCourses[0], sarvCourses[1]]);
  assert.equal(mByName2?.name, 'فیزیک ۲');
});

test('getDisplayUserName prioritizes Sarvestan Persian profile over Moodle Latin name', () => {
  localStorage.clear();
  const siteInfo = { fullname: 'Mohammad Javad Bakhshi', firstname: 'Mohammad Javad' };
  assert.equal(getDisplayUserName(siteInfo), 'Mohammad Javad Bakhshi');

  saveSyncedSarvestanData({
    profile: { firstName: 'محمدجواد', fullName: 'محمدجواد بخشی' },
    courses: [],
  });

  assert.equal(getDisplayUserName(siteInfo), 'محمدجواد بخشی');
  assert.equal(getDisplayUserName(siteInfo, { firstNameOnly: true }), 'محمدجواد');
});

test('convertImagesToPdf builds valid A4 PDF and applyScanFilterToPixels transforms pixels', async () => {
  // Verify scan filter
  const px = new Uint8ClampedArray([210, 210, 210, 255, 40, 40, 40, 255]);
  applyScanFilterToPixels(px, 'bw');
  assert.equal(px[0], 255);
  assert.equal(px[4], 18);

  // Verify A4 PDF binary structure
  const pdfBlob = buildPdfFromJpegPages(
    [{ width: 800, height: 1200, jpegBytes: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]) }],
    { pageSize: 'a4' }
  );
  const text = await pdfBlob.text();
  assert.ok(text.startsWith('%PDF-1.4'));
  assert.ok(text.includes('/MediaBox [0 0 595 842]'));
  assert.ok(text.includes('%%EOF'));

  // Mock DOM image/canvas for convertImagesToPdf
  globalThis.FileReader = class MockFileReader {
    readAsDataURL() {
      this.result = 'data:image/png;base64,AAAA';
      this.onload?.({ target: { result: this.result } });
    }
    readAsArrayBuffer() {
      this.result = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]).buffer;
      this.onload?.({ target: { result: this.result } });
    }
  };
  globalThis.Image = class MockImage {
    set src(_v) {
      this.width = 1000;
      this.height = 1400;
      this.onload?.();
    }
  };
  globalThis.document = {
    createElement: () => ({
      width: 0,
      height: 0,
      getContext: () => ({
        fillStyle: '',
        fillRect: () => {},
        save: () => {},
        translate: () => {},
        rotate: () => {},
        drawImage: () => {},
        restore: () => {},
        getImageData: () => ({ data: new Uint8ClampedArray(16) }),
        putImageData: () => {},
      }),
      toBlob: (cb) => cb(new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: 'image/jpeg' })),
    }),
  };

  const imgFile = new File([new Uint8Array([1, 2, 3])], 'page1.jpg', { type: 'image/jpeg' });
  const outPdf = await convertImagesToPdf([imgFile], 'hw1.pdf', {
    filter: 'readable',
    qualityPreset: 'compact',
    pageSize: 'a4',
  });
  assert.equal(outPdf.name, 'hw1.pdf');
  assert.equal(outPdf.type, 'application/pdf');
  assert.ok(outPdf.size > 100);
});
