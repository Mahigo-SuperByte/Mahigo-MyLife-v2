// CONVENTION: Whenever a new update is added to Mahigo MyLife, prepend the latest
// news entry to LATEST_NEWS_CHANGELOG below so MyLife TV, plaza Breaking News
// billboards, and the in-game Changelog always stay synchronized.

export interface DailyAdDef {
  id: string;
  brand: string;
  category: string;
  headline: string;
  tagline: string;
  promo: string;
  locationNote: string;
  bgStart: string;
  bgEnd: string;
  accent: string;
  icon: string;
}

export type NewsCategory =
  | 'BREAKING'
  | 'UPDATE'
  | 'BUILDING'
  | 'VEHICLE'
  | 'FEATURE'
  | 'FIX';

export interface ChangelogNewsItem {
  id: string;
  version: string;
  date: string;
  category: NewsCategory;
  headline: string;
  summary: string;
  isBreaking?: boolean;
}

export interface PlazaBillboardDef {
  id: string;
  name: string;
  x: number;
  z: number;
  yaw: number;
  width: number;
  height: number;
  interactRadius: number;
}

export const CURRENT_GAME_VERSION = 'v2.8.4';

export const DAILY_ADS: DailyAdDef[] = [
  {
    id: 'ad-kfc',
    brand: 'KFC',
    category: 'FOOD & DINING',
    headline: 'Hot & Crispy Zinger Combo!',
    tagline: 'Freshly fried buckets, wings & icy drinks daily in Mahigo Plaza.',
    promo: 'TODAY · 20% OFF BUCKETS',
    locationNote: 'South-West Plaza · Open Daily',
    bgStart: '#991b1b',
    bgEnd: '#dc2626',
    accent: '#fef08a',
    icon: '🍗',
  },
  {
    id: 'ad-krungsri',
    brand: 'Krungsri',
    category: 'BANKING & REWARDS',
    headline: 'Smart Azure Savings & Rewards',
    tagline: 'Instant MhAC transfers, golden perks & friendly service all day.',
    promo: '0% FEE TODAY',
    locationNote: 'East Plaza · Krungsri Lounge',
    bgStart: '#78350f',
    bgEnd: '#d97706',
    accent: '#fef3c7',
    icon: '🏦',
  },
  {
    id: 'ad-artisan',
    brand: 'Artisan',
    category: 'GREEN FASHION',
    headline: 'New Emerald Streetwear Collection',
    tagline: 'Fresh green theme store! Custom hoodies, blazers & accessories for Miis.',
    promo: 'FRESH DROP · IN STORE',
    locationNote: 'East Plaza · Next to Krungsri',
    bgStart: '#064e3b',
    bgEnd: '#16a34a',
    accent: '#bbf7d0',
    icon: '👗',
  },
  {
    id: 'ad-shwapno',
    brand: 'Shwapno',
    category: 'FRESH MARKET',
    headline: 'Farm-Fresh Snacks & Groceries',
    tagline: 'Crisp produce, bubble tea kits & daily essentials right off the fountain.',
    promo: 'FRESH DAILY DEALS',
    locationNote: 'West Plaza · Shwapno Mart',
    bgStart: '#7f1d1d',
    bgEnd: '#dc2626',
    accent: '#fef08a',
    icon: '🛒',
  },
  {
    id: 'ad-cafe-amazon',
    brand: 'Café Amazon',
    category: 'COFFEE & CHILL',
    headline: 'Iced Matcha & Rainforest Brew',
    tagline: 'Unwind under the lanterns with cold espresso, matcha & pastries.',
    promo: 'BUY 1 GET 1 SUNSET',
    locationNote: 'South Plaza · Garden Terrace',
    bgStart: '#065f46',
    bgEnd: '#047857',
    accent: '#fed7aa',
    icon: '☕',
  },
  {
    id: 'ad-tech-hub',
    brand: 'Mahigo Tech Hub',
    category: 'TECH & GAMING',
    headline: 'Next-Gen Gadgets & Mii Cameras',
    tagline: 'Upgrade your gear with cameras, wireless headsets & smart accessories.',
    promo: 'GRAND OPENING!',
    locationNote: 'North-West Plaza · NEW',
    bgStart: '#0c4a6e',
    bgEnd: '#0284c7',
    accent: '#7dd3fc',
    icon: '💻',
  },
  {
    id: 'ad-music-cafe',
    brand: 'Melody Music Café',
    category: 'LIVE ACOUSTIC',
    headline: 'Evening Vinyl & Live Guitar Sessions',
    tagline: 'Grab a latte, strum acoustic chords & enjoy smooth plaza jazz.',
    promo: 'LIVE SET TONIGHT',
    locationNote: 'East Plaza · NEW',
    bgStart: '#4c1d95',
    bgEnd: '#7c3aed',
    accent: '#fde68a',
    icon: '🎸',
  },
  {
    id: 'ad-muji',
    brand: 'Muji',
    category: 'MINIMAL LIVING',
    headline: 'Calm Stationery & Home Goods',
    tagline: 'Notebooks, cozy blankets & minimalist essentials crafted for calm days.',
    promo: 'SIMPLE & TIMELESS',
    locationNote: 'South-East Plaza · Muji',
    bgStart: '#44403c',
    bgEnd: '#78716c',
    accent: '#f5f5f4',
    icon: '📓',
  },
  {
    id: 'ad-cinema',
    brand: 'Star Cineplex',
    category: 'CINEMA HALL',
    headline: 'Big-Screen Premieres & Popcorn',
    tagline: 'Take a seat for live screenings with popcorn, chicken pop & Fanta!',
    promo: 'NOW SHOWING DAILY',
    locationNote: 'South-East Plaza · Cinema Hall',
    bgStart: '#312e81',
    bgEnd: '#4f46e5',
    accent: '#fda4af',
    icon: '🎬',
  },
  {
    id: 'ad-bigc',
    brand: 'BigC',
    category: 'SUPERSTORE',
    headline: 'Mega Plaza Variety & Fruit Baskets',
    tagline: 'Everything from tropical fruits to festival goodies under one roof.',
    promo: 'MEGA WEEKEND SALE',
    locationNote: 'West Plaza · BigC',
    bgStart: '#1e3a8a',
    bgEnd: '#2563eb',
    accent: '#a7f3d0',
    icon: '🛍️',
  },
  {
    id: 'ad-school',
    brand: 'Mahigo Academy',
    category: 'SCHOOL & LEARNING',
    headline: 'Enrollment Open! Classrooms & Bell Tower',
    tagline: 'Join classes with Ms. Nusrat, grab study kits & visit the cozy campus library.',
    promo: 'NEW CAMPUS · OPEN DAILY',
    locationNote: 'South-West Plaza · Empty Grass Lot',
    bgStart: '#7f1d1d',
    bgEnd: '#b91c1c',
    accent: '#fde68a',
    icon: '🏫',
  },
  {
    id: 'ad-photo-booth',
    brand: 'Mahigo Photo Booth',
    category: 'STUDIO & SNAPSHOTS',
    headline: 'Pose, Pick a Backdrop & Save PNGs!',
    tagline: 'Step inside our camera studio with tripod DSLRs, softbox lights & 46 expressions.',
    promo: 'FREE INSTANT SNAPSHOTS',
    locationNote: 'North-East Media District · NEW',
    bgStart: '#701a75',
    bgEnd: '#db2777',
    accent: '#fbcfe8',
    icon: '📸',
  },
];

