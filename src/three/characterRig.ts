import * as THREE from 'three';
import type { AccessoryId, CarriedItemId, OutfitStyleId } from '../game/types';
import { getExpressionInfo } from '../game/expressions';
import { createToonMaterial } from './toonMaterials';
import { buildCarriedItemMesh, type BuiltCarriedItem } from './carriedItems';
import {
  disposeObject3D,
  loadMiiHead,
  type LoadedMiiHeadInstance,
  type MiiHeadLoadOptions,
} from './miiHeadLoader';

export interface RigAppearance {
  shirtColor: string;
  pantsColor: string;
  accessoryId: AccessoryId;
  outfitStyle?: OutfitStyleId;
}

export interface CharacterRig {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  neckSocket: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  accessoryGroup: THREE.Group;
  nametagSprite: THREE.Sprite | null;
  headInstance: LoadedMiiHeadInstance | null;
  setHeadFromOptions: (opts: MiiHeadLoadOptions) => Promise<'ffl-wasm' | 'arian-glb' | 'procedural-fallback'>;
  setExpression: (index: number) => void;
  setCarriedItem: (itemId: CarriedItemId) => void;
  triggerItemFx: (itemId: CarriedItemId, toggledState?: boolean) => void;
  updateAppearance: (appearance: RigAppearance) => void;
  setNametag: (label: string, country?: string) => void;
  setSpeechBubble: (text: string | null) => void;
  animate: (params: {
    dt: number;
    elapsed: number;
    speed: number;
    isJumping: boolean;
    isSitting?: boolean;
    isSneaking?: boolean;
    itemActionTimer?: number;
    headYawOffset?: number;
    headPitch?: number;
    allowFullHeadRotation?: boolean;
    squashY: number;
  }) => void;
  dispose: () => void;
}

function makeNametagSprite(label: string, country?: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 512, 128);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
  ctx.beginPath();
  ctx.roundRect(40, 22, 432, 84, 24);
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 32px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label.slice(0, 22), 256, country ? 62 : 74);

  if (country) {
    ctx.fillStyle = '#7dd3fc';
    ctx.font = '600 22px Plus Jakarta Sans, sans-serif';
    ctx.fillText(country.slice(0, 24), 256, 92);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.75, 0.44, 1);
  sprite.position.set(0, 2.25, 0);
  return sprite;
}

function makeSpeechBubbleSprite(text: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 148;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 148);

  const isNight = text.toLowerCase().includes('night');
  // Rounded bubble body
  ctx.fillStyle = isNight ? 'rgba(15, 23, 42, 0.94)' : 'rgba(255, 255, 255, 0.96)';
  ctx.strokeStyle = isNight ? '#38bdf8' : '#f59e0b';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(24, 14, 464, 92, 30);
  ctx.fill();
  ctx.stroke();

  // Speech tail pointing down to character
  ctx.beginPath();
  ctx.moveTo(238, 104);
  ctx.lineTo(256, 134);
  ctx.lineTo(274, 104);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Clean seam cover
  ctx.fillRect(241, 98, 30, 10);

  ctx.fillStyle = isNight ? '#e0f2fe' : '#0f172a';
  ctx.font = '800 34px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text.slice(0, 26), 256, 61);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.1, 0.61, 1);
  sprite.position.set(0, 2.86, 0);
  return sprite;
}

function makeZSprite(): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);
  ctx.font = '900 84px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 12;
  ctx.strokeText('Z', 64, 68);
  ctx.fillStyle = '#bae6fd';
  ctx.fillText('Z', 64, 68);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(0.24, 0.24, 1);
  return sprite;
}

function angleHelper(elapsed: number, i: number, count: number): number {
  return elapsed * 4.8 + (i / count) * Math.PI * 2;
}

