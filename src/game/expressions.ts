export interface ExpressionInfo {
  index: number;
  name: string;
  category: 'FFL' | 'Miitomo AFL';
  hotkey?: string;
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
  { index: 19, name: 'Love', category: 'Miitomo AFL' },
  { index: 20, name: 'Cheeky', category: 'Miitomo AFL' },
  { index: 21, name: 'Resolve', category: 'Miitomo AFL' },
  { index: 22, name: 'Raspberry', category: 'Miitomo AFL' },
  { index: 23, name: 'Dog', category: 'Miitomo AFL' },
  { index: 24, name: 'Money', category: 'Miitomo AFL' },
  { index: 25, name: 'Confused', category: 'Miitomo AFL' },
  { index: 26, name: 'Blank', category: 'Miitomo AFL' },
  { index: 27, name: 'Stunned', category: 'Miitomo AFL' },
];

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

export interface ExpressionResolverInput {
  isSprinting: boolean;
  isJumping: boolean;
  isFalling: boolean;
  isHazard: boolean;
  activeEmote: 'love' | 'wink' | 'money' | 'cheeky' | null;
  isBlinking: boolean;
  manualExpression: number | null;
}

export function clampExpressionIndex(index: number): number {
  if (!Number.isFinite(index)) return 0;
  return Math.max(0, Math.min(27, Math.round(index)));
}

export function resolveAutoExpression(input: ExpressionResolverInput): number {
  if (input.manualExpression !== null) {
    return clampExpressionIndex(input.manualExpression);
  }
  if (input.activeEmote === 'love') return 19;
  if (input.activeEmote === 'wink') return 16;
  if (input.activeEmote === 'money') return 24;
  if (input.activeEmote === 'cheeky') return 20;
  if (input.isHazard) return 21;
  if (input.isFalling) return 10;
  if (input.isJumping) return 4;
  if (input.isSprinting) return 7;
  if (input.isBlinking) return 5;
  return 0;
}

export function getExpressionName(index: number): string {
  const found = MII_EXPRESSIONS.find((e) => e.index === clampExpressionIndex(index));
  return found ? found.name : 'Normal';
}