export const LATEST_NEWS_CHANGELOG: ChangelogNewsItem[] = [
  {
    id: 'news-v284-camera-ost-fix',
    version: 'v2.8.4',
    date: 'Dec 23, 2026',
    category: 'FIX',
    headline: 'Fixed Mobile & Emulated Browser Camera + Building Exit OST Switch!',
    summary:
      'Camera look now clamps lag spikes, isolates multi-touch pointers, prevents accidental Browser.lol/Browserling pointer-lock freezes, adds a dedicated mobile Look pad with Turn buttons, and snaps cleanly at low FPS. Exiting any building now immediately stops the interior track and switches back to the Plaza OST.',
    isBreaking: true,
  },
  {
    id: 'news-v283-about-dialog',
    version: 'v2.8.3',
    date: 'Dec 21, 2026',
    category: 'FEATURE',
    headline: 'New "About Us" Button & About Mahigo MyLife Dialog on Title Screen!',
    summary:
      'Tap "About Us" right from the Title Screen to open the new About Mahigo MyLife dialog showcasing the SonarBangla & Mahigo Internationals story, live plaza stats, OST tracks, Azure Coins, and quick changelog access.',
    isBreaking: true,
  },
  {
    id: 'news-v282-shader-sync-azure-coins',
    version: 'v2.8.2',
    date: 'Dec 21, 2026',
    category: 'UPDATE',
    headline: 'Synced MyLife Head Shaders Everywhere & New White-M Azure Coins!',
    summary:
      'Photo Booth portraits now match MyLife’s ACES tone mapping, RoomEnvironment, and 3-point warm/cool Toon lighting 1:1 alongside your avatar, remote friends, plaza NPCs, and interior staff! Plus, 3D and HUD Azure Coins now gleam with a crisp White "M" and light blue outline.',
    isBreaking: true,
  },
  {
    id: 'news-v281-mii-shader-sync',
    version: 'v2.8.1',
    date: 'Dec 21, 2026',
    category: 'UPDATE',
    headline: 'Mii Head Shaders Synced to MyLife’s World Toon Shader!',
    summary:
      'Every Mii head — your avatar, remote friends, plaza NPCs, Photo Booth portraits, and fallback heads — now shares MyLife’s unified 4-band Toon shading, emissive mapping, and day/night lighting.',
    isBreaking: true,
  },
  {
    id: 'news-v280-photo-booth',
    version: 'v2.8.0',
    date: 'Dec 21, 2026',
    category: 'FEATURE',
    headline: 'New Mahigo Photo Booth: Poses, 46 Expressions & PNG Download!',
    summary:
      'Visit the brand-new Photo Booth studio on the North-East grassy lot featuring a seamless cyclorama backdrop, tripod cameras, and softbox lights. Choose poses, expressions, and custom backdrop colors, shutter the camera, and save instant PNGs!',
    isBreaking: true,
  },
  {
    id: 'news-v270-school-shwapno',
    version: 'v2.7.0',
    date: 'Dec 21, 2026',
    category: 'BUILDING',
    headline: 'Grand Opening: Mahigo Academy School & Red Shwapno Makeover!',
    summary:
      'Mahigo Academy is now open on the spacious South-West grassy lot with a bell tower, classroom desks, chalkboard, Ms. Nusrat, and its own OST! Shwapno Mart & its daily ad also shine in bold signature Red.',
    isBreaking: true,
  },
  {
    id: 'news-v262-billboard-lots',
    version: 'v2.6.2',
    date: 'Dec 21, 2026',
    category: 'UPDATE',
    headline: 'Plaza LED Billboards Relocated to Open Grassy Empty Lots!',
    summary:
      'All four double-sided MyLife TV LED billboards now stand on spacious grassy land outside the ring road and central plaza tiles for clearer walkways and unobstructed sightseeing.',
    isBreaking: true,
  },
  {
    id: 'news-v261-empty-lots',
    version: 'v2.6.1',
    date: 'Dec 21, 2026',
    category: 'BUILDING',
    headline: 'MyLife TV, Tech Hub, Music Café & Police Moved Off Roads to Empty Lots!',
    summary:
      'All four new plaza buildings have been relocated onto spacious grassy lots completely clear of the ring road and boulevards for smooth traffic and easier walking access.',
    isBreaking: true,
  },
  {
    id: 'news-v260-mylife-tv',
    version: 'v2.6.0',
    date: 'Dec 21, 2026',
    category: 'BREAKING',
    headline: 'MyLife TV Launches Live with Plaza Billboards & Breaking News!',
    summary:
      'Four giant double-sided LED billboards now broadcast daily ads (KFC, Krungsri, Artisan, Tech Hub & more) plus live Breaking News tickers across Mahigo Plaza. Watch MyLife TV from the dock, billboards, or home TV!',
    isBreaking: true,
  },
  {
    id: 'news-v260-buildings',
    version: 'v2.6.0',
    date: 'Dec 21, 2026',
    category: 'BUILDING',
    headline: '4 New Buildings Open: MyLife TV Studio, Tech Hub, Music Café & Police!',
    summary:
      'Mahigo Plaza grows to 29 enterable buildings with unique interiors, music tracks, and rooftop beacons: MyLife TV Studio (24/7), Mahigo Tech Hub, Melody Music Café, and Metro Police Station (24/7).',
    isBreaking: true,
  },
  {
    id: 'news-v260-wandering-npcs',
    version: 'v2.6.0',
    date: 'Dec 21, 2026',
    category: 'FEATURE',
    headline: 'Livelier Plaza: 14 New Randomly Wandering Citizens, Birds & Fireflies',
    summary:
      'Dozens of Miis now stroll freely across open plaza walkways using smart random-waypoint wandering, joined by soaring daytime birds and glowing evening fireflies.',
  },
  {
    id: 'news-v260-shaders',
    version: 'v2.6.0',
    date: 'Dec 21, 2026',
    category: 'UPDATE',
    headline: 'Shader Upgrades: Atmospheric Sky Glow, Caustic Fountain & LED Screens',
    summary:
      'Upgraded toon sky scattering, dual-ripple sparkling fountain water, and animated glass-sheen LED broadcast shaders tuned for day, sunset, and night.',
  },
  {
    id: 'news-v260-audio-fix',
    version: 'v2.6.0',
    date: 'Dec 21, 2026',
    category: 'FIX',
    headline: 'Fixed Background Music Stability During Shift+W Sprint & Walking',
    summary:
      'Added a self-healing audio watchdog, safer gain crossfades, larger lookahead buffering, and automatic resume on gameplay keypresses so OSTs stay smooth while running.',
  },
  {
    id: 'news-v250-swing',
    version: 'v2.5.0',
    date: 'Dec 21, 2026',
    category: 'FEATURE',
    headline: '360° Head & Camera Rotation Added to Playground Swing',
    summary:
      'While swinging in the Kids Playground, look freely 360° horizontally and vertically with mouse, arrows, A/D, or joystick while your body stays seated and sways with the chains.',
  },
  {
    id: 'news-v240-vehicles',
    version: 'v2.4.0',
    date: 'Dec 20, 2026',
    category: 'VEHICLE',
    headline: 'New Fleet: Rickshaw, Car, Microbus, Shuttlebus & Multi-Mii Truck',
    summary:
      'Ring road now cruises with 8 rideable open-cabin vehicles including a multi-Mii transportation truck, full horizontal/vertical look view, and smooth vehicle turn tracking.',
  },
  {
    id: 'news-v230-artisan',
    version: 'v2.3.0',
    date: 'Dec 20, 2026',
    category: 'UPDATE',
    headline: 'Artisan Fashion Shop Refreshed in Emerald Green Theme',
    summary:
      'Both the exterior facade and interior showroom of Artisan now showcase a cohesive modern green design.',
  },
];

