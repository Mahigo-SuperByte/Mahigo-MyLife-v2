import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FFL_ALL_EXPRESSIONS_FLAG,
  MII_EXPRESSIONS,
  clampExpressionIndex,
  getApiExpressionIndex,
  getBaseExpressionIndex,
  getExpressionName,
  resolveAutoExpression,
} from './expressions';
import {
  MII_PRESETS,
  NETWORK_MII_DIRECTORY,
  buildMiiGlbUrl,
  buildMiiLookupUrl,
  hexToBase64,
  normalizeMiiStoreData,
  pickRandomNetworkMii,
} from './miiUtils';
import { isMobileTouchDeviceSignals } from './device';
import {
  CURRENT_GAME_VERSION,
  DAILY_ADS,
  LATEST_NEWS_CHANGELOG,
  PLAZA_BILLBOARDS,
  getBillboardSlideAtTime,
  getBreakingNewsTickerText,
  getMyLifeTvPlaylist,
} from './mylifeMedia';
import {
  PHOTO_BOOTH_BACKDROPS,
  PHOTO_BOOTH_POSES,
  buildPhotoFileName,
  computePhotoBoothPose,
} from './photoBooth';
import {
  ASEAN_COUNTRIES,
  BUILDINGS,
  CARRIED_ITEMS,
  FAMILY_HOME_ZONES,
  MAHIGO_INTERNATIONALS_COUNTRIES,
  NPCS,
  NPC_APARTMENT_DOOR,
  OST_TRACKS,
  PLAYGROUND_ACTIVITIES,
  PLAYGROUND_WARP_POINT,
  PLAZA_VENDING_MACHINES,
  SAARC_COUNTRIES,
  SHOP_ITEMS,
  SWING_SEAT_CAMERA_YAW,
  VEHICLE_SEAT_LAYOUTS,
  VENDING_ITEMS,
  advanceEwcClockMinutes,
  areVehiclesActiveInPhase,
  clampCameraLookDelta,
  clampVehicleLookPitch,
  computeAngleDelta,
  computeSwingHeadYawOffset,
  computeVehicleHeadYawOffset,
  computeVehicleSeatWorldPosition,
  findNearestInteractable,
  getBuildingClosedNotice,
  getCountryWorldTheme,
  getCurrentDayCyclePhase,
  getInteriorEmployeePlacements,
  getNpcDoorSpawn,
  getNpcPhaseGreeting,
  getNpcResidenceInfo,
  getPhaseStartMinutes,
  getPlazaSeatInteractables,
  getSpawnForZone,
  getSyncedTrackForPhase,
  getUtcDayCyclePhase,
  getZoneCircleColliders,
  getZoneColliders,
  isBuildingClosedForSleep,
  isEmployeeLivingInsideBuilding,
  isNpcSleepPhase,
  isShiftSneakingWhenIdle,
  isStreetlightActivePhase,
  pickNightResidenceForNpc,
  resolveMovement,
  resolveWorldClockState,
  shouldSnapCameraImmediately,
  updateVehicleRideYaw,
} from './worldData';
import { purchaseBuildingDeed, purchaseShopItem } from './economy';
import { formatWorldCode, parseWorldCode } from './worldCode';
import { SUPPORTED_LANGUAGES, getUiStrings } from './i18n';
import { GAME_FONTS, getGameFontOption } from './fonts';
import { isHomeLikeZone } from './worldData';

test('supports all 46 FFL, Miitomo AFL, Extended AFL & Custom expressions (0-45) with exact indices and 0-9 hotkeys', () => {
  const expectedNames = [
    'Normal',
    'Smile',
    'Anger',
    'Sorrow',
    'Surprise',
    'Blink',
    'Open Mouth',
    'Smile Open Mouth',
    'Anger Open Mouth',
    'Sorrow Open Mouth',
    'Surprise Open Mouth',
    'Blink Open Mouth',
    'Wink Left',
    'Wink Right',
    'Wink Left Open Mouth',
    'Wink Right Open Mouth',
    'Like Wink Left',
    'Like Wink Right',
    'Frustrated',
    'Love',
    'Cheeky',
    'Resolve',
    'Raspberry',
    'Dog',
    'Money',
    'Confused',
    'Blank',
    'Stunned',
    'Disgusted',
    'Cry',
    'Laugh',
    'Smug',
    'Furious',
    'Sleep',
    'Dizzy',
    'Shocked',
    'Scream',
    'Pleading',
    'Faceless',
    'Chuckled',
    'Sparkle',
    'Blushing',
    'Frosty',
    'Golden',
    'Yawn',
    'Ghostly',
  ];
  assert.equal(MII_EXPRESSIONS.length, 46);
  expectedNames.forEach((name, idx) => {
    assert.equal(MII_EXPRESSIONS[idx].index, idx);
    assert.equal(MII_EXPRESSIONS[idx].name, name);
    const expectedCat =
      idx < 19 ? 'FFL' : idx < 28 ? 'Miitomo AFL' : idx < 38 ? 'Extended AFL' : 'Custom';
    assert.equal(MII_EXPRESSIONS[idx].category, expectedCat);
    if (idx <= 9) {
      assert.equal(MII_EXPRESSIONS[idx].hotkey, String(idx));
    }
  });
  assert.equal(clampExpressionIndex(-5), 0);
  assert.equal(clampExpressionIndex(99), 45);
  assert.equal(getExpressionName(16), 'Like Wink Left');
  assert.equal(getBaseExpressionIndex(28), 18); // Disgusted -> Frustrated
  assert.equal(getBaseExpressionIndex(29), 9);  // Cry -> Sorrow Open Mouth
  assert.equal(getBaseExpressionIndex(30), 7); // Laugh -> Smile Open Mouth
  assert.equal(getBaseExpressionIndex(31), 20); // Smug -> Cheeky
  assert.equal(getBaseExpressionIndex(32), 8);  // Furious -> Anger Open Mouth
  assert.equal(getBaseExpressionIndex(33), 5);  // Sleep -> Blink
  assert.equal(getBaseExpressionIndex(34), 27); // Dizzy -> Stunned (never blank/faceless)
  assert.equal(MII_EXPRESSIONS[34].faceless ?? false, false); // Dizzy has spiral eyes and wobbly mouth
  assert.equal(getBaseExpressionIndex(35), 27); // Shocked -> Stunned
  assert.equal(getBaseExpressionIndex(36), 10); // Scream -> Surprise Open Mouth
  assert.equal(getBaseExpressionIndex(37), 3);  // Pleading -> Sorrow
  assert.equal(MII_EXPRESSIONS[28].tintColor, '#7ed957');
  assert.equal(MII_EXPRESSIONS[32].tintColor, '#ff5252');
  assert.equal(MII_EXPRESSIONS[29].fx, 'tears');
  assert.equal(MII_EXPRESSIONS[30].fx, 'bounce');
  assert.equal(MII_EXPRESSIONS[33].fx, 'sleep_z');
  assert.equal(MII_EXPRESSIONS[34].fx, 'dizzy_stars');
  assert.equal(MII_EXPRESSIONS[38].faceless, true); // Faceless is the true blank
  assert.equal(MII_EXPRESSIONS[39].fx, 'bounce');
  assert.equal(MII_EXPRESSIONS[40].fx, 'sparkle');
});

test('supports all 8 SAARC member countries and 6-phase real-time day/night clock mapping', () => {
  assert.deepEqual([...SAARC_COUNTRIES], [
    'Afghanistan',
    'Bangladesh',
    'Bhutan',
    'India',
    'Maldives',
    'Nepal',
    'Pakistan',
    'Sri Lanka',
  ]);

  assert.equal(getCurrentDayCyclePhase(new Date(2026, 0, 1, 2, 0)).phase, 'midnight');
  assert.equal(getCurrentDayCyclePhase(new Date(2026, 0, 1, 5, 30)).phase, 'dawn');
  assert.equal(getCurrentDayCyclePhase(new Date(2026, 0, 1, 7, 15)).phase, 'sunrise');
  assert.equal(getCurrentDayCyclePhase(new Date(2026, 0, 1, 13, 0)).phase, 'day');
  assert.equal(getCurrentDayCyclePhase(new Date(2026, 0, 1, 18, 0)).phase, 'sunset');
  assert.equal(getCurrentDayCyclePhase(new Date(2026, 0, 1, 21, 30)).phase, 'night');

  // Music Sync: Night/Midnight -> Night Market Lanterns, Day -> Mahigo Plaza Breeze, Home -> Cozy Home Lounge
  assert.equal(getSyncedTrackForPhase('night', 'plaza'), 'market');
  assert.equal(getSyncedTrackForPhase('midnight', 'plaza'), 'market');
  assert.equal(getSyncedTrackForPhase('day', 'plaza'), 'plaza');
  assert.equal(getSyncedTrackForPhase('sunrise', 'plaza'), 'plaza');
  assert.equal(getSyncedTrackForPhase('night', 'home'), 'home');
});

