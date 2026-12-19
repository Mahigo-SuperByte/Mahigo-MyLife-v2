import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FFL_ALL_EXPRESSIONS_FLAG,
  MII_EXPRESSIONS,
  clampExpressionIndex,
  getApiExpressionIndex,
  getExpressionName,
  resolveAutoExpression,
} from './expressions';
import {
  MII_PRESETS,
  buildMiiGlbUrl,
  buildMiiLookupUrl,
  hexToBase64,
  normalizeMiiStoreData,
} from './miiUtils';
import {
  BUILDINGS,
  SAARC_COUNTRIES,
  SHOP_ITEMS,
  findNearestInteractable,
  getCurrentDayCyclePhase,
  getSpawnForZone,
  resolveMovement,
} from './worldData';
import { purchaseBuildingDeed, purchaseShopItem } from './economy';

test('supports all 28 FFL & Miitomo AFL expressions (0-27) with exact indices and 0-9 hotkeys', () => {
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
  ];
  assert.equal(MII_EXPRESSIONS.length, 28);
  expectedNames.forEach((name, idx) => {
    assert.equal(MII_EXPRESSIONS[idx].index, idx);
    assert.equal(MII_EXPRESSIONS[idx].name, name);
    assert.equal(MII_EXPRESSIONS[idx].category, idx < 19 ? 'FFL' : 'Miitomo AFL');
    if (idx <= 9) {
      assert.equal(MII_EXPRESSIONS[idx].hotkey, String(idx));
    }
  });
  assert.equal(clampExpressionIndex(-5), 0);
  assert.equal(clampExpressionIndex(99), 27);
  assert.equal(getExpressionName(16), 'Like Wink Left');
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

  // Moving into central fountain collider pushes player outside
  const moved = resolveMovement(3.8, 0, -2.0, 0, 'plaza');
  assert.ok(moved.x >= 3.55);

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
