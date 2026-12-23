import type {
  BuildingDefinition,
  CarriedItemDef,
  CarriedItemId,
  DayCycleConfig,
  DayCyclePhase,
  DroppedItemState,
  NpcDefinition,
  OstTrackId,
  OstTrackInfo,
  PlaygroundActivityId,
  ShopItem,
  WorldZone,
} from './types';
import { MII_PRESETS } from './miiUtils';
import { PLAZA_BILLBOARDS } from './mylifeMedia';

export const SAARC_COUNTRIES = [
  'Afghanistan',
  'Bangladesh',
  'Bhutan',
  'India',
  'Maldives',
  'Nepal',
  'Pakistan',
  'Sri Lanka',
] as const;

export type SaarcCountry = (typeof SAARC_COUNTRIES)[number];

export const ASEAN_COUNTRIES = [
  'Brunei',
  'Cambodia',
  'Indonesia',
  'Laos',
  'Malaysia',
  'Myanmar',
  'Philippines',
  'Singapore',
  'Thailand',
  'Vietnam',
] as const;

export type AseanCountry = (typeof ASEAN_COUNTRIES)[number];

export const GLOBAL_COUNTRIES = [
  'Japan',
  'United States',
  'United Kingdom',
  'Canada',
  'South Korea',
  'Germany',
  'France',
  'Brazil',
  'Australia',
  'Italy',
  'Spain',
] as const;

export const MAHIGO_INTERNATIONALS_COUNTRIES = [
  ...SAARC_COUNTRIES,
  ...ASEAN_COUNTRIES,
] as const;

export const COUNTRIES = [
  ...SAARC_COUNTRIES,
  ...ASEAN_COUNTRIES,
  ...GLOBAL_COUNTRIES,
] as const;

export interface CountryInfo {
  name: string;
  flag: string;
  region: 'SAARC' | 'ASEAN' | 'Global';
  greeting: string;
  capital: string;
  accent: string;
}

export const COUNTRY_METADATA: Record<string, CountryInfo> = {
  Afghanistan: {
    name: 'Afghanistan',
    flag: '🇦🇫',
    region: 'SAARC',
    greeting: 'Salam Alaikum!',
    capital: 'Kabul',
    accent: '#10b981',
  },
  Bangladesh: {
    name: 'Bangladesh',
    flag: '🇧🇩',
    region: 'SAARC',
    greeting: 'Shagotom!',
    capital: 'Dhaka',
    accent: '#006a4e',
  },
  Bhutan: {
    name: 'Bhutan',
    flag: '🇧🇹',
    region: 'SAARC',
    greeting: 'Kuzuzangpo La!',
    capital: 'Thimphu',
    accent: '#f59e0b',
  },
  India: {
    name: 'India',
    flag: '🇮🇳',
    region: 'SAARC',
    greeting: 'Namaste!',
    capital: 'New Delhi',
    accent: '#f97316',
  },
  Maldives: {
    name: 'Maldives',
    flag: '🇲🇻',
    region: 'SAARC',
    greeting: 'Maruhabaa!',
    capital: 'Malé',
    accent: '#06b6d4',
  },
  Nepal: {
    name: 'Nepal',
    flag: '🇳🇵',
    region: 'SAARC',
    greeting: 'Namaste!',
    capital: 'Kathmandu',
    accent: '#dc2626',
  },
  Pakistan: {
    name: 'Pakistan',
    flag: '🇵🇰',
    region: 'SAARC',
    greeting: 'Khushamdeed!',
    capital: 'Islamabad',
    accent: '#047857',
  },
  'Sri Lanka': {
    name: 'Sri Lanka',
    flag: '🇱🇰',
    region: 'SAARC',
    greeting: 'Ayubowan / Vanakkam!',
    capital: 'Colombo',
    accent: '#eab308',
  },
  Japan: {
    name: 'Japan',
    flag: '🇯🇵',
    region: 'Global',
    greeting: 'Konnichiwa!',
    capital: 'Tokyo',
    accent: '#ef4444',
  },
  'United States': {
    name: 'United States',
    flag: '🇺🇸',
    region: 'Global',
    greeting: 'Welcome!',
    capital: 'Washington, D.C.',
    accent: '#3b82f6',
  },
  'United Kingdom': {
    name: 'United Kingdom',
    flag: '🇬🇧',
    region: 'Global',
    greeting: 'Hello there!',
    capital: 'London',
    accent: '#1d4ed8',
  },
  Canada: {
    name: 'Canada',
    flag: '🇨🇦',
    region: 'Global',
    greeting: 'Bonjour & Welcome!',
    capital: 'Ottawa',
    accent: '#e11d48',
  },
  'South Korea': {
    name: 'South Korea',
    flag: '🇰🇷',
    region: 'Global',
    greeting: 'Annyeonghaseyo!',
    capital: 'Seoul',
    accent: '#6366f1',
  },
  Germany: {
    name: 'Germany',
    flag: '🇩🇪',
    region: 'Global',
    greeting: 'Guten Tag!',
    capital: 'Berlin',
    accent: '#eab308',
  },
  France: {
    name: 'France',
    flag: '🇫🇷',
    region: 'Global',
    greeting: 'Bienvenue!',
    capital: 'Paris',
    accent: '#2563eb',
  },
  Brazil: {
    name: 'Brazil',
    flag: '🇧🇷',
    region: 'Global',
    greeting: 'Olá & Bem-vindo!',
    capital: 'Brasília',
    accent: '#16a34a',
  },
  Australia: {
    name: 'Australia',
    flag: '🇦🇺',
    region: 'Global',
    greeting: 'G’day mate!',
    capital: 'Canberra',
    accent: '#0284c7',
  },
  Brunei: {
    name: 'Brunei',
    flag: '🇧🇳',
    region: 'ASEAN',
    greeting: 'Selamat Datang!',
    capital: 'Bandar Seri Begawan',
    accent: '#eab308',
  },
  Cambodia: {
    name: 'Cambodia',
    flag: '🇰🇭',
    region: 'ASEAN',
    greeting: 'Jum Reap Suor!',
    capital: 'Phnom Penh',
    accent: '#1d4ed8',
  },
  Indonesia: {
    name: 'Indonesia',
    flag: '🇮🇩',
    region: 'ASEAN',
    greeting: 'Selamat Datang!',
    capital: 'Jakarta',
    accent: '#ef4444',
  },
  Laos: {
    name: 'Laos',
    flag: '🇱🇦',
    region: 'ASEAN',
    greeting: 'Sabaidee!',
    capital: 'Vientiane',
    accent: '#dc2626',
  },
  Malaysia: {
    name: 'Malaysia',
    flag: '🇲🇾',
    region: 'ASEAN',
    greeting: 'Selamat Datang!',
    capital: 'Kuala Lumpur',
    accent: '#e11d48',
  },
  Myanmar: {
    name: 'Myanmar',
    flag: '🇲🇲',
    region: 'ASEAN',
    greeting: 'Mingalaba!',
    capital: 'Naypyidaw',
    accent: '#f59e0b',
  },
  Philippines: {
    name: 'Philippines',
    flag: '🇵🇭',
    region: 'ASEAN',
    greeting: 'Mabuhay!',
    capital: 'Manila',
    accent: '#2563eb',
  },
  Singapore: {
    name: 'Singapore',
    flag: '🇸🇬',
    region: 'ASEAN',
    greeting: 'Welcome!',
    capital: 'Singapore',
    accent: '#dc2626',
  },
  Thailand: {
    name: 'Thailand',
    flag: '🇹🇭',
    region: 'ASEAN',
    greeting: 'Sawasdee!',
    capital: 'Bangkok',
    accent: '#2563eb',
  },
  Vietnam: {
    name: 'Vietnam',
    flag: '🇻🇳',
    region: 'ASEAN',
    greeting: 'Xin Chào!',
    capital: 'Hanoi',
    accent: '#dc2626',
  },
  Italy: {
    name: 'Italy',
    flag: '🇮🇹',
    region: 'Global',
    greeting: 'Benvenuto!',
    capital: 'Rome',
    accent: '#059669',
  },
  Spain: {
    name: 'Spain',
    flag: '🇪🇸',
    region: 'Global',
    greeting: '¡Bienvenido!',
    capital: 'Madrid',
    accent: '#ea580c',
  },
};

export interface CountryWorldTheme {
  lawnColor: string;
  hillColor: string;
  plazaTint: string;
  globeAccent: string;
  ringColor: string;
  bannerTitle: string;
  bannerSubtitle: string;
}

export const COUNTRY_WORLD_THEMES: Record<string, CountryWorldTheme> = {
  Bangladesh: {
    lawnColor: '#52b768',
    hillColor: '#2d8a4e',
    plazaTint: '#f0fdfa',
    globeAccent: '#006a4e',
    ringColor: '#f42a41',
    bannerTitle: '🇧🇩 BANGLADESH · DHAKA',
    bannerSubtitle: 'SHAGOTOM · RIVER DELTA PLAZA',
  },
  Afghanistan: {
    lawnColor: '#c2a673',
    hillColor: '#8d6e4e',
    plazaTint: '#fef3c7',
    globeAccent: '#0f766e',
    ringColor: '#dc2626',
    bannerTitle: '🇦🇫 AFGHANISTAN · KABUL',
    bannerSubtitle: 'SALAM ALAIKUM · HINDU KUSH PLAZA',
  },
  Bhutan: {
    lawnColor: '#7cb36e',
    hillColor: '#4c7c57',
    plazaTint: '#fef9c3',
    globeAccent: '#f59e0b',
    ringColor: '#ea580c',
    bannerTitle: '🇧🇹 BHUTAN · THIMPHU',
    bannerSubtitle: 'KUZUZANGPO LA · THUNDER DRAGON VALLEY',
  },
  India: {
    lawnColor: '#78b85a',
    hillColor: '#4d8b46',
    plazaTint: '#ffedd5',
    globeAccent: '#f97316',
    ringColor: '#16a34a',
    bannerTitle: '🇮🇳 INDIA · NEW DELHI',
    bannerSubtitle: 'NAMASTE · HERITAGE COURTYARD',
  },
  Maldives: {
    lawnColor: '#e9d8a6',
    hillColor: '#06b6d4',
    plazaTint: '#ecfeff',
    globeAccent: '#0891b2',
    ringColor: '#f43f5e',
    bannerTitle: '🇲🇻 MALDIVES · MALÉ',
    bannerSubtitle: 'MARUHABAA · CORAL ATOLL PLAZA',
  },
  Nepal: {
    lawnColor: '#7ea172',
    hillColor: '#64748b',
    plazaTint: '#f1f5f9',
    globeAccent: '#dc2626',
    ringColor: '#1d4ed8',
    bannerTitle: '🇳🇵 NEPAL · KATHMANDU',
    bannerSubtitle: 'NAMASTE · HIMALAYAN HEIGHTS',
  },
  Pakistan: {
    lawnColor: '#68b07d',
    hillColor: '#3a7a5c',
    plazaTint: '#ecfdf5',
    globeAccent: '#047857',
    ringColor: '#f8fafc',
    bannerTitle: '🇵🇰 PAKISTAN · ISLAMABAD',
    bannerSubtitle: 'KHUSHAMDEED · MARGALLA PLAZA',
  },
  'Sri Lanka': {
    lawnColor: '#4ea876',
    hillColor: '#2c7a5b',
    plazaTint: '#fefce8',
    globeAccent: '#ca8a04',
    ringColor: '#991b1b',
    bannerTitle: '🇱🇰 SRI LANKA · COLOMBO',
    bannerSubtitle: 'AYUBOWAN · EMERALD ISLAND PLAZA',
  },
};

export function getCountryWorldTheme(country: string): CountryWorldTheme {
  const found = COUNTRY_WORLD_THEMES[country];
  if (found) return found;
  const meta = COUNTRY_METADATA[country];
  return {
    lawnColor: '#65b869',
    hillColor: '#4ea358',
    plazaTint: '#ffffff',
    globeAccent: meta?.accent || '#0ea5e9',
    ringColor: '#f59e0b',
    bannerTitle: `${meta?.flag || '🌐'} ${country.toUpperCase()}`,
    bannerSubtitle: `${(meta?.greeting || 'WELCOME!').toUpperCase()} · ${meta?.capital?.toUpperCase() || 'GLOBAL PLAZA'}`,
  };
}

export interface DayCycleProfile {
  phase: DayCyclePhase;
  label: string;
  icon: string;
  timeRange: string;
  topColor: string;
  midColor: string;
  horizonColor: string;
  fogColor: string;
  sunColor: string;
  sunDir: [number, number, number];
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  nightFactor: number;
  streetlightsOn: boolean;
}

export const DAY_CYCLE_PROFILES: Record<DayCyclePhase, DayCycleProfile> = {
  dawn: {
    phase: 'dawn',
    label: 'Dawn',
    icon: '🌄',
    timeRange: '05:00 – 06:59',
    topColor: '#312e81',
    midColor: '#818cf8',
    horizonColor: '#fbcfe8',
    fogColor: '#fbcfe8',
    sunColor: '#fef08a',
    sunDir: [0.75, 0.22, 0.35],
    sunIntensity: 1.15,
    hemiSky: '#e0e7ff',
    hemiGround: '#86efac',
    hemiIntensity: 0.85,
    nightFactor: 0.15,
    streetlightsOn: false,
  },
  sunrise: {
    phase: 'sunrise',
    label: 'Sunrise',
    icon: '🌅',
    timeRange: '07:00 – 08:59',
    topColor: '#0284c7',
    midColor: '#fde047',
    horizonColor: '#fed7aa',
    fogColor: '#fed7aa',
    sunColor: '#fbbf24',
    sunDir: [0.65, 0.38, 0.32],
    sunIntensity: 1.45,
    hemiSky: '#bae6fd',
    hemiGround: '#86efac',
    hemiIntensity: 0.95,
    nightFactor: 0.0,
    streetlightsOn: false,
  },
  day: {
    phase: 'day',
    label: 'Day',
    icon: '☀️',
    timeRange: '09:00 – 16:59',
    topColor: '#0284c7', // Mahigo signature royal azure blue
    midColor: '#38bdf8',
    horizonColor: '#dbeafe',
    fogColor: '#ccebff',
    sunColor: '#ffffff',
    sunDir: [0.38, 0.88, 0.28],
    sunIntensity: 1.6,
    hemiSky: '#dbeafe',
    hemiGround: '#86efac',
    hemiIntensity: 1.0,
    nightFactor: 0.0,
    streetlightsOn: false,
  },
  sunset: {
    phase: 'sunset',
    label: 'Sunset',
    icon: '🌇',
    timeRange: '17:00 – 19:29',
    topColor: '#4c1d95',
    midColor: '#ea580c',
    horizonColor: '#fde047',
    fogColor: '#ea580c',
    sunColor: '#f97316',
    sunDir: [-0.85, 0.16, -0.32],
    sunIntensity: 1.3,
    hemiSky: '#c084fc',
    hemiGround: '#78350f',
    hemiIntensity: 0.85,
    nightFactor: 0.35,
    streetlightsOn: true,
  },
  night: {
    phase: 'night',
    label: 'Night',
    icon: '🌌',
    timeRange: '19:30 – 23:59',
    topColor: '#0b1329',
    midColor: '#152244',
    horizonColor: '#1e3a5f',
    fogColor: '#0f172a',
    sunColor: '#93c5fd', // Moonlight
    sunDir: [-0.35, 0.75, -0.42],
    sunIntensity: 0.65,
    hemiSky: '#1e293b',
    hemiGround: '#0f172a',
    hemiIntensity: 0.45,
    nightFactor: 1.0,
    streetlightsOn: true,
  },
  midnight: {
    phase: 'midnight',
    label: 'Midnight',
    icon: '🌙',
    timeRange: '00:00 – 04:59',
    topColor: '#030712',
    midColor: '#09122a',
    horizonColor: '#0f172a',
    fogColor: '#090e1a',
    sunColor: '#cbd5e1', // Cool pale moon
    sunDir: [-0.18, 0.92, -0.22],
    sunIntensity: 0.45,
    hemiSky: '#090e1a',
    hemiGround: '#020617',
    hemiIntensity: 0.35,
    nightFactor: 1.0,
    streetlightsOn: true,
  },
};

export const DAY_PHASE_DEFAULT_MINUTES: Record<DayCyclePhase, number> = {
  midnight: 90, // 01:30
  dawn: 360, // 06:00
  sunrise: 450, // 07:30
  day: 720, // 12:00
  sunset: 1095, // 18:15
  night: 1260, // 21:00
};

export function normalizeMinutes(totalMinutes: number): number {
  const mod = totalMinutes % 1440;
  return mod < 0 ? mod + 1440 : mod;
}

export function getPhaseStartMinutes(phase: DayCyclePhase): number {
  return DAY_PHASE_DEFAULT_MINUTES[phase];
}

export function getDayCycleForMinutes(totalMinutes: number): {
  phase: DayCyclePhase;
  timeLabel: string;
  progress: number;
  minutes: number;
} {
  const normalized = normalizeMinutes(totalMinutes);
  const whole = Math.floor(normalized);
  const hours = Math.floor(whole / 60) % 24;
  const minutes = whole % 60;
  const timeLabel = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;

  let phase: DayCyclePhase = 'day';
  if (whole >= 0 && whole < 300) {
    // 00:00 - 04:59
    phase = 'midnight';
  } else if (whole >= 300 && whole < 420) {
    // 05:00 - 06:59
    phase = 'dawn';
  } else if (whole >= 420 && whole < 540) {
    // 07:00 - 08:59
    phase = 'sunrise';
  } else if (whole >= 540 && whole < 1020) {
    // 09:00 - 16:59
    phase = 'day';
  } else if (whole >= 1020 && whole < 1170) {
    // 17:00 - 19:29
    phase = 'sunset';
  } else {
    // 19:30 - 23:59
    phase = 'night';
  }

  return { phase, timeLabel, progress: whole / 1440, minutes: normalized };
}

export function getCurrentDayCyclePhase(now: Date = new Date()): {
  phase: DayCyclePhase;
  timeLabel: string;
  progress: number;
} {
  const totalMin = now.getHours() * 60 + now.getMinutes();
  const resolved = getDayCycleForMinutes(totalMin);
  return { phase: resolved.phase, timeLabel: resolved.timeLabel, progress: resolved.progress };
}

export interface CountryTimeZoneSpec {
  iana: string;
  fallbackOffsetMinutes: number;
}

export const COUNTRY_TIMEZONES: Record<string, CountryTimeZoneSpec> = {
  UTC: { iana: 'UTC', fallbackOffsetMinutes: 0 },
  Afghanistan: { iana: 'Asia/Kabul', fallbackOffsetMinutes: 270 },
  Bangladesh: { iana: 'Asia/Dhaka', fallbackOffsetMinutes: 360 },
  Bhutan: { iana: 'Asia/Thimphu', fallbackOffsetMinutes: 360 },
  India: { iana: 'Asia/Kolkata', fallbackOffsetMinutes: 330 },
  Maldives: { iana: 'Indian/Maldives', fallbackOffsetMinutes: 300 },
  Nepal: { iana: 'Asia/Kathmandu', fallbackOffsetMinutes: 345 },
  Pakistan: { iana: 'Asia/Karachi', fallbackOffsetMinutes: 300 },
  'Sri Lanka': { iana: 'Asia/Colombo', fallbackOffsetMinutes: 330 },
  Japan: { iana: 'Asia/Tokyo', fallbackOffsetMinutes: 540 },
  'United States': { iana: 'America/New_York', fallbackOffsetMinutes: -300 },
  'United Kingdom': { iana: 'Europe/London', fallbackOffsetMinutes: 0 },
  Canada: { iana: 'America/Toronto', fallbackOffsetMinutes: -300 },
  'South Korea': { iana: 'Asia/Seoul', fallbackOffsetMinutes: 540 },
  Germany: { iana: 'Europe/Berlin', fallbackOffsetMinutes: 60 },
  France: { iana: 'Europe/Paris', fallbackOffsetMinutes: 60 },
  Brazil: { iana: 'America/Sao_Paulo', fallbackOffsetMinutes: -180 },
  Australia: { iana: 'Australia/Sydney', fallbackOffsetMinutes: 660 },
  Brunei: { iana: 'Asia/Brunei', fallbackOffsetMinutes: 480 },
  Cambodia: { iana: 'Asia/Phnom_Penh', fallbackOffsetMinutes: 420 },
  Indonesia: { iana: 'Asia/Jakarta', fallbackOffsetMinutes: 420 },
  Laos: { iana: 'Asia/Vientiane', fallbackOffsetMinutes: 420 },
  Malaysia: { iana: 'Asia/Kuala_Lumpur', fallbackOffsetMinutes: 480 },
  Myanmar: { iana: 'Asia/Yangon', fallbackOffsetMinutes: 390 },
  Philippines: { iana: 'Asia/Manila', fallbackOffsetMinutes: 480 },
  Singapore: { iana: 'Asia/Singapore', fallbackOffsetMinutes: 480 },
  Thailand: { iana: 'Asia/Bangkok', fallbackOffsetMinutes: 420 },
  Vietnam: { iana: 'Asia/Ho_Chi_Minh', fallbackOffsetMinutes: 420 },
  Italy: { iana: 'Europe/Rome', fallbackOffsetMinutes: 60 },
  Spain: { iana: 'Europe/Madrid', fallbackOffsetMinutes: 60 },
};

export function formatUtcOffsetLabel(offsetMinutes: number): string {
  if (offsetMinutes === 0) return 'UTC';
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMinutes);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return m === 0 ? `UTC${sign}${h}` : `UTC${sign}${h}:${String(m).padStart(2, '0')}`;
}

export function getCountryTimeZoneMinutes(
  now: Date = new Date(),
  country: string = 'Bangladesh',
): { totalMinutes: number; offsetMinutes: number; offsetLabel: string } {
  const spec = COUNTRY_TIMEZONES[country] ?? COUNTRY_TIMEZONES.Bangladesh;
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: spec.iana,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);
    const getNum = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? NaN);
    const year = getNum('year');
    const month = getNum('month');
    const day = getNum('day');
    let hour = getNum('hour');
    const minute = getNum('minute');
    if (Number.isFinite(year) && Number.isFinite(month) && Number.isFinite(day) && Number.isFinite(hour) && Number.isFinite(minute)) {
      if (hour === 24) hour = 0;
      const zonedUtcMs = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
      const baseUtcMs = Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate(),
        now.getUTCHours(),
        now.getUTCMinutes(),
        0,
        0,
      );
      const offsetMinutes = Math.round((zonedUtcMs - baseUtcMs) / 60000);
      return {
        totalMinutes: hour * 60 + minute,
        offsetMinutes,
        offsetLabel: formatUtcOffsetLabel(offsetMinutes),
      };
    }
  } catch {
    // Fall back to deterministic offset below if Intl timezone is unavailable
  }
  const utcMinutes = now.getUTCHours() * 60 + now.getUTCMinutes();
  return {
    totalMinutes: normalizeMinutes(utcMinutes + spec.fallbackOffsetMinutes),
    offsetMinutes: spec.fallbackOffsetMinutes,
    offsetLabel: formatUtcOffsetLabel(spec.fallbackOffsetMinutes),
  };
}

