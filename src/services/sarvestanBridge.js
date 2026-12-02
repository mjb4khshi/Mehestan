/**
 * پل ارتباطی رسمی مهستان و سروستان (Sarvestan Cross-App Bridge)
 * همگام‌سازی دروس، اساتید، رنگ‌ها، برنامه هفتگی و انتقال تکالیف به تقویم و پلنر
 */
import { cleanCourseCode, cleanCourseName, cleanPersianText } from '../utils/persianUtils.js';

export const COURSE_TONES = ['primary', 'info', 'success', 'secondary', 'accent', 'warn', 'danger'];

export const TONE_STYLES = {
  primary: {
    bg: 'bg-primary',
    borderRight: 'border-r-primary',
    bgSoft: 'bg-primary-soft',
    text: 'text-primary',
    border: 'border-primary',
  },
  info: {
    bg: 'bg-info',
    borderRight: 'border-r-info',
    bgSoft: 'bg-info-soft',
    text: 'text-info',
    border: 'border-info',
  },
  success: {
    bg: 'bg-success',
    borderRight: 'border-r-success',
    bgSoft: 'bg-success-soft',
    text: 'text-success',
    border: 'border-success',
  },
  secondary: {
    bg: 'bg-secondary',
    borderRight: 'border-r-secondary',
    bgSoft: 'bg-secondary-soft',
    text: 'text-secondary',
    border: 'border-secondary',
  },
  accent: {
    bg: 'bg-accent',
    borderRight: 'border-r-accent',
    bgSoft: 'bg-accent-soft',
    text: 'text-accent',
    border: 'border-accent',
  },
  warn: {
    bg: 'bg-warn',
    borderRight: 'border-r-warn',
    bgSoft: 'bg-warn-soft',
    text: 'text-warn',
    border: 'border-warn',
  },
  danger: {
    bg: 'bg-danger',
    borderRight: 'border-r-danger',
    bgSoft: 'bg-danger-soft',
    text: 'text-danger',
    border: 'border-danger',
  },
};

/**
 * خواندن امن داده‌های ذخیره‌شده سروستان از حافظه محلی
 */
