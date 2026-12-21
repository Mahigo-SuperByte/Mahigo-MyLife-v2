export type GameScreenState = 'title' | 'playing' | 'paused';

export type CameraPOV = '1st' | '2nd' | '3rd';

export type WorldZone =
  | 'plaza'
  | 'home'
  | 'home_maple'
  | 'home_bluebell'
  | 'home_rose'
  | 'apartment_2a'
  | 'apartment_1b'
  | 'shwapno'
  | 'artisan'
  | 'tilottoma'
  | 'kfc'
  | 'muji'
  | 'bigc'
  | 'krungsri'
  | 'cafe_amazon'
  | 'hospital'
  | 'mosque'
  | 'mandir'
  | 'shinto'
  | 'church'
  | 'bengali_store'
  | 'fuchkawala'
  | 'chai_stall'
  | 'book_bazaar'
  | 'mishti_ghar'
  | 'bakery'
  | 'cinema'
  | 'mylife_tv'
  | 'tech_hub'
  | 'music_cafe'
  | 'police_station'
  | 'school'
  | 'photo_booth';

export type MiiImportMethod = 'pnid' | 'nnid' | 'cmoc' | 'raw' | 'preset';

export type MiiShaderType = 'mylife' | 'switch' | 'wiiu' | 'miitomo' | '3ds';

export type DayCyclePhase = 'dawn' | 'sunrise' | 'day' | 'sunset' | 'night' | 'midnight';

export type WorldClockMode = 'utc' | 'ewc';

export type PlaygroundActivityId = 'swing' | 'slide' | 'seesaw' | 'merry_go_round' | 'sandbox';

export interface DayCycleConfig {
  phase: DayCyclePhase;
  syncRealTime: boolean;
  clockMode: WorldClockMode;
  ewcMinutes: number;
  timeLabel: string;
  utcOffsetLabel?: string;
}

export type AccessoryId = 'none' | 'cap' | 'headphones' | 'crown' | 'backpack';

export type OutfitStyleId =
  | 'default'
  | 'shirt_skirt'
  | 'blazer'
  | 'hoodie'
  | 'sweater'
  | 'crop_top'
  | 'panjabi';

export type CarriedItemId =
  | 'none'
  | 'umbrella'
  | 'lantern'
  | 'camera'
  | 'football'
  | 'guitar'
  | 'bubble_tea'
  | 'mango_lassi'
  | 'biryani_box'
  | 'matcha_mochi'
  | 'kfc_bucket'
  | 'fruit_basket'
  | 'gold_bar'
  | 'notebook_pen'
  | 'iced_matcha'
  | 'fuchka_plate'
  | 'popcorn_cup'
  | 'chicken_pop'
  | 'fanta_soda'
  | 'croissant_plate'
  | 'first_aid'
  | 'attar_bottle';

export interface PlayerCondition {
  energy: number;    // 0..100
  mood: number;      // 0..100
  hydration: number; // 0..100
}

export interface CarriedItemDef {
  id: CarriedItemId;
  name: string;
  actionLabel: string;
  icon: string;
  description: string;
  expressionIndex: number;
  sfxKind: 'sip' | 'eat' | 'shutter' | 'strum' | 'bounce' | 'toggle';
  energyDelta?: number;
  moodDelta?: number;
  hydrationDelta?: number;
  shopItemId?: string;
  color: string;
  /** Starter items are always available to equip; shop items unlock on purchase. */
  starter: boolean;
}

export interface MiiPreset {
  id: string;
  label: string;
  sourceLabel: string;
  miiName: string;
  country: string;
  storeData: string;
  shirtColor: string;
  pantsColor: string;
}

export interface PlayerAvatarConfig {
  displayName: string;
  country: string;
  miiName: string;
  miiStoreData: string;
  miiSourceId: string;
  shaderType: MiiShaderType;
  texResolution: number;
  shirtColor: string;
  pantsColor: string;
  outfitId: string;
  outfitStyle?: OutfitStyleId;
  accessoryId: AccessoryId;
  carriedItemId?: CarriedItemId;
}

export interface PlayerProgress {
  azureCoins: number;
  ownedBuildings: string[];
  inventory: string[];
}

export interface AppSettings {
  musicEnabled: boolean;
  language: string; // ISO code from SUPPORTED_LANGUAGES (af..zu, bn)
  fontFamily?: string; // Font ID from GAME_FONTS
  timeSyncClock?: boolean; // true = Country real-time UTC offset synced to World Time, false = EWC (Easiest World Clock)
}

