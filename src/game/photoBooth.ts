export type PhotoBoothPoseId =
  | 'standing'
  | 'wave'
  | 'peace'
  | 'cool'
  | 'jump'
  | 'think'
  | 'dance'
  | 'shy';

export type PhotoBoothZoomId = 'portrait' | 'half' | 'full';

export interface PhotoBoothPoseDef {
  id: PhotoBoothPoseId;
  label: string;
  icon: string;
  description: string;
}

export interface PhotoBoothBackdropSwatch {
  id: string;
  label: string;
  hex: string;
}

export interface PhotoBoothZoomDef {
  id: PhotoBoothZoomId;
  label: string;
  cameraY: number;
  cameraZ: number;
  targetY: number;
}

export interface PhotoBoothPoseTransform {
  hipsY: number;
  torsoRotX: number;
  torsoRotY: number;
  torsoRotZ: number;
  headRotX: number;
  headRotY: number;
  headRotZ: number;
  leftArmRotX: number;
  leftArmRotZ: number;
  rightArmRotX: number;
  rightArmRotZ: number;
  leftLegRotX: number;
  rightLegRotX: number;
}

export const PHOTO_BOOTH_POSES: PhotoBoothPoseDef[] = [
  { id: 'standing', label: 'Classic', icon: '🧍', description: 'Relaxed studio portrait stance' },
  { id: 'wave', label: 'Wave Hi', icon: '👋', description: 'Friendly raised hand wave' },
  { id: 'peace', label: 'Cheer', icon: '🙌', description: 'Both arms up celebrating!' },
  { id: 'cool', label: 'Cool', icon: '😎', description: 'Confident slight lean & tilt' },
  { id: 'jump', label: 'Jump Joy', icon: '🦘', description: 'Mid-air happy snapshot' },
  { id: 'think', label: 'Think', icon: '🤔', description: 'Curiosity tilt & chin pose' },
  { id: 'dance', label: 'Groove', icon: '💃', description: 'Upbeat playful studio sway' },
  { id: 'shy', label: 'Shy', icon: '😊', description: 'Sweet inward gentle pose' },
];

export const PHOTO_BOOTH_BACKDROPS: PhotoBoothBackdropSwatch[] = [
  { id: 'studio-white', label: 'Studio White', hex: '#f8fafc' },
  { id: 'sky-blue', label: 'Sky Blue', hex: '#38bdf8' },
  { id: 'sakura-pink', label: 'Sakura Pink', hex: '#f472b6' },
  { id: 'sunset-peach', label: 'Sunset Peach', hex: '#fb923c' },
  { id: 'emerald-mint', label: 'Emerald Mint', hex: '#34d399' },
  { id: 'studio-violet', label: 'Studio Violet', hex: '#8b5cf6' },
  { id: 'golden-yellow', label: 'Golden Glow', hex: '#facc15' },
  { id: 'crimson-red', label: 'Crimson Red', hex: '#ef4444' },
  { id: 'midnight-navy', label: 'Midnight Navy', hex: '#0f172a' },
  { id: 'cyber-teal', label: 'Cyber Teal', hex: '#06b6d4' },
];

export const PHOTO_BOOTH_ZOOMS: PhotoBoothZoomDef[] = [
  { id: 'portrait', label: 'Close-Up', cameraY: 1.56, cameraZ: 2.15, targetY: 1.48 },
  { id: 'half', label: 'Half Body', cameraY: 1.32, cameraZ: 3.15, targetY: 1.18 },
  { id: 'full', label: 'Full Body', cameraY: 1.18, cameraZ: 4.35, targetY: 0.96 },
];

export const QUICK_PHOTO_EXPRESSIONS = [0, 1, 7, 11, 19, 22, 30, 35, 39, 40, 43, 45];

/**
 * Pure deterministic pose solver driving the Photo Booth 3D rig joints.
 */