function readJsonSafe(key, fallback = null) {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

/**
 * ساخت متن زمان کلاس از فیلدهای daySlots یا day/time
 */
function buildClassTimeFromRecord(c) {
  if (!c) return '';
  if (c.classTime && String(c.classTime).trim()) return String(c.classTime).trim();
  if (Array.isArray(c.daySlots) && c.daySlots.length > 0) {
    const parts = c.daySlots
      .map((slot) => {
        if (!slot) return '';
        if (typeof slot === 'string') return slot.trim();
        const d = slot.day || slot.dayName || '';
        const t = slot.time || (slot.start && slot.end ? `${slot.start}-${slot.end}` : slot.start || '');
        return [d, t].filter(Boolean).join(' ').trim();
      })
      .filter(Boolean);
    if (parts.length > 0) return parts.join(' | ');
  }
  const day = c.day || c.dayName || '';
  const time = c.time || (c.startTime && c.endTime ? `${c.startTime}-${c.endTime}` : '');
  return [day, time].filter(Boolean).join(' ').trim();
}

function isNonEmpty(val) {
  if (val === null || val === undefined) return false;
  if (Array.isArray(val)) return val.length > 0;
  return String(val).trim() !== '';
}

/**
 * دریافت کلیه دروس موجود در سروستان (برنامه هفتگی + کارنامه + داده‌های همگام‌شده)
 * با ادغام هوشمند رکوردهای هم‌کد/هم‌نام و اولویت پایین‌تر برای حل‌تمرین (ta)
 */
export function getSarvestanCourses() {
  const mergedList = [];

  const normalizeRecord = (c) => {
    const rawCode = c.code || c.id || '';
    const rawName = c.name || c.title || c.course || '';
    const classTime = buildClassTimeFromRecord(c);
    const room = c.room || c.hall || '';
    return {
      code: rawCode ? String(rawCode).trim() : '',
      name: rawName ? String(rawName).trim() : '',
      title: (c.title || c.name || c.course || '').toString().trim(),
      group: c.group !== undefined && c.group !== null ? String(c.group).trim() : '',
      professor: c.professor ? String(c.professor).trim() : '',
      units: c.units !== undefined && c.units !== null ? String(c.units).trim() : '',
      classTime,
      room: room ? String(room).trim() : '',
      hall: c.hall ? String(c.hall).trim() : '',
      color: c.color ? String(c.color).trim() : '',
      day: c.day ? String(c.day).trim() : '',
      time: c.time ? String(c.time).trim() : '',
      daySlots: Array.isArray(c.daySlots) ? c.daySlots : [],
      classType: c.classType || '',
    };
  };

  const addOrMergeCourse = (raw) => {
    if (!raw || typeof raw !== 'object') return;
    const incoming = normalizeRecord(raw);
    const inCore = extractCoreDigits(incoming.code);
    const inCleanCode = cleanCourseCode(incoming.code);
    const inCleanName = cleanCourseName(incoming.name || incoming.title);
    if (!inCore && !inCleanCode && !inCleanName) return;

    const existing = mergedList.find((item) => {
      const exCore = extractCoreDigits(item.code);
      const exCleanCode = cleanCourseCode(item.code);
      const exCleanName = cleanCourseName(item.name || item.title);
      if (inCore && exCore && inCore === exCore) return true;
      if (inCleanCode && exCleanCode && inCleanCode === exCleanCode) return true;
      if (inCleanName && exCleanName && inCleanName === exCleanName) return true;
      return false;
    });

    if (!existing) {
      mergedList.push(incoming);
      return;
    }

    const existingIsTa = existing.classType === 'ta';
    const incomingIsTa = incoming.classType === 'ta';
    const preferIncoming = existingIsTa && !incomingIsTa;

    const fields = ['code', 'name', 'title', 'group', 'professor', 'units', 'classTime', 'room', 'hall', 'color', 'day', 'time', 'daySlots'];
    for (const f of fields) {
      if (preferIncoming) {
        if (isNonEmpty(incoming[f])) existing[f] = incoming[f];
      } else {
        if (!isNonEmpty(existing[f]) && isNonEmpty(incoming[f])) existing[f] = incoming[f];
      }
    }
    if (preferIncoming && incoming.classType !== undefined) {
      existing.classType = incoming.classType;
    }
  };

  // ۱. بررسی داده‌های مستقیم برنامه هفتگی سروستان در LocalStorage
  const schedule = readJsonSafe('sarvestan_live_schedule', {});
  if (typeof schedule === 'object' && schedule !== null) {
    Object.values(schedule).forEach((list) => {
      if (Array.isArray(list)) list.forEach(addOrMergeCourse);
    });
  }

  // ۲. بررسی دیتای دروس جاری سروستان
  const liveCourses = readJsonSafe('sarvestan_live_courses', []);
  if (Array.isArray(liveCourses)) {
    liveCourses.forEach(addOrMergeCourse);
  }

  // ۳. بررسی بسته اختصاصی همگام‌سازی شده بین دو اپلیکیشن
  const syncedData = readJsonSafe('mehestan_sarvestan_synced_data', null);
  if (syncedData) {
    if (Array.isArray(syncedData.schedule)) syncedData.schedule.forEach(addOrMergeCourse);
    if (Array.isArray(syncedData.courses)) syncedData.courses.forEach(addOrMergeCourse);
  }

  return mergedList;
}

/**
 * استخراج اعداد خالص از کد درس جهت تطبیق هوشمند با حذف کدهای ترم/سال (مثلاً 14042، 4041، 4051)
 * مثال: «60-6660102-4051» -> «6660102»
 */
function extractCoreDigits(code) {
  if (!code) return '';
  const str = String(code).trim();
  const isTermCode = (seg) => /^1?40[0-9][12]$/.test(seg);

  const segments = str
    .split(/[^0-9]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && !isTermCode(s));

  const fiveToSeven = segments.filter((s) => s.length >= 5 && s.length <= 7);
  if (fiveToSeven.length > 0) {
    return fiveToSeven.sort((a, b) => b.length - a.length)[0];
  }

  const fiveToEight = segments.filter((s) => s.length >= 5 && s.length <= 8);
  if (fiveToEight.length > 0) {
    return fiveToEight[0];
  }

  const cleanedStr = str.replace(/(?:^|[^0-9])1?40[0-9][12](?=[^0-9]|$)/g, ' ');
  const matches = cleanedStr.match(/\d{5,7}/g) || cleanedStr.match(/\d{5,8}/g);
  if (matches && matches.length > 0) {
    return matches[0];
  }

  const fallbackDigits = segments.join('');
  return fallbackDigits || '';
}

function extractCourseLevelNumber(text) {
  if (!text) return '';
  const normalized = cleanPersianText(String(text))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/\bIII\b/gi, '3')
    .replace(/\bII\b/gi, '2')
    .replace(/\bI\b/gi, '1');
  const m = normalized.match(/(?:^|\s)([1-4])(?:\s|$)/);
  return m ? m[1] : '';
}