export interface DroppedItemState {
  id: string;
  itemId: CarriedItemId;
  zone: WorldZone;
  x: number;
  y: number;
  z: number;
}

export interface RemotePlayerState {
  id: string;
  displayName: string;
  country: string;
  miiName: string;
  miiStoreData: string;
  shirtColor: string;
  pantsColor: string;
  outfitId: string;
  outfitStyle?: OutfitStyleId;
  accessoryId: AccessoryId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  expression: number;
  zone: WorldZone;
  isMoving: boolean;
  isSprinting: boolean;
  isJumping: boolean;
  isSneaking?: boolean;
  carriedItemId?: CarriedItemId;
  peerId?: string;
  worldCode?: string;
  updatedAt: number;
}

export interface ChatMessageItem {
  id: string;
  authorId: string;
  authorName: string;
  country: string;
  channel: 'plaza' | 'global' | 'friends';
  text: string;
  timestamp: number;
  source?: 'ws' | 'peer' | 'cloud';
}

export interface BuildingDefinition {
  id: string;
  name: string;
  subtitle: string;
  zone: WorldZone;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  doorX: number;
  doorZ: number;
  facingYaw: number;
  price: number;
  isHomeLike: boolean;
  accentColor: string;
  description: string;
}

export type StoreBuildingId =
  | 'shwapno'
  | 'artisan'
  | 'tilottoma'
  | 'kfc'
  | 'muji'
  | 'bigc'
  | 'krungsri'
  | 'cafe_amazon'
  | 'hospital'
  | 'mosque'
  | 'mandir'
  | 'shinto'
  | 'church'
  | 'bengali_store'
  | 'fuchkawala'
  | 'chai_stall'
  | 'book_bazaar'
  | 'mishti_ghar'
  | 'bakery'
  | 'cinema'
  | 'mylife_tv'
  | 'tech_hub'
  | 'music_cafe'
  | 'police_station'
  | 'school'
  | 'photo_booth';

export interface ShopItem {
  id: string;
  buildingId: StoreBuildingId;
  name: string;
  price: number;
  category:
    | 'food'
    | 'outfit'
    | 'sanitary'
    | 'stationery'
    | 'grocery'
    | 'banking'
    | 'cafe'
    | 'medical'
    | 'heritage'
    | 'street_food'
    | 'books'
    | 'entertainment';
  description: string;
  shirtColor?: string;
  pantsColor?: string;
  accessoryId?: AccessoryId;
  outfitStyle?: OutfitStyleId;
  carriedItemId?: CarriedItemId;
}

export interface NpcDefinition {
  id: string;
  name: string;
  role: string;
  country?: string;
  buildingId?: StoreBuildingId;
  zone: WorldZone;
  x: number;
  z: number;
  yaw: number;
  miiStoreData: string;
  shirtColor: string;
  pantsColor: string;
  accessoryId?: AccessoryId;
  defaultExpression?: number;
  patrolCenter?: [number, number];
  patrolRadius?: number;
  randomWander?: boolean;
  wanderRadius?: number;
  greeting: string;
  isKid?: boolean;
  scale?: number;
  residentHomeId?: WorldZone;
  residentHomeLabel?: string;
}

export type OstTrackId =
  | 'title'
  | 'plaza'
  | 'skyline'
  | 'home'
  | 'market'
  | 'kfc_crispy'
  | 'muji_minimal'
  | 'bigc_super'
  | 'krungsri_lounge'
  | 'cafe_amazon'
  | 'shwapno_mart'
  | 'artisan_runway'
  | 'tilottoma_spa'
  | 'hospital_care'
  | 'mosque_peace'
  | 'mandir_devotion'
  | 'shinto_shrine'
  | 'church_hymn'
  | 'bangabazar_folk'
  | 'fuchka_street'
  | 'chai_adda'
  | 'book_library'
  | 'mishti_fest'
  | 'bakery_waltz'
  | 'cinema_premiere'
  | 'mylife_tv_news'
  | 'tech_hub_synth'
  | 'music_cafe_jazz'
  | 'police_patrol'
  | 'school_days'
  | 'photo_studio';

export interface OstTrackInfo {
  id: OstTrackId;
  title: string;
  bpm: number;
  mood: string;
}

export interface PvpHitEvent {
  attackerId: string;
  attackerName: string;
  targetId: string;
  damage: number;
  knockbackX: number;
  knockbackZ: number;
  timestamp: number;
}