export function getCountryUtcOffsetLabel(country: string = 'Bangladesh', now: Date = new Date()): string {
  return getCountryTimeZoneMinutes(now, country).offsetLabel;
}

/** Sets real-world Time for the active World Country (default Bangladesh UTC+6) when Time Sync Clock is ON. */
export function getUtcDayCyclePhase(
  now: Date = new Date(),
  country: string = 'Bangladesh',
): {
  phase: DayCyclePhase;
  timeLabel: string;
  progress: number;
  minutes: number;
  utcOffsetLabel: string;
} {
  const zoned = getCountryTimeZoneMinutes(now, country);
  const resolved = getDayCycleForMinutes(zoned.totalMinutes);
  return {
    ...resolved,
    utcOffsetLabel: zoned.offsetLabel,
  };
}

/** Advances EWC (Easiest World Clock) minutes smoothly, wrapping cleanly around 24h (1440m). */
export function advanceEwcClockMinutes(currentMinutes: number, stepMinutes: number): number {
  return normalizeMinutes(currentMinutes + stepMinutes);
}

/** Resolves full World Clock state: ON -> Country real-time UTC offset (e.g. Bangladesh UTC+6), OFF -> EWC (Easiest World Clock). */
export function resolveWorldClockState(
  timeSyncClock: boolean,
  ewcMinutes: number,
  now: Date = new Date(),
  country: string = 'Bangladesh',
): DayCycleConfig {
  if (timeSyncClock) {
    const utc = getUtcDayCyclePhase(now, country);
    return {
      phase: utc.phase,
      syncRealTime: true,
      clockMode: 'utc',
      ewcMinutes: normalizeMinutes(ewcMinutes),
      timeLabel: utc.timeLabel,
      utcOffsetLabel: utc.utcOffsetLabel,
    };
  }
  const ewc = getDayCycleForMinutes(ewcMinutes);
  return {
    phase: ewc.phase,
    syncRealTime: false,
    clockMode: 'ewc',
    ewcMinutes: ewc.minutes,
    timeLabel: ewc.timeLabel,
    utcOffsetLabel: getCountryUtcOffsetLabel(country, now),
  };
}

export const OST_TRACKS: OstTrackInfo[] = [
  { id: 'title', title: 'Mahigo MyLife Title Theme', bpm: 122, mood: 'Bright Welcome Fanfare' },
  { id: 'plaza', title: 'Mahigo Plaza Breeze', bpm: 112, mood: 'Sunny Switch Promenade' },
  { id: 'skyline', title: 'Internationals Skyline', bpm: 118, mood: 'Groovy Rhodes & Bass' },
  { id: 'home', title: 'Cozy Home Lounge', bpm: 92, mood: 'Warm Afternoon Bossa' },
  { id: 'market', title: 'Night Market Lanterns', bpm: 106, mood: 'Dreamy Synth Pop' },
  { id: 'kfc_crispy', title: 'KFC Crispy Groove', bpm: 120, mood: 'Upbeat Diner Pop' },
  { id: 'muji_minimal', title: 'Muji Minimal Zen', bpm: 86, mood: 'Calm Wood Marimba' },
  { id: 'bigc_super', title: 'BigC Superstore Pop', bpm: 124, mood: 'Cheerful Market Synth' },
  { id: 'krungsri_lounge', title: 'Krungsri Golden Lounge', bpm: 98, mood: 'Classy Bank Bossa' },
  { id: 'cafe_amazon', title: 'Café Amazon Rain', bpm: 90, mood: 'Cozy Rainforest Café' },
  { id: 'shwapno_mart', title: 'Shwapno Market Jingle', bpm: 116, mood: 'Fresh Mart Melody' },
  { id: 'artisan_runway', title: 'Artisan Fashion Chic', bpm: 122, mood: 'Sleek Runway Groove' },
  { id: 'tilottoma_spa', title: 'Tilottoma Sanctuary', bpm: 84, mood: 'Serene Marble Bell' },
  { id: 'hospital_care', title: 'Healing Ward Serenity', bpm: 78, mood: 'Warm Rhodes & Chimes' },
  { id: 'mosque_peace', title: 'Baitul Noor Serenity', bpm: 74, mood: 'Peaceful Hijaz Arpeggio' },
  { id: 'mandir_devotion', title: 'Mandir Evening Bells', bpm: 88, mood: 'Santoor Pluck & Bells' },
  { id: 'shinto_shrine', title: 'Aozora Shrine Koto', bpm: 82, mood: 'Japanese Koto & Flute' },
  { id: 'church_hymn', title: 'Chapel Pipe Organ', bpm: 76, mood: 'Warm Organ & Celesta' },
  { id: 'bangabazar_folk', title: 'Bangabazar Festive Adda', bpm: 126, mood: 'Upbeat Bengali Bazaar' },
  { id: 'fuchka_street', title: 'Dhaka Fuchka Beat', bpm: 128, mood: 'Snappy Street Food Pop' },
  { id: 'chai_adda', title: 'Tong Dokan Sunset', bpm: 94, mood: 'Cozy Acoustic Tea Chill' },
  { id: 'book_library', title: 'Banglabazar Reading Room', bpm: 80, mood: 'Gentle Music Box Piano' },
  { id: 'mishti_fest', title: 'Mishti Ghar Celebration', bpm: 114, mood: 'Sweet Marimba & Chimes' },
  { id: 'bakery_waltz', title: 'Bakery Morning Waltz', bpm: 108, mood: 'Pastries & Warm Synth' },
  { id: 'cinema_premiere', title: 'Star Cineplex Premiere', bpm: 110, mood: 'Cinematic Orchestral Strings' },
  { id: 'mylife_tv_news', title: 'MyLife TV Live Broadcast', bpm: 124, mood: 'Crisp Newsroom Brass & Pulse' },
  { id: 'tech_hub_synth', title: 'Mahigo Tech Hub Synth', bpm: 118, mood: 'Bright Future Chiptune' },
  { id: 'music_cafe_jazz', title: 'Melody Café Acoustic Jazz', bpm: 96, mood: 'Warm Coffeehouse Rhodes' },
  { id: 'police_patrol', title: 'Metro Plaza Patrol Beat', bpm: 114, mood: 'Confident Civic Funk' },
  { id: 'school_days', title: 'Mahigo School Days', bpm: 112, mood: 'Bright Academy Bell & Marimba' },
  { id: 'photo_studio', title: 'Snap! Photo Studio Groove', bpm: 120, mood: 'Upbeat Camera Flash Pop' },
];

/**
 * Syncs background OST track to the current world Day/Night phase and Zone:
 * - Inside Home/Apartments: Cozy Home Lounge ('home')
 * - Inside every commercial store & landmark: unique dedicated OST for that building!
 * - Plaza at Night / Midnight: Night Market Lanterns ('market')
 * - Plaza at Day / Dawn / Sunrise / Sunset: Mahigo Plaza Breeze ('plaza')
 */
export const PLAYGROUND_CENTER = { x: 32, z: 52 } as const;

export const PLAYGROUND_WARP_POINT = {
  x: PLAYGROUND_CENTER.x,
  z: PLAYGROUND_CENTER.z - 10.5,
  yaw: Math.PI,
} as const;

export interface PlaygroundActivityDef {
  id: PlaygroundActivityId;
  label: string;
  stopLabel: string;
  x: number;
  z: number;
  radius: number;
}

export const PLAYGROUND_ACTIVITIES: PlaygroundActivityDef[] = [
  {
    id: 'swing',
    label: 'Ride the Swing',
    stopLabel: 'Hop Off Swing',
    x: PLAYGROUND_CENTER.x + 3.2,
    z: PLAYGROUND_CENTER.z + 3.8,
    radius: 2.9,
  },
  {
    id: 'slide',
    label: 'Slide Down Slide',
    stopLabel: 'Sliding Down...',
    x: PLAYGROUND_CENTER.x + 4.5,
    z: PLAYGROUND_CENTER.z - 1.2,
    radius: 3.1,
  },
  {
    id: 'seesaw',
    label: 'Ride Seesaw',
    stopLabel: 'Hop Off Seesaw',
    x: PLAYGROUND_CENTER.x - 1.2,
    z: PLAYGROUND_CENTER.z - 2.5,
    radius: 2.8,
  },
  {
    id: 'merry_go_round',
    label: 'Ride Merry-Go-Round',
    stopLabel: 'Hop Off Merry-Go-Round',
    x: PLAYGROUND_CENTER.x - 6,
    z: PLAYGROUND_CENTER.z + 2,
    radius: 3.2,
  },
  {
    id: 'sandbox',
    label: 'Build Sandcastle',
    stopLabel: 'Build Sandcastle',
    x: PLAYGROUND_CENTER.x - 6.5,
    z: PLAYGROUND_CENTER.z - 4.5,
    radius: 3.0,
  },
];

export function isHomeLikeZone(zone: WorldZone): boolean {
  return (
    zone === 'home' ||
    zone === 'home_maple' ||
    zone === 'home_bluebell' ||
    zone === 'home_rose' ||
    zone === 'apartment_2a' ||
    zone === 'apartment_1b'
  );
}

export function getSyncedTrackForPhase(phase: DayCyclePhase, zone: WorldZone): OstTrackId {
  switch (zone) {
    case 'home':
    case 'home_maple':
    case 'home_bluebell':
    case 'home_rose':
    case 'apartment_2a':
    case 'apartment_1b':
      return 'home';
    case 'kfc':
      return 'kfc_crispy';
    case 'muji':
      return 'muji_minimal';
    case 'bigc':
      return 'bigc_super';
    case 'krungsri':
      return 'krungsri_lounge';
    case 'cafe_amazon':
      return 'cafe_amazon';
    case 'shwapno':
      return 'shwapno_mart';
    case 'artisan':
      return 'artisan_runway';
    case 'tilottoma':
      return 'tilottoma_spa';
    case 'hospital':
      return 'hospital_care';
    case 'mosque':
      return 'mosque_peace';
    case 'mandir':
      return 'mandir_devotion';
    case 'shinto':
      return 'shinto_shrine';
    case 'church':
      return 'church_hymn';
    case 'bengali_store':
      return 'bangabazar_folk';
    case 'fuchkawala':
      return 'fuchka_street';
    case 'chai_stall':
      return 'chai_adda';
    case 'book_bazaar':
      return 'book_library';
    case 'mishti_ghar':
      return 'mishti_fest';
    case 'bakery':
      return 'bakery_waltz';
    case 'cinema':
      return 'cinema_premiere';
    case 'mylife_tv':
      return 'mylife_tv_news';
    case 'tech_hub':
      return 'tech_hub_synth';
    case 'music_cafe':
      return 'music_cafe_jazz';
    case 'police_station':
      return 'police_patrol';
    case 'school':
      return 'school_days';
    case 'photo_booth':
      return 'photo_studio';
    default:
      return phase === 'night' || phase === 'midnight' ? 'market' : 'plaza';
  }
}

export const BUILDINGS: BuildingDefinition[] = [
  {
    id: 'home',
    name: 'Mahigo Home',
    subtitle: 'Private Residence',
    zone: 'home',
    x: -18,
    z: -16,
    width: 11,
    depth: 9,
    height: 7.5,
    doorX: -18,
    doorZ: -11.2,
    facingYaw: 0,
    price: 0,
    isHomeLike: true,
    accentColor: '#f59e0b',
    description: 'Your personal 3D residence in Mahigo MyLife. Enter for full 3D living without UI clutter.',
  },
  {
    id: 'apartment_2a',
    name: 'NPC Apartments',
    subtitle: 'Capsule Hotel & Suite 2A',
    zone: 'apartment_2a',
    x: 18,
    z: -18,
    width: 12,
    depth: 10,
    height: 15,
    doorX: 18,
    doorZ: -12.7,
    facingYaw: 0,
    price: 180,
    isHomeLike: true,
    accentColor: '#38bdf8',
    description: 'NPC Apartments & Capsule Hotel tower. At night everyone sleeps inside the glowing capsules; at day everyone comes outside!',
  },
  {
    id: 'shwapno',
    name: 'Shwapno',
    subtitle: 'Food Mart',
    zone: 'shwapno',
    x: -22,
    z: 10,
    width: 12,
    depth: 9,
    height: 7,
    doorX: -15.7,
    doorZ: 10,
    facingYaw: Math.PI / 2,
    price: 320,
    isHomeLike: false,
    accentColor: '#dc2626',
    description: 'Fresh snacks, drinks, and international groceries. Own the store deed to earn plaza dividends!',
  },
  {
    id: 'artisan',
    name: 'Artisan',
    subtitle: 'Dress Shop',
    zone: 'artisan',
    x: 22,
    z: 10,
    width: 12,
    depth: 9,
    height: 7.5,
    doorX: 15.7,
    doorZ: 10,
    facingYaw: -Math.PI / 2,
    price: 420,
    isHomeLike: false,
    accentColor: '#16a34a',
    description: 'Tailored outfits, caps, and global fashion styles that customize your 3D Mii body rig.',
  },
  {
    id: 'tilottoma',
    name: 'Tilottoma (Toto)',
    subtitle: 'Sanitary Store',
    zone: 'tilottoma',
    x: 0,
    z: -28,
    width: 13,
    depth: 9,
    height: 7.5,
    doorX: 0,
    doorZ: -23.2,
    facingYaw: 0,
    price: 500,
    isHomeLike: false,
    accentColor: '#0284c7',
    description: 'Modern sanitary fixtures, marble sinks, and home luxury upgrades for your Apartments & Home.',
  },
  {
    id: 'kfc',
    name: 'KFC',
    subtitle: 'Fried Chicken Diner',
    zone: 'kfc',
    x: -14,
    z: 24,
    width: 11,
    depth: 9,
    height: 7.5,
    doorX: -14,
    doorZ: 19.0,
    facingYaw: Math.PI,
    price: 460,
    isHomeLike: false,
    accentColor: '#dc2626',
    description: 'Hot crispy buckets, zinger burgers, and upbeat diner vibes right in Mahigo Plaza!',
  },
  {
    id: 'muji',
    name: 'Muji',
    subtitle: 'Stationery Store',
    zone: 'muji',
    x: 14,
    z: 24,
    width: 11,
    depth: 9,
    height: 7.2,
    doorX: 14,
    doorZ: 19.0,
    facingYaw: Math.PI,
    price: 440,
    isHomeLike: false,
    accentColor: '#7f1d1d',
    description: 'Minimalist Japanese gel pens, kraft notebooks, desk organizers, and serene marimba music.',
  },
  {
    id: 'bigc',
    name: 'BigC',
    subtitle: 'Supercenter',
    zone: 'bigc',
    x: -29,
    z: -3,
    width: 11,
    depth: 10,
    height: 8.2,
    doorX: -23.5,
    doorZ: -3,
    facingYaw: Math.PI / 2,
    price: 620,
    isHomeLike: false,
    accentColor: '#15803d',
    description: 'Mega superstore stocked with Asian snacks, household goods, and cheerful shopping tunes!',
  },
  {
    id: 'krungsri',
    name: 'Krungsri',
    subtitle: 'Bank & Finance',
    zone: 'krungsri',
    x: 29,
    z: -3,
    width: 11,
    depth: 9,
    height: 9.0,
    doorX: 24.0,
    doorZ: -3,
    facingYaw: -Math.PI / 2,
    price: 780,
    isHomeLike: false,
    accentColor: '#eab308',
    description: 'Golden plaza bank for Azure Coin savings, international transfers, and smooth lounge jazz.',
  },
  {
    id: 'cafe_amazon',
    name: 'Café Amazon',
    subtitle: 'Roastery & Tea',
    zone: 'cafe_amazon',
    x: 0,
    z: 28,
    width: 10,
    depth: 8,
    height: 6.8,
    doorX: 0,
    doorZ: 23.5,
    facingYaw: Math.PI,
    price: 380,
    isHomeLike: false,
    accentColor: '#166534',
    description: 'Lush rainforest-themed café serving iced espressos, matcha lattes, and relaxing lo-fi beats.',
  },
  // ── North Avenue: Sacred & Heritage District (z = -56, facing South) ──
  {
    id: 'mosque',
    name: 'Baitul Noor Mosque',
    subtitle: 'Grand Dome & Minarets',
    zone: 'mosque',
    x: -42,
    z: -56,
    width: 14,
    depth: 12,
    height: 12,
    doorX: -42,
    doorZ: -49.6,
    facingYaw: 0,
    price: 0,
    isHomeLike: false,
    accentColor: '#10b981',
    description: 'Peaceful white marble mosque with emerald dome, golden crescent, and twin minarets.',
  },
  {
    id: 'mandir',
    name: 'Dhakeshwari Mandir',
    subtitle: 'Sacred Hindu Temple',
    zone: 'mandir',
    x: -14,
    z: -56,
    width: 13,
    depth: 11,
    height: 13,
    doorX: -14,
    doorZ: -50.1,
    facingYaw: 0,
    price: 0,
    isHomeLike: false,
    accentColor: '#ea580c',
    description: 'Warm saffron and terracotta temple featuring a tiered shikhara tower and festive kalash.',
  },
  {
    id: 'shinto',
    name: 'Aozora Shinto Temple',
    subtitle: 'Torii Shrine',
    zone: 'shinto',
    x: 14,
    z: -56,
    width: 13,
    depth: 11,
    height: 10.5,
    doorX: 14,
    doorZ: -50.1,
    facingYaw: 0,
    price: 0,
    isHomeLike: false,
    accentColor: '#dc2626',
    description: 'Serene Shinto shrine guarded by an iconic vermilion Torii gate and glowing stone lanterns.',
  },
  {
    id: 'church',
    name: "St. Mary's Church",
    subtitle: 'Community Chapel',
    zone: 'church',
    x: 42,
    z: -56,
    width: 13,
    depth: 12,
    height: 16,
    doorX: 42,
    doorZ: -49.6,
    facingYaw: 0,
    price: 0,
    isHomeLike: false,
    accentColor: '#2563eb',
    description: 'Classic cream stone chapel with tall steeple cross and vibrant stained-glass windows.',
  },
  // ── West Avenue: Civic & Street Shops (x = -56, facing East) ──
  {
    id: 'hospital',
    name: 'Mahigo Hospital',
    subtitle: '24/7 Medical Center',
    zone: 'hospital',
    x: -56,
    z: -24,
    width: 16,
    depth: 11,
    height: 14,
    doorX: -50.0,
    doorZ: -24,
    facingYaw: Math.PI / 2,
    price: 0,
    isHomeLike: false,
    accentColor: '#ef4444',
    description: 'Full-service community hospital with red-cross emergency entrance, pharmacy, and ambulance bay.',
  },
  {
    id: 'book_bazaar',
    name: 'Book Bazaar',
    subtitle: 'Banglabazar Reads',
    zone: 'book_bazaar',
    x: -56,
    z: 4,
    width: 11,
    depth: 9,
    height: 7.5,
    doorX: -51.0,
    doorZ: 4,
    facingYaw: Math.PI / 2,
    price: 290,
    isHomeLike: false,
    accentColor: '#0f766e',
    description: 'Cozy neighborhood bookshop packed with Bengali classics, manga, and travel journals.',
  },
  {
    id: 'mishti_ghar',
    name: 'Mishti Ghar',
    subtitle: 'Bengali Sweet Shop',
    zone: 'mishti_ghar',
    x: -56,
    z: 26,
    width: 11,
    depth: 9,
    height: 7.2,
    doorX: -51.0,
    doorZ: 26,
    facingYaw: Math.PI / 2,
    price: 340,
    isHomeLike: false,
    accentColor: '#f59e0b',
    description: 'Bright festival sweet shop famous for fresh Roshogolla, Mishti Doi, and Chomchom.',
  },
  // ── South Avenue: Biggest Bengali Street Store & Street Food (z = 54, facing North) ──
  {
    id: 'bengali_store',
    name: 'Bangabazar Street Store',
    subtitle: 'Biggest Bengali Market',
    zone: 'bengali_store',
    x: -36,
    z: 54,
    width: 22,
    depth: 10,
    height: 8.2,
    doorX: -36,
    doorZ: 48.5,
    facingYaw: Math.PI,
    price: 850,
    isHomeLike: false,
    accentColor: '#e11d48',
    description: 'The biggest colorful Bengali street bazaar in Mahigo MyLife — sarees, panjabis, spices, toys, and brassware!',
  },
  {
    id: 'fuchkawala',
    name: 'Fuchkawala Cart',
    subtitle: 'Dhaka Street Fuchka',
    zone: 'fuchkawala',
    x: -10,
    z: 50,
    width: 6,
    depth: 4.5,
    height: 4.5,
    doorX: -10,
    doorZ: 47.3,
    facingYaw: Math.PI,
    price: 160,
    isHomeLike: false,
    accentColor: '#ea580c',
    description: 'Beloved roadside fuchka & chotpoti cart with tangy tamarind tok, crispy shells, and glowing umbrella canopy!',
  },
  {
    id: 'chai_stall',
    name: 'Chai Stall',
    subtitle: 'Roadside Tong Dokan',
    zone: 'chai_stall',
    x: 2,
    z: 50,
    width: 6,
    depth: 4.5,
    height: 4.2,
    doorX: 2,
    doorZ: 47.3,
    facingYaw: Math.PI,
    price: 140,
    isHomeLike: false,
    accentColor: '#92400e',
    description: 'Warm neighborhood tea stall serving malai cha, singara, and evening street adda vibes.',
  },
  // ── East Avenue: New Residential Homes & Playground Bakery (x = 56, facing West) ──
  {
    id: 'home_maple',
    name: 'Maple Cottage',
    subtitle: 'Family Home 12',
    zone: 'home_maple',
    x: 56,
    z: -26,
    width: 11,
    depth: 9,
    height: 7.2,
    doorX: 51.0,
    doorZ: -26,
    facingYaw: -Math.PI / 2,
    price: 220,
    isHomeLike: true,
    accentColor: '#f97316',
    description: 'Warm timber-trimmed residential cottage along East Avenue with cozy bedroom & sofa.',
  },
  {
    id: 'home_bluebell',
    name: 'Bluebell Villa',
    subtitle: 'Family Home 14',
    zone: 'home_bluebell',
    x: 56,
    z: -2,
    width: 11,
    depth: 9,
    height: 8.8,
    doorX: 51.0,
    doorZ: -2,
    facingYaw: -Math.PI / 2,
    price: 260,
    isHomeLike: true,
    accentColor: '#0284c7',
    description: 'Airy azure two-story villa facing Mahigo Ring Road — quiet living with zero HUD clutter.',
  },
  {
    id: 'home_rose',
    name: 'Rose Terrace',
    subtitle: 'Family Home 16',
    zone: 'home_rose',
    x: 56,
    z: 22,
    width: 11,
    depth: 9,
    height: 8.0,
    doorX: 51.0,
    doorZ: 22,
    facingYaw: -Math.PI / 2,
    price: 240,
    isHomeLike: true,
    accentColor: '#f43f5e',
    description: 'Pastel terracotta townhome steps away from the Kids Playground and Bakery.',
  },
  {
    id: 'bakery',
    name: 'Community Bakery',
    subtitle: 'Playground Bakeshop',
    zone: 'bakery',
    x: 60,
    z: 46,
    width: 10,
    depth: 8,
    height: 6.8,
    doorX: 55.5,
    doorZ: 46,
    facingYaw: -Math.PI / 2,
    price: 310,
    isHomeLike: false,
    accentColor: '#d97706',
    description: 'Fresh croissants, cupcakes, and milk buns right beside the Kids Playground!',
  },
  {
    id: 'cinema',
    name: 'Star Cineplex Cinema Hall',
    subtitle: 'YouTube & Premiere Theater',
    zone: 'cinema',
    x: 29,
    z: 26,
    width: 12,
    depth: 9.5,
    height: 8.5,
    doorX: 29,
    doorZ: 31.05,
    facingYaw: 0,
    price: 360,
    isHomeLike: false,
    accentColor: '#e11d48',
    description: 'Premier Cinema Hall to watch YouTube videos on the giant screen with fresh popcorn, chicken pop, and chilled Fanta!',
  },
  {
    id: 'mylife_tv',
    name: 'MyLife TV Studio',
    subtitle: '24/7 News & Ads Broadcast HQ',
    zone: 'mylife_tv',
    x: 56,
    z: -42,
    width: 13,
    depth: 10,
    height: 11.5,
    doorX: 56,
    doorZ: -36.7,
    facingYaw: 0,
    price: 550,
    isHomeLike: false,
    accentColor: '#ef4444',
    description: 'The live broadcast headquarters of MyLife TV! Step inside the newsroom to watch daily ads, breaking news, and the game changelog.',
  },
  {
    id: 'tech_hub',
    name: 'Mahigo Tech Hub',
    subtitle: 'Gadgets, Cameras & Gear',
    zone: 'tech_hub',
    x: 15,
    z: 52,
    width: 12,
    depth: 9,
    height: 8.5,
    doorX: 15,
    doorZ: 47.2,
    facingYaw: Math.PI,
    price: 480,
    isHomeLike: false,
    accentColor: '#06b6d4',
    description: 'Bright flagship electronics store stocked with Mii cameras, wireless studio gear, and futuristic accessories.',
  },
  {
    id: 'music_cafe',
    name: 'Melody Music Café',
    subtitle: 'Acoustic Lounge & Vinyl Bar',
    zone: 'music_cafe',
    x: 28,
    z: -55,
    width: 11,
    depth: 9,
    height: 7.5,
    doorX: 28,
    doorZ: -50.2,
    facingYaw: 0,
    price: 360,
    isHomeLike: false,
    accentColor: '#8b5cf6',
    description: 'Cozy live music café crowned by a giant spinning vinyl record! Enjoy warm jazz, matcha, and acoustic guitars.',
  },
  {
    id: 'police_station',
    name: 'Metro Police Station',
    subtitle: '24/7 Plaza Safety HQ',
    zone: 'police_station',
    x: -60,
    z: -42,
    width: 12,
    depth: 10,
    height: 8.0,
    doorX: -53.7,
    doorZ: -42,
    facingYaw: Math.PI / 2,
    price: 500,
    isHomeLike: false,
    accentColor: '#1d4ed8',
    description: 'Friendly 24/7 civic safety headquarters watching over Mahigo Plaza with rotating blue-and-red rooftop beacons.',
  },
  {
    id: 'school',
    name: 'Mahigo Academy',
    subtitle: 'School & Learning Hall',
    zone: 'school',
    x: -58,
    z: 56,
    width: 13,
    depth: 10,
    height: 8.4,
    doorX: -58,
    doorZ: 50.7,
    facingYaw: Math.PI,
    price: 420,
    isHomeLike: false,
    accentColor: '#b91c1c',
    description: 'Neighborhood school with a classic bell tower, green chalkboard, student desks, and Ms. Nusrat teaching daily classes.',
  },
  {
    id: 'photo_booth',
    name: 'Mahigo Photo Booth',
    subtitle: 'Portrait Studio & PNG Cam',
    zone: 'photo_booth',
    x: 58,
    z: -56,
    width: 12,
    depth: 10,
    height: 7.8,
    doorX: 52.7,
    doorZ: -56,
    facingYaw: -Math.PI / 2,
    price: 380,
    isHomeLike: false,
    accentColor: '#db2777',
    description: 'Bright cyclorama camera studio with tripod DSLRs and softbox lights! Pick a pose, expression, and backdrop color to snap & save PNG portraits.',
  },
];

