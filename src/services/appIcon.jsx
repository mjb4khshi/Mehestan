import React, { useState, useEffect, useCallback } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';

const MehestanIcon = registerPlugin('MehestanIcon');

export const APP_ICONS = [
  {
    id: 'default',
    name: 'آبی اصیل مهستان',
    badge: 'پیش‌فرض',
    desc: 'رنگ رسمی مهستان، هلال آبی روی زمینه سپید',
    crescent: '#0066A4',
    bg: '#FFFFFF',
    border: '#E2E8F0',
    isDark: false,
  },
  {
    id: 'dark',
    name: 'دارک اونیکس',
    badge: 'محبوب',
    desc: 'حالت شب پرطرفدار با کنتراست عمیق و هلال زمردی',
    crescent: '#10B981',
    bg: '#121212',
    border: '#27272A',
    isDark: true,
  },
  {
    id: 'sapphire',
    name: 'آبی بهستان',
    badge: 'دانشگاهی',
    desc: 'آبی یاقوتی دانشگاهی با هویت رسمی سامانه بهستان',
    crescent: '#38BDF8',
    bg: '#0A192F',
    border: '#1E293B',
    isDark: true,
  },
  {
    id: 'cyberpunk',
    name: 'سایبر نئون',
    badge: 'نئونی',
    desc: 'استایل سایبرپانک با رنگ فیروزه‌ای تابناک و مدرن',
    crescent: '#00F0FF',
    bg: '#08090D',
    border: '#00F0FF44',
    isDark: true,
  },
  {
    id: 'gold',
    name: 'طلای شاهانه',
    badge: 'لوکس',
    desc: 'جلوه طلایی متالیک روی پس‌زمینه تیتانیوم دودی',
    crescent: '#F59E0B',
    bg: '#18181B',
    border: '#F59E0B44',
    isDark: true,
  },
  {
    id: 'crimson',
    name: 'یاقوت سرخ',
    badge: 'ویژه',
    desc: 'قرمز یاقوتی درخشان با انرژی بالا و تمایز چشم‌نواز',
    crescent: '#F43F5E',
    bg: '#1A0A0E',
    border: '#F43F5E44',
    isDark: true,
  },
  {
    id: 'violet',
    name: 'بنفش کیهانی',
    badge: 'مدرن',
    desc: 'بنفش ارغوانی فضایی با حس نوآوری و آینده‌نگری',
    crescent: '#C084FC',
    bg: '#130924',
    border: '#C084FC44',
    isDark: true,
  },
  {
    id: 'sunset',
    name: 'غروب پاییزی',
    badge: 'گرم',
    desc: 'ترکیب دلنشین پرتقالی آتشین و کویر پاییزی',
    crescent: '#FB923C',
    bg: '#1F100A',
    border: '#FB923C44',
    isDark: true,
  },
  {
    id: 'matcha',
    name: 'چای ماچا',
    badge: 'طبیعت',
    desc: 'تم آرامش‌بخش ماچا و طبیعت سبز روشن و ملایم',
    crescent: '#15803D',
    bg: '#F2F9F2',
    border: '#DCFCE7',
    isDark: false,
  },
  {
    id: 'rose',
    name: 'رز گلد',
    badge: 'فانتزی',
    desc: 'طراحی شیک صورتی مرواریدی و رز درخشان',
    crescent: '#E11D48',
    bg: '#FFF1F4',
    border: '#FFE4E6',
    isDark: false,
  },
  {
    id: 'nordic',
    name: 'یخسار نوردیک',
    badge: 'کریستال',
    desc: 'آبی خنک قطبی روی زمینه نقره‌ای کریستالی و روشن',
    crescent: '#0284C7',
    bg: '#F0F9FF',
    border: '#E0F2FE',
    isDark: false,
  },
  {
    id: 'stealth',
    name: 'استلث تیتانیوم',
    badge: 'مینیمال',
    desc: 'طراحی مونوکروم و ارگونومیک خاکستری و تیتانیوم مات',
    crescent: '#E2E8F0',
    bg: '#0F172A',
    border: '#334155',
    isDark: true,
  },
  {
    id: 'batman',
    name: 'شوالیه تاریکی (بتمن)',
    badge: 'ایستر اگ',
    desc: 'هلال زرین بتمن بر فراز آسمان سیاه گاتهام',
    crescent: '#FFE600',
    bg: '#000000',
    border: '#FFE60055',
    isDark: true,
  },
  {
    id: 'gta6',
    name: 'دزدی بزرگ اراک (GTA VI)',
    badge: 'جدید',
    desc: 'گرادینت غروب وایس‌سیتی با نشان هلال سفید',
    crescent: '#FFFFFF',
    bg: '#5468FF',
    bgGradient: 'linear-gradient(145deg, #5468ff 0%, #ff2e97 52%, #ff9636 86%, #ffc23c 100%)',
    border: '#FF2E9766',
    isDark: true,
  },
];

