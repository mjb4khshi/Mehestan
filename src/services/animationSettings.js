import { useState, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'mehestan_animation_level';
const EVENT_NAME = 'mehestanAnimationLevelChanged';
const DEFAULT_LEVEL = 1; // 0: بدون انیمیشن، 1: متوازن (پیش‌فرض)، 2: کامل + شیشه مایع

export const ANIMATION_LEVELS = [
  {
    level: 0,
    label: 'حداقل',
    shortLabel: 'خاموش',
    description: 'غیرفعال‌سازی انیمیشن‌ها برای سرعت و صرفه‌جویی حداکثری در باتری',
  },
  {
    level: 1,
    label: 'متوازن',
    shortLabel: 'متوازن',
    description: 'حرکت‌های سبک و سریع بدون پردازش سنگین پس‌زمینه (پیشنهادی)',
  },
  {
    level: 2,
    label: 'کامل',
    shortLabel: 'کامل + شیشه',
    description: 'تمام انیمیشن‌های فنری و افکت شیشه مایع (Liquid Glass)',
  },
];

export function getAnimationLevel() {
  if (typeof window === 'undefined') return DEFAULT_LEVEL;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === '0' || raw === '1' || raw === '2') return Number(raw);
  } catch {}
  return DEFAULT_LEVEL;
}

export function applyAnimationLevel(level) {
  const normalized = level === 0 || level === 2 ? level : 1;
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-anim-level', String(normalized));
  }
  return normalized;
}

export function setAnimationLevel(level) {
  const normalized = applyAnimationLevel(Number(level));
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, String(normalized));
      window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: { level: normalized } }));
    } catch {}
  }
  return normalized;
}

// اعمال اولیه روی سند
if (typeof document !== 'undefined') {
  applyAnimationLevel(getAnimationLevel());
}

export function useAnimationLevel() {
  const [level, setLevelState] = useState(() => getAnimationLevel());

  useEffect(() => {
    applyAnimationLevel(level);
    const onChange = (e) => {
      const next = e?.detail?.level;
      if (next === 0 || next === 1 || next === 2) {
        setLevelState(next);
      } else {
        setLevelState(getAnimationLevel());
      }
    };
    window.addEventListener(EVENT_NAME, onChange);
    return () => window.removeEventListener(EVENT_NAME, onChange);
  }, []);

  const updateLevel = useCallback((next) => {
    const norm = setAnimationLevel(next);
    setLevelState(norm);
    return norm;
  }, []);

  return [level, updateLevel];
}
