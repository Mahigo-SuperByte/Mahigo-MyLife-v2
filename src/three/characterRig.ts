import * as THREE from 'three';
import type { AccessoryId } from '../game/types';
import { createToonMaterial } from './toonMaterials';
import {
  createProceduralFallbackHead,
  disposeObject3D,
  loadMiiHead,
  type LoadedMiiHeadInstance,
  type MiiHeadLoadOptions,
} from './miiHeadLoader';

export interface RigAppearance {
  shirtColor: string;
  pantsColor: string;
  accessoryId: AccessoryId;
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
  updateAppearance: (appearance: RigAppearance) => void;
  setNametag: (label: string, country?: string) => void;
  animate: (params: {
    dt: number;
    elapsed: number;
    speed: number;
    isJumping: boolean;
    isSitting?: boolean;
    headYawOffset?: number;
    headPitch?: number;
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

  // Mount initial procedural fallback until real Mii loads
  let headInstance: LoadedMiiHeadInstance | null = createProceduralFallbackHead();
  neckSocket.add(headInstance.group);

  let nametagSprite: THREE.Sprite | null = null;
  let loadCounter = 0;
  let walkCycle = 0;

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

  rebuildAccessories(initialAppearance.accessoryId);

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
      const nextHead = await loadMiiHead(opts);
      if (token !== loadCounter) {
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
      return headInstance.source;
    },
    setExpression: (idx: number) => {
      headInstance?.setExpression(idx);
    },
    updateAppearance: (appearance: RigAppearance) => {
      shirtMat.color.set(appearance.shirtColor);
      pantsMat.color.set(appearance.pantsColor);
      rebuildAccessories(appearance.accessoryId);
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
    animate: ({ dt, elapsed, speed, isJumping, isSitting, headYawOffset = 0, headPitch = 0, squashY }) => {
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
        rightArm.rotation.x = swing * 0.85;
        leftArm.rotation.z = THREE.MathUtils.damp(leftArm.rotation.z, -0.08, 10, dt);
        rightArm.rotation.z = THREE.MathUtils.damp(rightArm.rotation.z, 0.08, 10, dt);
        torso.rotation.x = THREE.MathUtils.damp(torso.rotation.x, Math.min(0.14, speed * 0.018), 10, dt);
      } else {
        // Gentle idle breathing
        const breath = Math.sin(elapsed * 2.2) * 0.015;
        hips.position.y = THREE.MathUtils.damp(hips.position.y, 0.78 + breath, 10, dt);
        leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, 0, 12, dt);
        rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, 0, 12, dt);
        leftArm.rotation.x = THREE.MathUtils.damp(leftArm.rotation.x, Math.sin(elapsed * 1.6) * 0.04, 10, dt);
        rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, -Math.sin(elapsed * 1.6) * 0.04, 10, dt);
        leftArm.rotation.z = THREE.MathUtils.damp(leftArm.rotation.z, -0.1, 10, dt);
        rightArm.rotation.z = THREE.MathUtils.damp(rightArm.rotation.z, 0.1, 10, dt);
        torso.rotation.x = THREE.MathUtils.damp(torso.rotation.x, 0, 10, dt);
      }

      // Smooth head tracking toward look-at / movement target
      neckSocket.rotation.y = THREE.MathUtils.damp(
        neckSocket.rotation.y,
        THREE.MathUtils.clamp(headYawOffset, -0.65, 0.65),
        12,
        dt,
      );
      neckSocket.rotation.x = THREE.MathUtils.damp(
        neckSocket.rotation.x,
        THREE.MathUtils.clamp(headPitch, -0.45, 0.45),
        12,
        dt,
      );
    },
    dispose: () => {
      headInstance?.dispose();
      if (nametagSprite) {
        nametagSprite.material.map?.dispose();
        nametagSprite.material.dispose();
      }
      disposeObject3D(root);
    },
  };

  return rig;
}

/**
 * Minecraft-style 1st-person viewmodel arm attached to camera in 1st POV.
 */
export function createFirstPersonArm(shirtColor: string): {
  group: THREE.Group;
  updateColor: (color: string) => void;
  animate: (dt: number, elapsed: number, speed: number, swingTimer: number) => void;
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
  group.add(armMeshGroup);

  let bobPhase = 0;

  return {
    group,
    updateColor: (color: string) => {
      sleeveMat.color.set(color);
    },
    animate: (dt, elapsed, speed, swingTimer) => {
      bobPhase += dt * (speed > 0.2 ? speed * 1.9 : 2.0);
      const bobX = speed > 0.2 ? Math.cos(bobPhase * 0.5) * 0.025 : 0;
      const bobY = speed > 0.2 ? Math.abs(Math.sin(bobPhase)) * 0.025 : Math.sin(elapsed * 2) * 0.005;
      const punch = swingTimer > 0 ? Math.sin((swingTimer / 0.22) * Math.PI) * 0.65 : 0;

      armMeshGroup.position.set(0.36 + bobX, -0.34 - bobY, -0.48 - punch * 0.18);
      armMeshGroup.rotation.set(0.45 - punch * 0.9, -0.32 + punch * 0.4, 0.15);
    },
    dispose: () => disposeObject3D(group),
  };
}