test('gameplay-driven expression state machine prioritizes manual, emotes, jump, sprint, blink', () => {
  assert.equal(
    resolveAutoExpression({
      isSprinting: true,
      isJumping: true,
      isFalling: false,
      isHazard: false,
      activeEmote: null,
      isBlinking: true,
      manualExpression: 24,
    }),
    24,
  );
  assert.equal(
    resolveAutoExpression({
      isSprinting: false,
      isJumping: true,
      isFalling: false,
      isHazard: false,
      activeEmote: null,
      isBlinking: false,
      manualExpression: null,
    }),
    4,
  );
  assert.equal(
    resolveAutoExpression({
      isSprinting: true,
      isJumping: false,
      isFalling: false,
      isHazard: false,
      activeEmote: null,
      isBlinking: false,
      manualExpression: null,
    }),
    7,
  );
  assert.equal(
    resolveAutoExpression({
      isSprinting: false,
      isJumping: false,
      isFalling: false,
      isHazard: false,
      activeEmote: null,
      isBlinking: true,
      manualExpression: null,
    }),
    5,
  );
  // Action sync checks
  assert.equal(
    resolveAutoExpression({
      isSprinting: false,
      isJumping: false,
      isFalling: false,
      isHazard: false,
      activeEmote: null,
      activeAction: 'bump',
      isBlinking: false,
      manualExpression: null,
    }),
    34,
  );
  assert.equal(
    resolveAutoExpression({
      isSprinting: false,
      isJumping: false,
      isFalling: false,
      isHazard: false,
      activeEmote: null,
      activeAction: 'sip',
      isBlinking: false,
      manualExpression: null,
    }),
    22,
  );
});

test('Mii StoreData normalization handles hex, base64, URL extraction, and mahir7532 preset', () => {
  assert.equal(MII_PRESETS[0].sourceLabel, 'Pretendo ID: mahir7532');
  const hexSample = '00'.repeat(48);
  const b64 = hexToBase64(hexSample);
  assert.equal(normalizeMiiStoreData(hexSample), b64);

  assert.equal(FFL_ALL_EXPRESSIONS_FLAG, 0x0fffffff);
  assert.equal(getApiExpressionIndex(9), 9);
  assert.equal(getApiExpressionIndex(10), 10);
  assert.equal(getApiExpressionIndex(19), 25);
  assert.equal(getApiExpressionIndex(22), 45);
  assert.equal(getApiExpressionIndex(27), 69);

  const loveUrl = buildMiiGlbUrl({
    storeData: MII_PRESETS[0].storeData,
    expression: 19,
    shaderType: 'switch',
    texResolution: 512,
  });
  assert.match(loveUrl, /https:\/\/mii-unsecure\.ariankordi\.net\/miis\/image\.glb/);
  assert.match(loveUrl, /expression=25/);

  const raspberryUrl = buildMiiGlbUrl({
    storeData: MII_PRESETS[0].storeData,
    expression: 22,
    shaderType: 'switch',
    texResolution: 512,
  });
  assert.match(raspberryUrl, /expression=45/);

  const pnidUrl = buildMiiLookupUrl('pnid', 'mahir7532');
  assert.equal(pnidUrl, 'https://mii-unsecure.ariankordi.net/mii_data/mahir7532?api_id=1');
});

test('plaza movement resolves collisions and detects building door & interior exit triggers', () => {
  const spawn = getSpawnForZone('plaza');
  assert.equal(spawn.x, 0);
  assert.equal(spawn.z, 14);

  // Moving into central fountain collider pushes player outside and reports collided
  const moved = resolveMovement(3.8, 0, -2.0, 0, 'plaza');
  assert.ok(moved.x >= 3.55);
  assert.equal(moved.collided, true);

  // Plaza includes circle colliders for fountain (1) + 8 SAARC + 10 ASEAN flagpoles + 8 lanterns + 26 outer trees
  // + 16 extra trees/palms/sakura + 8 cafe patios + 12 planters + 6 trash bins + 12 avenue lamps + 16 bollards + 6 playground columns + 8 billboard legs = 137
  assert.equal(getZoneCircleColliders('plaza').length, 137);

  // Moving into Jasmine NPC dynamic circle collider pushes player outside
  const npcHit = resolveMovement(0, 0, 0.2, 0, 'plaza', 0.55, [{ x: 0.4, z: 0, radius: 0.48 }]);
  assert.equal(npcHit.collided, true);

  // Flight Departure Kiosk collider at (0, -8.8)
  const kioskHit = resolveMovement(0, -7.2, 0, -1.6, 'plaza');
  assert.equal(kioskHit.collided, true);

  // Verify Jasmine and new plaza NPCs exist and carried items catalog is populated
  assert.ok(NPCS.some((n) => n.name === 'Jasmine'));
  assert.ok(NPCS.length >= 8);
  assert.ok(CARRIED_ITEMS.some((i) => i.id === 'bubble_tea' && i.starter));
  assert.ok(CARRIED_ITEMS.some((i) => i.id === 'lantern' && i.starter));

  const home = BUILDINGS.find((b) => b.id === 'home')!;
  const nearHomeDoor = findNearestInteractable(home.doorX, home.doorZ + 0.5, 'plaza');
  assert.ok(nearHomeDoor && nearHomeDoor.type === 'enter_building' && nearHomeDoor.building.id === 'home');

  const nearHomeExit = findNearestInteractable(0, 5.4, 'home');
  assert.ok(nearHomeExit && nearHomeExit.type === 'exit_building' && nearHomeExit.fromZone === 'home');
});

test('Azure Coin economy handles purchasing items and building deeds', () => {
  const shwapno = BUILDINGS.find((b) => b.id === 'shwapno')!;
  const lassi = SHOP_ITEMS.find((i) => i.id === 'shwapno-mango-lassi')!;

  const initial = { azureCoins: 350, ownedBuildings: ['home'], inventory: [] };
  const boughtItem = purchaseShopItem(initial, lassi);
  assert.equal(boughtItem.ok, true);
  assert.equal(boughtItem.nextProgress.azureCoins, 335);
  assert.deepEqual(boughtItem.nextProgress.inventory, ['shwapno-mango-lassi']);

  const boughtBuilding = purchaseBuildingDeed(boughtItem.nextProgress, shwapno);
  assert.equal(boughtBuilding.ok, true);
  assert.equal(boughtBuilding.nextProgress.azureCoins, 15);
  assert.ok(boughtBuilding.nextProgress.ownedBuildings.includes('shwapno'));

  // Insufficient funds
  const artisan = BUILDINGS.find((b) => b.id === 'artisan')!;
  const failed = purchaseBuildingDeed(boughtBuilding.nextProgress, artisan);
  assert.equal(failed.ok, false);
});