export function createCharacterRig(initialAppearance: RigAppearance): CharacterRig {
  const root = new THREE.Group();
  const hips = new THREE.Group();
  hips.position.y = 0.78;
  root.add(hips);

  // Soft radial contact shadow directly beneath character feet
  const shadowGeo = new THREE.CircleGeometry(0.46, 20);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x091526,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.015;
  root.add(contactShadow);

  const skinMat = createToonMaterial(0xf5c8ad);
  const shirtMat = createToonMaterial(initialAppearance.shirtColor);
  const pantsMat = createToonMaterial(initialAppearance.pantsColor);
  const shoeMat = createToonMaterial(0xf8fafc);
  const soleMat = createToonMaterial(0x1e293b);
  const beltMat = createToonMaterial(0x0f172a);
  const trimMat = createToonMaterial(0x38bdf8);

  // Torso group
  const torso = new THREE.Group();
  hips.add(torso);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.58, 0.3), shirtMat);
  chest.position.y = 0.31;
  chest.castShadow = true;
  chest.receiveShadow = true;
  torso.add(chest);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.1, 14), trimMat);
  collar.position.y = 0.6;
  torso.add(collar);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.08, 0.32), beltMat);
  belt.position.y = 0.04;
  torso.add(belt);

  // Neck Socket (Mii head mounts at chin/neck base here)
  const neckSocket = new THREE.Group();
  neckSocket.position.set(0, 0.65, 0);
  torso.add(neckSocket);

  const neckCylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.105, 0.16, 14), skinMat);
  neckCylinder.position.y = -0.02;
  neckSocket.add(neckCylinder);

  // Accessory group mounted relative to torso/head
  const accessoryGroup = new THREE.Group();
  neckSocket.add(accessoryGroup);

  // 3D Expression FX Group (tears for Cry, floating Z's for Sleep, orbiting stars for Dizzy)
  const fxGroup = new THREE.Group();
  neckSocket.add(fxGroup);

  const tearMat = createToonMaterial(0x38bdf8, { emissive: 0x0ea5e9, emissiveIntensity: 0.45 });
  const tearGeo = new THREE.SphereGeometry(0.036, 10, 8);
  const tearL = new THREE.Mesh(tearGeo, tearMat);
  tearL.scale.set(0.85, 1.45, 0.85);
  const tearR = tearL.clone();
  const tearL2 = tearL.clone();
  const tearR2 = tearL.clone();
  const tearsGroup = new THREE.Group();
  tearsGroup.visible = false;
  tearsGroup.add(tearL, tearR, tearL2, tearR2);
  fxGroup.add(tearsGroup);

  const sleepGroup = new THREE.Group();
  sleepGroup.visible = false;
  const zSprites = [makeZSprite(), makeZSprite(), makeZSprite()];
  sleepGroup.add(...zSprites);
  fxGroup.add(sleepGroup);

  const dizzyGroup = new THREE.Group();
  dizzyGroup.visible = false;
  const starMat = createToonMaterial(0xfacc15, { emissive: 0xf59e0b, emissiveIntensity: 0.6 });
  const starGeo = new THREE.OctahedronGeometry(0.068, 0);
  const dizzyStars = [
    new THREE.Mesh(starGeo, starMat),
    new THREE.Mesh(starGeo, starMat),
    new THREE.Mesh(starGeo, starMat),
  ];
  dizzyGroup.add(...dizzyStars);
  fxGroup.add(dizzyGroup);

  // Arms (upper + forearm + hand sphere)
  const buildArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.37, 0.55, 0);

    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), shirtMat);
    shoulder.castShadow = true;
    arm.add(shoulder);

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.072, 0.24, 12), shirtMat);
    sleeve.position.y = -0.14;
    sleeve.castShadow = true;
    arm.add(sleeve);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.06, 0.22, 12), skinMat);
    forearm.position.y = -0.35;
    forearm.castShadow = true;
    arm.add(forearm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), skinMat);
    hand.position.y = -0.49;
    hand.castShadow = true;
    arm.add(hand);

    torso.add(arm);
    return arm;
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Hand socket on right arm for carried 3D items
  const handSocket = new THREE.Group();
  handSocket.position.set(0, -0.5, 0.08);
  rightArm.add(handSocket);

  let currentCarriedId: CarriedItemId = 'none';
  let builtItem: BuiltCarriedItem | null = null;
  let itemFlashTimer = 0;
  let itemLit = true;
  let umbrellaOpen = true;

  // Legs (thigh + shin + sneaker)
  const buildLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.15, 0.0, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.38, 12), pantsMat);
    thigh.position.y = -0.2;
    thigh.castShadow = true;
    leg.add(thigh);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.3, 12), pantsMat);
    shin.position.y = -0.5;
    shin.castShadow = true;
    leg.add(shin);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.28), shoeMat);
    shoe.position.set(0, -0.68, 0.04);
    shoe.castShadow = true;
    leg.add(shoe);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.04, 0.29), soleMat);
    sole.position.set(0, -0.74, 0.04);
    leg.add(sole);

    hips.add(leg);
    return leg;
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // Real FFL.js / Arian GLB Mii head is mounted once loaded (zero procedural fallback spheres)
  let headInstance: LoadedMiiHeadInstance | null = null;
  let disposed = false;

  let nametagSprite: THREE.Sprite | null = null;
  let speechBubbleSprite: THREE.Sprite | null = null;
  let speechBubbleText: string | null = null;
  let loadCounter = 0;
  let walkCycle = 0;
  let activeExpressionIdx = 0;

  const rebuildAccessories = (accId: AccessoryId) => {
    while (accessoryGroup.children.length > 0) {
      const child = accessoryGroup.children[0];
      accessoryGroup.remove(child);
      disposeObject3D(child);
    }
    if (accId === 'cap') {
      const capCrown = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.45),
        createToonMaterial(0x0284c7),
      );
      capCrown.position.set(0, 0.42, -0.01);
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.035, 0.24), createToonMaterial(0x0369a1));
      brim.position.set(0, 0.43, 0.23);
      accessoryGroup.add(capCrown, brim);
    } else if (accId === 'headphones') {
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.29, 0.03, 10, 22, Math.PI),
        createToonMaterial(0x1e293b),
      );
      band.position.set(0, 0.34, 0);
      const cupL = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 14), createToonMaterial(0xf43f5e));
      cupL.rotation.z = Math.PI / 2;
      cupL.position.set(-0.3, 0.28, 0);
      const cupR = cupL.clone();
      cupR.position.set(0.3, 0.28, 0);
      accessoryGroup.add(band, cupL, cupR);
    } else if (accId === 'crown') {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.12, 8), createToonMaterial(0xf59e0b));
      ring.position.set(0, 0.62, 0);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.055), createToonMaterial(0x0ea5e9));
      gem.position.set(0, 0.66, 0.16);
      accessoryGroup.add(ring, gem);
    } else if (accId === 'backpack') {
      const pack = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.2), createToonMaterial(0x1d4ed8));
      pack.position.set(0, -0.34, -0.24);
      accessoryGroup.add(pack);
    }
  };

  const outfitGroup = new THREE.Group();
  torso.add(outfitGroup);

  const rebuildOutfitStyle = (
    style: OutfitStyleId = 'default',
    shirtColor: string,
    pantsColor: string,
  ) => {
    while (outfitGroup.children.length > 0) {
      const child = outfitGroup.children[0];
      outfitGroup.remove(child);
      disposeObject3D(child);
    }

    if (style === 'shirt_skirt') {
      const skirtMat = createToonMaterial(pantsColor);
      const skirt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.29, 0.44, 0.36, 16, 1, false),
        skirtMat,
      );
      skirt.position.set(0, -0.06, 0);
      skirt.castShadow = true;
      const pleatMat = createToonMaterial(0x0f172a);
      for (let i = 0; i < 6; i++) {
        const pleat = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.36, 0.02), pleatMat);
        const ang = (i / 6) * Math.PI * 2;
        pleat.position.set(Math.sin(ang) * 0.36, -0.06, Math.cos(ang) * 0.36);
        pleat.rotation.y = ang;
        outfitGroup.add(pleat);
      }
      outfitGroup.add(skirt);
    } else if (style === 'blazer') {
      const lapelMat = createToonMaterial(shirtColor);
      const tieMat = createToonMaterial(0x0f172a);
      const goldMat = createToonMaterial(0xf59e0b);

      const lapelL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 0.04), lapelMat);
      lapelL.position.set(-0.16, 0.38, 0.16);
      lapelL.rotation.z = -0.18;
      const lapelR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 0.04), lapelMat);
      lapelR.position.set(0.16, 0.38, 0.16);
      lapelR.rotation.z = 0.18;

      const tie = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.03), tieMat);
      tie.position.set(0, 0.34, 0.165);
      const knot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.04), tieMat);
      knot.position.set(0, 0.49, 0.17);

      for (let i = 0; i < 2; i++) {
        const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 8), goldMat);
        btn.rotation.x = Math.PI / 2;
        btn.position.set(0, 0.18 - i * 0.08, 0.165);
        outfitGroup.add(btn);
      }
      outfitGroup.add(lapelL, lapelR, tie, knot);
    } else if (style === 'hoodie') {
      const hoodMat = createToonMaterial(shirtColor);
      const hood = new THREE.Mesh(
        new THREE.TorusGeometry(0.19, 0.055, 8, 16, Math.PI * 1.3),
        hoodMat,
      );
      hood.rotation.x = -Math.PI / 2;
      hood.rotation.z = Math.PI * 0.85;
      hood.position.set(0, 0.58, -0.06);

      const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.06), hoodMat);
      pouch.position.set(0, 0.17, 0.16);

      const stringMat = createToonMaterial(0xf8fafc);
      const strL = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.14, 6), stringMat);
      strL.position.set(-0.07, 0.45, 0.165);
      const strR = strL.clone();
      strR.position.x = 0.07;

      outfitGroup.add(hood, pouch, strL, strR);
    } else if (style === 'sweater') {
      const ribMat = createToonMaterial(shirtColor);
      const rollneck = new THREE.Mesh(
        new THREE.TorusGeometry(0.16, 0.048, 8, 16),
        ribMat,
      );
      rollneck.rotation.x = Math.PI / 2;
      rollneck.position.set(0, 0.59, 0);

      const hem = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.08, 0.32), ribMat);
      hem.position.set(0, 0.05, 0);

      outfitGroup.add(rollneck, hem);
    } else if (style === 'crop_top') {
      const midriff = new THREE.Mesh(new THREE.BoxGeometry(0.53, 0.12, 0.28), skinMat);
      midriff.position.set(0, 0.08, 0.01);
      outfitGroup.add(midriff);
    } else if (style === 'panjabi') {
      const tunicMat = createToonMaterial(shirtColor);
      const goldMat = createToonMaterial(0xf59e0b);

      const tunic = new THREE.Mesh(
        new THREE.CylinderGeometry(0.29, 0.36, 0.52, 16),
        tunicMat,
      );
      tunic.position.set(0, -0.14, 0);
      tunic.castShadow = true;

      const mandarin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.15, 0.09, 14),
        goldMat,
      );
      mandarin.position.set(0, 0.62, 0);

      const placket = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.38, 0.03), goldMat);
      placket.position.set(0, 0.36, 0.165);

      outfitGroup.add(tunic, mandarin, placket);
    }
  };

  const setCarriedItem = (itemId: CarriedItemId) => {
    if (itemId === currentCarriedId) return;
    currentCarriedId = itemId;
    while (handSocket.children.length > 0) {
      const ch = handSocket.children[0];
      handSocket.remove(ch);
      disposeObject3D(ch);
    }
    builtItem = null;
    if (itemId !== 'none') {
      builtItem = buildCarriedItemMesh(itemId);
      handSocket.add(builtItem.group);
    }
  };

  rebuildAccessories(initialAppearance.accessoryId);
  rebuildOutfitStyle(initialAppearance.outfitStyle, initialAppearance.shirtColor, initialAppearance.pantsColor);

  const rig: CharacterRig = {
    root,
    hips,
    torso,
    neckSocket,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    accessoryGroup,
    nametagSprite,
    headInstance,
    setHeadFromOptions: async (opts) => {
      const token = ++loadCounter;
      const mergedOpts: MiiHeadLoadOptions = { noProceduralFallback: true, ...opts };
      for (let attempt = 0; attempt < 3; attempt++) {
        if (disposed || token !== loadCounter) return 'arian-glb';
        try {
          const nextHead = await loadMiiHead(mergedOpts);
          if (disposed || token !== loadCounter) {
            nextHead.dispose();
            return nextHead.source;
          }
          if (headInstance) {
            neckSocket.remove(headInstance.group);
            headInstance.dispose();
          }
          headInstance = nextHead;
          neckSocket.add(headInstance.group);
          rig.headInstance = headInstance;
          headInstance.setExpression(activeExpressionIdx);
          return headInstance.source;
        } catch {
          if (attempt < 2) {
            await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
          }
        }
      }
      return headInstance ? headInstance.source : 'arian-glb';
    },
    setExpression: (idx: number) => {
      activeExpressionIdx = idx;
      headInstance?.setExpression(idx);
      const fx = getExpressionInfo(idx).fx;
      tearsGroup.visible = fx === 'tears';
      sleepGroup.visible = fx === 'sleep_z';
      dizzyGroup.visible = fx === 'dizzy_stars' || fx === 'sparkle';
      const starTargetColor = fx === 'sparkle' ? 0xfef08a : 0xfacc15;
      starMat.color.setHex(starTargetColor);
      starMat.emissive.setHex(fx === 'sparkle' ? 0x38bdf8 : 0xf59e0b);
      starMat.emissiveIntensity = fx === 'sparkle' ? 0.95 : 0.6;
    },
    setCarriedItem,
    triggerItemFx: (itemId: CarriedItemId, toggledState?: boolean) => {
      if (itemId === 'camera') {
        itemFlashTimer = 0.25;
      } else if (itemId === 'lantern') {
        itemLit = toggledState !== undefined ? toggledState : !itemLit;
        if (builtItem?.pointLight) builtItem.pointLight.intensity = itemLit ? 2.4 : 0;
        if (builtItem?.emissiveMat) builtItem.emissiveMat.emissiveIntensity = itemLit ? 1.0 : 0.08;
      } else if (itemId === 'umbrella') {
        umbrellaOpen = toggledState !== undefined ? toggledState : !umbrellaOpen;
        if (builtItem?.canopyMesh) {
          builtItem.canopyMesh.scale.set(umbrellaOpen ? 1 : 0.22, umbrellaOpen ? 1 : 1.5, umbrellaOpen ? 1 : 0.22);
        }
      }
    },
    updateAppearance: (appearance: RigAppearance) => {
      shirtMat.color.set(appearance.shirtColor);
      pantsMat.color.set(appearance.pantsColor);
      rebuildAccessories(appearance.accessoryId);
      rebuildOutfitStyle(appearance.outfitStyle, appearance.shirtColor, appearance.pantsColor);
    },
    setNametag: (label: string, country?: string) => {
      if (nametagSprite) {
        root.remove(nametagSprite);
        nametagSprite.material.map?.dispose();
        nametagSprite.material.dispose();
      }
      nametagSprite = makeNametagSprite(label, country);
      root.add(nametagSprite);
      rig.nametagSprite = nametagSprite;
    },
    setSpeechBubble: (text: string | null) => {
      if (text === speechBubbleText) return;
      speechBubbleText = text;
      if (speechBubbleSprite) {
        root.remove(speechBubbleSprite);
        speechBubbleSprite.material.map?.dispose();
        speechBubbleSprite.material.dispose();
        speechBubbleSprite = null;
      }
      if (text) {
        speechBubbleSprite = makeSpeechBubbleSprite(text);
        root.add(speechBubbleSprite);
      }
    },
    animate: ({
      dt,
      elapsed,
      speed,
      isJumping,
      isSitting,
      isSneaking,
      itemActionTimer = 0,
      headYawOffset = 0,
      headPitch = 0,
      allowFullHeadRotation = false,
      squashY,
    }) => {
      // Smooth squash & stretch on body root
      const invXZ = 1 / Math.sqrt(Math.max(0.65, squashY));
      hips.scale.set(invXZ, squashY, invXZ);

      if (isSitting) {
        hips.position.y = THREE.MathUtils.damp(hips.position.y, 0.56, 12, dt);
        leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, -1.25, 12, dt);
        rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, -1.25, 12, dt);
        leftArm.rotation.x = THREE.MathUtils.damp(leftArm.rotation.x, -0.35, 10, dt);
        rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, -0.35, 10, dt);
        torso.rotation.x = THREE.MathUtils.damp(torso.rotation.x, 0.08, 10, dt);
      } else if (isJumping) {
        hips.position.y = THREE.MathUtils.damp(hips.position.y, 0.82, 10, dt);
        leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, 0.45, 12, dt);
        rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, -0.45, 12, dt);
        leftArm.rotation.x = THREE.MathUtils.damp(leftArm.rotation.x, -2.1, 10, dt);
        rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, -2.1, 10, dt);
        leftArm.rotation.z = THREE.MathUtils.damp(leftArm.rotation.z, -0.35, 10, dt);
        rightArm.rotation.z = THREE.MathUtils.damp(rightArm.rotation.z, 0.35, 10, dt);
      } else if (speed > 0.25) {
        // Distance-synced walk/run gait so feet never skate
        walkCycle += dt * speed * 1.9;
        const swing = Math.sin(walkCycle) * Math.min(0.85, speed * 0.14);
        const bob = Math.abs(Math.sin(walkCycle)) * 0.06;

        hips.position.y = THREE.MathUtils.damp(hips.position.y, 0.78 + bob, 16, dt);
        leftLeg.rotation.x = swing;
        rightLeg.rotation.x = -swing;
        leftArm.rotation.x = -swing * 0.85;
        rightArm.rotation.x = currentCarriedId !== 'none' ? -0.55 + swing * 0.2 : swing * 0.85;
        leftArm.rotation.z = THREE.MathUtils.damp(leftArm.rotation.z, -0.08, 10, dt);
        rightArm.rotation.z = THREE.MathUtils.damp(rightArm.rotation.z, 0.08, 10, dt);
        torso.rotation.x = THREE.MathUtils.damp(torso.rotation.x, Math.min(0.14, speed * 0.018), 10, dt);
      } else if (isSneaking) {
        // Expressive Shift-sneak crouch pose while standing still
        const sneakBreath = Math.sin(elapsed * 2.8) * 0.01;
        hips.position.y = THREE.MathUtils.damp(hips.position.y, 0.58 + sneakBreath, 14, dt);
        leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, -0.68, 14, dt);
        rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, 0.52, 14, dt);
        leftArm.rotation.x = THREE.MathUtils.damp(leftArm.rotation.x, 0.42, 12, dt);
        const targetSneakRightArm = currentCarriedId !== 'none' ? -0.62 : 0.42;
        rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, targetSneakRightArm, 12, dt);
        leftArm.rotation.z = THREE.MathUtils.damp(leftArm.rotation.z, -0.22, 12, dt);
        rightArm.rotation.z = THREE.MathUtils.damp(rightArm.rotation.z, 0.22, 12, dt);
        torso.rotation.x = THREE.MathUtils.damp(torso.rotation.x, 0.42, 14, dt);
      } else {
        // Gentle idle breathing
        const breath = Math.sin(elapsed * 2.2) * 0.015;
        hips.position.y = THREE.MathUtils.damp(hips.position.y, 0.78 + breath, 10, dt);
        leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, 0, 12, dt);
        rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, 0, 12, dt);
        leftArm.rotation.x = THREE.MathUtils.damp(leftArm.rotation.x, Math.sin(elapsed * 1.6) * 0.04, 10, dt);
        const targetRightArmX = currentCarriedId !== 'none' ? -0.75 + Math.sin(elapsed * 1.8) * 0.05 : -Math.sin(elapsed * 1.6) * 0.04;
        rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, targetRightArmX, 10, dt);
        leftArm.rotation.z = THREE.MathUtils.damp(leftArm.rotation.z, -0.1, 10, dt);
        rightArm.rotation.z = THREE.MathUtils.damp(rightArm.rotation.z, 0.1, 10, dt);
        torso.rotation.x = THREE.MathUtils.damp(torso.rotation.x, 0, 10, dt);
      }

      // Carried-item action arm raise / swing
      if (itemActionTimer > 0) {
        const wave = Math.sin((itemActionTimer / 0.65) * Math.PI);
        rightArm.rotation.x = THREE.MathUtils.lerp(rightArm.rotation.x, -1.65, wave * 0.85);
        if (builtItem?.spinGroup) {
          builtItem.spinGroup.rotation.y += dt * (currentCarriedId === 'umbrella' ? 9 : 14);
        }
      }
      if (itemFlashTimer > 0) {
        itemFlashTimer = Math.max(0, itemFlashTimer - dt);
        if (builtItem?.pointLight && currentCarriedId === 'camera') {
          builtItem.pointLight.intensity = itemFlashTimer > 0 ? (itemFlashTimer / 0.25) * 6 : 0;
        }
        if (builtItem?.emissiveMat && currentCarriedId === 'camera') {
          builtItem.emissiveMat.emissiveIntensity = itemFlashTimer > 0 ? 1.8 : 0.25;
        }
      }

      // Expression-specific 3D FX animation (bounce, shake, tears, floating Z's, dizzy stars)
      const expFx = getExpressionInfo(activeExpressionIdx).fx;
      const bounceY = expFx === 'bounce' ? Math.abs(Math.sin(elapsed * 13)) * 0.075 : 0;
      const shakeYaw = expFx === 'shake' ? Math.sin(elapsed * 42) * 0.14 : 0;
      const laughTilt = expFx === 'bounce' ? Math.sin(elapsed * 6.5) * 0.06 : 0;

      neckSocket.position.y = 0.65 + bounceY;
      neckSocket.rotation.z = THREE.MathUtils.damp(neckSocket.rotation.z, laughTilt, 12, dt);

      if (tearsGroup.visible) {
        const t1 = (elapsed * 1.9) % 1;
        const t2 = (elapsed * 1.9 + 0.5) % 1;
        tearL.position.set(-0.105, 0.28 - t1 * 0.34, 0.27);
        tearR.position.set(0.105, 0.28 - t1 * 0.34, 0.27);
        tearL2.position.set(-0.12, 0.26 - t2 * 0.34, 0.265);
        tearR2.position.set(0.12, 0.26 - t2 * 0.34, 0.265);
      }

      if (sleepGroup.visible) {
        zSprites.forEach((sp, i) => {
          const p = (elapsed * 0.65 + i * 0.33) % 1;
          sp.position.set(0.24 + p * 0.28, 0.42 + p * 0.55, 0.12);
          const sc = 0.16 + p * 0.18;
          sp.scale.set(sc, sc, 1);
          sp.material.opacity = Math.sin(p * Math.PI);
        });
      }

      if (dizzyGroup.visible) {
        const isSparkle = expFx === 'sparkle';
        dizzyStars.forEach((st, i) => {
          const speedMult = isSparkle ? 2.6 : 4.8;
          const radius = isSparkle ? 0.42 : 0.36;
          const baseY = isSparkle ? 0.56 + Math.sin(elapsed * 3.5 + i * 2) * 0.14 : 0.68 + Math.sin(angleHelper(elapsed, i, dizzyStars.length) * 2) * 0.04;
          const angle = elapsed * speedMult + (i / dizzyStars.length) * Math.PI * 2;
          st.position.set(Math.cos(angle) * radius, baseY, Math.sin(angle) * radius);
          st.scale.setScalar(isSparkle ? 0.8 + Math.sin(elapsed * 9 + i) * 0.35 : 1);
          st.rotation.y = elapsed * 5;
          st.rotation.x = elapsed * 3.5;
        });
      }

      // Smooth head tracking toward look-at / movement target (full wrap-free 360 rotation when allowFullHeadRotation is true)
      if (allowFullHeadRotation) {
        const targetHeadYaw = headYawOffset + shakeYaw;
        let diff = targetHeadYaw - neckSocket.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        neckSocket.rotation.y += diff * (1 - Math.exp(-14 * dt));
        neckSocket.rotation.x = THREE.MathUtils.damp(
          neckSocket.rotation.x,
          THREE.MathUtils.clamp(headPitch, -0.8, 0.8),
          14,
          dt,
        );
      } else {
        neckSocket.rotation.y = THREE.MathUtils.damp(
          neckSocket.rotation.y,
          THREE.MathUtils.clamp(headYawOffset + shakeYaw, -0.75, 0.75),
          12,
          dt,
        );
        neckSocket.rotation.x = THREE.MathUtils.damp(
          neckSocket.rotation.x,
          THREE.MathUtils.clamp(headPitch, -0.45, 0.45),
          12,
          dt,
        );
      }
    },
    dispose: () => {
      disposed = true;
      loadCounter++;
      headInstance?.dispose();
      if (nametagSprite) {
        nametagSprite.material.map?.dispose();
        nametagSprite.material.dispose();
      }
      if (speechBubbleSprite) {
        speechBubbleSprite.material.map?.dispose();
        speechBubbleSprite.material.dispose();
      }
      zSprites.forEach((sp) => {
        sp.material.map?.dispose();
        sp.material.dispose();
      });
      disposeObject3D(root);
    },
  };

  return rig;
}