export const SHOP_ITEMS: ShopItem[] = [
  // Shwapno (Food Mart)
  {
    id: 'shwapno-mango-lassi',
    buildingId: 'shwapno',
    name: 'Dhaka Mango Lassi',
    price: 15,
    category: 'food',
    description: 'Sweet chilled mango yogurt drink that boosts your smile!',
    carriedItemId: 'mango_lassi',
  },
  {
    id: 'shwapno-biryani-box',
    buildingId: 'shwapno',
    name: 'Kacchi Bento Box',
    price: 30,
    category: 'food',
    description: 'Aromatic festive meal packed fresh at Shwapno Food Mart.',
    carriedItemId: 'biryani_box',
  },
  {
    id: 'shwapno-matcha-mochi',
    buildingId: 'shwapno',
    name: 'Tokyo Matcha Mochi',
    price: 25,
    category: 'food',
    description: 'Soft international dessert from the Mahigo World Aisle.',
    carriedItemId: 'matcha_mochi',
  },
  // Artisan (Dress Shop)
  {
    id: 'artisan-azure-blazer',
    buildingId: 'artisan',
    name: 'Mahigo Azure Blazer & Tie',
    price: 60,
    category: 'outfit',
    description: 'Signature Mahigo Internationals sky-azure jacket & slate trousers with necktie.',
    shirtColor: '#0284c7',
    pantsColor: '#1e293b',
    outfitStyle: 'blazer',
  },
  {
    id: 'artisan-sakura-hoodie',
    buildingId: 'artisan',
    name: 'Sakura Street Hoodie',
    price: 75,
    category: 'outfit',
    description: 'Vibrant rose-coral pullover hoodie with kangaroo pouch & charcoal joggers.',
    shirtColor: '#f43f5e',
    pantsColor: '#27272a',
    accessoryId: 'headphones',
    outfitStyle: 'hoodie',
  },
  {
    id: 'artisan-pleated-skirt',
    buildingId: 'artisan',
    name: 'Shirt & Pleated Skirt',
    price: 65,
    category: 'outfit',
    description: 'Classic school uniform shirt and elegant flared pleated skirt.',
    shirtColor: '#0284c7',
    pantsColor: '#1e293b',
    outfitStyle: 'shirt_skirt',
  },
  {
    id: 'artisan-nordic-sweater',
    buildingId: 'artisan',
    name: 'Cozy Knitted Sweater',
    price: 70,
    category: 'outfit',
    description: 'Warm ribbed rollneck sweater with thick knit hems for winter walks.',
    shirtColor: '#d97706',
    pantsColor: '#334155',
    outfitStyle: 'sweater',
  },
  {
    id: 'artisan-summer-top',
    buildingId: 'artisan',
    name: 'Sunshine Crop Top',
    price: 50,
    category: 'outfit',
    description: 'Breezy summer crop top with exposed midriff and denim shorts.',
    shirtColor: '#f43f5e',
    pantsColor: '#0284c7',
    outfitStyle: 'crop_top',
  },
  {
    id: 'artisan-royal-panjabi',
    buildingId: 'artisan',
    name: 'Emerald Royal Tunic',
    price: 95,
    category: 'outfit',
    description: 'Tailored emerald heritage tunic with golden crown accent and long drape.',
    shirtColor: '#059669',
    pantsColor: '#f8fafc',
    accessoryId: 'crown',
    outfitStyle: 'panjabi',
  },
  {
    id: 'artisan-explorer-cap',
    buildingId: 'artisan',
    name: 'World Explorer Cap',
    price: 45,
    category: 'outfit',
    description: 'Sporty cobalt cap & backpack combo for plaza adventures.',
    shirtColor: '#2563eb',
    pantsColor: '#334155',
    accessoryId: 'cap',
  },
  // Tilottoma (Toto) (Sanitary Store)
  {
    id: 'tilottoma-toto-washlet',
    buildingId: 'tilottoma',
    name: 'Toto Smart Washlet',
    price: 120,
    category: 'sanitary',
    description: 'Flagship Japanese-engineered ceramic suite for Mahigo Homes.',
  },
  {
    id: 'tilottoma-marble-vanity',
    buildingId: 'tilottoma',
    name: 'Carrara Marble Basin',
    price: 90,
    category: 'sanitary',
    description: 'Sculpted porcelain sink and brushed chrome mixer faucet.',
  },
  {
    id: 'tilottoma-rain-shower',
    buildingId: 'tilottoma',
    name: 'Rainforest Spa Head',
    price: 70,
    category: 'sanitary',
    description: 'High-pressure chrome waterfall fixture from Tilottoma.',
  },
  // KFC (Fried Chicken Diner)
  {
    id: 'kfc-crispy-bucket',
    buildingId: 'kfc',
    name: 'Original Crispy Bucket',
    price: 28,
    category: 'food',
    description: 'Signature 11-herb golden chicken bucket shared with friends in the plaza!',
    carriedItemId: 'kfc_bucket',
  },
  {
    id: 'kfc-zinger-combo',
    buildingId: 'kfc',
    name: 'Zinger Burger Meal',
    price: 22,
    category: 'food',
    description: 'Crunchy spicy fillet burger with seasoned fries and chilled soda.',
    carriedItemId: 'kfc_bucket',
  },
  {
    id: 'kfc-egg-tart',
    buildingId: 'kfc',
    name: 'Warm Egg Tart Box',
    price: 16,
    category: 'food',
    description: 'Flaky pastry custard tarts baked fresh inside KFC.',
    carriedItemId: 'croissant_plate',
  },
  // Muji (Stationery Store)
  {
    id: 'muji-gel-pens',
    buildingId: 'muji',
    name: 'Smooth Gel Pen Set (10)',
    price: 18,
    category: 'stationery',
    description: 'Iconic minimalist 0.5mm gel ink pens in crisp Muji colors.',
    carriedItemId: 'notebook_pen',
  },
  {
    id: 'muji-kraft-notebook',
    buildingId: 'muji',
    name: 'Recycled Kraft Notebook',
    price: 14,
    category: 'stationery',
    description: 'Simple grid-lined journal crafted for sketches and daily logs.',
    carriedItemId: 'notebook_pen',
  },
  {
    id: 'muji-acrylic-desk',
    buildingId: 'muji',
    name: 'Clear Desk Organizer',
    price: 36,
    category: 'stationery',
    description: 'Clean modular storage drawers for your Mahigo Home desk.',
  },
  // BigC (Supercenter)
  {
    id: 'bigc-snack-pack',
    buildingId: 'bigc',
    name: 'Bangkok Crispy Seaweed',
    price: 12,
    category: 'grocery',
    description: 'BigC aisle favorite crunchy roasted seaweed multipack.',
    carriedItemId: 'fruit_basket',
  },
  {
    id: 'bigc-jasmine-rice',
    buildingId: 'bigc',
    name: 'Premium Jasmine Rice 5kg',
    price: 42,
    category: 'grocery',
    description: 'Fragrant pantry staple from the BigC Supercenter.',
  },
  {
    id: 'bigc-fruit-basket',
    buildingId: 'bigc',
    name: 'Tropical Fruit Basket',
    price: 32,
    category: 'grocery',
    description: 'Ripe mango, lychee, and rambutan assortment fresh daily.',
    carriedItemId: 'fruit_basket',
  },
  // Krungsri (Bank & Finance)
  {
    id: 'krungsri-gold-card',
    buildingId: 'krungsri',
    name: 'Krungsri Gold Card & Bullion',
    price: 55,
    category: 'banking',
    description: 'Collector golden bullion bar & plaza membership card with VIP access.',
    carriedItemId: 'gold_bar',
  },
  {
    id: 'krungsri-savings-bond',
    buildingId: 'krungsri',
    name: 'Mahigo Savings Bond',
    price: 100,
    category: 'banking',
    description: 'Official Krungsri International Plaza commemorative bond certificate.',
    carriedItemId: 'gold_bar',
  },
  // Café Amazon
  {
    id: 'amazon-iced-espresso',
    buildingId: 'cafe_amazon',
    name: 'Amazon Iced Espresso',
    price: 15,
    category: 'cafe',
    description: 'Bold Thai-style iced coffee roasted fresh under the rainforest canopy.',
    carriedItemId: 'iced_matcha',
  },
  {
    id: 'amazon-green-tea',
    buildingId: 'cafe_amazon',
    name: 'Iced Matcha Green Tea',
    price: 18,
    category: 'cafe',
    description: 'Creamy emerald iced tea that keeps you cool while exploring!',
    carriedItemId: 'iced_matcha',
  },
  // Hospital
  {
    id: 'hospital-first-aid',
    buildingId: 'hospital',
    name: 'First Aid Kit',
    price: 20,
    category: 'medical',
    description: 'Bandages and care essentials from Mahigo Hospital pharmacy.',
    carriedItemId: 'first_aid',
  },
  {
    id: 'hospital-vitamin-drink',
    buildingId: 'hospital',
    name: 'Energy Vitamin Tonic',
    price: 12,
    category: 'medical',
    description: 'Refreshing electrolyte boost recommended by Dr. Farah.',
    carriedItemId: 'iced_matcha',
  },
  // Sacred & Heritage Keepsakes
  {
    id: 'mosque-attar',
    buildingId: 'mosque',
    name: 'Jasmine Attar Perfume',
    price: 18,
    category: 'heritage',
    description: 'Sweet floral traditional scent from Baitul Noor Mosque courtyard.',
    carriedItemId: 'attar_bottle',
  },
  {
    id: 'mandir-prasad',
    buildingId: 'mandir',
    name: 'Temple Prasad Box',
    price: 10,
    category: 'heritage',
    description: 'Warm saffron laddoo blessing from Dhakeshwari Mandir.',
    carriedItemId: 'matcha_mochi',
  },
  {
    id: 'shinto-omamori',
    buildingId: 'shinto',
    name: 'Aozora Lucky Omamori',
    price: 15,
    category: 'heritage',
    description: 'Blue silk good-luck charm from Aozora Shinto Temple.',
  },
  {
    id: 'church-candle',
    buildingId: 'church',
    name: 'Beeswax Prayer Candle',
    price: 12,
    category: 'heritage',
    description: 'Hand-dipped honey-scented candle from St. Mary’s Church.',
    carriedItemId: 'lantern',
  },
  // Biggest Bengali Street Store
  {
    id: 'bangabazar-jamdani',
    buildingId: 'bengali_store',
    name: 'Dhakai Jamdani Scarf',
    price: 55,
    category: 'outfit',
    description: 'Handwoven heritage scarf & festive attire from Bangabazar.',
    shirtColor: '#e11d48',
    pantsColor: '#f8fafc',
    outfitStyle: 'panjabi',
  },
  {
    id: 'bangabazar-spice-pack',
    buildingId: 'bengali_store',
    name: 'Bengali Masala Box',
    price: 22,
    category: 'grocery',
    description: 'Aromatic turmeric, cardamom, and panch phoron spice tin.',
  },
  {
    id: 'bangabazar-rickshaw-toy',
    buildingId: 'bengali_store',
    name: 'Mini Painted Rickshaw',
    price: 38,
    category: 'heritage',
    description: 'Colorful handcrafted Dhaka street souvenir from the biggest bazaar!',
  },
  // Fuchkawala Street Cart
  {
    id: 'fuchka-classic',
    buildingId: 'fuchkawala',
    name: 'Spicy Dhaka Fuchka Plate',
    price: 10,
    category: 'street_food',
    description: 'Crispy shells stuffed with chickpeas, chili, egg & tangy tamarind tok!',
    carriedItemId: 'fuchka_plate',
  },
  {
    id: 'fuchka-chotpoti',
    buildingId: 'fuchkawala',
    name: 'Hot Chotpoti Bowl',
    price: 14,
    category: 'street_food',
    description: 'Steaming street-style spiced yellow peas topped with crushed fuchka.',
    carriedItemId: 'fuchka_plate',
  },
  // Chai Stall
  {
    id: 'chai-malai',
    buildingId: 'chai_stall',
    name: 'Malai Cha Cup',
    price: 8,
    category: 'street_food',
    description: 'Creamy spiced milk tea served hot at the roadside Tong Dokan.',
    carriedItemId: 'iced_matcha',
  },
  {
    id: 'chai-singara',
    buildingId: 'chai_stall',
    name: 'Crispy Singara Trio',
    price: 10,
    category: 'street_food',
    description: 'Flaky golden potato triangles straight from the wok.',
    carriedItemId: 'croissant_plate',
  },
  // Book Bazaar
  {
    id: 'book-sonarbanga',
    buildingId: 'book_bazaar',
    name: 'Stories of SonarBangla',
    price: 24,
    category: 'books',
    description: 'Illustrated collection of classic Bengali folklore & adventures.',
    carriedItemId: 'notebook_pen',
  },
  // Mishti Ghar
  {
    id: 'mishti-roshogolla',
    buildingId: 'mishti_ghar',
    name: 'Warm Roshogolla Tin',
    price: 16,
    category: 'food',
    description: 'Soft syrupy cottage cheese sweets beloved across Bengal.',
    carriedItemId: 'matcha_mochi',
  },
  {
    id: 'mishti-doi',
    buildingId: 'mishti_ghar',
    name: 'Bogra Mishti Doi',
    price: 18,
    category: 'food',
    description: 'Rich caramelized sweet yogurt set in a clay pot.',
    carriedItemId: 'matcha_mochi',
  },
  // Bakery
  {
    id: 'bakery-croissant',
    buildingId: 'bakery',
    name: 'Golden Butter Croissant',
    price: 14,
    category: 'food',
    description: 'Fresh flaky French croissant hot from the bakery ovens!',
    carriedItemId: 'croissant_plate',
  },
  {
    id: 'bakery-cupcake',
    buildingId: 'bakery',
    name: 'Rainbow Playground Cupcake',
    price: 12,
    category: 'food',
    description: 'Fluffy vanilla cupcake topped with sky-blue sprinkles!',
    carriedItemId: 'croissant_plate',
  },
  // Star Cineplex Cinema Hall Concessions
  {
    id: 'cinema-popcorn-combo',
    buildingId: 'cinema',
    name: 'Jumbo Butter Popcorn',
    price: 22,
    category: 'food',
    description: 'Fresh hot Star Cineplex popcorn tub loaded with golden melted butter!',
    carriedItemId: 'popcorn_cup',
  },
  {
    id: 'cinema-chicken-pop',
    buildingId: 'cinema',
    name: 'Crispy Chicken Pop Cup',
    price: 26,
    category: 'food',
    description: 'Crunchy bite-sized spiced chicken pops straight from the cinema fryer!',
    carriedItemId: 'chicken_pop',
  },
  {
    id: 'cinema-fanta-orange',
    buildingId: 'cinema',
    name: 'Chilled Fanta Orange',
    price: 14,
    category: 'food',
    description: 'Ice-cold sparkling orange Fanta soda with foam & striped straw!',
    carriedItemId: 'fanta_soda',
  },
  {
    id: 'cinema-vip-ticket',
    buildingId: 'cinema',
    name: 'Star Cineplex VIP Golden Pass',
    price: 35,
    category: 'entertainment',
    description: 'VIP Gold screening pass for the best velvet recliner seats in the Cinema Hall.',
    carriedItemId: 'gold_bar',
  },
  // MyLife TV Studio
  {
    id: 'tv-studio-press-cam',
    buildingId: 'mylife_tv',
    name: 'MyLife TV Broadcast Camera',
    price: 42,
    category: 'entertainment',
    description: 'Compact press camera used by MyLife TV street reporters across Mahigo Plaza.',
    carriedItemId: 'camera',
  },
  {
    id: 'tv-studio-vip-pass',
    buildingId: 'mylife_tv',
    name: 'On-Air Producer Badge',
    price: 28,
    category: 'heritage',
    description: 'Golden studio pass granting front-row access to every live Breaking News desk.',
    carriedItemId: 'gold_bar',
  },
  // Mahigo Tech Hub
  {
    id: 'tech-hub-camera',
    buildingId: 'tech_hub',
    name: 'Mirrorless Street Camera',
    price: 48,
    category: 'entertainment',
    description: 'Ultra-crisp Mii snapshot camera with instant sunset color grading.',
    carriedItemId: 'camera',
  },
  {
    id: 'tech-hub-lantern',
    buildingId: 'tech_hub',
    name: 'Smart Solar Glow Lantern',
    price: 24,
    category: 'stationery',
    description: 'USB-charged plaza lantern tuned for bright evening strolls.',
    carriedItemId: 'lantern',
  },
  // Melody Music Café
  {
    id: 'music-cafe-guitar',
    buildingId: 'music_cafe',
    name: 'Acoustic Café Guitar',
    price: 45,
    category: 'entertainment',
    description: 'Warm spruce acoustic guitar ready for open-mic evenings under the lights.',
    carriedItemId: 'guitar',
  },
  {
    id: 'music-cafe-matcha',
    buildingId: 'music_cafe',
    name: 'Vinyl Lounge Iced Matcha',
    price: 16,
    category: 'food',
    description: 'Silky iced matcha whisked fresh during live jazz sets at Melody Café.',
    carriedItemId: 'iced_matcha',
  },
  // Metro Police Station
  {
    id: 'police-first-aid',
    buildingId: 'police_station',
    name: 'Civic Safety First Aid Kit',
    price: 18,
    category: 'medical',
    description: 'Handy neighborhood care kit stocked by the friendly Metro Police team.',
    carriedItemId: 'first_aid',
  },
  {
    id: 'police-lantern',
    buildingId: 'police_station',
    name: 'Night Patrol Flashlight',
    price: 22,
    category: 'stationery',
    description: 'Bright safety beam for evening walks around the ring road and park.',
    carriedItemId: 'lantern',
  },
  // Mahigo Academy (School)
  {
    id: 'school-notebook-set',
    buildingId: 'school',
    name: 'Academy Study Notebook Set',
    price: 15,
    category: 'stationery',
    description: 'Crisp lined notebooks and smooth gel pens for daily lessons at Mahigo Academy.',
    carriedItemId: 'notebook_pen',
  },
  {
    id: 'school-campus-lassi',
    buildingId: 'school',
    name: 'School Canteen Mango Lassi',
    price: 12,
    category: 'food',
    description: 'Chilled sweet mango lassi served during recess at the school canteen.',
    carriedItemId: 'mango_lassi',
  },
  {
    id: 'school-reading-guide',
    buildingId: 'school',
    name: 'Plaza History Reader',
    price: 20,
    category: 'stationery',
    description: 'Illustrated handbook celebrating SAARC, ASEAN, and Mahigo Plaza landmarks.',
    carriedItemId: 'notebook_pen',
  },
  // Mahigo Photo Booth
  {
    id: 'photo-booth-camera',
    buildingId: 'photo_booth',
    name: 'Studio Snapshot Camera',
    price: 42,
    category: 'entertainment',
    description: 'Compact studio camera tuned for portraits, smiles, and instant plaza snapshots.',
    carriedItemId: 'camera',
  },
  {
    id: 'photo-booth-album',
    buildingId: 'photo_booth',
    name: 'Instant Photo Album',
    price: 18,
    category: 'stationery',
    description: 'Glossy keepsake album designed to collect all your favorite Photo Booth PNG shots.',
    carriedItemId: 'notebook_pen',
  },
];