test('World Code WLD[Peer Code], Afrikaans-to-Zulu + Bengali i18n, SAARC world themes, bed sleep/sit, and dropped item pickup', () => {
  // World Code formatting & parsing
  assert.equal(formatWorldCode('mahigo-abc123'), 'WLDmahigo-abc123');
  assert.equal(formatWorldCode('WLDmahigo-abc123'), 'WLDmahigo-abc123');
  assert.equal(parseWorldCode('WLDmahigo-abc123'), 'mahigo-abc123');
  assert.equal(parseWorldCode('invalid-code'), null);

  // Language list spans Afrikaans -> Zulu and includes Bengali
  assert.equal(SUPPORTED_LANGUAGES[0].name, 'Afrikaans');
  assert.equal(SUPPORTED_LANGUAGES[SUPPORTED_LANGUAGES.length - 1].name, 'Zulu');
  assert.ok(SUPPORTED_LANGUAGES.some((l) => l.code === 'bn' && l.name === 'Bengali'));
  assert.ok(getUiStrings('bn').settings.length > 0);
  assert.notEqual(getUiStrings('bn').settings, getUiStrings('en').settings);

  // SAARC country world transformation themes
  const bdTheme = getCountryWorldTheme('Bangladesh');
  const npTheme = getCountryWorldTheme('Nepal');
  assert.notEqual(bdTheme.bannerTitle, npTheme.bannerTitle);
  assert.notEqual(bdTheme.hillColor, npTheme.hillColor);

  // Apartment bed interaction: sleep at night/midnight, sit during day
  const bedNight = findNearestInteractable(4.1, -4.1, 'apartment_2a', undefined, 'night');
  assert.ok(bedNight && bedNight.type === 'bed_sleep');
  const bedMidnight = findNearestInteractable(4.1, -4.1, 'home', undefined, 'midnight');
  assert.ok(bedMidnight && bedMidnight.type === 'bed_sleep');
  const bedDay = findNearestInteractable(4.1, -4.1, 'apartment_2a', undefined, 'day');
  assert.ok(bedDay && bedDay.type === 'bed_sit');

  // Dropped item pickup detection
  const dropped = [{ id: 'd1', itemId: 'bubble_tea' as const, zone: 'plaza' as const, x: 2, y: 0.25, z: 12 }];
  const nearDrop = findNearestInteractable(2.2, 12.1, 'plaza', undefined, 'day', dropped);
  assert.ok(nearDrop && nearDrop.type === 'pickup_item' && nearDrop.dropped.id === 'd1');
});

test('new buildings (KFC, Muji, BigC, Krungsri, Cafe Amazon) have NPCs, items, unique OSTs, and aligned colliders', () => {
  const newStores = ['kfc', 'muji', 'bigc', 'krungsri', 'cafe_amazon'] as const;
  for (const id of newStores) {
    const b = BUILDINGS.find((x) => x.id === id);
    assert.ok(b, `missing building ${id}`);
    assert.ok(NPCS.some((n) => n.buildingId === id), `missing NPC for ${id}`);
    assert.ok(SHOP_ITEMS.some((i) => i.buildingId === id), `missing shop item for ${id}`);
  }

  // Every commercial building returns its own distinct synced OST track
  const expectedTracks: Record<string, string> = {
    kfc: 'kfc_crispy',
    muji: 'muji_minimal',
    bigc: 'bigc_super',
    krungsri: 'krungsri_lounge',
    cafe_amazon: 'cafe_amazon',
    shwapno: 'shwapno_mart',
    artisan: 'artisan_runway',
    tilottoma: 'tilottoma_spa',
  };
  const seen = new Set<string>();
  for (const [zone, track] of Object.entries(expectedTracks)) {
    const actual = getSyncedTrackForPhase('day', zone as any);
    assert.equal(actual, track, `expected ${track} inside ${zone}`);
    assert.equal(getSyncedTrackForPhase('night', zone as any), track);
    assert.ok(!seen.has(actual), `duplicate OST track ${actual}`);
    seen.add(actual);
  }

  // Rotated BigC building at (-29, -3) with door at (-23.5, -3) detects enter trigger
  const bigc = BUILDINGS.find((b) => b.id === 'bigc')!;
  const nearBigc = findNearestInteractable(bigc.doorX + 0.6, bigc.doorZ, 'plaza');
  assert.ok(nearBigc && nearBigc.type === 'enter_building' && nearBigc.building.id === 'bigc');
});

test('NPC Apartments Capsule Hotel routine switches cleanly between Night (Good Night) and Day (Good Morning)', () => {
  const apt = BUILDINGS.find((b) => b.id === 'apartment_2a')!;
  assert.equal(NPC_APARTMENT_DOOR.x, apt.doorX);
  assert.equal(NPC_APARTMENT_DOOR.z, apt.doorZ);

  assert.equal(isNpcSleepPhase('night'), true);
  assert.equal(isNpcSleepPhase('midnight'), true);
  assert.equal(isNpcSleepPhase('day'), false);
  assert.equal(isNpcSleepPhase('sunrise'), false);
  assert.equal(isNpcSleepPhase('dawn'), false);
  assert.equal(isNpcSleepPhase('sunset'), false);

  const nightGreeting = getNpcPhaseGreeting('night');
  assert.match(nightGreeting.bubble, /Good Night/i);
  assert.match(nightGreeting.speech, /Capsule Hotel/i);
  assert.equal(nightGreeting.expression, 33);

  const dayGreeting = getNpcPhaseGreeting('day');
  assert.match(dayGreeting.bubble, /Good Morning/i);
  assert.match(dayGreeting.speech, /NPC Apartments/i);
  assert.equal(dayGreeting.expression, 1);

  const s0 = getNpcDoorSpawn(0);
  const s1 = getNpcDoorSpawn(1);
  assert.ok(s0.z > NPC_APARTMENT_DOOR.z);
  assert.notEqual(s0.x, s1.x);
});

test('Capsule Hotel sleeping pods inside apartment_2a are solid colliders', () => {
  const aptBoxes = getZoneColliders('apartment_2a');
  assert.ok(
    aptBoxes.some((b) => b.minX <= 5.2 && b.maxX >= 6.7 && b.minZ <= 1.9 && b.maxZ >= 5.4),
    'expected Capsule Hotel pod collider in apartment_2a',
  );
  // Attempting to walk from x=4.6 into the Capsule Hotel pods at z=3.6 stops outside x=5.18
  const hitPod = resolveMovement(4.6, 3.6, 1.5, 0, 'apartment_2a', 0.45);
  assert.equal(hitPod.collided, true);
  assert.ok(hitPod.x <= 4.75, `expected player pushed outside Capsule Hotel, got x=${hitPod.x}`);
});

test('mobile controls detector returns true only for mobile/tablet touch devices, never PC', () => {
  // Narrow desktop PC window
  assert.equal(
    isMobileTouchDeviceSignals({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0',
      userAgentDataMobile: false,
      coarsePointer: false,
      anyHoverNone: false,
      maxTouchPoints: 0,
    }),
    false,
  );
  // Touchscreen Windows laptop with mouse/trackpad
  assert.equal(
    isMobileTouchDeviceSignals({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0',
      userAgentDataMobile: false,
      coarsePointer: false,
      anyHoverNone: false,
      maxTouchPoints: 10,
    }),
    false,
  );
  // Android phone
  assert.equal(
    isMobileTouchDeviceSignals({
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/120.0.0.0 Mobile Safari/537.36',
      userAgentDataMobile: true,
      coarsePointer: true,
      anyHoverNone: true,
      maxTouchPoints: 5,
    }),
    true,
  );
  // iPhone
  assert.equal(
    isMobileTouchDeviceSignals({
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) Safari/604.1',
      coarsePointer: true,
      anyHoverNone: true,
      maxTouchPoints: 5,
    }),
    true,
  );
  // iPadOS reporting desktop Mac UA with coarse pointer + no hover
  assert.equal(
    isMobileTouchDeviceSignals({
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15',
      coarsePointer: true,
      anyHoverNone: true,
      maxTouchPoints: 5,
    }),
    true,
  );
});

test('expanded world has Hospital, Mosque, Mandir, Shinto Temple, Church, Bengali Street Store, Fuchkawala, new Homes, Kid NPCs, and requested Game Fonts', () => {
  const requiredBuildings = [
    'hospital',
    'mosque',
    'mandir',
    'shinto',
    'church',
    'bengali_store',
    'fuchkawala',
    'chai_stall',
    'book_bazaar',
    'mishti_ghar',
    'bakery',
    'home_maple',
    'home_bluebell',
    'home_rose',
  ];
  for (const id of requiredBuildings) {
    assert.ok(BUILDINGS.some((b) => b.id === id), `missing building ${id}`);
  }

  // New homes keep UI-free home-like behavior
  assert.equal(isHomeLikeZone('home_maple'), true);
  assert.equal(isHomeLikeZone('home_bluebell'), true);
  assert.equal(isHomeLikeZone('home_rose'), true);
  assert.equal(isHomeLikeZone('hospital'), false);

  // Kids playing in plaza & playground
  const kids = NPCS.filter((n) => n.isKid);
  assert.ok(kids.length >= 6, `expected at least 6 playing kids, found ${kids.length}`);
  assert.ok(kids.every((k) => (k.scale ?? 1) < 0.85), 'kids should use smaller child scale');

  // Requested game fonts exist
  const labels = GAME_FONTS.map((f) => f.label);
  for (const req of [
    'Plus Jakarta Sans',
    'Roboto',
    'Inter',
    'Amaranth',
    'Atkinson Hyperlegible',
    'Anek',
    'Atma',
    'Baloo',
  ]) {
    assert.ok(
      labels.some((lbl) => lbl.includes(req)),
      `missing font matching ${req}`,
    );
  }
  assert.match(getGameFontOption('baloo').sansStack, /Baloo Da 2/);
});