export const PLAZA_BILLBOARDS: PlazaBillboardDef[] = [
  {
    id: 'billboard-north',
    name: 'North Plaza MyLife TV Billboard',
    x: -28,
    z: -50,
    yaw: 0,
    width: 7.4,
    height: 3.7,
    interactRadius: 5.5,
  },
  {
    id: 'billboard-east',
    name: 'East Plaza Artisan & Krungsri Billboard',
    x: 50,
    z: -14,
    yaw: -Math.PI / 2,
    width: 6.8,
    height: 3.4,
    interactRadius: 5.2,
  },
  {
    id: 'billboard-west',
    name: 'West Plaza Shwapno & KFC Billboard',
    x: -50,
    z: 15,
    yaw: Math.PI / 2,
    width: 6.8,
    height: 3.4,
    interactRadius: 5.2,
  },
  {
    id: 'billboard-south',
    name: 'South Plaza Breaking News Billboard',
    x: -54,
    z: 40,
    yaw: Math.PI * 0.75,
    width: 7.2,
    height: 3.6,
    interactRadius: 5.4,
  },
];

export type BillboardSlide =
  | { kind: 'ad'; ad: DailyAdDef; slideIndex: number; totalSlides: number }
  | { kind: 'news'; news: ChangelogNewsItem; slideIndex: number; totalSlides: number };