export const CARRIED_ITEMS: CarriedItemDef[] = [
  {
    id: 'bubble_tea',
    name: 'Blue Bubble Tea',
    actionLabel: 'Sip Tea',
    icon: '🧋',
    description: 'Signature Mahigo blue boba! Boosts Hydration & Mood.',
    expressionIndex: 22,
    sfxKind: 'sip',
    hydrationDelta: 28,
    moodDelta: 18,
    energyDelta: 10,
    color: '#0ea5e9',
    starter: true,
  },
  {
    id: 'lantern',
    name: 'Night Lantern',
    actionLabel: 'Toggle Glow',
    icon: '🏮',
    description: 'Warm glowing lantern that lights your way at night.',
    expressionIndex: 35,
    sfxKind: 'toggle',
    moodDelta: 12,
    color: '#f59e0b',
    starter: true,
  },
  {
    id: 'umbrella',
    name: 'Mahigo Umbrella',
    actionLabel: 'Open / Twirl',
    icon: '☂️',
    description: 'Royal azure umbrella. Twirl it for a cheerful strut!',
    expressionIndex: 31,
    sfxKind: 'toggle',
    moodDelta: 10,
    energyDelta: 4,
    color: '#0284c7',
    starter: true,
  },
  {
    id: 'camera',
    name: 'Selfie Camera',
    actionLabel: 'Snap Photo',
    icon: '📷',
    description: 'Take a flash snapshot in Mahigo Plaza!',
    expressionIndex: 16,
    sfxKind: 'shutter',
    moodDelta: 16,
    color: '#334155',
    starter: true,
  },
  {
    id: 'football',
    name: 'Plaza Football',
    actionLabel: 'Bounce Kick',
    icon: '⚽',
    description: 'Give it a lively bounce and cheer with a Laugh!',
    expressionIndex: 30,
    sfxKind: 'bounce',
    moodDelta: 20,
    energyDelta: -6,
    hydrationDelta: -5,
    color: '#f8fafc',
    starter: true,
  },
  {
    id: 'guitar',
    name: 'Acoustic Guitar',
    actionLabel: 'Strum Chord',
    icon: '🎸',
    description: 'Play a sunny chord across the plaza!',
    expressionIndex: 11,
    sfxKind: 'strum',
    moodDelta: 24,
    energyDelta: -3,
    color: '#d97706',
    starter: true,
  },
  {
    id: 'mango_lassi',
    name: 'Mango Lassi',
    actionLabel: 'Drink Lassi',
    icon: '🥭',
    description: 'Chilled Shwapno Mango Lassi. Huge Hydration & Energy boost!',
    expressionIndex: 19,
    sfxKind: 'sip',
    hydrationDelta: 40,
    energyDelta: 20,
    moodDelta: 18,
    shopItemId: 'shwapno-mango-lassi',
    color: '#facc15',
    starter: false,
  },
  {
    id: 'biryani_box',
    name: 'Kacchi Bento',
    actionLabel: 'Eat Meal',
    icon: '🍱',
    description: 'Hearty Shwapno bento box. Restores Energy & Mood!',
    expressionIndex: 7,
    sfxKind: 'eat',
    energyDelta: 45,
    moodDelta: 22,
    hydrationDelta: -4,
    shopItemId: 'shwapno-biryani-box',
    color: '#ea580c',
    starter: false,
  },
  {
    id: 'matcha_mochi',
    name: 'Matcha Mochi',
    actionLabel: 'Eat Mochi',
    icon: '🍡',
    description: 'Sweet Tokyo dessert from Shwapno. Instant Mood lift!',
    expressionIndex: 19,
    sfxKind: 'eat',
    moodDelta: 35,
    energyDelta: 20,
    color: '#4ade80',
    starter: false,
  },
  {
    id: 'kfc_bucket',
    name: 'KFC Crispy Bucket',
    actionLabel: 'Eat Chicken',
    icon: '🍗',
    description: 'Golden crispy 11-herb fried chicken! Huge energy & mood boost.',
    expressionIndex: 7,
    sfxKind: 'eat',
    energyDelta: 45,
    moodDelta: 25,
    hydrationDelta: -5,
    shopItemId: 'kfc-crispy-bucket',
    color: '#ef4444',
    starter: false,
  },
  {
    id: 'fruit_basket',
    name: 'Tropical Fruit Basket',
    actionLabel: 'Eat Fresh Fruit',
    icon: '🥭',
    description: 'Juicy mangoes and lychees fresh from BigC Supercenter!',
    expressionIndex: 1,
    sfxKind: 'eat',
    energyDelta: 30,
    moodDelta: 20,
    hydrationDelta: 35,
    shopItemId: 'bigc-fruit-basket',
    color: '#facc15',
    starter: false,
  },
  {
    id: 'gold_bar',
    name: 'Krungsri Gold Bullion',
    actionLabel: 'Inspect Gold',
    icon: '🪙',
    description: 'Pure 999.9 gold bullion bar from Krungsri Bank. Sparkles with wealth!',
    expressionIndex: 24,
    sfxKind: 'toggle',
    moodDelta: 30,
    shopItemId: 'krungsri-gold-card',
    color: '#fbbf24',
    starter: false,
  },
  {
    id: 'notebook_pen',
    name: 'Muji Kraft Journal',
    actionLabel: 'Write Notes',
    icon: '📓',
    description: 'Recycled kraft sketchbook and smooth gel pen from Muji.',
    expressionIndex: 21,
    sfxKind: 'shutter',
    moodDelta: 18,
    shopItemId: 'muji-kraft-notebook',
    color: '#a8a29e',
    starter: false,
  },
  {
    id: 'iced_matcha',
    name: 'Café Amazon Matcha',
    actionLabel: 'Sip Matcha',
    icon: '🍵',
    description: 'Chilled iced matcha latte roasted fresh under rainforest palms.',
    expressionIndex: 22,
    sfxKind: 'sip',
    hydrationDelta: 40,
    energyDelta: 25,
    moodDelta: 20,
    shopItemId: 'amazon-green-tea',
    color: '#22c55e',
    starter: false,
  },
  {
    id: 'fuchka_plate',
    name: 'Dhaka Fuchka Plate',
    actionLabel: 'Eat Fuchka',
    icon: '🥟',
    description: 'Crispy puchka shells with spicy potato and tangy tamarind tok!',
    expressionIndex: 7,
    sfxKind: 'eat',
    energyDelta: 35,
    moodDelta: 28,
    shopItemId: 'fuchka-classic',
    color: '#15803d',
    starter: false,
  },
  {
    id: 'popcorn_cup',
    name: 'Cinema Butter Popcorn',
    actionLabel: 'Crunch Popcorn',
    icon: '🍿',
    description: 'Jumbo tub of movie-theater buttery popcorn from Star Cineplex!',
    expressionIndex: 7,
    sfxKind: 'eat',
    energyDelta: 30,
    moodDelta: 26,
    hydrationDelta: 5,
    shopItemId: 'cinema-popcorn-combo',
    color: '#e11d48',
    starter: false,
  },
  {
    id: 'chicken_pop',
    name: 'Crispy Chicken Pop',
    actionLabel: 'Eat Chicken Pop',
    icon: '🍗',
    description: 'Crunchy golden cinema chicken pops served hot in a snack cup!',
    expressionIndex: 7,
    sfxKind: 'eat',
    energyDelta: 36,
    moodDelta: 28,
    hydrationDelta: -3,
    shopItemId: 'cinema-chicken-pop',
    color: '#f59e0b',
    starter: false,
  },
  {
    id: 'fanta_soda',
    name: 'Chilled Fanta Orange',
    actionLabel: 'Sip Fanta',
    icon: '🥤',
    description: 'Sparkling orange Fanta soda from the Star Cineplex concession bar!',
    expressionIndex: 22,
    sfxKind: 'sip',
    hydrationDelta: 42,
    energyDelta: 16,
    moodDelta: 24,
    shopItemId: 'cinema-fanta-orange',
    color: '#f97316',
    starter: false,
  },
  {
    id: 'croissant_plate',
    name: 'Fresh Butter Croissant',
    actionLabel: 'Eat Pastry',
    icon: '🥐',
    description: 'Warm, flaky bakery croissant baked fresh by the Playground.',
    expressionIndex: 1,
    sfxKind: 'eat',
    energyDelta: 35,
    moodDelta: 22,
    shopItemId: 'bakery-croissant',
    color: '#d97706',
    starter: false,
  },
  {
    id: 'first_aid',
    name: 'Hospital First Aid Kit',
    actionLabel: 'Apply Bandage',
    icon: '🩹',
    description: 'Medical care essentials from Mahigo Hospital pharmacy.',
    expressionIndex: 1,
    sfxKind: 'toggle',
    energyDelta: 20,
    moodDelta: 15,
    shopItemId: 'hospital-first-aid',
    color: '#ef4444',
    starter: false,
  },
  {
    id: 'attar_bottle',
    name: 'Jasmine Attar Vial',
    actionLabel: 'Spray Perfume',
    icon: '🌸',
    description: 'Traditional attar fragrance from Baitul Noor Mosque.',
    expressionIndex: 41,
    sfxKind: 'toggle',
    moodDelta: 25,
    shopItemId: 'mosque-attar',
    color: '#38bdf8',
    starter: false,
  },
  {
    id: 'none',
    name: 'Empty Hands',
    actionLabel: 'Wave',
    icon: '✋',
    description: 'Put away carried item and walk hands-free.',
    expressionIndex: 1,
    sfxKind: 'toggle',
    color: '#94a3b8',
    starter: true,
  },
];