function isLabOrWorkshop(text) {
  if (!text) return false;
  const norm = cleanPersianText(String(text));
  return /(?:آزمایشگاه|کارگاه|عملی|حل تمرین|\bآز\b)/.test(norm);
}

const GENERIC_COURSE_WORDS = new Set(['اصول', 'مبانی', 'مقدمه', 'مهندسی', 'عمومی', 'کاربردی', 'پیشرفته', 'تخصصی', 'درس']);

/**
 * تطبیق امتیازمحور درس مودل با درس‌های سروستان
 */
export function matchCourseWithSarvestan(moodleCourse, sarvCourses = null) {
  if (!moodleCourse) return null;
  const list = Array.isArray(sarvCourses) && sarvCourses.length > 0 ? sarvCourses : getSarvestanCourses();
  if (!list || !list.length) return null;

  const isObj = typeof moodleCourse === 'object' && moodleCourse !== null;
  const rawCode = isObj ? (moodleCourse.shortname || moodleCourse.code || moodleCourse.id || '') : moodleCourse;
  const rawName = isObj ? (moodleCourse.fullname || moodleCourse.name || moodleCourse.courseName || moodleCourse.title || '') : moodleCourse;

  const mCode = cleanCourseCode(rawCode);
  const mCoreDigits = extractCoreDigits(rawCode) || extractCoreDigits(rawName);
  const mName = cleanCourseName(rawName);
  const mLevel = extractCourseLevelNumber(mName);
  const mIsLab = isLabOrWorkshop(rawName);

  let bestCandidate = null;
  let bestScore = 0;

  for (const sc of list) {
    let score = 0;
    const sRawCode = sc.code || sc.id || '';
    const sCore = extractCoreDigits(sRawCode);
    const sCode = cleanCourseCode(sRawCode);
    const sRawName = sc.name || sc.title || sc.course || '';
    const sName = cleanCourseName(sRawName);

    if (mCoreDigits && sCore) {
      if (sCore === mCoreDigits) {
        score += 120;
      } else if (mCoreDigits.length >= 5 && sCore.length >= 5 && (sCore.includes(mCoreDigits) || mCoreDigits.includes(sCore))) {
        score += 70;
      }
    }

    if (mCode && sCode) {
      if (sCode === mCode) {
        score += 90;
      } else if (mCode.length >= 5 && sCode.length >= 5 && (sCode.includes(mCode) || mCode.includes(sCode))) {
        score += 45;
      }
    }

    if (mName && sName) {
      if (sName === mName) {
        score += 100;
      } else {
        if (sName.includes(mName) || mName.includes(sName)) {
          score += 45;
        }
        const sWords = sName.split(/\s+/).filter((w) => w.length >= 3 && !GENERIC_COURSE_WORDS.has(w));
        const mWords = mName.split(/\s+/).filter((w) => w.length >= 3 && !GENERIC_COURSE_WORDS.has(w));
        if (sWords.length > 0 && mWords.length > 0) {
          const overlap = sWords.filter((sw) => mWords.includes(sw)).length;
          if (overlap > 0) {
            const ratio = overlap / Math.max(sWords.length, mWords.length);
            score += overlap * 18 + Math.round(ratio * 25);
          }
        }
      }

      const sLevel = extractCourseLevelNumber(sName);
      if (mLevel && sLevel) {
        score += mLevel === sLevel ? 25 : -65;
      } else if ((mLevel && !sLevel) || (!mLevel && sLevel)) {
        score -= 15;
      }

      const sIsLab = isLabOrWorkshop(sRawName);
      if (mIsLab !== sIsLab) {
        score -= 55;
      }
    }

    if (sc.classType !== 'ta' && score > 0) {
      score += 2;
    }

    if (score > bestScore) {
      bestScore = score;
      bestCandidate = sc;
    }
  }

  return bestScore >= 40 ? bestCandidate : null;
}