const STORAGE_KEY = 'mehestan_app_icon';
const EVENT_NAME = 'mehestanAppIconChanged';

export function getCurrentIconId() {
  try {
    return localStorage.getItem(STORAGE_KEY) || 'default';
  } catch {
    return 'default';
  }
}

export function getIconMeta(id) {
  return APP_ICONS.find((icon) => icon.id === id) || APP_ICONS[0];
}

export function updateWebFavicon(meta) {
  if (typeof document === 'undefined' || !meta) return;
  try {
    const bgFill =
      meta.id === 'gta6'
        ? 'url(%23g)'
        : encodeURIComponent(meta.bg);
    const defs =
      meta.id === 'gta6'
        ? `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="%235468ff"/><stop offset="52%" stop-color="%23ff2e97"/><stop offset="100%" stop-color="%23ff9636"/></linearGradient></defs>`
        : '';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 403 403">${defs}<rect width="403" height="403" rx="103" fill="${bgFill}"/><path d="M249.915,219.637A142.574,142.574,0,0,1,9.144,229.3a10.687,10.687,0,0,1,5.2-16.123c53.684-19.214,82.435-41.48,99.12-73.329,17.565-33.528,22.1-70.255,9.816-120.6A10.687,10.687,0,0,1,134.236,6.046,142.566,142.566,0,0,1,249.915,219.637Z" transform="translate(63.357 52.526)" fill="${encodeURIComponent(meta.crescent)}"/></svg>`;
    const href = `data:image/svg+xml,${svg}`;
    let link = document.querySelector("link[rel*='icon']");
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.type = 'image/svg+xml';
    link.href = href;
  } catch {}
}

export async function setAppIcon(iconId) {
  const meta = getIconMeta(iconId);
  try {
    localStorage.setItem(STORAGE_KEY, meta.id);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: { iconId: meta.id } }));
    }
  } catch {}

  updateWebFavicon(meta);

  if (Capacitor.isNativePlatform()) {
    try {
      await MehestanIcon.setIcon({ iconId: meta.id });
    } catch (err) {
      console.warn('MehestanIcon.setIcon failed:', err);
    }
  }

  return meta;
}

export function MehestanAppIconPreview({ icon, size = 48, className = '' }) {
  const meta = typeof icon === 'string' ? getIconMeta(icon) : (icon || APP_ICONS[0]);
  const gradId = `mehestan-grad-${meta.id}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 403 403"
      className={className}
      aria-hidden="true"
    >
      {meta.id === 'gta6' && (
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#5468ff" />
            <stop offset="52%" stopColor="#ff2e97" />
            <stop offset="86%" stopColor="#ff9636" />
            <stop offset="100%" stopColor="#ffc23c" />
          </linearGradient>
        </defs>
      )}
      <rect
        width="403"
        height="403"
        rx="103"
        fill={meta.id === 'gta6' ? `url(#${gradId})` : meta.bg}
        stroke={meta.border}
        strokeWidth="8"
      />
      <path
        d="M249.915,219.637A142.574,142.574,0,0,1,9.144,229.3a10.687,10.687,0,0,1,5.2-16.123c53.684-19.214,82.435-41.48,99.12-73.329,17.565-33.528,22.1-70.255,9.816-120.6A10.687,10.687,0,0,1,134.236,6.046,142.566,142.566,0,0,1,249.915,219.637Z"
        transform="translate(63.357 52.526)"
        fill={meta.crescent}
      />
    </svg>
  );
}

export function useAppIcon() {
  const [currentIcon, setCurrentIcon] = useState(() => getCurrentIconId());
  const [changing, setChanging] = useState(false);

  useEffect(() => {
    updateWebFavicon(getIconMeta(currentIcon));

    if (Capacitor.isNativePlatform()) {
      MehestanIcon.getIcon()
        .then((res) => {
          if (res?.iconId && res.iconId !== currentIcon) {
            setCurrentIcon(res.iconId);
            try {
              localStorage.setItem(STORAGE_KEY, res.iconId);
            } catch {}
            updateWebFavicon(getIconMeta(res.iconId));
          }
        })
        .catch(() => {});
    }

    const onChanged = (e) => {
      if (e?.detail?.iconId) setCurrentIcon(e.detail.iconId);
    };
    window.addEventListener(EVENT_NAME, onChanged);
    return () => window.removeEventListener(EVENT_NAME, onChanged);
  }, []);

  const changeIcon = useCallback(async (iconId) => {
    setChanging(true);
    try {
      const meta = await setAppIcon(iconId);
      setCurrentIcon(meta.id);
      return meta;
    } finally {
      setChanging(false);
    }
  }, []);

  return {
    currentIcon,
    activeMeta: getIconMeta(currentIcon),
    changeIcon,
    changing,
    icons: APP_ICONS,
  };
}