export const NPCS: NpcDefinition[] = [
  {
    id: 'npc-guide',
    name: 'Tariq',
    role: 'Mahigo Internationals Ambassador',
    country: 'Bangladesh',
    zone: 'plaza',
    x: 4.5,
    z: 6,
    yaw: -0.5,
    miiStoreData: MII_PRESETS[3].storeData,
    shirtColor: '#0284c7',
    pantsColor: '#0f172a',
    accessoryId: 'cap',
    defaultExpression: 1,
    greeting:
      'Welcome to Mahigo MyLife by Mahigo Internationals! Walk into Mahigo Home, explore Shwapno, Artisan & Tilottoma, or press V to toggle 1st, 2nd & 3rd POV!',
  },
  {
    id: 'npc-jasmine',
    name: 'Jasmine',
    role: 'Global Plaza Host',
    country: 'United States',
    zone: 'plaza',
    x: -4.2,
    z: 6.2,
    yaw: 0.45,
    miiStoreData: MII_PRESETS[1].storeData,
    shirtColor: '#ec4899',
    pantsColor: '#334155',
    accessoryId: 'headphones',
    defaultExpression: 19,
    patrolCenter: [-4.2, 6.2],
    patrolRadius: 2.0,
    greeting:
      'Hi there! I am Jasmine from Mahigo Internationals! Try the new 0–37 Expressions Wheel—check out Laugh, Cry, Sleep, Dizzy, Disgusted & Furious!',
  },
  {
    id: 'npc-shwapno',
    name: 'Nadia',
    role: 'Shwapno Food Mart Manager',
    country: 'Bangladesh',
    buildingId: 'shwapno',
    zone: 'plaza',
    x: -14.2,
    z: 12.2,
    yaw: 1.4,
    miiStoreData: MII_PRESETS[1].storeData,
    shirtColor: '#16a34a',
    pantsColor: '#1e293b',
    accessoryId: 'none',
    defaultExpression: 7,
    greeting: 'Welcome to Shwapno Food Mart! Grab fresh snacks or buy the Shwapno Store Deed with MhAC.',
  },
  {
    id: 'npc-artisan',
    name: 'Soyun',
    role: 'Artisan Fashion Director',
    country: 'South Korea',
    buildingId: 'artisan',
    zone: 'plaza',
    x: 14.2,
    z: 12.2,
    yaw: -1.4,
    miiStoreData: MII_PRESETS[2].storeData,
    shirtColor: '#ec4899',
    pantsColor: '#1e293b',
    accessoryId: 'crown',
    defaultExpression: 31,
    greeting: 'Style speaks every language! Try our Artisan outfits to transform your 3D avatar right away.',
  },
  {
    id: 'npc-cinema',
    name: 'Rafi',
    role: 'Star Cineplex Manager',
    country: 'Bangladesh',
    buildingId: 'cinema',
    zone: 'plaza',
    x: 32.2,
    z: 32.5,
    yaw: 0,
    miiStoreData: MII_PRESETS[3].storeData,
    shirtColor: '#e11d48',
    pantsColor: '#1e293b',
    accessoryId: 'headphones',
    defaultExpression: 1,
    greeting: 'Welcome to Star Cineplex Cinema Hall! Grab popcorn, chicken pop, and chilled Fanta, or watch YouTube on the big screen!',
  },
  {
    id: 'npc-tilottoma',
    name: 'Arif',
    role: 'Tilottoma (Toto) Specialist',
    country: 'Bangladesh',
    buildingId: 'tilottoma',
    zone: 'plaza',
    x: 3.2,
    z: -21.8,
    yaw: 0.3,
    miiStoreData: MII_PRESETS[0].storeData,
    shirtColor: '#0369a1',
    pantsColor: '#334155',
    accessoryId: 'backpack',
    defaultExpression: 21,
    greeting: 'Welcome to Tilottoma (Toto) Sanitary Store! Upgrade your home & apartments with luxury porcelain.',
  },
  {
    id: 'npc-amina',
    name: 'Amina',
    role: 'SAARC Travel Coordinator',
    country: 'Afghanistan',
    zone: 'plaza',
    x: -2.8,
    z: -8.6,
    yaw: 0.25,
    miiStoreData: MII_PRESETS[1].storeData,
    shirtColor: '#10b981',
    pantsColor: '#1e293b',
    accessoryId: 'backpack',
    defaultExpression: 1,
    greeting: 'Salam Alaikum! Visit the Travel Portal right next to me to fly between Afghanistan, Bangladesh, India, Pakistan, Nepal, Bhutan, Maldives & Sri Lanka!',
  },
  {
    id: 'npc-rohan',
    name: 'Rohan',
    role: 'Plaza DJ & Music Sync Guide',
    country: 'India',
    zone: 'plaza',
    x: 6.8,
    z: -1.5,
    yaw: -1.1,
    miiStoreData: MII_PRESETS[0].storeData,
    shirtColor: '#f97316',
    pantsColor: '#1e293b',
    accessoryId: 'headphones',
    defaultExpression: 30,
    patrolCenter: [6.8, -1.5],
    patrolRadius: 1.8,
    randomWander: true,
    wanderRadius: 15,
    greeting: 'Namaste! Listen to the music sync: sunny days play Mahigo Plaza Breeze, and nights switch automatically to Night Market Lanterns!',
  },
  {
    id: 'npc-zoya',
    name: 'Zoya',
    role: 'Style & Social Scout',
    country: 'Pakistan',
    zone: 'plaza',
    x: 10.4,
    z: 6.5,
    yaw: -0.9,
    miiStoreData: MII_PRESETS[1].storeData,
    shirtColor: '#047857',
    pantsColor: '#0f172a',
    accessoryId: 'cap',
    defaultExpression: 20,
    patrolCenter: [10.4, 6.5],
    patrolRadius: 1.9,
    randomWander: true,
    wanderRadius: 16,
    greeting: 'Khushamdeed! Every jump, sprint, coin pickup, and purchase syncs your Mii face expression in real time.',
  },
  {
    id: 'npc-tenzin',
    name: 'Tenzin',
    role: 'Skyline Explorer',
    country: 'Nepal',
    zone: 'plaza',
    x: -11.5,
    z: -8.5,
    yaw: 0.7,
    miiStoreData: MII_PRESETS[0].storeData,
    shirtColor: '#dc2626',
    pantsColor: '#334155',
    accessoryId: 'backpack',
    defaultExpression: 4,
    greeting: 'Namaste from Kathmandu! Step inside Mahigo Home or Skyline Apartments anytime for pure UI-free 3D living.',
  },
  {
    id: 'npc-akira',
    name: 'Akira',
    role: 'Tokyo Visitor',
    country: 'Japan',
    zone: 'plaza',
    x: 14.5,
    z: -10.5,
    yaw: -0.6,
    miiStoreData: MII_PRESETS[3].storeData,
    shirtColor: '#ef4444',
    pantsColor: '#1f2937',
    accessoryId: 'cap',
    defaultExpression: 33,
    greeting: 'Konnichiwa! I walked all the way from Tokyo to hang out at Mahigo Skyline Apartments. Catch me catching Z’s!',
  },
  {
    id: 'npc-kfc',
    name: 'Rafiq',
    role: 'KFC Diner Manager',
    country: 'Bangladesh',
    buildingId: 'kfc',
    zone: 'plaza',
    x: -14,
    z: 17.8,
    yaw: Math.PI,
    miiStoreData: MII_PRESETS[0].storeData,
    shirtColor: '#dc2626',
    pantsColor: '#1e293b',
    accessoryId: 'cap',
    defaultExpression: 7,
    greeting: 'Welcome to KFC! Step inside to hear our crispy diner soundtrack and order hot buckets or Zinger meals!',
  },
  {
    id: 'npc-muji',
    name: 'Hana',
    role: 'Muji Stationery Curator',
    country: 'Japan',
    buildingId: 'muji',
    zone: 'plaza',
    x: 14,
    z: 17.8,
    yaw: Math.PI,
    miiStoreData: MII_PRESETS[1].storeData,
    shirtColor: '#7f1d1d',
    pantsColor: '#334155',
    accessoryId: 'none',
    defaultExpression: 1,
    greeting: 'Konnichiwa! Browse calm minimalist gel pens, notebooks, and desk organizers inside Muji Stationery Store.',
  },
  {
    id: 'npc-bigc',
    name: 'Somchai',
    role: 'BigC Supercenter Lead',
    country: 'Malaysia',
    buildingId: 'bigc',
    zone: 'plaza',
    x: -22.2,
    z: -3,
    yaw: Math.PI / 2,
    miiStoreData: MII_PRESETS[3].storeData,
    shirtColor: '#15803d',
    pantsColor: '#0f172a',
    accessoryId: 'backpack',
    defaultExpression: 24,
    greeting: 'Sawadee! Welcome to BigC Supercenter—fresh produce, Asian snacks, and upbeat shopping music inside!',
  },
  {
    id: 'npc-krungsri',
    name: 'Niran',
    role: 'Krungsri Bank Officer',
    country: 'Singapore',
    buildingId: 'krungsri',
    zone: 'plaza',
    x: 22.8,
    z: -3,
    yaw: -Math.PI / 2,
    miiStoreData: MII_PRESETS[2].storeData,
    shirtColor: '#eab308',
    pantsColor: '#1e293b',
    accessoryId: 'crown',
    defaultExpression: 21,
    greeting: 'Welcome to Krungsri Bank! Step inside for our golden lounge jazz, savings bonds, and VIP cards.',
  },
  {
    id: 'npc-amazon',
    name: 'Meena',
    role: 'Café Amazon Barista',
    country: 'Sri Lanka',
    buildingId: 'cafe_amazon',
    zone: 'plaza',
    x: 0,
    z: 22.2,
    yaw: Math.PI,
    miiStoreData: MII_PRESETS[1].storeData,
    shirtColor: '#166534',
    pantsColor: '#1e293b',
    accessoryId: 'headphones',
    defaultExpression: 19,
    greeting: 'Ayubowan! Come inside Café Amazon for chilled espresso, matcha green tea, and relaxing rainforest beats.',
  },
  {
    id: 'npc-sadia',
    name: 'Sadia',
    role: 'Dhaka Student',
    country: 'Bangladesh',
    zone: 'plaza',
    x: 5.8,
    z: 10.5,
    yaw: 0.4,
    miiStoreData: MII_PRESETS[1].storeData,
    shirtColor: '#0284c7',
    pantsColor: '#1e293b',
    accessoryId: 'backpack',
    defaultExpression: 7,
    patrolCenter: [5.8, 10.5],
    patrolRadius: 1.8,
    randomWander: true,
    wanderRadius: 14,
    greeting: 'Assalamu Alaikum! I love grabbing gel pens at Muji before studying near the plaza fountain!',
  },
  {
    id: 'npc-farhan',
    name: 'Farhan',
    role: 'Cricket Fan',
    country: 'Bangladesh',
    zone: 'plaza',
    x: -6.8,
    z: 12.2,
    yaw: 1.2,
    miiStoreData: MII_PRESETS[0].storeData,
    shirtColor: '#16a34a',
    pantsColor: '#0f172a',
    accessoryId: 'cap',
    defaultExpression: 30,
    patrolCenter: [-6.8, 12.2],
    patrolRadius: 1.7,
    randomWander: true,
    wanderRadius: 15,
    greeting: 'Bangladesh Tigers forever! Want to sprint around the plaza or grab a hot KFC bucket with me?',
  },
  {
    id: 'npc-anika',
    name: 'Anika',
    role: 'Street Photographer',
    country: 'Bangladesh',
    zone: 'plaza',
    x: 6.5,
    z: 6.8,
    yaw: -2.2,
    miiStoreData: MII_PRESETS[2].storeData,
    shirtColor: '#ec4899',
    pantsColor: '#1e293b',
    accessoryId: 'headphones',
    defaultExpression: 16,
    patrolCenter: [6.5, 6.8],
    patrolRadius: 1.2,
    randomWander: true,
    wanderRadius: 18,
    greeting: 'Say cheese! The sunlight on the Mahigo MyLife flag looks amazing right now.',
  },
  {
    id: 'npc-imran',
    name: 'Imran',
    role: 'Food Critic',
    country: 'Pakistan',
    zone: 'plaza',
    x: -7.1,
    z: 3.6,
    yaw: 0.9,
    miiStoreData: MII_PRESETS[0].storeData,
    shirtColor: '#059669',
    pantsColor: '#1f2937',
    accessoryId: 'none',
    defaultExpression: 22,
    patrolCenter: [-8.5, 4.0],
    patrolRadius: 1.6,
    randomWander: true,
    wanderRadius: 16,
    greeting: 'Salam! Between Shwapno mango lassi and KFC Zinger burgers, this plaza has the best food!',
  },
  {
    id: 'npc-priya',
    name: 'Priya',
    role: 'Classical Dancer',
    country: 'India',
    zone: 'plaza',
    x: 9.0,
    z: 12.8,
    yaw: -1.4,
    miiStoreData: MII_PRESETS[1].storeData,
    shirtColor: '#f59e0b',
    pantsColor: '#7c2d12',
    accessoryId: 'crown',
    defaultExpression: 40,
    patrolCenter: [9.0, 12.8],
    patrolRadius: 1.6,
    randomWander: true,
    wanderRadius: 15,
    greeting: 'Namaste! The breeze and music here make me want to dance all afternoon!',
  },
  {
    id: 'npc-karma',
    name: 'Karma',
    role: 'Mountain Artist',
    country: 'Bhutan',
    zone: 'plaza',
    x: -6.2,
    z: -7.2,
    yaw: 0.5,
    miiStoreData: MII_PRESETS[3].storeData,
    shirtColor: '#ea580c',
    pantsColor: '#1e293b',
    accessoryId: 'backpack',
    defaultExpression: 1,
    patrolCenter: [-6.2, -7.2],
    patrolRadius: 1.5,
    randomWander: true,
    wanderRadius: 14,
    greeting: 'Kuzuzangpo! Every SAARC country changes the hills, globe, and plaza banner when you travel!',
  },
  {
    id: 'npc-aishath',
    name: 'Aishath',
    role: 'Island Traveler',
    country: 'Maldives',
    zone: 'plaza',
    x: 11.4,
    z: -4.2,
    yaw: -1.6,
    miiStoreData: MII_PRESETS[2].storeData,
    shirtColor: '#06b6d4',
    pantsColor: '#0f172a',
    accessoryId: 'cap',
    defaultExpression: 19,
    patrolCenter: [12.5, -5.2],
    patrolRadius: 1.6,
    randomWander: true,
    wanderRadius: 16,
    greeting: 'Hello from the sunny Maldives! Step into Krungsri Bank for smooth lounge music!',
  },
  {
    id: 'npc-kasun',
    name: 'Kasun',
    role: 'Tea Enthusiast',
    country: 'Sri Lanka',
    zone: 'plaza',
    x: 5.2,
    z: 16.5,
    yaw: 2.6,
    miiStoreData: MII_PRESETS[0].storeData,
    shirtColor: '#84cc16',
    pantsColor: '#1e293b',
    accessoryId: 'none',
    defaultExpression: 7,
    patrolCenter: [5.2, 16.5],
    patrolRadius: 1.5,
    greeting: 'Ayubowan! Café Amazon right beside us serves the freshest iced tea and espresso in town.',
  },
  {
    id: 'npc-yuki',
    name: 'Yuki',
    role: 'Anime Sketcher',
    country: 'Japan',
    zone: 'plaza',
    x: 14.2,
    z: 11.2,
    yaw: -2.5,
    miiStoreData: MII_PRESETS[1].storeData,
    shirtColor: '#a855f7',
    pantsColor: '#1e293b',
    accessoryId: 'headphones',
    defaultExpression: 39,
    patrolCenter: [14.2, 11.2],
    patrolRadius: 1.6,
    greeting: 'Yahho! I am sketching everyone’s Mii expressions with my Muji gel pens!',
  },
  {
    id: 'npc-omar',
    name: 'Omar',
    role: 'Plaza Guitarist',
    country: 'Bangladesh',
    zone: 'plaza',
    x: -15.5,
    z: -3.0,
    yaw: 1.5,
    miiStoreData: MII_PRESETS[3].storeData,
    shirtColor: '#3b82f6',
    pantsColor: '#1e293b',
    accessoryId: 'headphones',
    defaultExpression: 30,
    patrolCenter: [-15.5, -3.0],
    patrolRadius: 1.5,
    greeting: 'Hey friend! Press R to swap to Empty Hands or Acoustic Guitar and jam around Mahigo Plaza!',
  },
  // ── New Landmark, Street & Stall NPCs (all positioned cleanly in Plaza/Avenues with collision!) ──
  {
    id: 'npc-farah',
    name: 'Dr. Farah',
    role: 'Chief Physician · Mahigo Hospital',
    country: 'Bangladesh',
    buildingId: 'hospital',
    zone: 'plaza',
    x: -48.0,
    z: -20.8,
    yaw: Math.PI / 2,
    miiStoreData: MII_PRESETS[2].storeData,
    shirtColor: '#f8fafc',
    pantsColor: '#0284c7',
    defaultExpression: 1,
    greeting: 'Welcome to Mahigo Hospital! Stay hydrated and grab a Vitamin Tonic whenever you need energy.',
  },
  {
    id: 'npc-kareem',
    name: 'Imam Kareem',
    role: 'Caretaker · Baitul Noor Mosque',
    country: 'Bangladesh',
    buildingId: 'mosque',
    zone: 'plaza',
    x: -38.6,
    z: -48.2,
    yaw: 0.2,
    miiStoreData: MII_PRESETS[0].storeData,
    shirtColor: '#f8fafc',
    pantsColor: '#10b981',
    defaultExpression: 1,
    greeting: 'Assalamu Alaikum and peace be with you at Baitul Noor Mosque!',
  },
  {
    id: 'npc-dev',
    name: 'Pandit Dev',
    role: 'Keeper · Dhakeshwari Mandir',
    country: 'India',
    buildingId: 'mandir',
    zone: 'plaza',
    x: -10.8,
    z: -48.4,
    yaw: 0.2,
    miiStoreData: MII_PRESETS[1].storeData,
    shirtColor: '#ea580c',
    pantsColor: '#fef3c7',
    defaultExpression: 1,
    greeting: 'Namaste! Welcome to Dhakeshwari Mandir. May joy and harmony fill your journey!',
  },
  {
    id: 'npc-haru',
    name: 'Miko Haru',
    role: 'Shrine Maiden · Aozora Shinto Temple',
    country: 'Japan',
    buildingId: 'shinto',
    zone: 'plaza',
    x: 18.0,
    z: -48.2,
    yaw: -0.2,
    miiStoreData: MII_PRESETS[2].storeData,
    shirtColor: '#dc2626',
    pantsColor: '#f8fafc',
    defaultExpression: 19,
    greeting: 'Welcome beneath the Torii gate of Aozora Shrine! Pick up a lucky Omamori charm!',
  },
  {
    id: 'npc-peter',
    name: 'Father Peter',
    role: "Pastor · St. Mary's Church",
    country: 'Sri Lanka',
    buildingId: 'church',
    zone: 'plaza',
    x: 38.6,
    z: -48.2,
    yaw: -0.2,
    miiStoreData: MII_PRESETS[3].storeData,
    shirtColor: '#1e293b',
    pantsColor: '#0f172a',
    defaultExpression: 1,
    greeting: "Welcome to St. Mary's Church! Everyone in Mahigo MyLife is welcome here.",
  },
  {
    id: 'npc-karim',
    name: 'Karim Bhai',
    role: 'Master Merchant · Bangabazar',
    country: 'Bangladesh',
    buildingId: 'bengali_store',
    zone: 'plaza',
    x: -32.2,
    z: 46.8,
    yaw: Math.PI,
    miiStoreData: MII_PRESETS[1].storeData,
    shirtColor: '#e11d48',
    pantsColor: '#1e293b',
    defaultExpression: 7,
    greeting: 'Asun bhai, welcome to Bangabazar — the biggest Bengali Street Store in the whole city!',
  },
  {
    id: 'npc-babu',
    name: 'Fuchkawala Babu',
    role: 'Street Chef · Fuchkawala Cart',
    country: 'Bangladesh',
    buildingId: 'fuchkawala',
    zone: 'plaza',
    x: -7.5,
    z: 46.4,
    yaw: Math.PI,
    miiStoreData: MII_PRESETS[0].storeData,
    shirtColor: '#ea580c',
    pantsColor: '#334155',
    defaultExpression: 7,
    greeting: 'Crispy fuchka! Extra spicy tamarind tok ready right here — come grab a plate!',
  },
  {
    id: 'npc-salim',
    name: 'Salim Mama',
    role: 'Tea Master · Chai Stall',
    country: 'Bangladesh',
    buildingId: 'chai_stall',
    zone: 'plaza',
    x: 4.5,
    z: 46.4,
    yaw: Math.PI,
    miiStoreData: MII_PRESETS[3].storeData,
    shirtColor: '#92400e',
    pantsColor: '#1e293b',
    defaultExpression: 1,
    greeting: 'Hot malai cha and fresh singara! Pull up a stool for evening adda!',
  },
  {
    id: 'npc-ananya',
    name: 'Ananya',
    role: 'Bookseller · Book Bazaar',
    country: 'Bangladesh',
    buildingId: 'book_bazaar',
    zone: 'plaza',
    x: -49.0,
    z: 7.2,
    yaw: Math.PI / 2,
    miiStoreData: MII_PRESETS[2].storeData,
    shirtColor: '#0f766e',
    pantsColor: '#f8fafc',
    defaultExpression: 1,
    greeting: 'Discover wonderful stories of SonarBangla and cozy notebooks at Book Bazaar!',
  },
  {
    id: 'npc-gopal',
    name: 'Halwai Gopal',
    role: 'Sweet Maker · Mishti Ghar',
    country: 'Bangladesh',
    buildingId: 'mishti_ghar',
    zone: 'plaza',
    x: -49.0,
    z: 29.2,
    yaw: Math.PI / 2,
    miiStoreData: MII_PRESETS[1].storeData,
    shirtColor: '#f59e0b',
    pantsColor: '#f8fafc',
    defaultExpression: 19,
    greeting: 'Warm Roshogolla and Bogra Mishti Doi just arrived — sweeten your day!',
  },
  {
    id: 'npc-maya',
    name: 'Baker Maya',
    role: 'Pastry Chef · Community Bakery',
    country: 'Nepal',
    buildingId: 'bakery',
    zone: 'plaza',
    x: 7.8,
    z: 2.2,
    yaw: -1.1,
    miiStoreData: MII_PRESETS[2].storeData,
    shirtColor: '#d97706',
    pantsColor: '#334155',
    defaultExpression: 1,
    greeting: 'Fresh croissants and cupcakes from Community Bakery! Come visit our bakeshop near the playground!',
  },
  // ── Kids Playing on the Playground & Around the Expanded World! ──
  {
    id: 'kid-rafi',
    name: 'Rafi (Kid)',
    role: 'Playground Explorer',
    country: 'Bangladesh',
    zone: 'plaza',
    x: 26,
    z: 48,
    yaw: 0.4,
    miiStoreData: MII_PRESETS[0].storeData,
    shirtColor: '#38bdf8',
    pantsColor: '#1e3a8a',
    accessoryId: 'cap',
    defaultExpression: 30,
    patrolCenter: [26, 48],
    patrolRadius: 3.4,
    greeting: 'Wheee! Come race us around the merry-go-round on the playground!',
    isKid: true,
    scale: 0.72,
  },
  {
    id: 'kid-mina',
    name: 'Mina (Kid)',
    role: 'Swing Champion',
    country: 'Bangladesh',
    zone: 'plaza',
    x: 37,
    z: 49,
    yaw: 2.1,
    miiStoreData: MII_PRESETS[2].storeData,
    shirtColor: '#f472b6',
    pantsColor: '#7c3aed',
    defaultExpression: 7,
    patrolCenter: [37, 49],
    patrolRadius: 2.8,
    greeting: 'Look how high the swings go! Let’s play tag after the slide!',
    isKid: true,
    scale: 0.70,
  },
  {
    id: 'kid-toma',
    name: 'Toma (Kid)',
    role: 'Slide Runner',
    country: 'Bangladesh',
    zone: 'plaza',
    x: 31,
    z: 56,
    yaw: 3.1,
    miiStoreData: MII_PRESETS[2].storeData,
    shirtColor: '#fbbf24',
    pantsColor: '#0f766e',
    defaultExpression: 30,
    patrolCenter: [31, 56],
    patrolRadius: 3.0,
    greeting: 'Haha! Catch me if you can — I’m the fastest kid at Mahigo Playground!',
    isKid: true,
    scale: 0.71,
  },
  {
    id: 'kid-arif',
    name: 'Arif (Kid)',
    role: 'Fuchka Fan',
    country: 'Bangladesh',
    zone: 'plaza',
    x: -14,
    z: 44,
    yaw: 1.0,
    miiStoreData: MII_PRESETS[1].storeData,
    shirtColor: '#22c55e',
    pantsColor: '#1e293b',
    accessoryId: 'backpack',
    defaultExpression: 1,
    patrolCenter: [-14, 44],
    patrolRadius: 4.0,
    greeting: 'Mom said we can get spicy fuchka after playing near Bangabazar!',
    isKid: true,
    scale: 0.72,
  },
  {
    id: 'kid-sora',
    name: 'Sora (Kid)',
    role: 'Shrine Visitor',
    country: 'Japan',
    zone: 'plaza',
    x: 14,
    z: -44,
    yaw: 0.0,
    miiStoreData: MII_PRESETS[3].storeData,
    shirtColor: '#ef4444',
    pantsColor: '#334155',
    defaultExpression: 19,
    patrolCenter: [14, -44],
    patrolRadius: 3.2,
    greeting: 'The red Torii gate at Aozora Shrine is so cool! Come look!',
    isKid: true,
    scale: 0.72,
  },
  {
    id: 'kid-nila',
    name: 'Nila (Kid)',
    role: 'Sandbox Builder',
    country: 'India',
    zone: 'plaza',
    x: 41,
    z: 56,
    yaw: -1.6,
    miiStoreData: MII_PRESETS[2].storeData,
    shirtColor: '#a855f7',
    pantsColor: '#fde68a',
    defaultExpression: 7,
    patrolCenter: [41, 56],
    patrolRadius: 2.5,
    greeting: 'I’m building the biggest sandcastle in Mahigo MyLife!',
    isKid: true,
    scale: 0.69,
  },
  {
    id: 'kid-chotu',
    name: 'Chotu (Kid)',
    role: 'Street Soccer Star',
    country: 'Pakistan',
    zone: 'plaza',
    x: 48,
    z: 10,
    yaw: -1.5,
    miiStoreData: MII_PRESETS[0].storeData,
    shirtColor: '#10b981',
    pantsColor: '#f8fafc',
    defaultExpression: 30,
    patrolCenter: [48, 10],
    patrolRadius: 4.5,
    greeting: 'Goal! East Avenue homes street is the best place to play!',
    isKid: true,
    scale: 0.73,
  },
  {
    id: 'kid-hana',
    name: 'Hana (Kid)',
    role: 'Plaza Hopper',
    country: 'Maldives',
    zone: 'plaza',
    x: -48,
    z: -10,
    yaw: 1.5,
    miiStoreData: MII_PRESETS[2].storeData,
    shirtColor: '#06b6d4',
    pantsColor: '#1e293b',
    defaultExpression: 20,
    patrolCenter: [-48, -10],
    patrolRadius: 3.8,
    greeting: 'I wave to the ambulance outside Mahigo Hospital every day!',
    isKid: true,
    scale: 0.70,
  },
  // ── ASEAN Member Country Ambassadors (Mahigo Internationals: SAARC & ASEAN) ──
  {
    id: 'npc-thailand',
    name: 'Niran',
    role: 'ASEAN Host · Thailand',
    country: 'Thailand',
    zone: 'plaza',
    x: 11.8,
    z: 14.2,
    yaw: -0.7,
    miiStoreData: MII_PRESETS[4].storeData,
    shirtColor: '#2563eb',
    pantsColor: '#1e293b',
    accessoryId: 'cap',
    defaultExpression: 1,
    patrolCenter: [11.8, 14.2],
    patrolRadius: 2.0,
    greeting: 'Sawasdee! Greetings from Bangkok — welcome to Mahigo Internationals (SAARC & ASEAN)!',
  },
  {
    id: 'npc-indonesia',
    name: 'Siti',
    role: 'ASEAN Host · Indonesia',
    country: 'Indonesia',
    zone: 'plaza',
    x: -11.8,
    z: 14.2,
    yaw: 0.7,
    miiStoreData: MII_PRESETS[2].storeData,
    shirtColor: '#dc2626',
    pantsColor: '#f8fafc',
    accessoryId: 'backpack',
    defaultExpression: 1,
    patrolCenter: [-11.8, 14.2],
    patrolRadius: 2.0,
    greeting: 'Selamat Datang from Jakarta! Try our spicy food & meet friends across SAARC and ASEAN!',
  },
  {
    id: 'npc-malaysia',
    name: 'Aisyah',
    role: 'ASEAN Host · Malaysia',
    country: 'Malaysia',
    zone: 'plaza',
    x: 13.8,
    z: -9.5,
    yaw: -2.2,
    miiStoreData: MII_PRESETS[6].storeData,
    shirtColor: '#eab308',
    pantsColor: '#1e3a8a',
    accessoryId: 'crown',
    defaultExpression: 19,
    patrolCenter: [13.8, -9.5],
    patrolRadius: 2.0,
    greeting: 'Selamat Datang from Kuala Lumpur! Let’s catch a YouTube movie at Star Cineplex together!',
  },
  {
    id: 'npc-vietnam',
    name: 'Linh',
    role: 'ASEAN Host · Vietnam',
    country: 'Vietnam',
    zone: 'plaza',
    x: -13.8,
    z: -9.5,
    yaw: 2.2,
    miiStoreData: MII_PRESETS[3].storeData,
    shirtColor: '#ef4444',
    pantsColor: '#1e293b',
    defaultExpression: 7,
    patrolCenter: [-13.8, -9.5],
    patrolRadius: 2.0,
    greeting: 'Xin Chào from Hanoi! Love seeing SAARC and ASEAN flags flying together in Mahigo Plaza!',
  },
  {
    id: 'npc-philippines',
    name: 'Mateo',
    role: 'ASEAN Host · Philippines',
    country: 'Philippines',
    zone: 'plaza',
    x: 25.0,
    z: -29.0,
    yaw: -0.5,
    miiStoreData: MII_PRESETS[5].storeData,
    shirtColor: '#1d4ed8',
    pantsColor: '#f1f5f9',
    accessoryId: 'headphones',
    defaultExpression: 30,
    greeting: 'Mabuhay from Manila! Swing by the Kids Playground or Star Cineplex anytime!',
  },
  {
    id: 'npc-singapore',
    name: 'Wei Ming',
    role: 'ASEAN Host · Singapore',
    country: 'Singapore',
    zone: 'plaza',
    x: -25.0,
    z: -29.0,
    yaw: 0.5,
    miiStoreData: MII_PRESETS[9].storeData,
    shirtColor: '#be123c',
    pantsColor: '#f8fafc',
    defaultExpression: 1,
    greeting: 'Welcome from Singapore! Enjoy our clean city avenues, shops, and cinemas!',
  },
  {
    id: 'npc-cambodia',
    name: 'Sophea',
    role: 'ASEAN Host · Cambodia',
    country: 'Cambodia',
    zone: 'plaza',
    x: -28.0,
    z: 24.5,
    yaw: 0.2,
    miiStoreData: MII_PRESETS[1].storeData,
    shirtColor: '#2563eb',
    pantsColor: '#0f172a',
    defaultExpression: 1,
    greeting: 'Jum Reap Suor from Phnom Penh! Friends from ASEAN & SAARC are always welcome here!',
  },
  {
    id: 'npc-myanmar',
    name: 'Aung',
    role: 'ASEAN Host · Myanmar',
    country: 'Myanmar',
    zone: 'plaza',
    x: 28.5,
    z: -25.5,
    yaw: -0.9,
    miiStoreData: MII_PRESETS[10].storeData,
    shirtColor: '#f59e0b',
    pantsColor: '#1e293b',
    defaultExpression: 1,
    greeting: 'Mingalaba from Myanmar! Check the World Clock to see live local times across Asia!',
  },
  // 4 New Building Hosts (MyLife TV Studio, Tech Hub, Melody Music Café, Metro Police)
  {
    id: 'npc-mylife-tv',
    name: 'Tasnim',
    role: 'MyLife TV Lead Anchor',
    country: 'Bangladesh',
    buildingId: 'mylife_tv',
    zone: 'plaza',
    x: 53.6,
    z: -34.8,
    yaw: 0,
    miiStoreData: MII_PRESETS[2].storeData,
    shirtColor: '#dc2626',
    pantsColor: '#0f172a',
    accessoryId: 'headphones',
    defaultExpression: 1,
    greeting: 'Live from MyLife TV! Catch daily KFC, Krungsri & Artisan ads plus every game changelog headline right on our plaza billboards!',
  },
  {
    id: 'npc-tech-hub',
    name: 'Kaito',
    role: 'Mahigo Tech Hub Specialist',
    country: 'Japan',
    buildingId: 'tech_hub',
    zone: 'plaza',
    x: 12.6,
    z: 45.4,
    yaw: Math.PI,
    miiStoreData: MII_PRESETS[3].storeData,
    shirtColor: '#0284c7',
    pantsColor: '#1e293b',
    accessoryId: 'cap',
    defaultExpression: 21,
    greeting: 'Welcome to Mahigo Tech Hub! Come test our mirrorless street cameras and solar plaza lanterns.',
  },
  {
    id: 'npc-music-cafe',
    name: 'Nila',
    role: 'Melody Café Acoustic Host',
    country: 'India',
    buildingId: 'music_cafe',
    zone: 'plaza',
    x: 25.8,
    z: -48.2,
    yaw: 0,
    miiStoreData: MII_PRESETS[4].storeData,
    shirtColor: '#7c3aed',
    pantsColor: '#1e293b',
    accessoryId: 'headphones',
    defaultExpression: 19,
    greeting: 'Hear the giant vinyl spinning? Step inside Melody Music Café for warm acoustic jazz & iced matcha!',
  },
  {
    id: 'npc-police',
    name: 'Officer Kabir',
    role: 'Metro Police Safety Officer',
    country: 'Bangladesh',
    buildingId: 'police_station',
    zone: 'plaza',
    x: -51.2,
    z: -40.2,
    yaw: Math.PI / 2,
    miiStoreData: MII_PRESETS[5].storeData,
    shirtColor: '#1d4ed8',
    pantsColor: '#0f172a',
    accessoryId: 'cap',
    defaultExpression: 7,
    greeting: 'Welcome to Mahigo Plaza! Metro Police Station stays open 24/7 keeping the ring road and parks safe for everyone.',
  },
  {
    id: 'npc-school',
    name: 'Ms. Nusrat',
    role: 'Mahigo Academy Teacher',
    country: 'Bangladesh',
    buildingId: 'school',
    zone: 'plaza',
    x: -55.6,
    z: 48.8,
    yaw: Math.PI,
    miiStoreData: MII_PRESETS[7].storeData,
    shirtColor: '#b91c1c',
    pantsColor: '#1e293b',
    accessoryId: 'backpack',
    defaultExpression: 1,
    greeting: 'Good day, student! Come inside Mahigo Academy to see our classroom chalkboard, bell tower, and grab your study notebook!',
  },
  {
    id: 'npc-photo-booth',
    name: 'Rafi',
    role: 'Photo Booth Studio Photographer',
    country: 'Bangladesh',
    buildingId: 'photo_booth',
    zone: 'plaza',
    x: 50.6,
    z: -53.8,
    yaw: -Math.PI / 2,
    miiStoreData: MII_PRESETS[8 % MII_PRESETS.length].storeData,
    shirtColor: '#db2777',
    pantsColor: '#0f172a',
    accessoryId: 'cap',
    defaultExpression: 7,
    greeting: 'Say cheese! Step inside Mahigo Photo Booth to choose your pose, expression, and backdrop color, then shutter & save a crisp PNG!',
  },
  // 10 Brand-New Randomly Wandering Citizens for a Bustling Plaza
  {
    id: 'npc-wander-arjun',
    name: 'Arjun',
    role: 'Plaza Stroller',
    country: 'India',
    zone: 'plaza',
    x: -3.5,
    z: 20.5,
    yaw: 0.4,
    miiStoreData: MII_PRESETS[6].storeData,
    shirtColor: '#0ea5e9',
    pantsColor: '#1e293b',
    defaultExpression: 1,
    randomWander: true,
    wanderRadius: 20,
    greeting: 'Have you seen the giant LED billboards? They cycle KFC, Krungsri, Artisan, and live Breaking News!',
  },
  {
    id: 'npc-wander-mei',
    name: 'Mei Ling',
    role: 'City Photographer',
    country: 'Singapore',
    zone: 'plaza',
    x: 8.5,
    z: -14.2,
    yaw: 2.1,
    miiStoreData: MII_PRESETS[7].storeData,
    shirtColor: '#ec4899',
    pantsColor: '#334155',
    accessoryId: 'backpack',
    defaultExpression: 16,
    randomWander: true,
    wanderRadius: 22,
    greeting: 'I love snapping the birds overhead in the morning and the glowing fireflies after sunset!',
  },
  {
    id: 'npc-wander-tariq',
    name: 'Tariq',
    role: 'Foodie Explorer',
    country: 'Pakistan',
    zone: 'plaza',
    x: -11.5,
    z: 18.8,
    yaw: -0.6,
    miiStoreData: MII_PRESETS[8].storeData,
    shirtColor: '#dc2626',
    pantsColor: '#0f172a',
    defaultExpression: 22,
    randomWander: true,
    wanderRadius: 19,
    greeting: 'Just saw the 20% off KFC ad on the North Billboard—heading there after my iced matcha!',
  },
  {
    id: 'npc-wander-sora',
    name: 'Sora',
    role: 'Tech Fanatic',
    country: 'South Korea',
    zone: 'plaza',
    x: -15.5,
    z: -24.5,
    yaw: 1.0,
    miiStoreData: MII_PRESETS[9].storeData,
    shirtColor: '#06b6d4',
    pantsColor: '#1e293b',
    accessoryId: 'headphones',
    defaultExpression: 30,
    randomWander: true,
    wanderRadius: 18,
    greeting: 'The new Mahigo Tech Hub up north has sleek cyan displays and awesome street cameras!',
  },
  {
    id: 'npc-wander-lamia',
    name: 'Lamia',
    role: 'Fashion Blogger',
    country: 'Bangladesh',
    zone: 'plaza',
    x: 14.5,
    z: 4.5,
    yaw: -1.8,
    miiStoreData: MII_PRESETS[10].storeData,
    shirtColor: '#16a34a',
    pantsColor: '#1e293b',
    accessoryId: 'crown',
    defaultExpression: 31,
    randomWander: true,
    wanderRadius: 17,
    greeting: 'Did you check out Artisan’s green theme makeover? Their emerald streetwear drop is trending on MyLife TV!',
  },
  {
    id: 'npc-wander-somboon',
    name: 'Somboon',
    role: 'Evening Walker',
    country: 'Thailand',
    zone: 'plaza',
    x: 2.5,
    z: -26.5,
    yaw: 3.0,
    miiStoreData: MII_PRESETS[11].storeData,
    shirtColor: '#eab308',
    pantsColor: '#1e293b',
    defaultExpression: 1,
    randomWander: true,
    wanderRadius: 21,
    greeting: 'The Krungsri ad reminded me to save more MhAC before grabbing a souvenir at Melody Music Café!',
  },
  {
    id: 'npc-wander-rehan',
    name: 'Rehan',
    role: 'News Reader',
    country: 'Bangladesh',
    zone: 'plaza',
    x: 15.2,
    z: 24.5,
    yaw: -2.4,
    miiStoreData: MII_PRESETS[0].storeData,
    shirtColor: '#3b82f6',
    pantsColor: '#0f172a',
    accessoryId: 'backpack',
    defaultExpression: 4,
    randomWander: true,
    wanderRadius: 18,
    greeting: 'Every game update is now posted straight to MyLife TV Breaking News and the in-game Changelog!',
  },
  {
    id: 'npc-wander-dara',
    name: 'Dara',
    role: 'Musician',
    country: 'Cambodia',
    zone: 'plaza',
    x: 29.2,
    z: 2.5,
    yaw: -0.9,
    miiStoreData: MII_PRESETS[1].storeData,
    shirtColor: '#8b5cf6',
    pantsColor: '#1e293b',
    accessoryId: 'headphones',
    defaultExpression: 19,
    randomWander: true,
    wanderRadius: 16,
    greeting: 'Heading over to Melody Music Café soon—their acoustic jazz soundtrack is so relaxing!',
  },
  {
    id: 'npc-wander-nishant',
    name: 'Nishant',
    role: 'Jogger',
    country: 'Nepal',
    zone: 'plaza',
    x: -24.2,
    z: 24.5,
    yaw: 0.7,
    miiStoreData: MII_PRESETS[2].storeData,
    shirtColor: '#f97316',
    pantsColor: '#1e293b',
    accessoryId: 'cap',
    defaultExpression: 7,
    randomWander: true,
    wanderRadius: 20,
    greeting: 'Sprinting around Mahigo Plaza is way more fun now that the music never cuts out!',
  },
  {
    id: 'npc-wander-ayu',
    name: 'Ayu',
    role: 'Weekend Visitor',
    country: 'Indonesia',
    zone: 'plaza',
    x: 4.2,
    z: 30.2,
    yaw: 2.8,
    miiStoreData: MII_PRESETS[3].storeData,
    shirtColor: '#14b8a6',
    pantsColor: '#0f172a',
    defaultExpression: 20,
    randomWander: true,
    wanderRadius: 20,
    greeting: 'Mahigo Plaza feels like a real living city! So many people strolling, buses cruising, and live TV everywhere.',
  },
];

