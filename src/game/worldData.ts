import type {
  BuildingDefinition,
  CarriedItemDef,
  DayCyclePhase,
  DroppedItemState,
  NpcDefinition,
  OstTrackId,
  OstTrackInfo,
  ShopItem,
  WorldZone,
} from './types';
import { MII_PRESETS } from './miiUtils';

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
  'Malaysia',
  'Indonesia',
  'Singapore',
  'Italy',
  'Spain',
] as const;

export const COUNTRIES = [...SAARC_COUNTRIES, ...GLOBAL_COUNTRIES] as const;

export interface CountryInfo {
  name: string;
  flag: string;
  region: 'SAARC' | 'Global';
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
  Malaysia: {
    name: 'Malaysia',
    flag: '🇲🇾',
    region: 'Global',
    greeting: 'Selamat Datang!',
    capital: 'Kuala Lumpur',
    accent: '#e11d48',
  },
  Indonesia: {
    name: 'Indonesia',
    flag: '🇮🇩',
    region: 'Global',
    greeting: 'Selamat Datang!',
    capital: 'Jakarta',
    accent: '#ef4444',
  },
  Singapore: {
    name: 'Singapore',
    flag: '🇸🇬',
    region: 'Global',
    greeting: 'Welcome!',
    capital: 'Singapore',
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

export function getCurrentDayCyclePhase(now: Date = new Date()): {
  phase: DayCyclePhase;
  timeLabel: string;
  progress: number;
} {
  const hours = now.getHours();
  const minutes = now.getMinutes();
  const totalMin = hours * 60 + minutes;
  const timeLabel = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;

  let phase: DayCyclePhase = 'day';
  if (totalMin >= 0 && totalMin < 300) {
    // 00:00 - 04:59
    phase = 'midnight';
  } else if (totalMin >= 300 && totalMin < 420) {
    // 05:00 - 06:59
    phase = 'dawn';
  } else if (totalMin >= 420 && totalMin < 540) {
    // 07:00 - 08:59
    phase = 'sunrise';
  } else if (totalMin >= 540 && totalMin < 1020) {
    // 09:00 - 16:59
    phase = 'day';
  } else if (totalMin >= 1020 && totalMin < 1170) {
    // 17:00 - 19:29
    phase = 'sunset';
  } else {
    // 19:30 - 23:59
    phase = 'night';
  }

  return { phase, timeLabel, progress: totalMin / 1440 };
}

export const OST_TRACKS: OstTrackInfo[] = [
  { id: 'plaza', title: 'Mahigo Plaza Breeze', bpm: 112, mood: 'Sunny Switch Promenade' },
  { id: 'skyline', title: 'Internationals Skyline', bpm: 118, mood: 'Groovy Rhodes & Bass' },
  { id: 'home', title: 'Cozy Home Lounge', bpm: 92, mood: 'Warm Afternoon Bossa' },
  { id: 'market', title: 'Night Market Lanterns', bpm: 106, mood: 'Dreamy Synth Pop' },
];

/**
 * Syncs background OST track to the current world Day/Night phase and Zone:
 * - Inside Home/Apartments: Cozy Home Lounge ('home')
 * - Night / Midnight: Night Market Lanterns ('market')
 * - Day / Dawn / Sunrise / Sunset: Mahigo Plaza Breeze ('plaza')
 */
export function getSyncedTrackForPhase(phase: DayCyclePhase, zone: WorldZone): OstTrackId {
  if (zone === 'home' || zone === 'apartment_2a' || zone === 'apartment_1b') {
    return 'home';
  }
  if (phase === 'night' || phase === 'midnight') {
    return 'market';
  }
  return 'plaza';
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
    name: 'Mahigo Skyline Apartments',
    subtitle: 'International Suite 2A',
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
    description: 'Luxury global apartment tower overlooking Mahigo Plaza. Pure 3D penthouse inside.',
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
    accentColor: '#16a34a',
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
    accentColor: '#ec4899',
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
  },
  {
    id: 'shwapno-biryani-box',
    buildingId: 'shwapno',
    name: 'Kacchi Bento Box',
    price: 30,
    category: 'food',
    description: 'Aromatic festive meal packed fresh at Shwapno Food Mart.',
  },
  {
    id: 'shwapno-matcha-mochi',
    buildingId: 'shwapno',
    name: 'Tokyo Matcha Mochi',
    price: 25,
    category: 'food',
    description: 'Soft international dessert from the Mahigo World Aisle.',
  },
  // Artisan (Dress Shop)
  {
    id: 'artisan-azure-blazer',
    buildingId: 'artisan',
    name: 'Mahigo Azure Jacket',
    price: 60,
    category: 'outfit',
    description: 'Signature Mahigo Internationals sky-azure jacket & slate trousers.',
    shirtColor: '#0284c7',
    pantsColor: '#1e293b',
  },
  {
    id: 'artisan-sakura-hoodie',
    buildingId: 'artisan',
    name: 'Sakura Street Hoodie',
    price: 75,
    category: 'outfit',
    description: 'Vibrant rose-coral pullover with charcoal joggers.',
    shirtColor: '#f43f5e',
    pantsColor: '#27272a',
    accessoryId: 'headphones',
  },
  {
    id: 'artisan-royal-panjabi',
    buildingId: 'artisan',
    name: 'Emerald Royal Tunic',
    price: 95,
    category: 'outfit',
    description: 'Tailored emerald heritage tunic with golden crown accent.',
    shirtColor: '#059669',
    pantsColor: '#f8fafc',
    accessoryId: 'crown',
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
    greeting: 'Welcome to Shwapno Food Mart! Grab fresh snacks or buy the Shwapno Store Deed with Azure Coins.',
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

export function getZoneColliders(zone: WorldZone): AABB[] {
  if (zone === 'plaza') {
    const boxes: AABB[] = BUILDINGS.map((b) => ({
      minX: b.x - b.width / 2 - 0.35,
      maxX: b.x + b.width / 2 + 0.35,
      minZ: b.z - b.depth / 2 - 0.35,
      maxZ: b.z + b.depth / 2 + 0.35,
    }));
    // Central fountain collider
    boxes.push({ minX: -3.6, maxX: 3.6, minZ: -3.6, maxZ: 3.6 });
    // SAARC & World Flight Departure Kiosk collider at (0, -8.8)
    boxes.push({ minX: -1.9, maxX: 1.9, minZ: -9.55, maxZ: -8.05 });
    return boxes;
  }

  // Interior room furniture colliders (room spans x: -6.5..6.5, z: -6.5..6.5)
  if (zone === 'home' || zone === 'apartment_2a' || zone === 'apartment_1b') {
    return [
      // Sofa
      { minX: -4.2, maxX: -0.8, minZ: -4.8, maxZ: -2.9 },
      // TV Stand
      { minX: -3.85, maxX: -1.15, minZ: -6.65, maxZ: -5.8 },
      // Bed
      { minX: 2.2, maxX: 5.8, minZ: -5.6, maxZ: -2.4 },
      // Kitchen counter
      { minX: -5.8, maxX: -2.5, minZ: 1.8, maxZ: 5.2 },
    ];
  }

  // Shop interior counters & merchandise shelves
  return [
    { minX: -2.5, maxX: 2.5, minZ: -4.2, maxZ: -2.8 },
    { minX: -5.0, maxX: -3.4, minZ: -6.2, maxZ: -5.4 },
    { minX: -0.8, maxX: 0.8, minZ: -6.2, maxZ: -5.4 },
    { minX: 3.4, maxX: 5.0, minZ: -6.2, maxZ: -5.4 },
  ];
}

export function getZoneCircleColliders(zone: WorldZone): CircleCollider[] {
  if (zone === 'plaza') {
    const circles: CircleCollider[] = [
      // Central round fountain basin outer rim
      { x: 0, z: 0, radius: 3.85 },
    ];
    // 8 SAARC Flagpoles
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + 0.35;
      circles.push({ x: Math.cos(angle) * 9.8, z: Math.sin(angle) * 9.8, radius: 0.28 });
    }
    // 8 Street Lantern posts
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + 0.15;
      circles.push({ x: Math.cos(angle) * 20, z: Math.sin(angle) * 20, radius: 0.32 });
    }
    // 26 Instanced Toon Trees (trunk colliders matching worldBuilder.ts exact math)
    for (let i = 0; i < 26; i++) {
      const angle = (i / 26) * Math.PI * 2;
      const rad = 36 + (i % 3) * 5;
      const s = 0.88 + ((i * 37) % 30) / 100;
      circles.push({ x: Math.cos(angle) * rad, z: Math.sin(angle) * rad, radius: 0.42 * s });
    }
    return circles;
  }

  if (zone === 'home' || zone === 'apartment_2a' || zone === 'apartment_1b') {
    // Interactive floor lamp base
    return [{ x: 4.5, z: 0.5, radius: 0.38 }];
  }

  return [];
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
  const bound = zone === 'plaza' ? 46 : 6.1;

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
      const penLeft = Math.abs(nextX - minX);
      const penRight = Math.abs(maxX - nextX);
      const penTop = Math.abs(nextZ - minZ);
      const penBottom = Math.abs(maxZ - nextZ);
      const minPen = Math.min(penLeft, penRight, penTop, penBottom);

      if (minPen === penLeft) nextX = minX;
      else if (minPen === penRight) nextX = maxX;
      else if (minPen === penTop) nextZ = minZ;
      else nextZ = maxZ;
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

export type InteractTarget =
  | { type: 'enter_building'; building: BuildingDefinition; label: string }
  | { type: 'exit_building'; fromZone: WorldZone; label: string }
  | { type: 'talk_npc'; npc: NpcDefinition; label: string }
  | { type: 'toggle_lamp'; label: string }
  | { type: 'sit_sofa'; label: string }
  | { type: 'bed_sleep'; label: string }
  | { type: 'bed_sit'; label: string }
  | { type: 'pickup_item'; dropped: DroppedItemState; label: string }
  | { type: 'travel_portal'; label: string };

export function findNearestInteractable(
  x: number,
  z: number,
  zone: WorldZone,
  liveNpcPositions?: Array<{ id: string; x: number; z: number }>,
  dayPhase?: DayCyclePhase,
  droppedItems?: DroppedItemState[],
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
    let bestDist = 3.2;
    let best: InteractTarget | null = null;

    // Check SAARC & World International Flight Terminal
    const travelDist = Math.hypot(x - 0, z - (-8.8));
    if (travelDist < 3.2 && travelDist < bestDist) {
      bestDist = travelDist;
      best = {
        type: 'travel_portal',
        label: 'Fly to SAARC / World Countries (Press E)',
      };
    }

    for (const b of BUILDINGS) {
      const d = Math.hypot(x - b.doorX, z - b.doorZ);
      if (d < bestDist) {
        bestDist = d;
        best = {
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
    return {
      type: 'exit_building',
      fromZone: zone,
      label: 'Exit to Mahigo Plaza',
    };
  }

  if (zone === 'home' || zone === 'apartment_2a' || zone === 'apartment_1b') {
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
  } else {
    // Inside shop: cashier NPC at (0, -2.0)
    const matchingNpc = NPCS.find((n) => n.buildingId === zone);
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