/**
 * Minecraft-style 1st-person viewmodel arm + carried item attached to camera in 1st POV.
 */
export function createFirstPersonArm(shirtColor: string): {
  group: THREE.Group;
  updateColor: (color: string) => void;
  setCarriedItem: (itemId: CarriedItemId) => void;
  triggerItemFx: (itemId: CarriedItemId, toggledState?: boolean) => void;
  animate: (dt: number, elapsed: number, speed: number, swingTimer: number, itemActionTimer?: number) => void;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const sleeveMat = createToonMaterial(shirtColor);
  const skinMat = createToonMaterial(0xf5c8ad);

  const armMeshGroup = new THREE.Group();
  armMeshGroup.position.set(0.36, -0.34, -0.48);
  armMeshGroup.rotation.set(0.45, -0.32, 0.15);

  const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.14), sleeveMat);
  sleeve.position.y = -0.14;
  const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.26, 0.125), skinMat);
  forearm.position.y = 0.08;
  armMeshGroup.add(sleeve, forearm);

  const itemSocket = new THREE.Group();
  itemSocket.position.set(-0.02, 0.16, -0.06);
  itemSocket.scale.setScalar(0.56);
  armMeshGroup.add(itemSocket);
  group.add(armMeshGroup);

  let currentId: CarriedItemId = 'none';
  let builtItem: BuiltCarriedItem | null = null;
  let flashTimer = 0;
  let lanternOn = true;
  let umbrellaOpen = true;
  let bobPhase = 0;

  return {
    group,
    updateColor: (color: string) => {
      sleeveMat.color.set(color);
    },
    setCarriedItem: (itemId: CarriedItemId) => {
      if (itemId === currentId) return;
      currentId = itemId;
      while (itemSocket.children.length > 0) {
        const ch = itemSocket.children[0];
        itemSocket.remove(ch);
        disposeObject3D(ch);
      }
      builtItem = null;
      if (itemId !== 'none') {
        builtItem = buildCarriedItemMesh(itemId);
        itemSocket.add(builtItem.group);
      }
    },
    triggerItemFx: (itemId: CarriedItemId, toggledState?: boolean) => {
      if (itemId === 'camera') {
        flashTimer = 0.25;
      } else if (itemId === 'lantern') {
        lanternOn = toggledState !== undefined ? toggledState : !lanternOn;
        if (builtItem?.pointLight) builtItem.pointLight.intensity = lanternOn ? 2.6 : 0;
        if (builtItem?.emissiveMat) builtItem.emissiveMat.emissiveIntensity = lanternOn ? 1.0 : 0.08;
      } else if (itemId === 'umbrella') {
        umbrellaOpen = toggledState !== undefined ? toggledState : !umbrellaOpen;
        if (builtItem?.canopyMesh) {
          builtItem.canopyMesh.scale.set(umbrellaOpen ? 1 : 0.22, umbrellaOpen ? 1 : 1.5, umbrellaOpen ? 1 : 0.22);
        }
      }
    },
    animate: (dt, elapsed, speed, swingTimer, itemActionTimer = 0) => {
      bobPhase += dt * (speed > 0.2 ? speed * 1.9 : 2.0);
      const bobX = speed > 0.2 ? Math.cos(bobPhase * 0.5) * 0.025 : 0;
      const bobY = speed > 0.2 ? Math.abs(Math.sin(bobPhase)) * 0.025 : Math.sin(elapsed * 2) * 0.005;
      const punch = swingTimer > 0 ? Math.sin((swingTimer / 0.22) * Math.PI) * 0.65 : 0;
      const actionWave = itemActionTimer > 0 ? Math.sin((itemActionTimer / 0.65) * Math.PI) : 0;

      armMeshGroup.position.set(
        0.36 + bobX - actionWave * 0.14,
        -0.34 - bobY + actionWave * 0.12,
        -0.48 - punch * 0.18 + actionWave * 0.1,
      );
      armMeshGroup.rotation.set(
        0.45 - punch * 0.9 + actionWave * 0.35,
        -0.32 + punch * 0.4,
        0.15 + actionWave * 0.18,
      );

      if (actionWave > 0 && builtItem?.spinGroup) {
        builtItem.spinGroup.rotation.y += dt * (currentId === 'umbrella' ? 10 : 14);
      }
      if (flashTimer > 0) {
        flashTimer = Math.max(0, flashTimer - dt);
        if (builtItem?.pointLight && currentId === 'camera') {
          builtItem.pointLight.intensity = flashTimer > 0 ? (flashTimer / 0.25) * 7 : 0;
        }
        if (builtItem?.emissiveMat && currentId === 'camera') {
          builtItem.emissiveMat.emissiveIntensity = flashTimer > 0 ? 1.8 : 0.25;
        }
      }
    },
    dispose: () => disposeObject3D(group),
  };
}