test('every new building has its own unique OST, clean exit spawn outside its door, and non-stacked plaza NPCs with Baker Maya', () => {
  const commercialNewZones = [
    'hospital',
    'mosque',
    'mandir',
    'shinto',
    'church',
    'bengali_store',
    'fuchkawala',
    'chai_stall',
    'book_bazaar',
    'mishti_ghar',
    'bakery',
  ] as const;

  const tracks = commercialNewZones.map((z) => getSyncedTrackForPhase('day', z));
  assert.equal(new Set(tracks).size, commercialNewZones.length, 'each new building should have a distinct OST');

  for (const b of BUILDINGS) {
    const sp = getSpawnForZone('plaza', b.zone);
    assert.ok(
      Math.hypot(sp.x - b.doorX, sp.z - b.doorZ) <= 3.2,
      `exiting ${b.id} should spawn right outside its door, got (${sp.x}, ${sp.z}) vs door (${b.doorX}, ${b.doorZ})`,
    );
    const resolved = resolveMovement(sp.x, sp.z, 0, 0, 'plaza');
    assert.equal(resolved.collided, false, `exit spawn for ${b.id} should not collide`);
  }

  for (const npc of NPCS) {
    assert.equal(npc.zone, 'plaza', `NPC ${npc.name} should belong to plaza`);
    assert.ok(
      Math.hypot(npc.x, npc.z) >= 4.2,
      `NPC ${npc.name} must not sit inside/behind the central fountain (${npc.x}, ${npc.z})`,
    );
  }

  const maya = NPCS.find((n) => n.id === 'npc-maya');
  assert.ok(maya, 'Baker Maya exists');
  assert.ok(Math.abs(maya.x) < 18 && Math.abs(maya.z) < 18, 'Baker Maya is in central Plaza');

  for (let i = 0; i < NPCS.length; i++) {
    for (let j = i + 1; j < NPCS.length; j++) {
      const dist = Math.hypot(NPCS[i].x - NPCS[j].x, NPCS[i].z - NPCS[j].z);
      assert.ok(dist >= 1.0, `NPCs ${NPCS[i].name} and ${NPCS[j].name} overlap (${dist})`);
    }
  }
});

test('NPC-staffed buildings lock closed against thieves at night/midnight while homes stay open', () => {
  assert.equal(isNpcSleepPhase('night'), true);
  assert.equal(isNpcSleepPhase('midnight'), true);
  assert.equal(isNpcSleepPhase('day'), false);

  for (const b of BUILDINGS) {
    assert.equal(isBuildingClosedForSleep(b, 'day'), false, `${b.id} open in day`);
    if (b.isHomeLike || b.id === 'mylife_tv' || b.id === 'police_station') {
      assert.equal(isBuildingClosedForSleep(b, 'night'), false, `${b.id} stays open 24/7 at night`);
      assert.equal(isBuildingClosedForSleep(b, 'midnight'), false, `${b.id} stays open 24/7 at midnight`);
    } else {
      assert.equal(isBuildingClosedForSleep(b, 'night'), true, `${b.id} locks at night`);
      assert.equal(isBuildingClosedForSleep(b, 'midnight'), true, `${b.id} locks at midnight`);
      assert.match(getBuildingClosedNotice(b), /thieves|NPC Apartments/);
    }
  }

  const shwapno = BUILDINGS.find((b) => b.id === 'shwapno')!;
  const dayTarget = findNearestInteractable(shwapno.doorX, shwapno.doorZ, 'plaza', [], 'day');
  assert.equal(dayTarget?.type, 'enter_building');
  const nightTarget = findNearestInteractable(shwapno.doorX, shwapno.doorZ, 'plaza', [], 'night');
  assert.equal(nightTarget?.type, 'building_closed');
  assert.match(nightTarget?.label ?? '', /Closed/);

  const apt = BUILDINGS.find((b) => b.id === 'apartment_2a')!;
  const aptNightTarget = findNearestInteractable(apt.doorX, apt.doorZ, 'plaza', [], 'night');
  assert.equal(aptNightTarget?.type, 'enter_building');

  assert.match(getNpcPhaseGreeting('night').speech, /thieves/i);
});

test('Time Sync Clock syncs to active country UTC offset (Bangladesh UTC+6 default, SAARC/Global travel) and EWC (OFF)', () => {
  // User scenario: December 19, 2026 at 16:13 UTC = 22:13 Night in Bangladesh (UTC+6)
  const dec19Utc = new Date(Date.UTC(2026, 11, 19, 16, 13, 0));
  const bdResolved = resolveWorldClockState(true, 720, dec19Utc, 'Bangladesh');
  assert.equal(bdResolved.clockMode, 'utc');
  assert.equal(bdResolved.syncRealTime, true);
  assert.equal(bdResolved.timeLabel, '22:13');
  assert.equal(bdResolved.phase, 'night');
  assert.equal(bdResolved.utcOffsetLabel, 'UTC+6');
  assert.equal(getUtcDayCyclePhase(dec19Utc).timeLabel, '22:13');

  // SAARC & Global country timezones update accurately
  const indiaResolved = resolveWorldClockState(true, 720, dec19Utc, 'India');
  assert.equal(indiaResolved.timeLabel, '21:43');
  assert.equal(indiaResolved.phase, 'night');
  assert.equal(indiaResolved.utcOffsetLabel, 'UTC+5:30');

  const japanResolved = resolveWorldClockState(true, 720, dec19Utc, 'Japan');
  assert.equal(japanResolved.timeLabel, '01:13');
  assert.equal(japanResolved.phase, 'midnight');
  assert.equal(japanResolved.utcOffsetLabel, 'UTC+9');

  const rawUtc = resolveWorldClockState(true, 720, dec19Utc, 'UTC');
  assert.equal(rawUtc.timeLabel, '16:13');
  assert.equal(rawUtc.utcOffsetLabel, 'UTC');

  // Toggle OFF -> uses EWC (Easiest World Clock)
  const ewcResolved = resolveWorldClockState(false, getPhaseStartMinutes('day'), dec19Utc, 'Bangladesh');
  assert.equal(ewcResolved.clockMode, 'ewc');
  assert.equal(ewcResolved.syncRealTime, false);
  assert.equal(ewcResolved.timeLabel, '12:00');
  assert.equal(ewcResolved.phase, 'day');

  // EWC advances smoothly and wraps cleanly at 24h boundary
  assert.equal(advanceEwcClockMinutes(1439, 2), 1);
  const afterMidnight = resolveWorldClockState(false, advanceEwcClockMinutes(1435, 10), dec19Utc, 'Bangladesh');
  assert.equal(afterMidnight.timeLabel, '00:05');
  assert.equal(afterMidnight.phase, 'midnight');
});

test('Kids Playground rides and activities are playable with clean warp point and interactables', () => {
  assert.equal(PLAYGROUND_ACTIVITIES.length, 5);
  const expectedIds = ['swing', 'slide', 'seesaw', 'merry_go_round', 'sandbox'];
  assert.deepEqual(
    PLAYGROUND_ACTIVITIES.map((a) => a.id),
    expectedIds,
  );

  // Warp point outside Kids Playground sits in open plaza without collisions
  const warpCheck = resolveMovement(PLAYGROUND_WARP_POINT.x, PLAYGROUND_WARP_POINT.z, 0, 0, 'plaza');
  assert.equal(warpCheck.collided, false);

  for (const act of PLAYGROUND_ACTIVITIES) {
    const target = findNearestInteractable(act.x - 0.2, act.z - 0.2, 'plaza', [], 'day');
    assert.ok(target && target.type === 'play_playground', `expected play_playground for ${act.id}`);
    assert.equal(target.activity, act.id);
  }
});