export interface AABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface CircleCollider {
  x: number;
  z: number;
  radius: number;
}

export interface PlazaFlagPoleDef {
  country: string;
  x: number;
  z: number;
  group: 'SAARC' | 'ASEAN';
}

export interface PlazaBenchDef {
  x: number;
  z: number;
  yaw: number;
  color: string;
}

export interface CafePatioSetDef {
  x: number;
  z: number;
  stripeA: string;
  stripeB: string;
}

export interface FlowerPlanterDef {
  x: number;
  z: number;
  flowerColors: string[];
  radius: number;
}

export interface VendingMachineDef {
  x: number;
  z: number;
  yaw: number;
  bodyColor: string;
  label: string;
}

export interface BusStopDef {
  x: number;
  z: number;
  yaw: number;
  routeLabel: string;
}

export interface ExtraTreeDef {
  x: number;
  z: number;
  scale: number;
  kind: 'broadleaf' | 'palm' | 'sakura';
}

export const SAARC_FLAG_POLES: PlazaFlagPoleDef[] = [
  'Bangladesh',
  'Pakistan',
  'India',
  'Afghanistan',
  'Sri Lanka',
  'Nepal',
  'Bhutan',
  'Maldives',
].map((country, i) => {
  const angle = (i / 8) * Math.PI * 2 + 0.35;
  return {
    country,
    x: Number((Math.cos(angle) * 9.8).toFixed(3)),
    z: Number((Math.sin(angle) * 9.8).toFixed(3)),
    group: 'SAARC',
  };
});

// All 10 ASEAN member nations displayed symmetrically along the grand East & West promenade arcs
// leaving the South spawn corridor (0, 14) and North Flight Kiosk (0, -8.8) wide open.
const ASEAN_EAST_ORDER = ['Thailand', 'Indonesia', 'Malaysia', 'Singapore', 'Philippines'];
const ASEAN_WEST_ORDER = ['Vietnam', 'Cambodia', 'Laos', 'Myanmar', 'Brunei'];
const ASEAN_ARC_ANGLES = [-0.82, -0.41, 0.0, 0.41, 0.82];
export const ASEAN_FLAG_POLES: PlazaFlagPoleDef[] = [
  ...ASEAN_EAST_ORDER.map((country, i) => {
    const a = ASEAN_ARC_ANGLES[i];
    return {
      country,
      x: Number((Math.cos(a) * 14.2).toFixed(3)),
      z: Number((Math.sin(a) * 14.2).toFixed(3)),
      group: 'ASEAN' as const,
    };
  }),
  ...ASEAN_WEST_ORDER.map((country, i) => {
    const a = Math.PI - ASEAN_ARC_ANGLES[i];
    return {
      country,
      x: Number((Math.cos(a) * 14.2).toFixed(3)),
      z: Number((Math.sin(a) * 14.2).toFixed(3)),
      group: 'ASEAN' as const,
    };
  }),
];

export const PLAZA_BENCHES: PlazaBenchDef[] = [
  { x: -5.8, z: 18.8, yaw: Math.PI, color: '#b45309' },
  { x: 5.8, z: 18.8, yaw: Math.PI, color: '#b45309' },
  { x: -16.8, z: 2.0, yaw: Math.PI / 2, color: '#92400e' },
  { x: 16.8, z: 2.0, yaw: -Math.PI / 2, color: '#92400e' },
  { x: -8.6, z: -18.2, yaw: 0, color: '#b45309' },
  { x: 8.6, z: -18.2, yaw: 0, color: '#b45309' },
  { x: 23.2, z: 43.2, yaw: Math.PI, color: '#0369a1' },
  { x: -23.2, z: 43.2, yaw: Math.PI, color: '#0369a1' },
];

export const CAFE_PATIO_SETS: CafePatioSetDef[] = [
  { x: -6.8, z: 21.8, stripeA: '#15803d', stripeB: '#fef9c3' }, // Cafe Amazon left
  { x: 6.8, z: 21.8, stripeA: '#15803d', stripeB: '#fef9c3' }, // Cafe Amazon right
  { x: -21.8, z: 20.0, stripeA: '#dc2626', stripeB: '#ffffff' }, // KFC
  { x: 21.8, z: 20.0, stripeA: '#a8a29e', stripeB: '#fef3c7' }, // Muji
  { x: 21.8, z: 32.0, stripeA: '#be123c', stripeB: '#fde047' }, // Star Cineplex left
  { x: 36.2, z: 32.0, stripeA: '#be123c', stripeB: '#fde047' }, // Star Cineplex right
  { x: -15.4, z: 46.2, stripeA: '#ea580c', stripeB: '#fef08a' }, // Fuchkawala
  { x: 7.4, z: 46.2, stripeA: '#0f766e', stripeB: '#fde68a' }, // Chai Stall
];

export const FLOWER_PLANTERS: FlowerPlanterDef[] = [
  { x: -4.8, z: 12.2, flowerColors: ['#f43f5e', '#facc15', '#fb7185'], radius: 0.78 },
  { x: 4.8, z: 12.2, flowerColors: ['#38bdf8', '#facc15', '#f472b6'], radius: 0.78 },
  { x: -9.8, z: 16.5, flowerColors: ['#fb923c', '#fde047', '#ec4899'], radius: 0.72 },
  { x: 9.8, z: 16.5, flowerColors: ['#a78bfa', '#f9a8d4', '#38bdf8'], radius: 0.72 },
  { x: -16.8, z: -7.2, flowerColors: ['#f43f5e', '#fde047', '#4ade80'], radius: 0.75 },
  { x: 16.8, z: -7.2, flowerColors: ['#f472b6', '#ffffff', '#60a5fa'], radius: 0.75 },
  { x: -32.2, z: 14.5, flowerColors: ['#fb923c', '#facc15', '#f43f5e'], radius: 0.8 },
  { x: 32.2, z: 14.5, flowerColors: ['#38bdf8', '#a78bfa', '#f472b6'], radius: 0.8 },
  { x: -32.2, z: -15.5, flowerColors: ['#f472b6', '#fde68a', '#fb7185'], radius: 0.8 },
  { x: 32.2, z: -15.5, flowerColors: ['#facc15', '#fb923c', '#34d399'], radius: 0.8 },
  { x: -29.0, z: 33.0, flowerColors: ['#f43f5e', '#a78bfa', '#fde047'], radius: 0.82 },
  { x: 19.5, z: 43.2, flowerColors: ['#38bdf8', '#facc15', '#f472b6'], radius: 0.8 },
];

export const PLAZA_VENDING_MACHINES: VendingMachineDef[] = [
  { x: 21.6, z: 24.5, yaw: Math.PI, bodyColor: '#0284c7', label: 'COLD DRINKS' },
  { x: -21.6, z: 24.5, yaw: Math.PI, bodyColor: '#dc2626', label: 'SODA & SNACKS' },
  { x: 36.8, z: 23.2, yaw: 0, bodyColor: '#7c3aed', label: 'CINE DRINKS' },
  { x: 44.5, z: 47.0, yaw: -Math.PI / 2, bodyColor: '#059669', label: 'PARK JUICE' },
];

export const PLAZA_TRASH_BINS: Array<{ x: number; z: number }> = [
  { x: -9.4, z: 18.2 },
  { x: 9.4, z: 18.2 },
  { x: -21.2, z: 17.8 },
  { x: 21.2, z: 17.8 },
  { x: 24.2, z: 31.8 },
  { x: -12.6, z: 46.2 },
];

export const PLAZA_BUS_STOPS: BusStopDef[] = [
  { x: -34.2, z: 26.0, yaw: Math.PI / 2, routeLabel: 'ROUTE 01 · SAARC & ASEAN LOOP' },
  { x: 34.2, z: -26.0, yaw: -Math.PI / 2, routeLabel: 'ROUTE 02 · PLAZA EXPRESS' },
];

// Tall twin-globe boulevard lampposts lining the outer Ring Road corners & avenues
export const AVENUE_LAMP_POSTS: Array<{ x: number; z: number; yaw: number }> = [
  { x: -35.8, z: -34.2, yaw: 0 },
  { x: 35.8, z: -34.2, yaw: 0 },
  { x: -35.8, z: 34.2, yaw: 0 },
  { x: 35.8, z: 34.2, yaw: 0 },
  { x: -16.0, z: -34.2, yaw: 0 },
  { x: 16.0, z: -34.2, yaw: 0 },
  { x: -16.0, z: 34.2, yaw: 0 },
  { x: 16.0, z: 34.2, yaw: 0 },
  { x: -35.8, z: -14.0, yaw: Math.PI / 2 },
  { x: -35.8, z: 14.0, yaw: Math.PI / 2 },
  { x: 35.8, z: -14.0, yaw: Math.PI / 2 },
  { x: 35.8, z: 14.0, yaw: Math.PI / 2 },
];

// Striped curbside safety bollards framing all 4 zebra crosswalk corners
export const PLAZA_BOLLARDS: Array<{ x: number; z: number }> = [
  { x: -3.8, z: -34.6 }, { x: 3.8, z: -34.6 },
  { x: -3.8, z: -36.5 }, { x: 3.8, z: -36.5 },
  { x: -3.8, z: 34.6 }, { x: 3.8, z: 34.6 },
  { x: -3.8, z: 36.5 }, { x: 3.8, z: 36.5 },
  { x: -36.6, z: -3.8 }, { x: -36.6, z: 3.8 },
  { x: -38.5, z: -3.8 }, { x: -38.5, z: 3.8 },
  { x: 36.6, z: -3.8 }, { x: 36.6, z: 3.8 },
  { x: 38.5, z: -3.8 }, { x: 38.5, z: 3.8 },
];

// Inner avenue & park greenery (broadleaf trees, tropical ASEAN palms, and cherry blossom sakura!)
export const EXTRA_TREES: ExtraTreeDef[] = [
  { x: -32.0, z: -26.0, scale: 1.08, kind: 'sakura' },
  { x: -24.5, z: -31.5, scale: 1.0, kind: 'broadleaf' },
  { x: 24.5, z: -31.5, scale: 1.05, kind: 'sakura' },
  { x: 32.0, z: -20.5, scale: 1.0, kind: 'palm' },
  { x: -31.5, z: -13.0, scale: 0.96, kind: 'palm' },
  { x: -32.5, z: 8.5, scale: 1.0, kind: 'broadleaf' },
  { x: 32.5, z: 8.5, scale: 0.98, kind: 'palm' },
  { x: -24.5, z: 31.5, scale: 1.1, kind: 'sakura' },
  { x: -9.5, z: 31.5, scale: 0.92, kind: 'palm' },
  { x: 9.5, z: 31.5, scale: 0.92, kind: 'palm' },
  { x: 47.0, z: 34.0, scale: 1.12, kind: 'broadleaf' },
  { x: 47.5, z: 56.0, scale: 1.05, kind: 'palm' },
  { x: -48.5, z: 42.5, scale: 1.08, kind: 'broadleaf' },
  { x: -24.0, z: -46.5, scale: 1.0, kind: 'sakura' },
  { x: 24.0, z: -46.5, scale: 1.0, kind: 'sakura' },
  { x: 0, z: -60.5, scale: 1.25, kind: 'broadleaf' },
];

