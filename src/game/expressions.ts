export type ExpressionCategory = 'FFL' | 'Miitomo AFL' | 'Extended AFL' | 'Custom';

export type ExpressionFxType = 'tears' | 'bounce' | 'sleep_z' | 'dizzy_stars' | 'shake' | 'sparkle';

export interface ExpressionInfo {
  index: number;
  name: string;
  category: ExpressionCategory;
  hotkey?: string;
  /** Exact upstream Arian Kordi / AFLResHigh_2_3 expression ID when it differs from the 0-27 UI slot. */
  apiIndex?: number;
  /** Base built-in expression (0-27) used by Extended/Custom expressions (28-45). */
  baseIndex?: number;
  /** Optional head color tint hex for stylized expressions (e.g., Disgusted green, Furious red). */
  tintColor?: string;
  /** Optional 3D animated effect attached to the head rig. */
  fx?: ExpressionFxType;
  /** Hides/blanks facial features completely (e.g., Faceless). */
  faceless?: boolean;
}

export const MII_EXPRESSIONS: ExpressionInfo[] = [
  { index: 0, name: 'Normal', category: 'FFL', hotkey: '0' },
  { index: 1, name: 'Smile', category: 'FFL', hotkey: '1' },
  { index: 2, name: 'Anger', category: 'FFL', hotkey: '2' },
  { index: 3, name: 'Sorrow', category: 'FFL', hotkey: '3' },
  { index: 4, name: 'Surprise', category: 'FFL', hotkey: '4' },
  { index: 5, name: 'Blink', category: 'FFL', hotkey: '5' },
  { index: 6, name: 'Open Mouth', category: 'FFL', hotkey: '6' },
  { index: 7, name: 'Smile Open Mouth', category: 'FFL', hotkey: '7' },
  { index: 8, name: 'Anger Open Mouth', category: 'FFL', hotkey: '8' },
  { index: 9, name: 'Sorrow Open Mouth', category: 'FFL', hotkey: '9' },
  { index: 10, name: 'Surprise Open Mouth', category: 'FFL' },
  { index: 11, name: 'Blink Open Mouth', category: 'FFL' },
  { index: 12, name: 'Wink Left', category: 'FFL' },
  { index: 13, name: 'Wink Right', category: 'FFL' },
  { index: 14, name: 'Wink Left Open Mouth', category: 'FFL' },
  { index: 15, name: 'Wink Right Open Mouth', category: 'FFL' },
  { index: 16, name: 'Like Wink Left', category: 'FFL' },
  { index: 17, name: 'Like Wink Right', category: 'FFL' },
  { index: 18, name: 'Frustrated', category: 'FFL' },
  { index: 19, name: 'Love', category: 'Miitomo AFL', apiIndex: 25 },
  { index: 20, name: 'Cheeky', category: 'Miitomo AFL', apiIndex: 33 },
  { index: 21, name: 'Resolve', category: 'Miitomo AFL', apiIndex: 39 },
  { index: 22, name: 'Raspberry', category: 'Miitomo AFL', apiIndex: 45 },
  { index: 23, name: 'Dog', category: 'Miitomo AFL', apiIndex: 51 },
  { index: 24, name: 'Money', category: 'Miitomo AFL', apiIndex: 56 },
  { index: 25, name: 'Confused', category: 'Miitomo AFL', apiIndex: 58 },
  { index: 26, name: 'Blank', category: 'Miitomo AFL', apiIndex: 61 },
  { index: 27, name: 'Stunned', category: 'Miitomo AFL', apiIndex: 69 },
  // Extended Miitomo AFL Expressions (28–37)
  { index: 28, name: 'Disgusted', category: 'Extended AFL', baseIndex: 18, tintColor: '#7ed957', fx: 'shake' },
  { index: 29, name: 'Cry', category: 'Extended AFL', baseIndex: 9, fx: 'tears' },
  { index: 30, name: 'Laugh', category: 'Extended AFL', baseIndex: 11, fx: 'bounce' },
  { index: 31, name: 'Smug', category: 'Extended AFL', baseIndex: 20 },
  { index: 32, name: 'Furious', category: 'Extended AFL', baseIndex: 8, tintColor: '#ff5252', fx: 'shake' },
  { index: 33, name: 'Sleep', category: 'Extended AFL', baseIndex: 5, fx: 'sleep_z' },
  { index: 34, name: 'Dizzy', category: 'Extended AFL', baseIndex: 27, fx: 'dizzy_stars' },
  { index: 35, name: 'Shocked', category: 'Extended AFL', baseIndex: 27 },
  { index: 36, name: 'Scream', category: 'Extended AFL', baseIndex: 10, fx: 'shake' },
  { index: 37, name: 'Pleading', category: 'Extended AFL', baseIndex: 3 },
  // Custom Expressions (38–45)
  { index: 38, name: 'Faceless', category: 'Custom', baseIndex: 26, faceless: true },
  { index: 39, name: 'Chuckled', category: 'Custom', baseIndex: 7, fx: 'bounce' },
  { index: 40, name: 'Sparkle', category: 'Custom', baseIndex: 19, fx: 'sparkle' },
  { index: 41, name: 'Blushing', category: 'Custom', baseIndex: 1, tintColor: '#ff9fb2' },
  { index: 42, name: 'Frosty', category: 'Custom', baseIndex: 18, tintColor: '#7dd3fc', fx: 'shake' },
  { index: 43, name: 'Golden', category: 'Custom', baseIndex: 24, tintColor: '#facc15', fx: 'sparkle' },
  { index: 44, name: 'Yawn', category: 'Custom', baseIndex: 6, fx: 'sleep_z' },
  { index: 45, name: 'Ghostly', category: 'Custom', baseIndex: 26, tintColor: '#cbd5e1', faceless: true },
];