export function computePhotoBoothPose(
  poseId: PhotoBoothPoseId,
  elapsed: number,
): PhotoBoothPoseTransform {
  const breathe = Math.sin(elapsed * 2.2) * 0.015;
  const sway = Math.sin(elapsed * 3.0);

  switch (poseId) {
    case 'wave':
      return {
        hipsY: 0.68 + breathe,
        torsoRotX: 0.03,
        torsoRotY: -0.08,
        torsoRotZ: -0.04,
        headRotX: -0.03,
        headRotY: 0.08,
        headRotZ: -0.08,
        leftArmRotX: 0.08,
        leftArmRotZ: 0.14,
        rightArmRotX: -0.25,
        rightArmRotZ: -2.45 + Math.sin(elapsed * 7.5) * 0.28,
        leftLegRotX: 0.0,
        rightLegRotX: -0.05,
      };
    case 'peace':
      return {
        hipsY: 0.7 + Math.abs(Math.sin(elapsed * 3.2)) * 0.04,
        torsoRotX: -0.06,
        torsoRotY: 0,
        torsoRotZ: sway * 0.03,
        headRotX: -0.06,
        headRotY: 0,
        headRotZ: sway * 0.05,
        leftArmRotX: -0.28,
        leftArmRotZ: 2.38,
        rightArmRotX: -0.28,
        rightArmRotZ: -2.38,
        leftLegRotX: -0.1,
        rightLegRotX: 0.08,
      };
    case 'cool':
      return {
        hipsY: 0.67 + breathe,
        torsoRotX: -0.04,
        torsoRotY: 0.28,
        torsoRotZ: 0.04,
        headRotX: 0.04,
        headRotY: -0.24,
        headRotZ: -0.06,
        leftArmRotX: -0.55,
        leftArmRotZ: 0.42,
        rightArmRotX: -0.62,
        rightArmRotZ: -0.35,
        leftLegRotX: -0.14,
        rightLegRotX: 0.14,
      };
    case 'jump':
      return {
        hipsY: 0.92 + Math.sin(elapsed * 4.2) * 0.08,
        torsoRotX: -0.1,
        torsoRotY: 0,
        torsoRotZ: 0,
        headRotX: -0.08,
        headRotY: 0,
        headRotZ: 0,
        leftArmRotX: -0.45,
        leftArmRotZ: 2.15,
        rightArmRotX: -0.45,
        rightArmRotZ: -2.15,
        leftLegRotX: -0.48,
        rightLegRotX: 0.42,
      };
    case 'think':
      return {
        hipsY: 0.68 + breathe,
        torsoRotX: 0.06,
        torsoRotY: -0.16,
        torsoRotZ: 0.05,
        headRotX: 0.1,
        headRotY: 0.12,
        headRotZ: 0.16,
        leftArmRotX: 0.05,
        leftArmRotZ: 0.22,
        rightArmRotX: -1.45,
        rightArmRotZ: -0.32,
        leftLegRotX: 0.04,
        rightLegRotX: -0.04,
      };
    case 'dance':
      return {
        hipsY: 0.69 + Math.abs(Math.sin(elapsed * 5.2)) * 0.05,
        torsoRotX: 0.04,
        torsoRotY: Math.sin(elapsed * 2.6) * 0.22,
        torsoRotZ: Math.sin(elapsed * 5.2) * 0.1,
        headRotX: 0.02,
        headRotY: -Math.sin(elapsed * 2.6) * 0.18,
        headRotZ: -Math.sin(elapsed * 5.2) * 0.08,
        leftArmRotX: -0.8 + Math.sin(elapsed * 5.2) * 0.45,
        leftArmRotZ: 0.95 + Math.cos(elapsed * 5.2) * 0.35,
        rightArmRotX: -0.8 - Math.sin(elapsed * 5.2) * 0.45,
        rightArmRotZ: -0.95 - Math.cos(elapsed * 5.2) * 0.35,
        leftLegRotX: Math.sin(elapsed * 5.2) * 0.22,
        rightLegRotX: -Math.sin(elapsed * 5.2) * 0.22,
      };
    case 'shy':
      return {
        hipsY: 0.67 + breathe,
        torsoRotX: 0.09,
        torsoRotY: 0.12,
        torsoRotZ: -0.04,
        headRotX: 0.12,
        headRotY: -0.1,
        headRotZ: 0.12,
        leftArmRotX: -0.42,
        leftArmRotZ: -0.22,
        rightArmRotX: -0.42,
        rightArmRotZ: 0.22,
        leftLegRotX: 0.06,
        rightLegRotX: -0.06,
      };
    case 'standing':
    default:
      return {
        hipsY: 0.68 + breathe,
        torsoRotX: 0,
        torsoRotY: 0,
        torsoRotZ: 0,
        headRotX: 0,
        headRotY: 0,
        headRotZ: 0,
        leftArmRotX: 0.04,
        leftArmRotZ: 0.12,
        rightArmRotX: 0.04,
        rightArmRotZ: -0.12,
        leftLegRotX: 0,
        rightLegRotX: 0,
      };
  }
}

export function buildPhotoFileName(miiName: string, poseId: PhotoBoothPoseId, expressionIndex: number): string {
  const safeName = (miiName || 'mii')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'mii';
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  return `mahigo-photo-${safeName}-${poseId}-exp${expressionIndex}-${stamp}.png`;
}
