import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MII_EXPRESSIONS,
  clampExpressionIndex,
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
  SHOP_ITEMS,
  findNearestInteractable,
  getSpawnForZone,
  resolveMovement,
} from './worldData';
import { purchaseBuildingDeed, purchaseShopItem } from './economy';

test('supports all 28 FFL & Miitomo AFL expressions (0-27)', () => {
  assert.equal(MII_EXPRESSIONS.length, 28);
  assert.equal(MII_EXPRESSIONS[0].name, 'Normal');
  assert.equal(MII_EXPRESSIONS[19].name, 'Love');
  assert.equal(MII_EXPRESSIONS[27].name, 'Stunned');
  assert.equal(clampExpressionIndex(-5), 0);
  assert.equal(clampExpressionIndex(99), 27);
  assert.equal(getExpressionName(16), 'Like Wink Left');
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

  const url = buildMiiGlbUrl({
    storeData: MII_PRESETS[0].storeData,
    expression: 19,
    shaderType: 'switch',
    texResolution: 512,
  });
  assert.match(url, /https:\/\/mii-unsecure\.ariankordi\.net\/miis\/image\.glb/);
  assert.match(url, /expression=19/);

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