export const MAX_EXPRESSION_INDEX = 45;
export const FFL_ALL_EXPRESSIONS_FLAG = 0x0fffffff;

export const EXPRESSION_HOTKEY_MAP: Record<string, number> = {
  '0': 0,
  '1': 1,
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
  '7': 7,
  '8': 8,
  '9': 9,
};

export type PlayerActionType =
  | 'none'
  | 'walk'
  | 'coin'
  | 'purchase'
  | 'talk'
  | 'travel'
  | 'chat'
  | 'door'
  | 'lamp'
  | 'sit'
  | 'bump'
  | 'sip'
  | 'eat'
  | 'camera'
  | 'guitar'
  | 'football'
  | 'lantern'
  | 'umbrella'
  | 'drop'
  | 'pickup'
  | 'play'
  | 'sleep';

export interface ExpressionResolverInput {
  isMoving?: boolean;
  isSprinting: boolean;
  isJumping: boolean;
  isFalling: boolean;
  isHazard: boolean;
  isSitting?: boolean;
  activeEmote: 'love' | 'wink' | 'money' | 'cheeky' | null;
  activeAction?: PlayerActionType;
  isBlinking: boolean;
  manualExpression: number | null;
}

export function clampExpressionIndex(index: number): number {
  if (!Number.isFinite(index)) return 0;
  return Math.max(0, Math.min(MAX_EXPRESSION_INDEX, Math.round(index)));
}

export function getExpressionInfo(index: number): ExpressionInfo {
  const safe = clampExpressionIndex(index);
  return MII_EXPRESSIONS.find((e) => e.index === safe) ?? MII_EXPRESSIONS[0];
}

export function getBaseExpressionIndex(index: number): number {
  const info = getExpressionInfo(index);
  return info.baseIndex ?? info.index;
}

export function getExpressionName(index: number): string {
  return getExpressionInfo(index).name;
}

export function getApiExpressionIndex(index: number): number {
  const baseIdx = getBaseExpressionIndex(index);
  const baseInfo = MII_EXPRESSIONS.find((e) => e.index === baseIdx);
  return baseInfo?.apiIndex ?? baseIdx;
}

export function resolveAutoExpression(input: ExpressionResolverInput): number {
  if (input.manualExpression !== null) {
    return clampExpressionIndex(input.manualExpression);
  }
  if (input.activeEmote === 'love') return 19;
  if (input.activeEmote === 'wink') return 16;
  if (input.activeEmote === 'money') return 24;
  if (input.activeEmote === 'cheeky') return 31;

  if (input.activeAction === 'coin') return 24; // Money
  if (input.activeAction === 'purchase') return 30; // Laugh
  if (input.activeAction === 'play') return 30; // Laugh
  if (input.activeAction === 'travel') return 7; // Smile Open Mouth
  if (input.activeAction === 'talk') return 1; // Smile
  if (input.activeAction === 'chat') return 12; // Wink Left
  if (input.activeAction === 'door') return 4; // Surprise
  if (input.activeAction === 'lamp') return 1; // Smile
  if (input.activeAction === 'bump') return 34; // Dizzy (with spinning stars!)
  if (input.activeAction === 'sip') return 22; // Raspberry
  if (input.activeAction === 'eat') return 19; // Love
  if (input.activeAction === 'camera') return 16; // Like Wink Left
  if (input.activeAction === 'guitar') return 11; // Blink Open Mouth
  if (input.activeAction === 'football') return 30; // Laugh
  if (input.activeAction === 'lantern') return 35; // Shocked/Delighted
  if (input.activeAction === 'umbrella') return 31; // Smug
  if (input.activeAction === 'drop') return 20; // Cheeky
  if (input.activeAction === 'pickup') return 39; // Chuckled
  if (input.activeAction === 'sleep') return 33; // Sleep

  if (input.isHazard) return 32; // Furious
  if (input.isFalling) return 36; // Scream
  if (input.isJumping) return 4; // Surprise
  if (input.isSitting || input.activeAction === 'sit') return 33; // Sleep
  if (input.isSprinting) return 7; // Smile Open Mouth
  if (input.isMoving || input.activeAction === 'walk') return input.isBlinking ? 5 : 1; // Smile while walking
  if (input.isBlinking) return 5; // Blink
  return 0;
}