/**
 * Pure deterministic rotation between Daily Ads and Breaking News slides for
 * plaza billboards and MyLife TV displays.
 */
export function getBillboardSlideAtTime(
  timeSeconds: number,
  billboardIndex = 0,
  secondsPerSlide = 6,
): BillboardSlide {
  const breakingNews = LATEST_NEWS_CHANGELOG.filter((n) => n.isBreaking);
  const pool: Array<{ kind: 'ad'; ad: DailyAdDef } | { kind: 'news'; news: ChangelogNewsItem }> = [];

  // Interleave Breaking News prominently between Daily Ads
  DAILY_ADS.forEach((ad, idx) => {
    pool.push({ kind: 'ad', ad });
    if (idx % 3 === 1 && breakingNews.length > 0) {
      pool.push({
        kind: 'news',
        news: breakingNews[Math.floor(idx / 3) % breakingNews.length],
      });
    }
  });
  if (breakingNews.length > 0) {
    pool.push({ kind: 'news', news: breakingNews[0] });
  }

  const totalSlides = pool.length;
  const safeSeconds = Number.isFinite(timeSeconds) ? Math.max(0, timeSeconds) : 0;
  const rawIdx = Math.floor(safeSeconds / secondsPerSlide) + billboardIndex * 3;
  const slideIndex = ((rawIdx % totalSlides) + totalSlides) % totalSlides;
  const chosen = pool[slideIndex];

  return chosen.kind === 'ad'
    ? { kind: 'ad', ad: chosen.ad, slideIndex, totalSlides }
    : { kind: 'news', news: chosen.news, slideIndex, totalSlides };
}