export function getZoneColliders(zone: WorldZone): AABB[] {
  if (zone === 'plaza') {
    const boxes: AABB[] = BUILDINGS.map((b) => {
      const rotated = Math.abs(Math.sin(b.facingYaw)) > 0.5;
      const halfW = (rotated ? b.depth : b.width) / 2 + 0.35;
      const halfD = (rotated ? b.width : b.depth) / 2 + 0.35;
      return {
        minX: b.x - halfW,
        maxX: b.x + halfW,
        minZ: b.z - halfD,
        maxZ: b.z + halfD,
      };
    });
    // Central fountain collider
    boxes.push({ minX: -3.6, maxX: 3.6, minZ: -3.6, maxZ: 3.6 });
    // SAARC & ASEAN Flight Departure Kiosk collider at (0, -8.8)
    boxes.push({ minX: -1.9, maxX: 1.9, minZ: -9.55, maxZ: -8.05 });

    // Park benches (rotated appropriately)
    for (const bench of PLAZA_BENCHES) {
      const rotated = Math.abs(Math.sin(bench.yaw)) > 0.5;
      const hw = rotated ? 0.48 : 1.05;
      const hd = rotated ? 1.05 : 0.48;
      boxes.push({
        minX: bench.x - hw,
        maxX: bench.x + hw,
        minZ: bench.z - hd,
        maxZ: bench.z + hd,
      });
    }

    // Vending machines
    for (const vm of PLAZA_VENDING_MACHINES) {
      const rotated = Math.abs(Math.sin(vm.yaw)) > 0.5;
      const hw = rotated ? 0.48 : 0.62;
      const hd = rotated ? 0.62 : 0.48;
      boxes.push({
        minX: vm.x - hw,
        maxX: vm.x + hw,
        minZ: vm.z - hd,
        maxZ: vm.z + hd,
      });
    }

    // Bus stop shelters
    for (const bs of PLAZA_BUS_STOPS) {
      const rotated = Math.abs(Math.sin(bs.yaw)) > 0.5;
      const hw = rotated ? 0.9 : 2.1;
      const hd = rotated ? 2.1 : 0.9;
      boxes.push({
        minX: bs.x - hw,
        maxX: bs.x + hw,
        minZ: bs.z - hd,
        maxZ: bs.z + hd,
      });
    }

    // Playground solid structures: slide tower, sandbox frame walls
    boxes.push({
      minX: PLAYGROUND_CENTER.x + 3.4,
      maxX: PLAYGROUND_CENTER.x + 5.6,
      minZ: PLAYGROUND_CENTER.z - 4.6,
      maxZ: PLAYGROUND_CENTER.z - 2.4,
    });
    boxes.push({
      minX: PLAYGROUND_CENTER.x - 8.8,
      maxX: PLAYGROUND_CENTER.x - 4.2,
      minZ: PLAYGROUND_CENTER.z - 6.5,
      maxZ: PLAYGROUND_CENTER.z - 6.0,
    });
    return boxes;
  }

  // Interior room furniture colliders (room spans x: -6.5..6.5, z: -6.5..6.5)
  if (isHomeLikeZone(zone)) {
    const boxes: AABB[] = [
      // Sofa
      { minX: -4.2, maxX: -0.8, minZ: -4.8, maxZ: -2.9 },
      // TV Stand
      { minX: -3.85, maxX: -1.15, minZ: -6.65, maxZ: -5.8 },
      // Bed
      { minX: 2.2, maxX: 5.8, minZ: -5.6, maxZ: -2.4 },
      // Kitchen counter
      { minX: -5.8, maxX: -2.5, minZ: 1.8, maxZ: 5.2 },
    ];
    if (zone === 'apartment_2a') {
      // Capsule Hotel sleeping pods & steel rails (podX=6.0, depth/curtains to x=5.19, z=1.84..5.46)
      boxes.push({ minX: 5.18, maxX: 6.78, minZ: 1.84, maxZ: 5.46 });
    }
    return boxes;
  }

  if (zone === 'cinema') {
    return [
      // Star Cineplex Concession snack bar (-4.6, -1.6) and stage (-5.85)
      { minX: -5.25, maxX: -4.0, minZ: -3.25, maxZ: 0.05 },
      { minX: -5.3, maxX: 5.3, minZ: -6.65, maxZ: -5.1 },
    ];
  }

  if (zone === 'mylife_tv') {
    return [
      // Anchor broadcast desk & giant studio wall monitor
      { minX: -2.8, maxX: 2.8, minZ: -3.6, maxZ: -2.0 },
      { minX: -5.0, maxX: 5.0, minZ: -6.4, maxZ: -5.35 },
    ];
  }

  if (zone === 'school') {
    return [
      // Teacher desk at front of classroom
      { minX: -1.65, maxX: 1.65, minZ: -4.25, maxZ: -3.05 },
      // Left & right rows of student desks
      { minX: -4.4, maxX: -2.2, minZ: -1.5, maxZ: -0.4 },
      { minX: 2.2, maxX: 4.4, minZ: -1.5, maxZ: -0.4 },
      { minX: -4.4, maxX: -2.2, minZ: 1.0, maxZ: 2.1 },
      { minX: 2.2, maxX: 4.4, minZ: 1.0, maxZ: 2.1 },
    ];
  }

  if (zone === 'photo_booth') {
    return [
      // Seamless backdrop curved sweep back wall
      { minX: -5.6, maxX: 5.6, minZ: -6.6, maxZ: -5.1 },
      // Tripod camera rigs facing central posing stage
      { minX: -3.15, maxX: -2.15, minZ: 1.35, maxZ: 2.35 },
      { minX: -0.5, maxX: 0.5, minZ: 1.95, maxZ: 2.95 },
      { minX: 2.15, maxX: 3.15, minZ: 1.35, maxZ: 2.35 },
      // Softbox studio light stands
      { minX: -5.1, maxX: -4.1, minZ: -2.8, maxZ: -1.8 },
      { minX: 4.1, maxX: 5.1, minZ: -2.8, maxZ: -1.8 },
    ];
  }

  // Shop interior counters, merchandise shelves & Employee Living Quarters bed/nightstand
  return [
    { minX: -2.5, maxX: 2.5, minZ: -4.2, maxZ: -2.8 },
    { minX: -5.0, maxX: -3.4, minZ: -6.2, maxZ: -5.4 },
    { minX: -0.8, maxX: 0.8, minZ: -6.2, maxZ: -5.4 },
    { minX: 3.4, maxX: 5.0, minZ: -6.2, maxZ: -5.4 },
    // Employee Quarters Bed & Nightstand
    { minX: 3.55, maxX: 6.05, minZ: -5.85, maxZ: -2.95 },
    { minX: 2.6, maxX: 3.5, minZ: -5.75, maxZ: -4.85 },
  ];
}

export function getZoneCircleColliders(zone: WorldZone): CircleCollider[] {
  if (zone === 'plaza') {
    const circles: CircleCollider[] = [
      // Central round fountain basin outer rim
      { x: 0, z: 0, radius: 3.85 },
    ];
    // 8 SAARC Flagpoles
    for (const fp of SAARC_FLAG_POLES) {
      circles.push({ x: fp.x, z: fp.z, radius: 0.28 });
    }
    // 10 ASEAN Flagpoles
    for (const fp of ASEAN_FLAG_POLES) {
      circles.push({ x: fp.x, z: fp.z, radius: 0.28 });
    }
    // 8 Inner Plaza Street Lantern posts
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + 0.15;
      circles.push({ x: Math.cos(angle) * 20, z: Math.sin(angle) * 20, radius: 0.32 });
    }
    // 26 Instanced Toon Trees (perimeter park ring matching worldBuilder.ts exact math)
    for (let i = 0; i < 26; i++) {
      const angle = (i / 26) * Math.PI * 2;
      const rad = 69 + (i % 2) * 3.5;
      const s = 0.88 + ((i * 37) % 30) / 100;
      circles.push({ x: Math.cos(angle) * rad, z: Math.sin(angle) * rad, radius: 0.42 * s });
    }
    // Extra avenue & park trees/palms/sakura trunks
    for (const t of EXTRA_TREES) {
      circles.push({ x: t.x, z: t.z, radius: 0.36 * t.scale });
    }
    // Cafe patio umbrella tables
    for (const p of CAFE_PATIO_SETS) {
      circles.push({ x: p.x, z: p.z, radius: 0.78 });
    }
    // Flower planters
    for (const pl of FLOWER_PLANTERS) {
      circles.push({ x: pl.x, z: pl.z, radius: pl.radius });
    }
    // Recycling / trash bins
    for (const bin of PLAZA_TRASH_BINS) {
      circles.push({ x: bin.x, z: bin.z, radius: 0.34 });
    }
    // Boulevard twin lampposts
    for (const lp of AVENUE_LAMP_POSTS) {
      circles.push({ x: lp.x, z: lp.z, radius: 0.28 });
    }
    // Striped crosswalk safety bollards
    for (const b of PLAZA_BOLLARDS) {
      circles.push({ x: b.x, z: b.z, radius: 0.2 });
    }
    // Playground solid columns (merry-go-round hub, seesaw fulcrum, swing frame posts, sign posts)
    circles.push({ x: PLAYGROUND_CENTER.x - 6, z: PLAYGROUND_CENTER.z + 2, radius: 0.55 });
    circles.push({ x: PLAYGROUND_CENTER.x - 0.5, z: PLAYGROUND_CENTER.z - 2.5, radius: 0.48 });
    circles.push({ x: PLAYGROUND_CENTER.x + 1.8, z: PLAYGROUND_CENTER.z + 3.8, radius: 0.28 });
    circles.push({ x: PLAYGROUND_CENTER.x + 6.6, z: PLAYGROUND_CENTER.z + 3.8, radius: 0.28 });
    circles.push({ x: PLAYGROUND_CENTER.x - 1.8, z: PLAYGROUND_CENTER.z - 8.2, radius: 0.22 });
    // Plaza LED Billboard steel support legs (walk freely underneath!)
    for (const bb of PLAZA_BILLBOARDS) {
      const legOffset = bb.width * 0.34;
      const cosY = Math.cos(bb.yaw);
      const sinY = Math.sin(bb.yaw);
      circles.push({ x: bb.x - cosY * legOffset, z: bb.z + sinY * legOffset, radius: 0.36 });
      circles.push({ x: bb.x + cosY * legOffset, z: bb.z - sinY * legOffset, radius: 0.36 });
    }
    circles.push({ x: PLAYGROUND_CENTER.x + 1.8, z: PLAYGROUND_CENTER.z - 8.2, radius: 0.22 });
    return circles;
  }

  if (isHomeLikeZone(zone)) {
    // Interactive floor lamp base
    return [{ x: 4.5, z: 0.5, radius: 0.38 }];
  }

  // Every employee standing inside a commercial/service building has a solid collider
  return getInteriorEmployeePlacements(zone).map((emp) => ({
    x: emp.x,
    z: emp.z,
    radius: emp.radius,
  }));
}

export function resolveMovement(
  x: number,
  z: number,
  dx: number,
  dz: number,
  zone: WorldZone,
  playerRadius = 0.55,
  dynamicCircles?: CircleCollider[],
): { x: number; z: number; collided: boolean } {
  const colliders = getZoneColliders(zone);
  const circleColliders = getZoneCircleColliders(zone);
  const bound = zone === 'plaza' ? 76 : 6.1;

  const rawX = x + dx;
  const rawZ = z + dz;
  let nextX = Math.max(-bound, Math.min(bound, rawX));
  let nextZ = Math.max(-bound, Math.min(bound, rawZ));
  let collided = nextX !== rawX || nextZ !== rawZ;

  // 1. AABB obstacle resolution (buildings, kiosk, furniture, shelves)
  for (const box of colliders) {
    const minX = box.minX - playerRadius;
    const maxX = box.maxX + playerRadius;
    const minZ = box.minZ - playerRadius;
    const maxZ = box.maxZ + playerRadius;

    if (nextX > minX && nextX < maxX && nextZ > minZ && nextZ < maxZ) {
      collided = true;
      const penLeft = minX >= -bound ? Math.abs(nextX - minX) : Infinity;
      const penRight = maxX <= bound ? Math.abs(maxX - nextX) : Infinity;
      const penTop = minZ >= -bound ? Math.abs(nextZ - minZ) : Infinity;
      const penBottom = maxZ <= bound ? Math.abs(maxZ - nextZ) : Infinity;
      const minPen = Math.min(penLeft, penRight, penTop, penBottom);

      if (Number.isFinite(minPen)) {
        if (minPen === penLeft) nextX = minX;
        else if (minPen === penRight) nextX = maxX;
        else if (minPen === penTop) nextZ = minZ;
        else nextZ = maxZ;
      } else {
        // Fallback: revert to previous position if box completely spans bounded region
        nextX = Math.max(-bound, Math.min(bound, x));
        nextZ = Math.max(-bound, Math.min(bound, z));
      }
    }
  }

  // 2. Static circle obstacles (fountain, flagpoles, street lanterns, tree trunks, floor lamp)
  const resolveCircles = (list: CircleCollider[]) => {
    for (const c of list) {
      const minDist = c.radius + playerRadius;
      const vx = nextX - c.x;
      const vz = nextZ - c.z;
      const distSq = vx * vx + vz * vz;
      if (distSq < minDist * minDist) {
        collided = true;
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = minDist - dist;
          nextX += (vx / dist) * push;
          nextZ += (vz / dist) * push;
        } else {
          nextZ += minDist;
        }
      }
    }
  };

  resolveCircles(circleColliders);
  if (dynamicCircles && dynamicCircles.length > 0) {
    resolveCircles(dynamicCircles);
  }

  // Re-clamp to world boundary after pushout
  nextX = Math.max(-bound, Math.min(bound, nextX));
  nextZ = Math.max(-bound, Math.min(bound, nextZ));

  return { x: nextX, z: nextZ, collided };
}

export interface VendingItemDef {
  id: string;
  name: string;
  price: number;
  icon: string;
  carriedItemId: CarriedItemId;
  description: string;
}

export const VENDING_ITEMS: VendingItemDef[] = [
  { id: 'vm_fanta', name: 'Chilled Fanta Orange', price: 12, icon: '🥤', carriedItemId: 'fanta_soda', description: 'Ice-cold fizzy orange soda from the machine.' },
  { id: 'vm_boba', name: 'Blue Bubble Tea', price: 16, icon: '🧋', carriedItemId: 'bubble_tea', description: 'Sweet cold boba milk tea with tapioca pearls.' },
  { id: 'vm_matcha', name: 'Iced Matcha Latte', price: 18, icon: '🍵', carriedItemId: 'iced_matcha', description: 'Refreshing chilled Kyoto-style matcha latte.' },
  { id: 'vm_lassi', name: 'Mango Lassi', price: 15, icon: '🥭', carriedItemId: 'mango_lassi', description: 'Creamy Dhaka mango yogurt drink.' },
  { id: 'vm_mochi', name: 'Matcha Mochi Box', price: 20, icon: '🍡', carriedItemId: 'matcha_mochi', description: 'Soft sweet Japanese rice cakes.' },
  { id: 'vm_croissant', name: 'Butter Croissant', price: 14, icon: '🥐', carriedItemId: 'croissant_plate', description: 'Flaky golden bakery snack.' },
];