/**
 * دریافت اطلاعات تکمیلی درس از سروستان (اسم استاد، واحد، گروه، زمان)
 */
export function getCourseSarvestanInfo(moodleCourse, sarvCourses = null) {
  const matched = matchCourseWithSarvestan(moodleCourse, sarvCourses);
  if (!matched) {
    return {
      professor: '',
      units: '',
      group: '',
      classTime: '',
      room: '',
      color: '',
    };
  }

  return {
    professor: matched.professor && matched.professor !== 'ـ' ? matched.professor : '',
    units: matched.units && matched.units !== 'ـ' ? matched.units : '',
    group: matched.group && matched.group !== 'ـ' ? matched.group : '',
    classTime: matched.classTime && matched.classTime !== 'ـ' ? matched.classTime : '',
    room: matched.room && matched.room !== 'ـ' ? matched.room : '',
    color: matched.color || '',
  };
}

/**
 * تابع نرمال‌سازی دقیق نام درس برای تولید هش رنگی کاملاً یکسان با سروستان (viewModel.js)
 */
function normalizeForColorHash(name) {
  if (!name) return '';
  return String(name)
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧۸۹'.indexOf(d)))
    .replace(/[ي]/g, 'ی')
    .replace(/[ك]/g, 'ک')
    .replace(/^(?:ورود\s*به\s*)?فضای\s*مجازی(?:\s*درس)?\s*[:\-–—]?\s*/gi, '')
    .replace(/^کلاس\s*[:\-–—]\s*/gi, '')
    .replace(/‌/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * تشخیص یا تخصیص رنگ درس مطابق الگوریتم رسمی سروستان و ترتیب دروس ترم
 */
export function getToneForCourse(courseOrNameOrCode, moodleCourses = null, allSarvCourses = null) {
  if (!courseOrNameOrCode) return COURSE_TONES[0];

  const raw = typeof courseOrNameOrCode === 'object' ? courseOrNameOrCode : { name: courseOrNameOrCode };
  if (raw.color && COURSE_TONES.includes(raw.color)) {
    return raw.color;
  }

  // ۱. بررسی اولویت با تطبیق مستقیم در داده‌های همگام‌شده سروستان
  const sarvList = Array.isArray(allSarvCourses) && allSarvCourses.length > 0 ? allSarvCourses : getSarvestanCourses();
  if (sarvList && sarvList.length > 0) {
    const matchedSarv = matchCourseWithSarvestan(courseOrNameOrCode, sarvList);
    if (matchedSarv?.color && COURSE_TONES.includes(matchedSarv.color)) {
      return matchedSarv.color;
    }
    if (matchedSarv) {
      const sIdx = sarvList.indexOf(matchedSarv);
      if (sIdx >= 0) {
        return COURSE_TONES[sIdx % COURSE_TONES.length];
      }
    }
  }

  // ۲. استفاده از الگوریتم هش یکپارچه سروستان تا حتی بدون همگام‌سازی، رنگ‌ها ۱۰۰٪ هماهنگ باشند
  const fallbackName = normalizeForColorHash(
    typeof courseOrNameOrCode === 'object'
      ? (courseOrNameOrCode.fullname || courseOrNameOrCode.courseName || courseOrNameOrCode.name || courseOrNameOrCode.title || '')
      : String(courseOrNameOrCode)
  );

  let hash = 0;
  for (let i = 0; i < fallbackName.length; i++) {
    hash = (hash << 5) - hash + fallbackName.charCodeAt(i);
    hash |= 0;
  }
  return COURSE_TONES[Math.abs(hash) % COURSE_TONES.length];
}

/**
 * گوش‌دادن و تبادل داده با سروستان از طریق BroadcastChannel
 */
export function initSarvestanBridgeListener(onDataReceived) {
  if (typeof window === 'undefined') return () => {};

  let bc = null;
  try {
    if ('BroadcastChannel' in window) {
      bc = new BroadcastChannel('sarvestan_mehestan_channel');
      
      bc.onmessage = (event) => {
        const { type, payload } = event.data || {};
        if (type === 'SARVESTAN_DATA_RESPONSE' && payload) {
          saveSyncedSarvestanData(payload);
          if (typeof onDataReceived === 'function') {
            onDataReceived(payload);
          }
        }
      };

      bc.postMessage({ type: 'REQUEST_SARVESTAN_DATA', sentAt: Date.now() });
    }
  } catch (err) {
    console.warn('BroadcastChannel init error:', err);
  }

  return () => {
    if (bc) bc.close();
  };
}

/**
 * باز کردن مستقیم و امن سروستان از طریق اینترفیس نیتیو اندروید یا دیپ‌لینک
 */
export function openSarvestanApp(deepLink) {
  if (typeof window !== 'undefined' && window.SarvestanLauncher && typeof window.SarvestanLauncher.openSarvestan === 'function') {
    try {
      const ok = window.SarvestanLauncher.openSarvestan(deepLink);
      if (ok) return true;
    } catch (e) {
      console.warn('SarvestanLauncher error:', e);
    }
  }

  if (typeof window !== 'undefined') {
    try {
      window.location.href = deepLink;
    } catch (e) {
      console.warn('Deep link launch skipped:', e);
    }
  }
  return true;
}

/**
 * همگام‌سازی یک تکلیف با سروستان
 */
export function exportAssignmentToSarvestan(assignment, courseName = '') {
  const sarvCourses = getSarvestanCourses();
  const rawName = courseName || assignment.courseName || assignment.courseShortName || '';
  const rawShort = assignment.courseShortName || '';
  const cleanName = cleanCourseName(rawName);

  const matchedSarv = matchCourseWithSarvestan({
    fullname: rawName,
    name: cleanName,
    shortname: rawShort,
    code: rawShort,
  }, sarvCourses);

  const finalCourseName = matchedSarv?.name || matchedSarv?.title || cleanName;
  const finalCourseCode = matchedSarv?.code || cleanCourseCode(rawShort) || null;
  const finalColor = matchedSarv?.color || (matchedSarv ? getToneForCourse(matchedSarv) : getToneForCourse(finalCourseName));
  const isSubmitted = assignment.submissionStatus?.status === 'submitted' || Boolean(assignment.isSubmitted) || Boolean(assignment.gradeInfo?.grade);
  const dueMs = assignment.duedate ? (assignment.duedate > 1e11 ? assignment.duedate : assignment.duedate * 1000) : null;
  const introClean = assignment.intro ? cleanPersianText(assignment.intro.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()) : '';

  const payload = {
    title: cleanPersianText(assignment.name || 'تکلیف کلاسی'),
    courseName: finalCourseName,
    courseCode: finalCourseCode,
    color: finalColor,
    dueDate: dueMs ? new Date(dueMs).toISOString() : null,
    dueTimestamp: dueMs,
    description: introClean || null,
    status: isSubmitted ? 'done' : 'todo',
    source: 'mehestan',
    externalId: String(assignment.id),
    syncTimestamp: Date.now(),
  };

  dispatchToSarvestan('single_task', payload);

  const encoded = encodeURIComponent(JSON.stringify(payload));
  const deepLink = `sarvestan://import-task?data=${encoded}`;
  openSarvestanApp(deepLink);
  return true;
}

/**
 * انتقال دسته‌جمعی تکالیف به سروستان
 */
export function exportAllAssignmentsToSarvestan(assignments = []) {
  const sarvCourses = getSarvestanCourses();
  const payload = assignments.map((a) => {
    const rawName = a.courseName || a.courseShortName || '';
    const rawShort = a.courseShortName || '';
    const cleanName = cleanCourseName(rawName);

    const matchedSarv = matchCourseWithSarvestan({
      fullname: rawName,
      name: cleanName,
      shortname: rawShort,
      code: rawShort,
    }, sarvCourses);

    const finalCourseName = matchedSarv?.name || matchedSarv?.title || cleanName;
    const finalCourseCode = matchedSarv?.code || cleanCourseCode(rawShort) || null;
    const finalColor = matchedSarv?.color || (matchedSarv ? getToneForCourse(matchedSarv) : getToneForCourse(finalCourseName));
    const isSubmitted = a.submissionStatus?.status === 'submitted' || Boolean(a.isSubmitted) || Boolean(a.gradeInfo?.grade);
    const dueMs = a.duedate ? (a.duedate > 1e11 ? a.duedate : a.duedate * 1000) : null;
    const introClean = a.intro ? cleanPersianText(a.intro.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()) : '';

    return {
      title: cleanPersianText(a.name || 'تکلیف کلاسی'),
      courseName: finalCourseName,
      courseCode: finalCourseCode,
      color: finalColor,
      dueDate: dueMs ? new Date(dueMs).toISOString() : null,
      dueTimestamp: dueMs,
      description: introClean || null,
      status: isSubmitted ? 'done' : 'todo',
      source: 'mehestan',
      externalId: String(a.id),
      syncTimestamp: Date.now(),
    };
  });

  dispatchToSarvestan('batch_tasks', payload);

  const encoded = encodeURIComponent(JSON.stringify(payload));
  const deepLink = `sarvestan://import-batch-tasks?data=${encoded}`;
  openSarvestanApp(deepLink);
  return true;
}

/**
 * درخواست دریافت برنامه و رنگ‌بندی رسمی دروس از سروستان
 */
export function requestSarvestanScheduleSync() {
  dispatchToSarvestan('REQUEST_SARVESTAN_DATA', { from: 'mehestan' });
  const deepLink = 'sarvestan://export-schedule';
  openSarvestanApp(deepLink);
  return true;
}

/**
 * ذخیره داده‌های همگام‌شده سروستان (برنامه، دروس، رنگ‌ها، پروفایل) در حافظه محلی
 */
export function saveSyncedSarvestanData(data) {
  if (!data) return false;
  try {
    const payload = typeof data === 'string' ? JSON.parse(data) : data;
    localStorage.setItem('mehestan_sarvestan_synced_data', JSON.stringify(payload));
    if (Array.isArray(payload.courses) && payload.courses.length > 0) {
      localStorage.setItem('sarvestan_live_courses', JSON.stringify(payload.courses));
    }
    if (payload.schedule) {
      localStorage.setItem('sarvestan_live_schedule', JSON.stringify(payload.schedule));
    }
    if (payload.profile && typeof payload.profile === 'object') {
      localStorage.setItem('sarvestan_live_profile', JSON.stringify(payload.profile));
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('sarvestanDataSynced', { detail: payload }));
    }
    return true;
  } catch (err) {
    console.warn('Failed to save synced Sarvestan data:', err);
    return false;
  }
}

/**
 * دریافت پروفایل دانشجو از داده‌های همگام‌شده سروستان
 */
export function getSarvestanProfile() {
  const direct = readJsonSafe('sarvestan_live_profile', null);
  if (direct && typeof direct === 'object') return direct;
  const synced = readJsonSafe('mehestan_sarvestan_synced_data', null);
  if (synced?.profile && typeof synced.profile === 'object') return synced.profile;
  return null;
}

/**
 * دریافت نام نمایشی کاربر با اولویت نام فارسی سروستان و فالبک نام مودل
 */
export function getDisplayUserName(siteInfo, { firstNameOnly = false } = {}) {
  const profile = getSarvestanProfile();
  const sarvFirst = cleanPersianText(profile?.firstName || '');
  const sarvFull = cleanPersianText(profile?.fullName || '');

  if (firstNameOnly) {
    if (sarvFirst) return sarvFirst;
    if (sarvFull) return sarvFull.split(/\s+/)[0] || sarvFull;
    const moodleFull = cleanPersianText(siteInfo?.fullname || '');
    const moodleFirst = cleanPersianText(siteInfo?.firstname || '');
    return moodleFirst || (moodleFull ? moodleFull.split(/\s+/)[0] : '') || 'دانشجو';
  }

  if (sarvFull) return sarvFull;
  if (sarvFirst) return sarvFirst;
  return cleanPersianText(siteInfo?.fullname || '') || 'دانشجو';
}

/**
 * همگام‌سازی فراگیر و کامل با ذخیره‌سازی در صف محلی و کانال همگام‌سازی مرورگر
 */
export function syncAllWithSarvestan({ assignments = [], courses = [], user = null }) {
  const syncData = {
    version: '1.0',
    source: 'mehestan_moodle',
    user: user ? { id: user.id || user.userid, fullname: user.fullname } : null,
    syncedAt: new Date().toISOString(),
    assignments: assignments.map((a) => ({
      id: a.id,
      title: a.name,
      courseId: a.course,
      courseName: a.courseName || '',
      dueDate: a.duedate ? new Date(a.duedate * 1000).toISOString() : null,
      cutoffDate: a.cutoffdate ? new Date(a.cutoffdate * 1000).toISOString() : null,
      status: a.isSubmitted ? 'submitted' : 'pending',
    })),
    courses: courses.map((c) => ({
      id: c.id,
      name: c.fullname,
      shortname: c.shortname,
    })),
  };

  dispatchToSarvestan('full_sync', syncData);

  if (Array.isArray(assignments) && assignments.length > 0) {
    exportAllAssignmentsToSarvestan(assignments);
  } else {
    openSarvestanApp('sarvestan://study-planner');
  }

  return {
    success: true,
    count: assignments.length,
    timestamp: Date.now(),
  };
}

/**
 * ارسال بسته‌های همگام‌سازی از طریق BroadcastChannel و حافظه محلی
 */
function dispatchToSarvestan(type, payload) {
  if (typeof window === 'undefined') return;

  try {
    if ('BroadcastChannel' in window) {
      const bc = new BroadcastChannel('sarvestan_mehestan_channel');
      bc.postMessage({ type, payload, sentAt: Date.now() });
      setTimeout(() => bc.close(), 1000);
    }
  } catch (err) {
    console.warn('BroadcastChannel sync failed:', err);
  }

  try {
    const queueKey = 'sarvestan_mehestan_sync_queue';
    const existing = JSON.parse(localStorage.getItem(queueKey) || '[]');
    existing.push({ type, payload, timestamp: Date.now() });
    const trimmed = existing.slice(-20);
    localStorage.setItem(queueKey, JSON.stringify(trimmed));
  } catch (err) {
    console.warn('LocalStorage queue sync failed:', err);
  }
}

/**
 * Escape special characters in iCalendar RFC 5545 format
 */
function escapeIcsText(str) {
  if (!str) return '';
  return String(str)
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

/**
 * Resolve deadline timestamp in milliseconds
 */
function resolveDeadlineMs(item) {
  if (!item) return null;
  const raw = item.duedate ?? item.timeclose ?? item.dueTimestamp ?? item.dueDate;
  if (!raw) return null;
  if (typeof raw === 'number') {
    return raw > 1e11 ? raw : raw * 1000;
  }
  if (typeof raw === 'string') {
    const parsed = Date.parse(raw);
    if (!isNaN(parsed)) return parsed;
    const num = Number(raw);
    if (!isNaN(num) && num > 0) return num > 1e11 ? num : num * 1000;
  }
  return null;
}

/**
 * تولید و دانلود فایل استاندارد تقویم (.ics iCalendar) جهت وارد کردن مستقیم به تقویم سروستان یا گوشی
 */
export function exportAssignmentsAsIcs(assignments = []) {
  if (!assignments || assignments.length === 0) {
    throw new Error('تکلیفی برای خروجی تقویم یافت نشد.');
  }

  function formatIcsDate(date) {
    return date.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  }

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Mehestan//Moodle Sync//FA',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:موعد تکالیف مهستان',
    'X-WR-TIMEZONE:Asia/Tehran',
  ];

  assignments.forEach((a) => {
    const dueMs = resolveDeadlineMs(a);
    if (!dueMs) return;
    const dueDate = new Date(dueMs);
    // برای نمایش دقیق سررسید در تقویم، آغاز رویداد دقیقا روی زمان ددلاین قرار می‌گیرد
    const eventEndDate = new Date(dueMs + 15 * 60 * 1000);

    const courseTitle = cleanCourseName(a.courseName || a.courseShortName || a.course || '');
    const taskTitle = cleanPersianText(a.name || a.title || 'تکلیف کلاسی');
    const summary = courseTitle ? `[${courseTitle}] ${taskTitle}` : taskTitle;

    const descLines = [];
    if (courseTitle) descLines.push(`درس: ${courseTitle}`);
    if (a.intro) descLines.push(cleanPersianText(a.intro));
    descLines.push('ثبت شده توسط دستیار آموزشی مهستان');
    const description = descLines.join('\n\n');

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:mehestan-assign-${a.id || Math.random().toString(36).substring(2)}@kntu.ac.ir`);
    lines.push(`DTSTAMP:${formatIcsDate(new Date())}`);
    lines.push(`DTSTART:${formatIcsDate(dueDate)}`);
    lines.push(`DTEND:${formatIcsDate(eventEndDate)}`);
    lines.push(`DUE:${formatIcsDate(dueDate)}`);
    lines.push(`SUMMARY:${escapeIcsText(summary)}`);
    lines.push(`DESCRIPTION:${escapeIcsText(description)}`);
    lines.push('STATUS:CONFIRMED');
    lines.push('BEGIN:VALARM');
    lines.push('TRIGGER:-PT3H');
    lines.push('ACTION:DISPLAY');
    lines.push(`DESCRIPTION:${escapeIcsText('یادآور ددلاین ۳ ساعت قبل: ' + summary)}`);
    lines.push('END:VALARM');
    lines.push('BEGIN:VALARM');
    lines.push('TRIGGER:-PT1D');
    lines.push('ACTION:DISPLAY');
    lines.push(`DESCRIPTION:${escapeIcsText('یادآور ددلاین ۱ روز قبل: ' + summary)}`);
    lines.push('END:VALARM');
    lines.push('END:VEVENT');
  });

  lines.push('END:VCALENDAR');

  const icsContent = lines.join('\r\n');

  // ۱. پشتیبانی اختصاصی از کلاینت اندروید (ارسال مستقیم به تقویم‌های محلی گوشی از طریق Intent نیتیو)
  if (typeof window !== 'undefined' && window.NativeNotifier && typeof window.NativeNotifier.exportCalendar === 'function') {
    try {
      const ok = window.NativeNotifier.exportCalendar(icsContent, 'mehestan_deadlines.ics');
      if (ok) return true;
    } catch (e) {
      console.warn('NativeNotifier exportCalendar error:', e);
    }
  }

  // ۲. دانلود مستقیم فایل در مرورگر وب
  const icsBlob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(icsBlob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'mehestan_deadlines.ics';
  document.body.appendChild(anchor);
  anchor.click();
  setTimeout(() => {
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  }, 1000);

  return true;
}