test('No two buildings overlap (Star Cineplex is completely clear of Mahigo Hospital)', () => {
  for (let i = 0; i < BUILDINGS.length; i++) {
    const a = BUILDINGS[i];
    for (let j = i + 1; j < BUILDINGS.length; j++) {
      const b = BUILDINGS[j];
      const ox = Math.abs(a.x - b.x) < (a.width + b.width) / 2;
      const oz = Math.abs(a.z - b.z) < (a.depth + b.depth) / 2;
      assert.equal(
        ox && oz,
        false,
        `Buildings ${a.id} (${a.x},${a.z}) and ${b.id} (${b.x},${b.z}) must not collide`,
      );
    }
  }

  const hospital = BUILDINGS.find((b) => b.id === 'hospital')!;
  const cinema = BUILDINGS.find((b) => b.id === 'cinema')!;
  const separation = Math.hypot(cinema.x - hospital.x, cinema.z - hospital.z);
  assert.ok(separation > 40, `Expected Star Cineplex far from Mahigo Hospital, got ${separation.toFixed(1)}m`);
});

test('Star Cineplex offers Popcorn, Chicken Pop, Fanta concessions and YouTube screen interaction', () => {
  const cinema = BUILDINGS.find((b) => b.id === 'cinema')!;
  assert.ok(cinema);

  const screenTarget = findNearestInteractable(0, 1.0, 'cinema', [], 'day');
  assert.equal(screenTarget?.type, 'watch_cinema');

  const snackTarget = findNearestInteractable(-3.5, -1.6, 'cinema', [], 'day');
  assert.equal(snackTarget?.type, 'talk_npc');

  const cinemaShop = SHOP_ITEMS.filter((i) => i.buildingId === 'cinema');
  const ids = cinemaShop.map((i) => i.carriedItemId);
  assert.ok(ids.includes('popcorn_cup'), 'has popcorn');
  assert.ok(ids.includes('chicken_pop'), 'has chicken pop');
  assert.ok(ids.includes('fanta_soda'), 'has fanta soda');

  assert.ok(CARRIED_ITEMS.some((c) => c.id === 'chicken_pop' && c.shopItemId === 'cinema-chicken-pop'));
  assert.ok(CARRIED_ITEMS.some((c) => c.id === 'fanta_soda' && c.shopItemId === 'cinema-fanta-orange'));
});

test('Mahigo Internationals combines all 8 SAARC & 10 ASEAN countries with ASEAN NPCs', () => {
  assert.equal(SAARC_COUNTRIES.length, 8);
  assert.equal(ASEAN_COUNTRIES.length, 10);
  assert.equal(MAHIGO_INTERNATIONALS_COUNTRIES.length, 18);
  for (const c of ['Thailand', 'Indonesia', 'Malaysia', 'Vietnam', 'Philippines', 'Singapore', 'Cambodia', 'Myanmar', 'Laos', 'Brunei']) {
    assert.ok((ASEAN_COUNTRIES as readonly string[]).includes(c), `${c} in ASEAN_COUNTRIES`);
  }
  const npcCountries = new Set(NPCS.map((n) => n.country));
  for (const required of ['Thailand', 'Indonesia', 'Malaysia', 'Vietnam', 'Philippines', 'Singapore']) {
    assert.ok(npcCountries.has(required), `NPC exists for ${required}`);
  }
});

test('Random Mii pool contains only real verified NNID and PNID entries (no broken presets)', () => {
  assert.ok(NETWORK_MII_DIRECTORY.length >= 10);
  const pnid = pickRandomNetworkMii('pnid');
  assert.equal(pnid.network, 'pnid');
  assert.ok(pnid.storeData.length > 80);

  const nnid = pickRandomNetworkMii('nnid');
  assert.equal(nnid.network, 'nnid');
  assert.ok(nnid.storeData.length > 80);

  for (const p of MII_PRESETS) {
    assert.ok(
      p.sourceLabel.includes('NNID') || p.sourceLabel.includes('Pretendo'),
      `Preset ${p.id} must come from real NNID or Pretendo Network ID`,
    );
  }
});

test('all benches, BOTH chairs of every 2-chair cafe table, and bus stops are sittable; vending machines and vehicles are interactable', () => {
  const seats = getPlazaSeatInteractables();
  assert.equal(seats.filter((s) => s.seatKind === 'bench').length, 8);
  assert.equal(seats.filter((s) => s.seatKind === 'cafe_chair').length, 16);
  assert.equal(seats.filter((s) => s.seatKind === 'bus_stop').length, 2);
  assert.equal(seats.length, 26);

  const sampleChair = seats.find((s) => s.id === 'cafe-0-left')!;
  const sitTarget = findNearestInteractable(sampleChair.x, sampleChair.z, 'plaza', [], 'day');
  assert.equal(sitTarget?.type, 'sit_seat');

  const vm0 = PLAZA_VENDING_MACHINES[0];
  const vmTarget = findNearestInteractable(vm0.x, vm0.z, 'plaza', [], 'day');
  assert.equal(vmTarget?.type, 'use_vending');
  assert.ok(VENDING_ITEMS.length >= 6);
  assert.ok(VENDING_ITEMS.every((i) => CARRIED_ITEMS.some((c) => c.id === i.carriedItemId)));

  const busRef = [{ id: 'bus-01', name: 'Mahigo City Bus', x: 0, z: 31, yaw: 0, radius: 2.8 }];
  const busTarget = findNearestInteractable(1.2, 31, 'plaza', [], 'day', [], busRef);
  assert.equal(busTarget?.type, 'ride_vehicle');
  assert.equal(busTarget?.vehicleId, 'bus-01');
});

test('Employees live inside Selling/Buying Buildings except Star Cineplex, and Random People sleep in Family Homes at night', () => {
  const residences = NPCS.map((n) => getNpcResidenceInfo(n));
  assert.ok(residences.some((r) => r.isFamilyHome), 'expected random people living in Family Homes');
  assert.ok(
    residences.some((r) => !r.isFamilyHome && r.homeZone === 'apartment_2a'),
    'expected Apartments Capsule Hotel residents (including Star Cineplex staff)',
  );

  // Every assigned employee except Star Cineplex lives inside their own building
  for (const npc of NPCS) {
    const res = getNpcResidenceInfo(npc);
    if (npc.buildingId && npc.buildingId !== 'cinema') {
      assert.equal(isEmployeeLivingInsideBuilding(npc), true, `${npc.name} is building resident`);
      assert.equal(res.isBuildingResident, true, `${npc.name} lives inside ${npc.buildingId}`);
      assert.equal(res.homeZone, npc.buildingId);
      const nightRes = pickNightResidenceForNpc(npc, () => 0.25);
      assert.equal(nightRes.homeZone, npc.buildingId, `${npc.name} sleeps inside own building at night`);
      assert.equal(nightRes.isBuildingResident, true);
    } else if (npc.buildingId === 'cinema') {
      assert.equal(isEmployeeLivingInsideBuilding(npc), false, 'Star Cineplex employee is excluded');
      assert.equal(res.isBuildingResident, false, 'Star Cineplex has no employee living inside');
    }
  }

  // Random non-building citizens can go to Family Homes at night to sleep
  const randomCitizen = NPCS.find((n) => !n.buildingId)!;
  const nightFamily = pickNightResidenceForNpc(randomCitizen, () => 0.15);
  assert.equal(nightFamily.isFamilyHome, true);
  assert.ok(FAMILY_HOME_ZONES.includes(nightFamily.homeZone));

  const mylifeUrl = buildMiiGlbUrl({
    storeData: MII_PRESETS[0].storeData,
    expression: 0,
    shaderType: 'mylife',
    texResolution: 256,
  });
  assert.match(mylifeUrl, /shaderType=switch/);
});

test('Night turns streetlights ON and hides vehicles, Day turns streetlights OFF and shows vehicles', () => {
  assert.equal(isStreetlightActivePhase('day'), false);
  assert.equal(isStreetlightActivePhase('sunrise'), false);
  assert.equal(isStreetlightActivePhase('dawn'), false);
  assert.equal(isStreetlightActivePhase('sunset'), true);
  assert.equal(isStreetlightActivePhase('night'), true);
  assert.equal(isStreetlightActivePhase('midnight'), true);

  assert.equal(areVehiclesActiveInPhase('day'), true);
  assert.equal(areVehiclesActiveInPhase('sunrise'), true);
  assert.equal(areVehiclesActiveInPhase('dawn'), true);
  assert.equal(areVehiclesActiveInPhase('sunset'), true);
  assert.equal(areVehiclesActiveInPhase('night'), false);
  assert.equal(areVehiclesActiveInPhase('midnight'), false);
});