export interface PlazaSeatDef {
  id: string;
  seatKind: 'bench' | 'cafe_chair' | 'bus_stop';
  label: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export function getPlazaSeatInteractables(): PlazaSeatDef[] {
  const seats: PlazaSeatDef[] = [];
  PLAZA_BENCHES.forEach((b, i) => {
    seats.push({
      id: `bench-${i}`,
      seatKind: 'bench',
      label: 'Sit on Park Bench',
      x: b.x,
      y: 0.34,
      z: b.z,
      yaw: b.yaw,
    });
  });
  CAFE_PATIO_SETS.forEach((c, i) => {
    // BOTH chairs of every 2-chair cafe table + umbrella are individually sittable!
    seats.push({
      id: `cafe-${i}-left`,
      seatKind: 'cafe_chair',
      label: 'Sit at Cafe Table (Left Chair)',
      x: Number((c.x - 0.95).toFixed(2)),
      y: 0.3,
      z: c.z,
      yaw: Math.PI / 2,
    });
    seats.push({
      id: `cafe-${i}-right`,
      seatKind: 'cafe_chair',
      label: 'Sit at Cafe Table (Right Chair)',
      x: Number((c.x + 0.95).toFixed(2)),
      y: 0.3,
      z: c.z,
      yaw: -Math.PI / 2,
    });
  });
  PLAZA_BUS_STOPS.forEach((bs, i) => {
    const forwardX = Math.sin(bs.yaw);
    const forwardZ = Math.cos(bs.yaw);
    seats.push({
      id: `bus-stop-${i}`,
      seatKind: 'bus_stop',
      label: `Sit at Bus Stop (${i === 0 ? 'Route 01' : 'Route 02'})`,
      x: Number((bs.x - forwardX * 0.2).toFixed(2)),
      y: 0.34,
      z: Number((bs.z - forwardZ * 0.2).toFixed(2)),
      yaw: bs.yaw,
    });
  });
  return seats;
}

export interface LiveVehicleRef {
  id: string;
  name: string;
  x: number;
  z: number;
  yaw: number;
  radius: number;
}

export const FAMILY_HOME_ZONES: readonly WorldZone[] = [
  'home',
  'home_maple',
  'home_bluebell',
  'home_rose',
] as const;

export function isStreetlightActivePhase(phase: DayCyclePhase): boolean {
  return phase === 'sunset' || phase === 'night' || phase === 'midnight';
}

export function areVehiclesActiveInPhase(phase: DayCyclePhase): boolean {
  return phase !== 'night' && phase !== 'midnight';
}

export function isShiftSneakingWhenIdle(
  inputLen: number,
  shiftHeld: boolean,
  state: { isSitting: boolean; isGrounded: boolean; isRiding?: boolean },
): boolean {
  return Boolean(
    shiftHeld &&
      inputLen <= 0.05 &&
      !state.isSitting &&
      state.isGrounded &&
      !state.isRiding,
  );
}

export interface InteriorNpcPlacement {
  npc: NpcDefinition;
  x: number;
  z: number;
  yaw: number;
  radius: number;
}

export function getInteriorEmployeePlacements(zone: WorldZone): InteriorNpcPlacement[] {
  if (zone === 'plaza' || isHomeLikeZone(zone)) return [];
  const staff = NPCS.filter((n) => n.buildingId === zone);
  if (staff.length === 0) return [];

  if (zone === 'cinema') {
    const cinemaSpots: Array<{ x: number; z: number; yaw: number }> = [
      { x: -3.35, z: -2.85, yaw: Math.PI / 2 },
      { x: -3.35, z: -0.3, yaw: Math.PI / 2 },
      { x: -5.55, z: -2.15, yaw: Math.PI / 2 },
      { x: -5.55, z: -1.05, yaw: Math.PI / 2 },
    ];
    return staff.map((npc, i) => {
      const spot = cinemaSpots[i % cinemaSpots.length];
      return {
        npc,
        x: spot.x,
        z: spot.z,
        yaw: spot.yaw,
        radius: 0.48,
      };
    });
  }

  if (zone === 'school') {
    return staff.map((npc, i) => ({
      npc,
      x: i === 0 ? 0 : -2.2 + i * 1.6,
      z: -4.95,
      yaw: 0,
      radius: 0.48,
    }));
  }

  if (zone === 'photo_booth') {
    return staff.map((npc, i) => ({
      npc,
      x: -4.1 + i * 1.2,
      z: 2.1,
      yaw: Math.PI / 4,
      radius: 0.48,
    }));
  }

  return staff.map((npc, ei) => {
    const col = ei % 4;
    const row = Math.floor(ei / 4);
    return {
      npc,
      x: Number((-2.25 + col * 1.35).toFixed(2)),
      z: Number((-2.05 + row * 1.45).toFixed(2)),
      yaw: 0.12 - col * 0.06,
      radius: 0.48,
    };
  });
}

export function isEmployeeLivingInsideBuilding(npc: NpcDefinition): boolean {
  return Boolean(npc.buildingId && npc.buildingId !== 'cinema');
}

export interface NpcResidenceInfo {
  homeZone: WorldZone;
  homeLabel: string;
  doorX: number;
  doorZ: number;
  isFamilyHome: boolean;
  isBuildingResident: boolean;
}

export function getNpcResidenceInfo(npc: NpcDefinition): NpcResidenceInfo {
  // Employees live inside any Selling/Buying/Service Building (except Star Cineplex)
  if (isEmployeeLivingInsideBuilding(npc)) {
    const workBld = BUILDINGS.find((bld) => bld.id === npc.buildingId || bld.zone === npc.buildingId);
    if (workBld) {
      return {
        homeZone: workBld.zone,
        homeLabel: workBld.name,
        doorX: workBld.doorX,
        doorZ: workBld.doorZ,
        isFamilyHome: false,
        isBuildingResident: true,
      };
    }
  }
  if (npc.residentHomeId) {
    const b = BUILDINGS.find((bld) => bld.zone === npc.residentHomeId);
    if (b) {
      return {
        homeZone: b.zone,
        homeLabel: npc.residentHomeLabel ?? b.name,
        doorX: b.doorX,
        doorZ: b.doorZ,
        isFamilyHome: b.zone.startsWith('home'),
        isBuildingResident: false,
      };
    }
  }
  // Random citizens (plus Star Cineplex staff) sleep in Family Homes or NPC Apartments Capsule Hotel
  const hash = npc.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const residentialChoices: Array<{ zone: WorldZone; label: string; isFamily: boolean }> = [
    { zone: 'home', label: 'Mahigo Family Home', isFamily: true },
    { zone: 'home_maple', label: 'Maple Cottage (Family Home)', isFamily: true },
    { zone: 'home_bluebell', label: 'Bluebell Villa (Family Home)', isFamily: true },
    { zone: 'home_rose', label: 'Rose Terrace (Family Home)', isFamily: true },
    { zone: 'apartment_2a', label: 'NPC Apartments · Capsule Hotel', isFamily: false },
  ];
  const pick = residentialChoices[hash % residentialChoices.length];
  const b = BUILDINGS.find((bld) => bld.zone === pick.zone);
  return {
    homeZone: pick.zone,
    homeLabel: pick.label,
    doorX: b ? b.doorX : NPC_APARTMENT_DOOR.x,
    doorZ: b ? b.doorZ : NPC_APARTMENT_DOOR.z,
    isFamilyHome: pick.isFamily,
    isBuildingResident: false,
  };
}

export function pickNightResidenceForNpc(
  npc: NpcDefinition,
  randomFn: () => number = Math.random,
): NpcResidenceInfo {
  const base = getNpcResidenceInfo(npc);
  if (base.isBuildingResident) {
    return base;
  }
  // At night, any random people (except Star Cineplex employee if staying in apartment, or even random citizens)
  // can go to a Family Home to sleep!
  const roll = randomFn();
  if (roll < 0.8) {
    const familyOptions = BUILDINGS.filter((b) => FAMILY_HOME_ZONES.includes(b.zone));
    const chosen = familyOptions[Math.floor(randomFn() * familyOptions.length)] || familyOptions[0];
    if (chosen) {
      return {
        homeZone: chosen.zone,
        homeLabel: chosen.id === 'home' ? 'Mahigo Family Home' : `${chosen.name} (Family Home)`,
        doorX: chosen.doorX,
        doorZ: chosen.doorZ,
        isFamilyHome: true,
        isBuildingResident: false,
      };
    }
  }
  const apt = BUILDINGS.find((b) => b.zone === 'apartment_2a');
  return {
    homeZone: 'apartment_2a',
    homeLabel: 'NPC Apartments · Capsule Hotel',
    doorX: apt ? apt.doorX : NPC_APARTMENT_DOOR.x,
    doorZ: apt ? apt.doorZ : NPC_APARTMENT_DOOR.z,
    isFamilyHome: false,
    isBuildingResident: false,
  };
}

export type InteractTarget =
  | { type: 'enter_building'; building: BuildingDefinition; label: string }
  | { type: 'building_closed'; building: BuildingDefinition; label: string }
  | { type: 'exit_building'; fromZone: WorldZone; label: string }
  | { type: 'talk_npc'; npc: NpcDefinition; label: string }
  | { type: 'toggle_lamp'; label: string }
  | { type: 'sit_sofa'; label: string }
  | {
      type: 'sit_seat';
      label: string;
      seatX: number;
      seatY: number;
      seatZ: number;
      seatYaw: number;
      seatKind: 'bench' | 'cafe_chair' | 'bus_stop';
    }
  | { type: 'use_vending'; machineIndex: number; machineLabel: string; label: string }
  | { type: 'ride_vehicle'; vehicleId: string; vehicleName: string; label: string }
  | { type: 'bed_sleep'; label: string }
  | { type: 'bed_sit'; label: string }
  | { type: 'pickup_item'; dropped: DroppedItemState; label: string }
  | {
      type: 'play_playground';
      activity: PlaygroundActivityId;
      label: string;
      x: number;
      z: number;
    }
  | { type: 'travel_portal'; label: string }
  | { type: 'watch_cinema'; label: string }
  | { type: 'watch_mylife_tv'; label: string }
  | { type: 'watch_billboard'; billboardId: string; label: string }
  | { type: 'open_photo_booth'; label: string };

export function findNearestInteractable(
  x: number,
  z: number,
  zone: WorldZone,
  liveNpcPositions?: Array<{ id: string; x: number; z: number }>,
  dayPhase?: DayCyclePhase,
  droppedItems?: DroppedItemState[],
  liveVehicles?: LiveVehicleRef[],
): InteractTarget | null {
  // Check dropped items on ground in current zone first
  if (droppedItems && droppedItems.length > 0) {
    let bestDropDist = 2.1;
    let bestDrop: DroppedItemState | null = null;
    for (const d of droppedItems) {
      if (d.zone !== zone) continue;
      const dist = Math.hypot(x - d.x, z - d.z);
      if (dist < bestDropDist) {
        bestDropDist = dist;
        bestDrop = d;
      }
    }
    if (bestDrop) {
      const def = CARRIED_ITEMS.find((ci) => ci.id === bestDrop!.itemId);
      return {
        type: 'pickup_item',
        dropped: bestDrop,
        label: `Pick up ${def ? `${def.icon} ${def.name}` : 'Item'}`,
      };
    }
  }

  if (zone === 'plaza') {
    // 1. Live moving vehicles (Mini City Bus, CNG Auto, Tuk-Tuk) — prioritized when passing near player
    let bestVehicle: InteractTarget | null = null;
    let bestVehicleDist = Infinity;
    if (liveVehicles && liveVehicles.length > 0) {
      for (const v of liveVehicles) {
        const d = Math.hypot(x - v.x, z - v.z);
        if (d < v.radius + 3.6 && d < bestVehicleDist) {
          bestVehicleDist = d;
          bestVehicle = {
            type: 'ride_vehicle',
            vehicleId: v.id,
            vehicleName: v.name,
            label: `Ride ${v.name}`,
          };
        }
      }
    }
    if (bestVehicle) {
      return bestVehicle;
    }

    let bestDist = 3.2;
    let best: InteractTarget | null = null;

    // 2. Vending Machines
    PLAZA_VENDING_MACHINES.forEach((vm, idx) => {
      const d = Math.hypot(x - vm.x, z - vm.z);
      if (d < 2.6 && d < bestDist) {
        bestDist = d;
        best = {
          type: 'use_vending',
          machineIndex: idx,
          machineLabel: vm.label,
          label: `Use Vending Machine (${vm.label})`,
        };
      }
    });

    // 3. Plaza Seats (Park Benches, BOTH Cafe Table Chairs, Bus Stop Benches)
    for (const seat of getPlazaSeatInteractables()) {
      const d = Math.hypot(x - seat.x, z - seat.z);
      if (d < 2.15 && d < bestDist) {
        bestDist = d;
        best = {
          type: 'sit_seat',
          label: seat.label,
          seatX: seat.x,
          seatY: seat.y,
          seatZ: seat.z,
          seatYaw: seat.yaw,
          seatKind: seat.seatKind,
        };
      }
    }

    // 4. SAARC & ASEAN International Flight Terminal
    const travelDist = Math.hypot(x - 0, z - (-8.8));
    if (travelDist < 3.2 && travelDist < bestDist) {
      bestDist = travelDist;
      best = {
        type: 'travel_portal',
        label: 'Fly to Mahigo Internationals (SAARC & ASEAN) [E]',
      };
    }

    // 5. Kids Playground interactive rides & activities
    for (const act of PLAYGROUND_ACTIVITIES) {
      const d = Math.hypot(x - act.x, z - act.z);
      if (d < act.radius && d < bestDist) {
        bestDist = d;
        best = {
          type: 'play_playground',
          activity: act.id,
          label: act.label,
          x: act.x,
          z: act.z,
        };
      }
    }

    // 5.5 Plaza MyLife TV LED Billboards
    for (const bb of PLAZA_BILLBOARDS) {
      const d = Math.hypot(x - bb.x, z - bb.z);
      if (d < bb.interactRadius && d < bestDist) {
        bestDist = d;
        best = {
          type: 'watch_billboard',
          billboardId: bb.id,
          label: 'Watch MyLife TV · Ads & Breaking News',
        };
      }
    }

    for (const b of BUILDINGS) {
      const d = Math.hypot(x - b.doorX, z - b.doorZ);
      if (d < bestDist) {
        bestDist = d;
        const closed = isBuildingClosedForSleep(b, dayPhase);
        best = closed
          ? {
              type: 'building_closed',
              building: b,
              label: `${b.name} Closed (Anti-Theft Lock)`,
            }
          : {
              type: 'enter_building',
              building: b,
              label: `Enter ${b.name}`,
            };
      }
    }

    for (const npc of NPCS) {
      if (npc.zone !== 'plaza') continue;
      const live = liveNpcPositions?.find((p) => p.id === npc.id);
      const nx = live ? live.x : npc.x;
      const nz = live ? live.z : npc.z;
      const d = Math.hypot(x - nx, z - nz);
      if (d < bestDist) {
        bestDist = d;
        best = {
          type: 'talk_npc',
          npc,
          label: `Talk to ${npc.name}`,
        };
      }
    }

    return best;
  }

  // Inside a building or home: check Exit Door at (0, 5.8)
  const exitDist = Math.hypot(x - 0, z - 5.6);
  if (exitDist < 2.6) {
    const currentBld = BUILDINGS.find((item) => item.zone === zone);
    return {
      type: 'exit_building',
      fromZone: zone,
      label: currentBld ? `Exit Outside (${currentBld.name})` : 'Exit Outside',
    };
  }

  if (isHomeLikeZone(zone)) {
    // Cozy Bed at (4.1, -4.1): sleep at night/midnight, sit/nap during daytime
    if (Math.hypot(x - 4.1, z - (-4.1)) < 3.35) {
      const isNightTime = dayPhase === 'night' || dayPhase === 'midnight';
      if (isNightTime) {
        return { type: 'bed_sleep', label: 'Sleep in Bed (Skip to Sunrise)' };
      }
      return { type: 'bed_sit', label: 'Sit / Nap on Bed' };
    }
    if (Math.hypot(x - 4.2, z - 0.5) < 2.2) {
      return { type: 'toggle_lamp', label: 'Toggle Room Lamp' };
    }
    if (Math.hypot(x - (-2.5), z - (-2.2)) < 2.2) {
      return { type: 'sit_sofa', label: 'Relax on Sofa' };
    }
    if (Math.hypot(x - (-2.5), z - (-5.2)) < 2.3) {
      return { type: 'watch_mylife_tv', label: 'Watch MyLife TV (Daily Ads & News)' };
    }
  } else if (zone === 'mylife_tv') {
    const matchingNpc = NPCS.find((n) => n.buildingId === 'mylife_tv');
    if (matchingNpc && Math.hypot(x - 0, z - (-2.0)) < 2.6) {
      return {
        type: 'watch_mylife_tv',
        label: 'Watch Live MyLife TV & Changelog',
      };
    }
    const nearEmp = getInteriorEmployeePlacements(zone).find((p) => Math.hypot(x - p.x, z - p.z) < 2.2);
    if (nearEmp) {
      return {
        type: 'talk_npc',
        npc: nearEmp.npc,
        label: `Shop with ${nearEmp.npc.name}`,
      };
    }
    if (z < 2.2) {
      return {
        type: 'watch_mylife_tv',
        label: 'Watch Live MyLife TV Broadcast',
      };
    }
  } else if (zone === 'photo_booth') {
    const nearEmp = getInteriorEmployeePlacements(zone).find((p) => Math.hypot(x - p.x, z - p.z) < 1.9);
    if (nearEmp && Math.hypot(x - 0, z - (-1.4)) > 2.4) {
      return {
        type: 'talk_npc',
        npc: nearEmp.npc,
        label: `Studio Gear (${nearEmp.npc.name})`,
      };
    }
    if (z < 3.6) {
      return {
        type: 'open_photo_booth',
        label: 'Open Photo Booth Camera (Pose & Save PNG)',
      };
    }
  } else if (zone === 'cinema') {
    // Inside Star Cineplex: concession counter at (-3.5, -1.8) or Giant YouTube Screen in front/center
    const matchingNpc = NPCS.find((n) => n.buildingId === 'cinema');
    if (matchingNpc && Math.hypot(x - (-3.5), z - (-1.6)) < 2.2) {
      return {
        type: 'talk_npc',
        npc: matchingNpc,
        label: 'Concession Stand (Popcorn, Chicken Pop, Fanta)',
      };
    }
    if (z < 3.6) {
      return {
        type: 'watch_cinema',
        label: 'Watch YouTube on Big Screen & Order Snacks',
      };
    }
  } else {
    // Inside shop: cashier NPC near counter or any employee standing inside building
    const placements = getInteriorEmployeePlacements(zone);
    const matchingNpc = NPCS.find((n) => n.buildingId === zone);
    const nearEmp = placements.find((p) => Math.hypot(x - p.x, z - p.z) < 2.2);
    if (nearEmp) {
      return {
        type: 'talk_npc',
        npc: nearEmp.npc,
        label: `Shop with ${nearEmp.npc.name}`,
      };
    }
    if (matchingNpc && Math.hypot(x - 0, z - (-2.0)) < 2.8) {
      return {
        type: 'talk_npc',
        npc: matchingNpc,
        label: `Shop at ${matchingNpc.name}'s Counter`,
      };
    }
  }

  return null;
}

export function getSpawnForZone(zone: WorldZone, exitedFrom?: WorldZone): { x: number; y: number; z: number; yaw: number } {
  if (zone === 'plaza') {
    if (exitedFrom && exitedFrom !== 'plaza') {
      const b = BUILDINGS.find((item) => item.zone === exitedFrom);
      if (b) {
        // Spawn cleanly outside the door facing outward
        const outX = b.doorX + Math.sin(b.facingYaw) * 2.4;
        const outZ = b.doorZ + Math.cos(b.facingYaw) * 2.4;
        return { x: outX, y: 0, z: outZ, yaw: b.facingYaw };
      }
    }
    // Initial spawn on open promenade facing central Mahigo Internationals Globe & Buildings (-Z)
    return { x: 0, y: 0, z: 14, yaw: 0 };
  }

  // Interior room spawn just inside the door facing into the room (-Z)
  return { x: 0, y: 0, z: 3.6, yaw: 0 };
}

export const NPC_APARTMENT_BUILDING_ID = 'apartment_2a';

export const NPC_APARTMENT_DOOR = (() => {
  const b = BUILDINGS.find((item) => item.id === NPC_APARTMENT_BUILDING_ID);
  return { x: b ? b.doorX : 18, z: b ? b.doorZ : -12.7 };
})();

/** True during Night / Midnight when NPCs say Good Night and walk to the Capsule Hotel to sleep. */
export function isNpcSleepPhase(phase: DayCyclePhase): boolean {
  return phase === 'night' || phase === 'midnight';
}

export function buildingHasAssignedNpc(buildingId: string): boolean {
  return NPCS.some((n) => n.buildingId === buildingId);
}

/**
 * When NPCs who belong to a building go to NPC Apartments to sleep (night / midnight),
 * their buildings lock closed automatically to prevent thieves while residential homes
 * and the NPC Apartments Capsule Hotel remain open.
 */
export function isBuildingClosedForSleep(
  buildingOrZone: BuildingDefinition | WorldZone | string,
  dayPhase?: DayCyclePhase,
): boolean {
  if (!dayPhase || !isNpcSleepPhase(dayPhase)) return false;
  const b =
    typeof buildingOrZone === 'string'
      ? BUILDINGS.find((item) => item.zone === buildingOrZone || item.id === buildingOrZone)
      : buildingOrZone;
  if (!b || b.isHomeLike) return false;
  // MyLife TV Studio (24/7 newsroom) & Metro Police Station stay open all night!
  if (b.id === 'mylife_tv' || b.id === 'police_station') return false;
  return buildingHasAssignedNpc(b.id);
}

export function getBuildingClosedNotice(building: BuildingDefinition): string {
  const staff = NPCS.find((n) => n.buildingId === building.id);
  return staff
    ? `${building.name} is locked against thieves while ${staff.name} sleeps at NPC Apartments.`
    : `${building.name} is closed & locked for the night to protect against thieves.`;
}

export function getNpcPhaseGreeting(phase: DayCyclePhase): {
  bubble: string;
  speech: string;
  expression: number;
} {
  if (isNpcSleepPhase(phase)) {
    return {
      bubble: 'Locking up! Good Night! 🔒🌙',
      speech:
        'Good night everyone! Locking our buildings against thieves and going to the NPC Apartments Capsule Hotel to sleep.',
      expression: 33, // Sleep
    };
  }
  return {
    bubble: 'Good Morning! Opening Up! ☀️',
    speech: 'Good morning everyone! Waking up at NPC Apartments and opening our shops for the day.',
    expression: 1, // Smile
  };
}

export function getNpcDoorSpawn(index: number): { x: number; z: number } {
  const fan = ((index % 5) - 2) * 0.68;
  const rowOffset = Math.floor(index / 5) * 0.4;
  return {
    x: NPC_APARTMENT_DOOR.x + fan,
    z: NPC_APARTMENT_DOOR.z + 1.0 + rowOffset,
  };
}

export function getBuildingFrontSpawn(zone: WorldZone, index: number): { x: number; z: number } {
  if (zone === 'apartment_2a') return getNpcDoorSpawn(index);
  const b = BUILDINGS.find((item) => item.zone === zone || item.id === zone);
  if (!b) return getNpcDoorSpawn(index);
  const outX = Math.sin(b.facingYaw);
  const outZ = Math.cos(b.facingYaw);
  const latX = Math.cos(b.facingYaw);
  const latZ = -Math.sin(b.facingYaw);
  const fan = ((index % 3) - 1) * 0.65;
  return {
    x: Number((b.doorX + outX * 1.2 + latX * fan).toFixed(2)),
    z: Number((b.doorZ + outZ * 1.2 + latZ * fan).toFixed(2)),
  };
}

export type VehicleKind =
  | 'bus'
  | 'cng'
  | 'tuktuk'
  | 'rickshaw'
  | 'car'
  | 'microbus'
  | 'shuttlebus'
  | 'transport_truck';

export interface VehicleSeatOffset {
  x: number;
  y: number;
  z: number;
  label: string;
}

export interface VehicleSeatLayout {
  playerSeat: VehicleSeatOffset;
  npcSeats: VehicleSeatOffset[];
}

export const VEHICLE_SEAT_LAYOUTS: Record<VehicleKind, VehicleSeatLayout> = {
  bus: {
    playerSeat: { x: 0.54, y: 0.44, z: -1.18, label: 'Rear Window Passenger Seat' },
    npcSeats: [
      { x: -0.54, y: 0.44, z: 1.42, label: 'Driver Seat' },
      { x: 0.54, y: 0.44, z: 0.14, label: 'Mid Passenger Seat' },
      { x: -0.54, y: 0.44, z: -1.18, label: 'Rear Left Passenger Seat' },
    ],
  },
  cng: {
    playerSeat: { x: 0.46, y: 0.36, z: -0.58, label: 'Right Canopy Passenger Seat' },
    npcSeats: [
      { x: 0, y: 0.36, z: 0.72, label: 'Driver Seat' },
      { x: -0.46, y: 0.36, z: -0.58, label: 'Left Canopy Passenger Seat' },
    ],
  },
  tuktuk: {
    playerSeat: { x: 0.46, y: 0.36, z: -0.58, label: 'Right Canopy Passenger Seat' },
    npcSeats: [
      { x: 0, y: 0.36, z: 0.72, label: 'Driver Seat' },
      { x: -0.46, y: 0.36, z: -0.58, label: 'Left Canopy Passenger Seat' },
    ],
  },
  rickshaw: {
    playerSeat: { x: 0.38, y: 0.36, z: -0.42, label: 'Rickshaw Right Passenger Seat' },
    npcSeats: [
      { x: 0, y: 0.48, z: 0.76, label: 'Rickshaw Puller Saddle' },
      { x: -0.38, y: 0.36, z: -0.42, label: 'Rickshaw Left Passenger Seat' },
    ],
  },
  car: {
    playerSeat: { x: 0.44, y: 0.34, z: 0.18, label: 'Front Passenger Seat' },
    npcSeats: [
      { x: -0.44, y: 0.34, z: 0.18, label: 'Driver Seat' },
      { x: 0, y: 0.34, z: -0.86, label: 'Rear Passenger Seat' },
    ],
  },
  microbus: {
    playerSeat: { x: 0.52, y: 0.44, z: -0.72, label: 'Rear Window Seat' },
    npcSeats: [
      { x: -0.52, y: 0.44, z: 1.25, label: 'Driver Seat' },
      { x: 0.52, y: 0.44, z: 0.28, label: 'Mid Window Seat' },
      { x: -0.52, y: 0.44, z: -0.72, label: 'Rear Left Passenger Seat' },
    ],
  },
  shuttlebus: {
    playerSeat: { x: 0.54, y: 0.44, z: -0.92, label: 'Rear Canopy Bench Seat' },
    npcSeats: [
      { x: -0.54, y: 0.44, z: 1.55, label: 'Driver Seat' },
      { x: 0.54, y: 0.44, z: 0.35, label: 'Mid Bench Seat' },
      { x: -0.54, y: 0.44, z: -0.92, label: 'Rear Left Bench Seat' },
    ],
  },
  transport_truck: {
    playerSeat: { x: 0.48, y: 0.72, z: -1.24, label: 'Truck Bed Right Passenger Seat' },
    npcSeats: [
      { x: -0.52, y: 0.52, z: 1.62, label: 'Truck Driver Seat' },
      { x: 0.52, y: 0.52, z: 1.62, label: 'Cabin Passenger Seat' },
      { x: -0.48, y: 0.72, z: -0.42, label: 'Truck Bed Left Row 1' },
      { x: 0.48, y: 0.72, z: -0.42, label: 'Truck Bed Right Row 1' },
      { x: -0.48, y: 0.72, z: -1.24, label: 'Truck Bed Left Row 2' },
      { x: 0.48, y: 0.72, z: -2.06, label: 'Truck Bed Rear Right' },
      { x: -0.48, y: 0.72, z: -2.06, label: 'Truck Bed Rear Left' },
    ],
  },
};

export function computeVehicleSeatWorldPosition(
  vehicleX: number,
  vehicleYBase: number,
  vehicleZ: number,
  yaw: number,
  seatOffset: Pick<VehicleSeatOffset, 'x' | 'y' | 'z'>,
): { x: number; y: number; z: number } {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  return {
    x: vehicleX + seatOffset.x * cos + seatOffset.z * sin,
    y: vehicleYBase + seatOffset.y,
    z: vehicleZ - seatOffset.x * sin + seatOffset.z * cos,
  };
}

export function computeAngleDelta(targetAngle: number, sourceAngle: number): number {
  let diff = targetAngle - sourceAngle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export const VEHICLE_PITCH_MIN = -0.75; // Look down into cabin/seats/dashboard
export const VEHICLE_PITCH_MAX = 0.82;  // Look up toward roof/sky/tall buildings

export function clampVehicleLookPitch(pitch: number): number {
  return Math.max(VEHICLE_PITCH_MIN, Math.min(VEHICLE_PITCH_MAX, pitch));
}

export function updateVehicleRideYaw(
  currentYaw: number,
  currentVehicleYaw: number,
  lastVehicleYaw: number | null,
  manualDeltaYaw = 0,
): number {
  let yaw = currentYaw + manualDeltaYaw;
  if (lastVehicleYaw !== null) {
    const turnDelta = computeAngleDelta(currentVehicleYaw, lastVehicleYaw);
    yaw += turnDelta;
  }
  return yaw;
}

export function computeVehicleHeadYawOffset(cameraYaw: number, vehicleYaw: number): number {
  // Vehicle forward direction in world space is vehicleYaw.
  // In our coordinate system, looking straight ahead in a vehicle corresponds to cameraYaw = vehicleYaw + Math.PI.
  const rel = computeAngleDelta(cameraYaw - Math.PI, vehicleYaw);
  // Clamp head rotation to realistic human neck range (-0.75 rad to 0.75 rad = ~43 deg)
  return Math.max(-0.75, Math.min(0.75, -rel));
}

export const SWING_SEAT_CAMERA_YAW = Math.PI; // Facing +Z out from the swing set

export function computeSwingHeadYawOffset(
  cameraYaw: number,
  seatCameraYaw: number = SWING_SEAT_CAMERA_YAW,
): number {
  // Full 360-degree head yaw delta relative to the swing seat's forward direction (+Z).
  return computeAngleDelta(cameraYaw, seatCameraYaw);
}

/**
 * Clamps raw mouse / pointer-lock / touch look deltas so lag spikes in
 * emulated browsers (e.g. Browser.lol, Browserling, VNC) never spin the camera.
 */
export function clampCameraLookDelta(
  dx: number,
  dy: number,
  maxAbsDelta = 64,
): { dx: number; dy: number } {
  const safeDx = Number.isFinite(dx) ? Math.max(-maxAbsDelta, Math.min(maxAbsDelta, dx)) : 0;
  const safeDy = Number.isFinite(dy) ? Math.max(-maxAbsDelta, Math.min(maxAbsDelta, dy)) : 0;
  return { dx: safeDx, dy: safeDy };
}

/**
 * Determines when the camera should snap directly to its goal instead of
 * rubber-band lerping (e.g. laggy software GL frames, 1st-person on foot, or teleports).
 */
export function shouldSnapCameraImmediately(params: {
  rawDt: number;
  isSoftwareGl: boolean;
  isFirstPersonOnFoot: boolean;
  distanceToGoal: number;
}): boolean {
  return (
    params.isFirstPersonOnFoot ||
    params.isSoftwareGl ||
    params.rawDt > 0.085 ||
    params.distanceToGoal > 5.0
  );
}
