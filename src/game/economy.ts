import type { BuildingDefinition, PlayerProgress, ShopItem } from './types';

export interface PurchaseResult {
  ok: boolean;
  reason?: string;
  nextProgress: PlayerProgress;
}

export function purchaseShopItem(progress: PlayerProgress, item: ShopItem): PurchaseResult {
  if (item.price < 0) {
    return { ok: false, reason: 'Invalid item price.', nextProgress: progress };
  }
  if (progress.azureCoins < item.price) {
    return {
      ok: false,
      reason: `Need ${item.price - progress.azureCoins} more MhAC (Mahir Azure Coins).`,
      nextProgress: progress,
    };
  }
  const nextInventory = progress.inventory.includes(item.id)
    ? progress.inventory
    : [...progress.inventory, item.id].slice(-40);

  return {
    ok: true,
    nextProgress: {
      ...progress,
      azureCoins: progress.azureCoins - item.price,
      inventory: nextInventory,
    },
  };
}

export function purchaseBuildingDeed(
  progress: PlayerProgress,
  building: BuildingDefinition,
): PurchaseResult {
  if (progress.ownedBuildings.includes(building.id)) {
    return {
      ok: false,
      reason: `You already own ${building.name}.`,
      nextProgress: progress,
    };
  }
  if (progress.azureCoins < building.price) {
    return {
      ok: false,
      reason: `Need ${building.price - progress.azureCoins} more MhAC to buy ${building.name}.`,
      nextProgress: progress,
    };
  }
  return {
    ok: true,
    nextProgress: {
      ...progress,
      azureCoins: progress.azureCoins - building.price,
      ownedBuildings: [...progress.ownedBuildings, building.id].slice(0, 12),
    },
  };
}