test('Shift sneaking activates ONLY when holding Shift while not walking', () => {
  assert.equal(
    isShiftSneakingWhenIdle(0, true, { isSitting: false, isGrounded: true, isRiding: false }),
    true,
  );
  assert.equal(
    isShiftSneakingWhenIdle(1, true, { isSitting: false, isGrounded: true, isRiding: false }),
    false,
  );
  assert.equal(
    isShiftSneakingWhenIdle(0, false, { isSitting: false, isGrounded: true, isRiding: false }),
    false,
  );
  assert.equal(
    isShiftSneakingWhenIdle(0, true, { isSitting: true, isGrounded: true, isRiding: false }),
    false,
  );
  assert.equal(
    isShiftSneakingWhenIdle(0, true, { isSitting: false, isGrounded: false, isRiding: false }),
    false,
  );
  assert.equal(
    isShiftSneakingWhenIdle(0, true, { isSitting: false, isGrounded: true, isRiding: true }),
    false,
  );
});

test('Every NPC in Family Homes & Buildings has valid real FFL.js/Mii StoreData and solid interior collision inside every building', () => {
  for (const npc of NPCS) {
    assert.ok(npc.miiStoreData && npc.miiStoreData.length >= 64, `${npc.name} must have real StoreData`);
  }

  // Every commercial/service building places all assigned employees inside walls with solid collision
  const serviceBuildings = BUILDINGS.filter((b) => !b.isHomeLike);
  for (const b of serviceBuildings) {
    const placements = getInteriorEmployeePlacements(b.zone);
    const assigned = NPCS.filter((n) => n.buildingId === b.zone);
    assert.equal(placements.length, assigned.length, `All ${b.name} employees must be placed inside`);

    const circles = getZoneCircleColliders(b.zone);
    assert.equal(circles.length, assigned.length, `All ${b.name} employees must have colliders`);

    for (const p of placements) {
      assert.ok(Math.abs(p.x) < 6.0 && Math.abs(p.z) < 6.0, `${p.npc.name} inside ${b.name} walls`);
      // Walking directly toward employee p resolves solid pushout collision
      const pushed = resolveMovement(p.x, p.z + 1.2, 0, -1.0, b.zone, 0.55);
      const dist = Math.hypot(pushed.x - p.x, pushed.z - p.z);
      assert.equal(pushed.collided, true, `Player collides with ${p.npc.name} inside ${b.name}`);
      assert.ok(dist >= p.radius + 0.54, `Player stays outside ${p.npc.name}'s body radius inside ${b.name}`);
    }
  }

  // Specifically confirm Artisan Dress employees match assigned NPCs inside walls and collide cleanly
  assert.equal(
    getInteriorEmployeePlacements('artisan').length,
    NPCS.filter((n) => n.buildingId === 'artisan').length,
  );
});

test('Every vehicle provides an interior player seat cleanly spaced from NPC Miis and rotates accurately', () => {
  const allVehicleKinds = [
    'bus',
    'cng',
    'tuktuk',
    'rickshaw',
    'car',
    'microbus',
    'shuttlebus',
    'transport_truck',
  ] as const;
  for (const kind of allVehicleKinds) {
    const layout = VEHICLE_SEAT_LAYOUTS[kind];
    assert.ok(layout.npcSeats.length >= 2, `${kind} must have space for driver and passenger Miis`);
    assert.ok(layout.playerSeat.y > 0.2 && layout.playerSeat.y < 0.9, `${kind} player seat sits inside cabin`);

    for (const npcSeat of layout.npcSeats) {
      const dist = Math.hypot(layout.playerSeat.x - npcSeat.x, layout.playerSeat.z - npcSeat.z);
      assert.ok(dist >= 0.74, `${kind} player seat (${dist.toFixed(2)}m) must not overlap ${npcSeat.label}`);
    }

    // Verify local-to-world rotation at +PI/2 (+Z forward maps to +X, +X right maps to -Z)
    const tf = computeVehicleSeatWorldPosition(10, 0.04, 20, Math.PI / 2, layout.playerSeat);
    assert.ok(Math.abs(tf.x - (10 + layout.playerSeat.z)) < 1e-6);
    assert.ok(Math.abs(tf.y - (0.04 + layout.playerSeat.y)) < 1e-6);
    assert.ok(Math.abs(tf.z - (20 - layout.playerSeat.x)) < 1e-6);
  }
});

test('Artisan building uses green theme colors instead of pink', () => {
  const artisan = BUILDINGS.find((b) => b.id === 'artisan')!;
  assert.equal(artisan.accentColor, '#16a34a');
});

test('Vehicle look mechanics allow horizontal and vertical view with turn tracking and realistic head offset', () => {
  // 1. Angle differences wrap cleanly across [-PI, PI]
  assert.ok(Math.abs(computeAngleDelta(Math.PI / 2, 0) - Math.PI / 2) < 1e-6);
  assert.ok(Math.abs(computeAngleDelta(0, Math.PI / 2) - (-Math.PI / 2)) < 1e-6);
  assert.ok(Math.abs(computeAngleDelta(-Math.PI * 0.9, Math.PI * 0.9) - 0.2 * Math.PI) < 1e-6);

  // 2. Vertical pitch clamping covers viewing floor/seats (-0.75) up to sky/skylight (0.82)
  assert.equal(clampVehicleLookPitch(-1.5), -0.75);
  assert.equal(clampVehicleLookPitch(1.5), 0.82);
  assert.equal(clampVehicleLookPitch(0.2), 0.2);

  // 3. Horizontal vehicle look turning: when vehicle turns 90 deg (PI/2), view turns smoothly along with it
  const initialLookYaw = Math.PI / 2 + Math.PI; // Looking straight forward in vehicle heading Math.PI/2
  const turnedYaw = updateVehicleRideYaw(initialLookYaw, 0, Math.PI / 2, 0); // Vehicle turned from PI/2 to 0 (delta = -PI/2)
  assert.ok(Math.abs(turnedYaw - (0 + Math.PI)) < 1e-6, 'View turns with vehicle');

  // Manual look input works independently of vehicle heading
  const manualLook = updateVehicleRideYaw(initialLookYaw, Math.PI / 2, Math.PI / 2, 0.45);
  assert.ok(Math.abs(manualLook - (initialLookYaw + 0.45)) < 1e-6, 'Manual horizontal look applies cleanly');

  // 4. Head rotation offset tracking
  // Looking straight forward: head faces directly forward (0 offset)
  const forwardHead = computeVehicleHeadYawOffset(Math.PI / 2 + Math.PI, Math.PI / 2);
  assert.ok(Math.abs(forwardHead) < 1e-6, 'Head faces straight forward when looking straight ahead');

  // Looking 30 deg to the right: head turns right smoothly
  const rightHead = computeVehicleHeadYawOffset(Math.PI / 2 + Math.PI - 0.5, Math.PI / 2);
  assert.ok(rightHead > 0 && rightHead <= 0.75, 'Head turns right toward look view');

  // Extreme look angle clamps head to natural neck rotation limit (0.75 rad ~ 43 deg)
  const extremeHead = computeVehicleHeadYawOffset(0, Math.PI / 2);
  assert.equal(Math.abs(extremeHead), 0.75, 'Head clamps to natural neck limit');
});

test('Playground swing head rotation supports full 360-degree smooth wrap-around without clamping', () => {
  // Looking straight forward on the swing (+Z -> cameraYaw = Math.PI)
  assert.ok(Math.abs(computeSwingHeadYawOffset(SWING_SEAT_CAMERA_YAW)) < 1e-6);

  // Looking left 90 deg (+PI/2) and right 90 deg (-PI/2) exceed vehicle neck clamp (0.75 rad)
  const left90 = computeSwingHeadYawOffset(SWING_SEAT_CAMERA_YAW + Math.PI / 2);
  const right90 = computeSwingHeadYawOffset(SWING_SEAT_CAMERA_YAW - Math.PI / 2);
  assert.ok(Math.abs(left90 - Math.PI / 2) < 1e-6);
  assert.ok(Math.abs(right90 + Math.PI / 2) < 1e-6);

  // Looking 150 deg over the shoulder stays smooth and unclamped
  const overShoulder = computeSwingHeadYawOffset(SWING_SEAT_CAMERA_YAW + (Math.PI * 5) / 6);
  assert.ok(Math.abs(overShoulder - (Math.PI * 5) / 6) < 1e-6);

  // Looking completely behind (180 deg) wraps cleanly to +/-PI
  const behind = computeSwingHeadYawOffset(SWING_SEAT_CAMERA_YAW + Math.PI);
  assert.ok(Math.abs(Math.abs(behind) - Math.PI) < 1e-6);

  // Full 360-degree turn returns cleanly to forward (0 rad)
  const fullSpin = computeSwingHeadYawOffset(SWING_SEAT_CAMERA_YAW + Math.PI * 2);
  assert.ok(Math.abs(fullSpin) < 1e-6);
});