export function getBreakingNewsTickerText(): string {
  const items = LATEST_NEWS_CHANGELOG.map((n) =>
    n.isBreaking
      ? `🔴 BREAKING [${n.version}]: ${n.headline}`
      : `★ ${n.version} ${n.category}: ${n.headline}`,
  );
  return items.join('    •    ');
}

export interface MyLifeTvProgram {
  id: string;
  kind: 'news' | 'ad';
  title: string;
  news?: ChangelogNewsItem;
  ad?: DailyAdDef;
}

export function getMyLifeTvPlaylist(): MyLifeTvProgram[] {
  const playlist: MyLifeTvProgram[] = [];
  const newsCount = LATEST_NEWS_CHANGELOG.length;
  const adCount = DAILY_ADS.length;
  const maxLen = Math.max(newsCount, adCount);

  for (let i = 0; i < maxLen; i++) {
    if (i < newsCount) {
      const n = LATEST_NEWS_CHANGELOG[i];
      playlist.push({
        id: `prog-news-${n.id}`,
        kind: 'news',
        title: n.headline,
        news: n,
      });
    }
    if (i < adCount) {
      const a = DAILY_ADS[i];
      playlist.push({
        id: `prog-ad-${a.id}`,
        kind: 'ad',
        title: `${a.brand} — ${a.headline}`,
        ad: a,
      });
    }
  }
  return playlist;
}