test('MyLife TV Daily Ads, Breaking News Changelog, and Plaza Billboards rotate cleanly', () => {
  assert.ok(DAILY_ADS.length >= 8);
  const brands = DAILY_ADS.map((a) => a.brand);
  assert.ok(brands.includes('KFC'), 'Must advertise KFC');
  assert.ok(brands.includes('Krungsri'), 'Must advertise Krungsri');
  assert.ok(brands.includes('Artisan'), 'Must advertise Artisan');

  assert.ok(LATEST_NEWS_CHANGELOG.length >= 5);
  assert.equal(LATEST_NEWS_CHANGELOG[0].version, CURRENT_GAME_VERSION);
  assert.ok(LATEST_NEWS_CHANGELOG.some((n) => n.isBreaking));

  const seenKinds = new Set<string>();
  const seenSlides = new Set<number>();
  for (let t = 0; t < 120; t += 6) {
    const slide = getBillboardSlideAtTime(t, 0, 6);
    seenKinds.add(slide.kind);
    seenSlides.add(slide.slideIndex);
  }
  assert.ok(seenKinds.has('ad'), 'Billboards must display Daily Ads');
  assert.ok(seenKinds.has('news'), 'Billboards must display Breaking News');
  assert.ok(seenSlides.size >= 8, 'Billboards must cycle across ads & news');

  const ticker = getBreakingNewsTickerText();
  assert.match(ticker, /BREAKING/);
  assert.match(ticker, new RegExp(CURRENT_GAME_VERSION));

  const playlist = getMyLifeTvPlaylist();
  assert.ok(playlist.some((p) => p.kind === 'ad'));
  assert.ok(playlist.some((p) => p.kind === 'news'));
});

test('New Mahigo Plaza buildings, OST tracks, 24/7 policy, wandering NPCs, and TV interactables work cleanly', () => {
  assert.equal(BUILDINGS.length, 31);
  for (const id of ['mylife_tv', 'tech_hub', 'music_cafe', 'police_station', 'school', 'photo_booth']) {
    const b = BUILDINGS.find((item) => item.id === id);
    assert.ok(b, `Building ${id} must exist`);
    assert.ok(SHOP_ITEMS.some((s) => s.buildingId === id), `Building ${id} must have shop items`);
  }

  // MyLife TV Studio & Metro Police stay open 24/7 at night/midnight; School & Photo Booth close at night
  assert.equal(isBuildingClosedForSleep('mylife_tv', 'night'), false);
  assert.equal(isBuildingClosedForSleep('police_station', 'midnight'), false);
  assert.equal(isBuildingClosedForSleep('tech_hub', 'night'), true);
  assert.equal(isBuildingClosedForSleep('music_cafe', 'night'), true);
  assert.equal(isBuildingClosedForSleep('school', 'night'), true);
  assert.equal(isBuildingClosedForSleep('photo_booth', 'night'), true);

  // Shwapno accent & Daily Ad use signature Red colors
  const shwapnoBldg = BUILDINGS.find((item) => item.id === 'shwapno')!;
  assert.equal(shwapnoBldg.accentColor, '#dc2626');
  const shwapnoAd = DAILY_ADS.find((a) => a.id === 'ad-shwapno')!;
  assert.equal(shwapnoAd.bgEnd, '#dc2626');

  // 6 new OST tracks registered & synced
  const ostIds = OST_TRACKS.map((tr) => tr.id);
  for (const track of ['mylife_tv_news', 'tech_hub_synth', 'music_cafe_jazz', 'police_patrol', 'school_days', 'photo_studio']) {
    assert.ok(ostIds.includes(track as typeof OST_TRACKS[number]['id']), `Missing OST ${track}`);
  }
  assert.equal(getSyncedTrackForPhase('day', 'mylife_tv'), 'mylife_tv_news');
  assert.equal(getSyncedTrackForPhase('night', 'tech_hub'), 'tech_hub_synth');
  assert.equal(getSyncedTrackForPhase('day', 'music_cafe'), 'music_cafe_jazz');
  assert.equal(getSyncedTrackForPhase('midnight', 'police_station'), 'police_patrol');
  assert.equal(getSyncedTrackForPhase('day', 'school'), 'school_days');
  assert.equal(getSyncedTrackForPhase('day', 'photo_booth'), 'photo_studio');

  // Expanded wandering plaza NPCs + School teacher Ms. Nusrat + Photo Booth photographer Rafi
  assert.equal(NPCS.length, 69);
  const wandering = NPCS.filter((n) => n.randomWander);
  assert.ok(wandering.length >= 16, 'Plaza must have plenty of random-wandering NPCs');

  // Billboards, Home TV, Studio TV, and Photo Booth camera are interactable
  const bb = PLAZA_BILLBOARDS[0];
  const bbTarget = findNearestInteractable(bb.x, bb.z + 2.0, 'plaza', [], 'day');
  assert.equal(bbTarget?.type, 'watch_billboard');

  const homeTvTarget = findNearestInteractable(-2.5, -5.2, 'home', [], 'day');
  assert.equal(homeTvTarget?.type, 'watch_mylife_tv');

  const studioTvTarget = findNearestInteractable(0, 0.2, 'mylife_tv', [], 'day');
  assert.equal(studioTvTarget?.type, 'watch_mylife_tv');

  const boothTarget = findNearestInteractable(0, -1.2, 'photo_booth', [], 'day');
  assert.equal(boothTarget?.type, 'open_photo_booth');

  // Verify all 6 new buildings sit cleanly on empty lots completely off roads & sidewalks
  const roads = [
    { name: 'N-ring', minX: -46.1, maxX: 46.1, minZ: -43.5, maxZ: -34.5 },
    { name: 'S-ring', minX: -46.1, maxX: 46.1, minZ: 34.5, maxZ: 43.5 },
    { name: 'W-ring', minX: -45.5, maxX: -36.5, minZ: -43.1, maxZ: 43.1 },
    { name: 'E-ring', minX: 36.5, maxX: 45.5, minZ: -43.1, maxZ: 43.1 },
    { name: 'N-blvd', minX: -4.6, maxX: 4.6, minZ: -62.1, maxZ: -37.9 },
    { name: 'S-blvd', minX: -4.6, maxX: 4.6, minZ: 37.9, maxZ: 62.1 },
    { name: 'W-blvd', minX: -68.1, maxX: -39.9, minZ: -4.35, maxZ: 4.35 },
    { name: 'E-blvd', minX: 39.9, maxX: 68.1, minZ: -4.35, maxZ: 4.35 },
  ];
  for (const id of ['mylife_tv', 'tech_hub', 'music_cafe', 'police_station', 'school', 'photo_booth']) {
    const b = BUILDINGS.find((item) => item.id === id)!;
    const rot = Math.abs(Math.sin(b.facingYaw)) > 0.5;
    const hw = (rot ? b.depth : b.width) / 2;
    const hd = (rot ? b.width : b.depth) / 2;
    for (const r of roads) {
      const overlaps =
        b.x + hw > r.minX && b.x - hw < r.maxX && b.z + hd > r.minZ && b.z - hd < r.maxZ;
      assert.equal(overlaps, false, `${b.id} must sit on empty land, not ${r.name}`);
    }
  }

  // Verify all 4 giant LED billboards sit on grassy empty lots outside the r=38 plaza tile, roads & buildings
  for (const bb of PLAZA_BILLBOARDS) {
    const cos = Math.cos(bb.yaw);
    const sin = Math.sin(bb.yaw);
    const hw = bb.width / 2;
    const hd = 0.5;
    const aabbHW = Math.abs(cos) * hw + Math.abs(sin) * hd;
    const aabbHD = Math.abs(sin) * hw + Math.abs(cos) * hd;
    const distFromPlaza = Math.hypot(bb.x, bb.z) - Math.max(hw, hd);
    assert.ok(distFromPlaza > 38.5, `${bb.id} must sit on outer grass, not the central plaza tile`);
    for (const r of roads) {
      const overlaps =
        bb.x + aabbHW > r.minX &&
        bb.x - aabbHW < r.maxX &&
        bb.z + aabbHD > r.minZ &&
        bb.z - aabbHD < r.maxZ;
      assert.equal(overlaps, false, `${bb.id} must sit on grassy land, not ${r.name}`);
    }
    for (const b of BUILDINGS) {
      const rot = Math.abs(Math.sin(b.facingYaw)) > 0.5;
      const bhw = (rot ? b.depth : b.width) / 2;
      const bhd = (rot ? b.width : b.depth) / 2;
      const overlaps =
        bb.x + aabbHW > b.x - bhw &&
        bb.x - aabbHW < b.x + bhw &&
        bb.z + aabbHD > b.z - bhd &&
        bb.z - aabbHD < b.z + bhd;
      assert.equal(overlaps, false, `${bb.id} must not overlap building ${b.id}`);
    }
  }
});

test('Photo Booth supports 8 animated poses, backdrop swatches, and safe PNG filename generation', () => {
  assert.ok(PHOTO_BOOTH_POSES.length >= 8);
  assert.ok(PHOTO_BOOTH_BACKDROPS.length >= 8);
  for (const pose of PHOTO_BOOTH_POSES) {
    const t = computePhotoBoothPose(pose.id, 1.25);
    assert.ok(Number.isFinite(t.hipsY), `Pose ${pose.id} hipsY must be finite`);
    assert.ok(Number.isFinite(t.rightArmRotZ), `Pose ${pose.id} rightArmRotZ must be finite`);
  }
  const wave = computePhotoBoothPose('wave', 0.2);
  assert.ok(wave.rightArmRotZ < -2, 'Wave pose should raise the right arm');
  const jump = computePhotoBoothPose('jump', 0.0);
  assert.ok(jump.hipsY > 0.85, 'Jump pose should lift character off the stage');

  const name = buildPhotoFileName('Mahir 7532!', 'peace', 19);
  assert.match(name, /^mahigo-photo-mahir-7532-peace-exp19-.*\.png$/);
});

test('Mii Head shader syncs cleanly to MyLife 4-band Toon World Shader', async () => {
  const THREE = await import('three');
  const { applyMyLifeWorldShader } = await import('../three/miiHeadLoader');
  const { getToonGradientMap } = await import('../three/toonMaterials');

  const group = new THREE.Group();
  const stdMat = new THREE.MeshStandardMaterial({
    color: 0xf7cbb2,
    emissive: 0x111111,
    emissiveIntensity: 0.2,
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), stdMat);
  group.add(mesh);

  applyMyLifeWorldShader(group);
  assert.ok(mesh.material instanceof THREE.MeshToonMaterial, 'Material must convert to MeshToonMaterial');
  assert.equal(mesh.material.gradientMap, getToonGradientMap(), 'Must share exact MyLife gradientMap');
  assert.equal(mesh.material.userData.mylifeWorldShader, true);
  assert.equal(mesh.material.vertexColors, true);
  assert.equal(mesh.material.emissiveIntensity, 0.2);
  assert.equal(mesh.material.opacity, 0.9);
  assert.equal(mesh.material.toneMapped, true);

  // Also ensure Lambert/Phong materials convert cleanly to MyLife Toon Shader
  const phongMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshPhongMaterial({ color: 0xffffff }),
  );
  const grp2 = new THREE.Group();
  grp2.add(phongMesh);
  applyMyLifeWorldShader(grp2);
  assert.ok(phongMesh.material instanceof THREE.MeshToonMaterial);
  assert.equal(phongMesh.material.gradientMap, getToonGradientMap());
});

test('v2.8.4 updates CURRENT_GAME_VERSION, latest breaking news changelog, and MyLife lighting preset', async () => {
  const { CURRENT_GAME_VERSION, LATEST_NEWS_CHANGELOG } = await import('./mylifeMedia');
  const {
    MYLIFE_RENDERER_TONE_EXPOSURE,
    MYLIFE_RENDERER_TONE_MAPPING,
    MYLIFE_WORLD_LIGHT_PRESET,
    createAzureCoinFaceTexture,
  } = await import('../three/toonMaterials');
  const THREE = await import('three');

  assert.equal(CURRENT_GAME_VERSION, 'v2.8.4');
  assert.equal(LATEST_NEWS_CHANGELOG[0].version, 'v2.8.4');
  assert.equal(LATEST_NEWS_CHANGELOG[0].isBreaking, true);
  assert.match(LATEST_NEWS_CHANGELOG[0].headline, /Camera|OST|Building/i);
  assert.equal(LATEST_NEWS_CHANGELOG[1].version, 'v2.8.3');

  assert.equal(MYLIFE_RENDERER_TONE_MAPPING, THREE.ACESFilmicToneMapping);
  assert.equal(MYLIFE_RENDERER_TONE_EXPOSURE, 1.1);
  assert.ok(MYLIFE_WORLD_LIGHT_PRESET.keyIntensity > 1);

  // Ensure Azure Coin texture creates cleanly even without WebGL renderer (Node test env)
  if (typeof document !== 'undefined') {
    const tex = createAzureCoinFaceTexture();
    assert.ok(tex instanceof THREE.CanvasTexture);
  }
});

test('clampCameraLookDelta prevents emulated-browser lag spikes and NaN spins', () => {
  assert.deepEqual(clampCameraLookDelta(12, -8, 64), { dx: 12, dy: -8 });
  assert.deepEqual(clampCameraLookDelta(500, -500, 64), { dx: 64, dy: -64 });
  assert.deepEqual(clampCameraLookDelta(NaN, Infinity, 48), { dx: 0, dy: 0 });
  assert.deepEqual(clampCameraLookDelta(-999, 120, 48), { dx: -48, dy: 48 });
});

test('shouldSnapCameraImmediately snaps on 1st-person on-foot, software GL, lag spikes, or teleports', () => {
  assert.equal(
    shouldSnapCameraImmediately({
      rawDt: 0.016,
      isSoftwareGl: false,
      isFirstPersonOnFoot: false,
      distanceToGoal: 0.35,
    }),
    false,
  );
  assert.equal(
    shouldSnapCameraImmediately({
      rawDt: 0.016,
      isSoftwareGl: false,
      isFirstPersonOnFoot: true,
      distanceToGoal: 0.35,
    }),
    true,
  );
  assert.equal(
    shouldSnapCameraImmediately({
      rawDt: 0.016,
      isSoftwareGl: true,
      isFirstPersonOnFoot: false,
      distanceToGoal: 0.35,
    }),
    true,
  );
  assert.equal(
    shouldSnapCameraImmediately({
      rawDt: 0.14,
      isSoftwareGl: false,
      isFirstPersonOnFoot: false,
      distanceToGoal: 0.35,
    }),
    true,
  );
  assert.equal(
    shouldSnapCameraImmediately({
      rawDt: 0.016,
      isSoftwareGl: false,
      isFirstPersonOnFoot: false,
      distanceToGoal: 8.5,
    }),
    true,
  );
});

test('switchAudio cancels stale interior fade timeouts on immediate exit back to plaza', async () => {
  const { switchAudio } = await import('../audio/switchAudio');

  // Force clean baseline
  switchAudio.setTrack('plaza', { immediate: true });
  assert.equal(switchAudio.getTrack(), 'plaza');
  assert.equal(switchAudio.getActiveOrPendingTrack(), 'plaza');

  // Simulate rapid enter building -> exit building
  switchAudio.setTrack('kfc_crispy');
  switchAudio.setTrack('plaza', { immediate: true });
  assert.equal(switchAudio.getTrack(), 'plaza');
  assert.equal(switchAudio.getActiveOrPendingTrack(), 'plaza');

  // Wait past the old crossfade timeout duration to ensure plaza stays active
  await new Promise((resolve) => setTimeout(resolve, 110));
  assert.equal(switchAudio.getTrack(), 'plaza');
  assert.equal(switchAudio.getActiveOrPendingTrack(), 'plaza');

  // Also ensure entering then immediately exiting via immediate: true works cleanly
  switchAudio.setTrack('home', { immediate: true });
  assert.equal(switchAudio.getTrack(), 'home');
  switchAudio.setTrack('plaza', { immediate: true });
  assert.equal(switchAudio.getTrack(), 'plaza');
});


