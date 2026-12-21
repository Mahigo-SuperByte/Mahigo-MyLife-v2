import * as THREE from 'three';
import {
  ASEAN_FLAG_POLES,
  AVENUE_LAMP_POSTS,
  BUILDINGS,
  CAFE_PATIO_SETS,
  EXTRA_TREES,
  FLOWER_PLANTERS,
  NPCS,
  NPC_APARTMENT_DOOR,
  PLAYGROUND_CENTER,
  PLAZA_BENCHES,
  PLAZA_BOLLARDS,
  PLAZA_BUS_STOPS,
  PLAZA_TRASH_BINS,
  PLAZA_VENDING_MACHINES,
  SAARC_FLAG_POLES,
  VEHICLE_SEAT_LAYOUTS,
  areVehiclesActiveInPhase,
  buildingHasAssignedNpc,
  computeVehicleSeatWorldPosition,
  getBuildingFrontSpawn,
  getCountryWorldTheme,
  getInteriorEmployeePlacements,
  getNpcPhaseGreeting,
  getNpcResidenceInfo,
  isBuildingClosedForSleep,
  isHomeLikeZone,
  isNpcSleepPhase,
  isStreetlightActivePhase,
  pickNightResidenceForNpc,
  resolveMovement,
  type CircleCollider,
  type LiveVehicleRef,
  type VehicleKind,
  type VehicleSeatOffset,
} from '../game/worldData';
import type { BuildingDefinition, DayCyclePhase, WorldZone } from '../game/types';
import { MII_PRESETS } from '../game/miiUtils';
import {
  createAzureCoinFaceTexture,
  createHardwoodTexture,
  createPlazaTileTexture,
  createToonMaterial,
  createToonWaterMaterial,
} from './toonMaterials';
import { createCharacterRig, type CharacterRig } from './characterRig';
import { disposeObject3D } from './miiHeadLoader';
import { PLAZA_BILLBOARDS } from '../game/mylifeMedia';
import {
  createHomeTvController,
  createLiveBillboardController,
  type LiveScreenController,
} from './mediaScreens';

export interface AzureCoinPickup {
  id: string;
  mesh: THREE.Group;
  x: number;
  z: number;
  collectedUntil: number;
}

export interface WorldNpcActor {
  id: string;
  rig: CharacterRig;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  homeX: number;
  homeZ: number;
  homeYaw: number;
  defaultExpression: number;
  routineState: 'awake' | 'going_to_sleep' | 'sleeping' | 'waking_up';
  insideApartment: boolean;
  bubbleTimer: number;
  delayTimer: number;
  patrolCenter?: [number, number];
  patrolRadius?: number;
  patrolPhase: number;
  randomWander?: boolean;
  wanderRadius?: number;
  wanderTargetX?: number;
  wanderTargetZ?: number;
  wanderPauseTimer?: number;
  wanderSpeed?: number;
  isKid?: boolean;
  buildingId?: string;
  sleepZone: WorldZone;
  sleepDoorX: number;
  sleepDoorZ: number;
  homeLabel: string;
  isBuildingResident: boolean;
}

export interface BuiltWorldResult {
  plazaGroup: THREE.Group;
  interiorGroup: THREE.Group;
  waterMaterial: THREE.ShaderMaterial;
  coins: AzureCoinPickup[];
  npcs: WorldNpcActor[];
  globeGroup: THREE.Group;
  tvScreenMaterial: THREE.Material | null;
  roomLampLight: THREE.PointLight | null;
  setInteriorZone: (zone: WorldZone) => void;
  toggleRoomLamp: () => boolean;
  setWorldDayPhase: (phase: DayCyclePhase) => void;
  setWorldCountry: (country: string) => void;
  animateWorld: (elapsed: number, dt: number, nightFactor?: number) => void;
  getSwingSeatTransform: (index?: number) => { x: number; y: number; z: number; angle: number };
  getDynamicObjectColliders: (zone?: WorldZone) => CircleCollider[];
  getVehicles: () => LiveVehicleRef[];
  getVehicleTransform: (vehicleId: string) => {
    x: number;
    y: number;
    z: number;
    yaw: number;
    name: string;
    vehicleX: number;
    vehicleZ: number;
  } | null;
  dispose: () => void;
}

function makeSignTexture(title: string, subtitle: string, bgColor: string, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 144);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 50px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 82);

  ctx.fillStyle = '#e0f2fe';
  ctx.font = '600 28px Plus Jakarta Sans, sans-serif';
  ctx.fillText(subtitle, 256, 126);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildMultiPartBuilding(def: BuildingDefinition): {
  group: THREE.Group;
  setClosed: (closed: boolean) => void;
} {
  const group = new THREE.Group();
  group.position.set(def.x, 0, def.z);
  group.rotation.y = def.facingYaw;

  const w = def.width;
  const d = def.depth;
  const h = def.height;

  // Color palette per building
  const bodyColors: Record<string, number> = {
    home: 0xfef3c7,
    home_maple: 0xffedd5,
    home_bluebell: 0xe0f2fe,
    home_rose: 0xffe4e6,
    apartment_2a: 0xe0f2fe,
    shwapno: 0xfca5a5,
    artisan: 0xbbf7d0,
    tilottoma: 0xf8fafc,
    kfc: 0xffffff,
    muji: 0xf5efe6,
    bigc: 0xecfdf5,
    krungsri: 0xfefce8,
    cafe_amazon: 0xf0fdf4,
    hospital: 0xffffff,
    mosque: 0xf8fafc,
    mandir: 0xffedd5,
    shinto: 0xfef2f2,
    church: 0xfefce8,
    bengali_store: 0xfff1f2,
    fuchkawala: 0xfef3c7,
    chai_stall: 0xfde68a,
    book_bazaar: 0xecfeff,
    mishti_ghar: 0xfef9c3,
    bakery: 0xfffbeb,
    cinema: 0x1e1b4b,
    school: 0xfef3c7,
    photo_booth: 0xfdf2f8,
  };
  const roofColors: Record<string, number> = {
    home: 0xd97706,
    home_maple: 0xea580c,
    home_bluebell: 0x0284c7,
    home_rose: 0xe11d48,
    apartment_2a: 0x0284c7,
    shwapno: 0xdc2626,
    artisan: 0x15803d,
    tilottoma: 0x0369a1,
    kfc: 0xdc2626,
    muji: 0x7f1d1d,
    bigc: 0x15803d,
    krungsri: 0xeab308,
    cafe_amazon: 0x166534,
    hospital: 0xef4444,
    mosque: 0x10b981,
    mandir: 0xea580c,
    shinto: 0x1e293b,
    church: 0x1d4ed8,
    bengali_store: 0xe11d48,
    fuchkawala: 0xea580c,
    chai_stall: 0x92400e,
    book_bazaar: 0x0f766e,
    mishti_ghar: 0xd97706,
    bakery: 0xb45309,
    cinema: 0xe11d48,
    school: 0xb91c1c,
    photo_booth: 0xdb2777,
  };

  // 1. Stone foundation plinth
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.6, 0.35, d + 0.6),
    createToonMaterial(0x94a3b8),
  );
  plinth.position.y = 0.175;
  plinth.receiveShadow = true;
  group.add(plinth);

  // 2. Main structural facade
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    createToonMaterial(bodyColors[def.id] ?? 0xf8fafc),
  );
  body.position.y = h / 2 + 0.35;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // 3. Roof architecture (pitched for Home, stepped crown for Tower/Shops)
  if (def.id === 'home') {
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(w, d) * 0.78, 3.2, 4),
      createToonMaterial(roofColors[def.id]),
    );
    roof.position.y = h + 1.9;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    group.add(roof);

    const chimney = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 2.2, 0.9),
      createToonMaterial(0x9a3412),
    );
    chimney.position.set(-w * 0.25, h + 1.8, -d * 0.2);
    group.add(chimney);
  } else {
    const cornice = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.5, 0.55, d + 0.5),
      createToonMaterial(roofColors[def.id] ?? 0x0284c7),
    );
    cornice.position.y = h + 0.6;
    cornice.castShadow = true;
    group.add(cornice);

    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.65, 0.9, d * 0.65),
      createToonMaterial(def.id === 'artisan' ? 0x166534 : 0x1e293b),
    );
    crown.position.y = h + 1.3;
    group.add(crown);
  }

  // 4. Striped Awning / Canopy above entrance (+Z local face)
  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.32, 1.8),
    createToonMaterial(def.accentColor),
  );
  awning.position.set(0, 3.2, d / 2 + 0.85);
  awning.rotation.x = 0.16;
  awning.castShadow = true;
  group.add(awning);

  // 5. Door Frame Jambs + Door Panel + Welcome Mat
  const frameMat = createToonMaterial(0x1e293b);
  const leftJamb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.7, 0.3), frameMat);
  leftJamb.position.set(-1.1, 1.65, d / 2 + 0.08);
  const rightJamb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.7, 0.3), frameMat);
  rightJamb.position.set(1.1, 1.65, d / 2 + 0.08);
  const doorPanel = new THREE.Mesh(
    new THREE.BoxGeometry(1.96, 2.55, 0.15),
    createToonMaterial(
      def.isHomeLike ? 0x7c2d12 : def.id === 'artisan' ? 0x4ade80 : 0x38bdf8,
      {
        emissive: def.isHomeLike ? 0x451a03 : def.id === 'artisan' ? 0x15803d : 0x0284c7,
        emissiveIntensity: 0.25,
      },
    ),
  );
  doorPanel.position.set(0, 1.62, d / 2 + 0.05);
  const doorMat = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.05, 1.4),
    createToonMaterial(def.accentColor),
  );
  doorMat.position.set(0, 0.36, d / 2 + 0.9);
  group.add(leftJamb, rightJamb, doorPanel, doorMat);

  // 6. Glowing Shop/Home Windows
  const winMat = createToonMaterial(0xbae6fd, {
    emissive: 0x7dd3fc,
    emissiveIntensity: 0.35,
  });
  for (const side of [-1, 1]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.6, 0.16), winMat);
    win.position.set(side * (w * 0.29), 2.1, d / 2 + 0.06);
    group.add(win);
  }
  if (def.id === 'apartment_2a') {
    for (let floor = 1; floor <= 3; floor++) {
      const balcony = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.72, 0.28, 1.1),
        createToonMaterial(0xffffff),
      );
      balcony.position.set(0, 3.6 + floor * 2.8, d / 2 + 0.55);
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.72, 0.55, 0.08),
        createToonMaterial(0x0284c7),
      );
      rail.position.set(0, 4.0 + floor * 2.8, d / 2 + 1.05);
      group.add(balcony, rail);
    }
    // Neon rooftop Capsule Hotel badge on NPC Apartments
    const capsuleBadgeTex = makeSignTexture('CAPSULE HOTEL', 'NPC Sleep Pods', '#0f172a', '#38bdf8');
    const capsuleBadge = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 0.72, 1.55),
      new THREE.MeshBasicMaterial({ map: capsuleBadgeTex }),
    );
    capsuleBadge.position.set(0, h + 1.15, d / 2 + 0.16);
    group.add(capsuleBadge);
  } else if (def.id === 'kfc') {
    // Classic red/white diner stripes & rooftop crispy bucket
    for (let s = -2; s <= 2; s += 2) {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, h - 0.5, 0.08),
        createToonMaterial(0xdc2626),
      );
      stripe.position.set(s * 1.4, h / 2 + 0.2, d / 2 + 0.05);
      group.add(stripe);
    }
    const bucket = new THREE.Mesh(
      new THREE.CylinderGeometry(1.3, 1.0, 2.0, 14),
      createToonMaterial(0xf8fafc),
    );
    bucket.position.set(0, h + 2.4, 0);
    const bucketBand = new THREE.Mesh(
      new THREE.CylinderGeometry(1.22, 1.12, 0.65, 14),
      createToonMaterial(0xdc2626),
    );
    bucketBand.position.set(0, h + 2.45, 0);
    group.add(bucket, bucketBand);
  } else if (def.id === 'muji') {
    // Minimalist cedar wood vertical slats flanking door
    const woodMat = createToonMaterial(0xc2956b);
    for (const side of [-1, 1]) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.45, h - 0.2, 0.2), woodMat);
      slat.position.set(side * (w * 0.45), h / 2 + 0.3, d / 2 + 0.08);
      group.add(slat);
    }
  } else if (def.id === 'krungsri') {
    // Golden bank columns flanking entrance
    const colMat = createToonMaterial(0xfacc15);
    for (const side of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, h - 0.4, 12), colMat);
      col.position.set(side * 2.1, h / 2 + 0.2, d / 2 + 0.6);
      group.add(col);
    }
  } else if (def.id === 'bigc') {
    // Bright supercenter lime accent roof sign strip
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.9, 0.42, 0.24),
      createToonMaterial(0x84cc16, { emissive: 0x65a30d, emissiveIntensity: 0.35 }),
    );
    strip.position.set(0, h + 0.9, d / 2 + 0.1);
    group.add(strip);
  } else if (def.id === 'cafe_amazon') {
    // Rainforest planter boxes flanking entrance
    for (const side of [-1, 1]) {
      const pot = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.7, 0.8),
        createToonMaterial(0x78350f),
      );
      pot.position.set(side * 2.4, 0.7, d / 2 + 0.65);
      const bush = new THREE.Mesh(
        new THREE.SphereGeometry(0.62, 10, 8),
        createToonMaterial(0x22c55e),
      );
      bush.position.set(side * 2.4, 1.35, d / 2 + 0.65);
      group.add(pot, bush);
    }
  } else if (def.id === 'hospital') {
    // Bold Red Cross Medical Emblem + Roof Beacon + Parked 3D Ambulance
    const crossMat = createToonMaterial(0xef4444, { emissive: 0xdc2626, emissiveIntensity: 0.3 });
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(1.0, 3.2, 0.35), crossMat);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.0, 0.35), crossMat);
    crossV.position.set(0, h - 2.6, d / 2 + 0.25);
    crossH.position.set(0, h - 2.6, d / 2 + 0.25);
    const roofCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.5, 0.3), crossMat);
    const roofCrossH = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.9, 0.3), crossMat);
    roofCrossV.position.set(0, h + 1.9, d / 2 - 0.5);
    roofCrossH.position.set(0, h + 1.9, d / 2 - 0.5);
    group.add(crossV, crossH, roofCrossV, roofCrossH);

    // Cute Toon Ambulance parked at side bay
    const amb = new THREE.Group();
    amb.position.set(w / 2 - 1.6, 0, d / 2 + 1.8);
    const ambBody = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.5, 1.6), createToonMaterial(0xffffff));
    ambBody.position.y = 1.05;
    const ambStripe = new THREE.Mesh(new THREE.BoxGeometry(3.24, 0.3, 1.64), createToonMaterial(0xef4444));
    ambStripe.position.y = 0.95;
    const siren = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.22, 0.9),
      createToonMaterial(0x38bdf8, { emissive: 0x0284c7, emissiveIntensity: 0.9 }),
    );
    siren.position.set(0.2, 1.92, 0);
    amb.add(ambBody, ambStripe, siren);
    for (const wx of [-1.0, 1.0]) {
      for (const wz of [-0.75, 0.75]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 10), createToonMaterial(0x0f172a));
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(wx, 0.32, wz);
        amb.add(wheel);
      }
    }
    group.add(amb);
  } else if (def.id === 'mosque') {
    // Grand emerald dome + golden crescent finial + twin tall minarets
    const domeMat = createToonMaterial(0x10b981);
    const goldMat = createToonMaterial(0xfbbf24, { emissive: 0xd97706, emissiveIntensity: 0.35 });
    const mainDome = new THREE.Mesh(new THREE.SphereGeometry(3.4, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
    mainDome.position.set(0, h + 0.55, 0);
    const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 1.6, 8), goldMat);
    finial.position.set(0, h + 4.4, 0);
    const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.1, 8, 16, Math.PI * 1.4), goldMat);
    crescent.position.set(0, h + 5.2, 0);
    crescent.rotation.z = Math.PI * 0.25;
    group.add(mainDome, finial, crescent);
    for (const side of [-1, 1]) {
      const minaret = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.85, h + 6.5, 12), createToonMaterial(0xf8fafc));
      minaret.position.set(side * (w / 2 - 0.6), (h + 6.5) / 2, d / 2 - 0.6);
      const minDome = new THREE.Mesh(new THREE.SphereGeometry(0.85, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
      minDome.position.set(side * (w / 2 - 0.6), h + 6.5, d / 2 - 0.6);
      const minTip = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.9, 8), goldMat);
      minTip.position.set(side * (w / 2 - 0.6), h + 7.6, d / 2 - 0.6);
      group.add(minaret, minDome, minTip);
    }
  } else if (def.id === 'mandir') {
    // Tiered saffron shikhara tower + golden kalash + festive red/gold pennant
    const tierColors = [0xea580c, 0xf97316, 0xfb923c, 0xfbbf24];
    for (let i = 0; i < 4; i++) {
      const size = 6.2 - i * 1.25;
      const tier = new THREE.Mesh(
        new THREE.BoxGeometry(size, 1.5, size * 0.85),
        createToonMaterial(tierColors[i]),
      );
      tier.position.set(0, h + 1.1 + i * 1.45, 0);
      group.add(tier);
    }
    const kalash = new THREE.Mesh(new THREE.SphereGeometry(0.65, 12, 10), createToonMaterial(0xfbbf24, { emissive: 0xd97706, emissiveIntensity: 0.4 }));
    kalash.position.set(0, h + 7.0, 0);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.8, 6), createToonMaterial(0x78350f));
    pole.position.set(0, h + 8.1, 0);
    const flag = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.1, 4), createToonMaterial(0xdc2626));
    flag.rotation.z = -Math.PI / 2;
    flag.position.set(0.55, h + 8.65, 0);
    group.add(kalash, pole, flag);
  } else if (def.id === 'shinto') {
    // Iconic Vermilion Torii Gate right in front of the shrine + stone lanterns
    const toriiMat = createToonMaterial(0xdc2626);
    const darkMat = createToonMaterial(0x1e293b);
    const toriiZ = d / 2 + 2.3;
    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 5.2, 10), toriiMat);
      pillar.position.set(side * 2.5, 2.6, toriiZ);
      group.add(pillar);
      // Stone lantern beside Torii
      const lBase = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.4, 0.6), createToonMaterial(0x94a3b8));
      lBase.position.set(side * 4.2, 0.7, toriiZ - 0.5);
      const lGlow = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.45, 0.45),
        createToonMaterial(0xfef08a, { emissive: 0xf59e0b, emissiveIntensity: 0.9 }),
      );
      lGlow.position.set(side * 4.2, 1.62, toriiZ - 0.5);
      const lCap = new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.45, 4), createToonMaterial(0x64748b));
      lCap.position.set(side * 4.2, 2.08, toriiZ - 0.5);
      lCap.rotation.y = Math.PI / 4;
      group.add(lBase, lGlow, lCap);
    }
    const nuki = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.42, 0.35), toriiMat);
    nuki.position.set(0, 4.3, toriiZ);
    const kasagi = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.5, 0.75), darkMat);
    kasagi.position.set(0, 5.25, toriiZ);
    const kasagiRed = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.36, 0.52), toriiMat);
    kasagiRed.position.set(0, 4.92, toriiZ);
    group.add(nuki, kasagi, kasagiRed);
  } else if (def.id === 'church') {
    // Tall steeple spire with golden cross + circular stained-glass rose window
    const steeple = new THREE.Mesh(new THREE.BoxGeometry(3.2, 5.2, 3.2), createToonMaterial(0xfefce8));
    steeple.position.set(0, h + 2.8, d / 2 - 2.0);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(2.3, 4.8, 4), createToonMaterial(0x1d4ed8));
    spire.position.set(0, h + 7.7, d / 2 - 2.0);
    spire.rotation.y = Math.PI / 4;
    const crossMat = createToonMaterial(0xfbbf24, { emissive: 0xd97706, emissiveIntensity: 0.4 });
    const cV = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.2, 0.28), crossMat);
    const cH = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.28, 0.28), crossMat);
    cV.position.set(0, h + 10.8, d / 2 - 2.0);
    cH.position.set(0, h + 11.1, d / 2 - 2.0);
    const roseWin = new THREE.Mesh(
      new THREE.CircleGeometry(1.35, 18),
      createToonMaterial(0x60a5fa, { emissive: 0x3b82f6, emissiveIntensity: 0.65 }),
    );
    roseWin.position.set(0, h - 3.0, d / 2 + 0.08);
    group.add(steeple, spire, cV, cH, roseWin);
  } else if (def.id === 'bengali_store') {
    // Biggest Bengali Street Store — colorful multi-bay striped awnings & glowing bazaar garland!
    const awningColors = [0xe11d48, 0xfbbf24, 0x16a34a, 0x0284c7, 0xf97316, 0x9333ea];
    const bays = 6;
    const bayW = w / bays;
    for (let i = 0; i < bays; i++) {
      const bayX = -w / 2 + bayW * (i + 0.5);
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(bayW - 0.12, 0.45, 2.1),
        createToonMaterial(awningColors[i % awningColors.length]),
      );
      awning.position.set(bayX, 3.15, d / 2 + 0.9);
      awning.rotation.x = 0.22;
      group.add(awning);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 8, 8),
        createToonMaterial(0xfef08a, { emissive: 0xf59e0b, emissiveIntensity: 1.0 }),
      );
      bulb.position.set(bayX, 2.85, d / 2 + 1.85);
      group.add(bulb);
    }
  } else if (def.id === 'fuchkawala') {
    // Iconic Bengali Fuchkawala umbrella canopy + brass plate + lantern!
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.4, 8), createToonMaterial(0x78350f));
    pole.position.set(0, h + 1.3, 0);
    const umbrella = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.35, 8), createToonMaterial(0xea580c));
    umbrella.position.set(0, h + 2.6, 0);
    const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.65, 0.22, 12), createToonMaterial(0xfbbf24));
    tray.position.set(-1.1, 1.65, d / 2 + 0.65);
    const lantern = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 10, 8),
      createToonMaterial(0xfef08a, { emissive: 0xf97316, emissiveIntensity: 1.2 }),
    );
    lantern.position.set(1.6, h + 1.4, d / 2 + 0.65);
    group.add(pole, umbrella, tray, lantern);
  } else if (def.id === 'chai_stall') {
    // Cozy roadside awning & warm steaming tea kettle!
    const awning = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.35, 1.8), createToonMaterial(0x92400e));
    awning.position.set(0, h + 0.4, d / 2 + 0.8);
    awning.rotation.x = 0.22;
    const kettle = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.55, 10), createToonMaterial(0xe2e8f0));
    kettle.position.set(0.8, 1.6, d / 2 + 0.6);
    group.add(awning, kettle);
  } else if (def.id === 'cinema') {
    // Star Cineplex grand marquee canopy, glowing chase bulbs, poster lightboxes, star crown & velvet red carpet!
    const marquee = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.8, 0.85, 2.5),
      createToonMaterial(0xbe123c, { emissive: 0x9f1239, emissiveIntensity: 0.35 }),
    );
    marquee.position.set(0, 3.65, d / 2 + 1.1);
    const marqueeTrim = new THREE.Mesh(
      new THREE.BoxGeometry(w + 1.0, 0.2, 2.7),
      createToonMaterial(0xfbbf24, { emissive: 0xf59e0b, emissiveIntensity: 0.55 }),
    );
    marqueeTrim.position.set(0, 4.12, d / 2 + 1.1);
    group.add(marquee, marqueeTrim);

    // Marquee chase light bulbs
    const bulbMat = createToonMaterial(0xfef08a, { emissive: 0xfacc15, emissiveIntensity: 1.2 });
    for (let bx = -w / 2 + 0.4; bx <= w / 2 - 0.4; bx += 1.4) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), bulbMat);
      bulb.position.set(bx, 3.22, d / 2 + 2.28);
      group.add(bulb);
    }

    // Dual glowing movie poster lightboxes flanking the entrance
    const posterColors = [0x0ea5e9, 0xf97316];
    for (let s = 0; s < 2; s++) {
      const px = s === 0 ? -3.4 : 3.4;
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(2.0, 2.6, 0.2),
        createToonMaterial(0xfbbf24),
      );
      frame.position.set(px, 1.9, d / 2 + 0.14);
      const poster = new THREE.Mesh(
        new THREE.BoxGeometry(1.7, 2.25, 0.24),
        createToonMaterial(posterColors[s], { emissive: posterColors[s], emissiveIntensity: 0.35 }),
      );
      poster.position.set(px, 1.9, d / 2 + 0.16);
      group.add(frame, poster);
    }

    // Roof crown star emblem
    const starCrown = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.05, 0),
      createToonMaterial(0xfbbf24, { emissive: 0xf59e0b, emissiveIntensity: 0.8 }),
    );
    starCrown.position.set(0, h + 1.9, d / 4);
    const starPedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.65, 1.1, 8),
      createToonMaterial(0xe11d48),
    );
    starPedestal.position.set(0, h + 0.75, d / 4);
    group.add(starCrown, starPedestal);

    // Red velvet entrance carpet & brass stanchion posts
    const carpet = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.06, 2.9),
      createToonMaterial(0xbe123c),
    );
    carpet.position.set(0, 0.04, d / 2 + 1.45);
    carpet.receiveShadow = true;
    group.add(carpet);
    for (const side of [-1.45, 1.45]) {
      for (const rz of [d / 2 + 0.8, d / 2 + 2.5]) {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.08, 0.95, 8),
          createToonMaterial(0xfbbf24),
        );
        post.position.set(side, 0.48, rz);
        group.add(post);
      }
      const rope = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.08, 1.7),
        createToonMaterial(0xe11d48),
      );
      rope.position.set(side, 0.78, d / 2 + 1.65);
      group.add(rope);
    }
  } else if (def.id === 'mylife_tv') {
    // MyLife TV Broadcast HQ: dark studio cladding, glowing ON AIR bar, tall spire tower, panning satellite dish & blinking beacon!
    const cladding = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.25, h * 0.28, d + 0.25),
      createToonMaterial(0x0f172a),
    );
    cladding.position.set(0, h * 0.86, 0);
    const redRibbon = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.5, 0.38, d + 0.5),
      createToonMaterial(0xef4444, { emissive: 0xdc2626, emissiveIntensity: 0.75 }),
    );
    redRibbon.position.set(0, 3.85, 0);
    const glassStrip = new THREE.Mesh(
      new THREE.BoxGeometry(w - 1.6, 1.85, 0.18),
      createToonMaterial(0x38bdf8, { emissive: 0x0284c7, emissiveIntensity: 0.55 }),
    );
    glassStrip.position.set(0, h * 0.62, d / 2 + 0.12);
    // ON AIR rooftop canopy sign
    const onAirTex = makeSignTexture('ON AIR · 24/7', 'MYLIFE TV HD', '#7f1d1d', '#fef08a');
    const onAirBox = new THREE.Mesh(
      new THREE.BoxGeometry(4.8, 1.25, 0.32),
      [
        createToonMaterial(0x1e293b),
        createToonMaterial(0x1e293b),
        createToonMaterial(0x1e293b),
        createToonMaterial(0x1e293b),
        new THREE.MeshBasicMaterial({ map: onAirTex }),
        createToonMaterial(0x1e293b),
      ],
    );
    onAirBox.position.set(-2.2, h + 0.95, d / 3);
    // Broadcast tower mast + blinking red aviation beacon
    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.42, 6.2, 8),
      createToonMaterial(0xe2e8f0),
    );
    mast.position.set(3.2, h + 3.1, -1.6);
    const mastRing1 = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.06, 6, 12),
      createToonMaterial(0xef4444, { emissive: 0xef4444, emissiveIntensity: 0.6 }),
    );
    mastRing1.rotation.x = Math.PI / 2;
    mastRing1.position.set(3.2, h + 4.4, -1.6);
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xff3b30 }),
    );
    beacon.name = 'mylifeTvBeacon';
    beacon.position.set(3.2, h + 6.35, -1.6);
    // Panning rooftop satellite dish
    const dishBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.45, 1.0, 10),
      createToonMaterial(0x475569),
    );
    dishBase.position.set(-3.4, h + 0.5, -1.5);
    const dishPivot = new THREE.Group();
    dishPivot.name = 'mylifeTvDish';
    dishPivot.position.set(-3.4, h + 1.25, -1.5);
    const dishBowl = new THREE.Mesh(
      new THREE.SphereGeometry(1.1, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.42),
      createToonMaterial(0xf8fafc, { side: THREE.DoubleSide }),
    );
    dishBowl.rotation.x = -Math.PI * 0.68;
    const dishFeed = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 1.15, 6),
      createToonMaterial(0x334155),
    );
    dishFeed.position.set(0, 0.45, 0.65);
    dishFeed.rotation.x = 0.85;
    dishPivot.add(dishBowl, dishFeed);
    group.add(cladding, redRibbon, glassStrip, onAirBox, mast, mastRing1, beacon, dishBase, dishPivot);
  } else if (def.id === 'tech_hub') {
    // Mahigo Tech Hub: sleek anodized slate + cyan LED framing + floating holographic cube on roof
    const cyanBand = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.45, 0.34, d + 0.45),
      createToonMaterial(0x06b6d4, { emissive: 0x06b6d4, emissiveIntensity: 0.9 }),
    );
    cyanBand.position.set(0, h + 0.05, 0);
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.82, 0.38, 1.9),
      createToonMaterial(0x0f172a),
    );
    awning.position.set(0, 3.6, d / 2 + 0.9);
    const awningGlow = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.78, 0.12, 0.12),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee }),
    );
    awningGlow.position.set(0, 3.42, d / 2 + 1.82);
    const glassCurtain = new THREE.Mesh(
      new THREE.BoxGeometry(w - 1.2, 2.5, 0.14),
      createToonMaterial(0x0891b2, { emissive: 0x0e7490, emissiveIntensity: 0.45 }),
    );
    glassCurtain.position.set(0, h * 0.66, d / 2 + 0.1);
    const techCube = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.95, 0),
      createToonMaterial(0x22d3ee, { emissive: 0x06b6d4, emissiveIntensity: 0.85 }),
    );
    techCube.name = 'techHubCube';
    techCube.position.set(0, h + 1.75, 0);
    const cubeBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.8, 1.1, 0.55, 10),
      createToonMaterial(0x0f172a),
    );
    cubeBase.position.set(0, h + 0.28, 0);
    group.add(cyanBand, awning, awningGlow, glassCurtain, techCube, cubeBase);
  } else if (def.id === 'music_cafe') {
    // Melody Music Café: warm violet canopy, glowing marquee bulbs & giant spinning vinyl record rooftop emblem!
    const violetBand = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.4, 0.45, d + 0.4),
      createToonMaterial(0x7c3aed, { emissive: 0x6d28d9, emissiveIntensity: 0.45 }),
    );
    violetBand.position.set(0, h - 0.1, 0);
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.86, 0.35, 1.85),
      createToonMaterial(0x4c1d95),
    );
    awning.position.set(0, 3.55, d / 2 + 0.85);
    awning.rotation.x = 0.2;
    // Giant spinning vinyl disc on roof
    const vinylPivot = new THREE.Group();
    vinylPivot.name = 'musicCafeVinyl';
    vinylPivot.position.set(0, h + 2.15, d / 4);
    const vinylOuter = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 1.75, 0.22, 24),
      createToonMaterial(0x0f172a),
    );
    vinylOuter.rotation.x = Math.PI / 2;
    const vinylGroove = new THREE.Mesh(
      new THREE.TorusGeometry(1.22, 0.04, 6, 24),
      createToonMaterial(0x64748b),
    );
    const vinylLabel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.68, 0.25, 18),
      createToonMaterial(0xf59e0b, { emissive: 0xd97706, emissiveIntensity: 0.5 }),
    );
    vinylLabel.rotation.x = Math.PI / 2;
    const vinylStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.9, 0.27),
      new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    );
    vinylStripe.position.y = 0.4;
    vinylPivot.add(vinylOuter, vinylGroove, vinylLabel, vinylStripe);
    const vinylPost = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.26, 1.2, 8),
      createToonMaterial(0x334155),
    );
    vinylPost.position.set(0, h + 0.55, d / 4);
    group.add(violetBand, awning, vinylPivot, vinylPost);
  } else if (def.id === 'police_station') {
    // Metro Police Station: crisp navy & white civic facade, badge emblem, and flashing red/blue rooftop lightbar!
    const navyBand = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.35, 0.72, d + 0.35),
      createToonMaterial(0x1e3a8a),
    );
    navyBand.position.set(0, h - 0.1, 0);
    const whiteStripe = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.4, 0.22, d + 0.4),
      createToonMaterial(0xf8fafc),
    );
    whiteStripe.position.set(0, 3.35, 0);
    // Shield crest over entrance
    const shield = new THREE.Mesh(
      new THREE.CylinderGeometry(0.82, 0.52, 0.2, 6),
      createToonMaterial(0xfbbf24, { emissive: 0xf59e0b, emissiveIntensity: 0.4 }),
    );
    shield.rotation.x = Math.PI / 2;
    shield.position.set(0, h * 0.72, d / 2 + 0.18);
    // Rooftop lightbar mount
    const barHousing = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.38, 0.9),
      createToonMaterial(0x0f172a),
    );
    barHousing.position.set(0, h + 0.45, d / 3);
    const redLens = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.46, 0.98),
      new THREE.MeshBasicMaterial({ color: 0xef4444 }),
    );
    redLens.name = 'policeRedLight';
    redLens.position.set(-0.98, h + 0.55, d / 3);
    const blueLens = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.46, 0.98),
      new THREE.MeshBasicMaterial({ color: 0x2563eb }),
    );
    blueLens.name = 'policeBlueLight';
    blueLens.position.set(0.98, h + 0.55, d / 3);
    group.add(navyBand, whiteStripe, shield, barHousing, redLens, blueLens);
  } else if (def.id === 'shwapno') {
    // Bold signature Red Shwapno storefront band & crisp red awning
    const redBand = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.36, 0.72, d + 0.36),
      createToonMaterial(0xdc2626),
    );
    redBand.position.set(0, h - 0.12, 0);
    const redBaseTrim = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.28, 0.65, d + 0.28),
      createToonMaterial(0xb91c1c),
    );
    redBaseTrim.position.set(0, 0.68, 0);
    const redAwning = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.88, 0.34, 1.75),
      createToonMaterial(0xdc2626),
    );
    redAwning.position.set(0, 3.6, d / 2 + 0.82);
    redAwning.rotation.x = 0.2;
    const goldStripe = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.89, 0.12, 0.12),
      createToonMaterial(0xfef08a),
    );
    goldStripe.position.set(0, 3.45, d / 2 + 1.66);
    group.add(redBand, redBaseTrim, redAwning, goldStripe);
  } else if (def.id === 'school') {
    // Mahigo Academy: classic red-brick cornice, cream clock/bell tower, brass bell, and flagpole!
    const brickTrim = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.36, 0.78, d + 0.36),
      createToonMaterial(0xb91c1c),
    );
    brickTrim.position.set(0, 0.74, 0);
    const topCornice = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.42, 0.46, d + 0.42),
      createToonMaterial(0x991b1b),
    );
    topCornice.position.set(0, h - 0.08, 0);
    const porchRoof = new THREE.Mesh(
      new THREE.BoxGeometry(6.4, 0.38, 2.0),
      createToonMaterial(0xb91c1c),
    );
    porchRoof.position.set(0, 3.65, d / 2 + 0.95);
    const colGeo = new THREE.CylinderGeometry(0.18, 0.22, 3.4, 10);
    const colMat = createToonMaterial(0xf8fafc);
    for (const cx of [-2.4, 2.4]) {
      const col = new THREE.Mesh(colGeo, colMat);
      col.position.set(cx, 1.85, d / 2 + 1.55);
      group.add(col);
    }
    // Rooftop clock & bell tower
    const towerBase = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 2.8, 3.2),
      createToonMaterial(0xfef3c7),
    );
    towerBase.position.set(0, h + 1.4, d / 4);
    towerBase.castShadow = true;
    const towerCap = new THREE.Mesh(
      new THREE.ConeGeometry(2.65, 2.1, 4),
      createToonMaterial(0xb91c1c),
    );
    towerCap.position.set(0, h + 3.85, d / 4);
    towerCap.rotation.y = Math.PI / 4;
    const clockFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.85, 20),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc }),
    );
    clockFace.position.set(0, h + 1.85, d / 4 + 1.62);
    const clockRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.87, 0.07, 8, 24),
      createToonMaterial(0x0f172a),
    );
    clockRim.position.set(0, h + 1.85, d / 4 + 1.62);
    const clockHand1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.58, 0.05),
      new THREE.MeshBasicMaterial({ color: 0x0f172a }),
    );
    clockHand1.position.set(0, h + 2.08, d / 4 + 1.65);
    const clockHand2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.08, 0.05),
      new THREE.MeshBasicMaterial({ color: 0xdc2626 }),
    );
    clockHand2.position.set(0.18, h + 1.85, d / 4 + 1.65);
    // Golden school bell hanging above tower finial
    const spire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.14, 1.1, 8),
      createToonMaterial(0xfbbf24),
    );
    spire.position.set(0, h + 5.3, d / 4);
    const bellFinial = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.45, 12),
      createToonMaterial(0xf59e0b, { emissive: 0xd97706, emissiveIntensity: 0.35 }),
    );
    bellFinial.position.set(0, h + 5.85, d / 4);
    group.add(brickTrim, topCornice, porchRoof, towerBase, towerCap, clockFace, clockRim, clockHand1, clockHand2, spire, bellFinial);
  } else if (def.id === 'photo_booth') {
    // Mahigo Photo Booth: sleek studio cube with neon magenta shutter trim, giant rooftop DSLR camera emblem & strobe domes!
    const magBand = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.36, 0.56, d + 0.36),
      createToonMaterial(0xdb2777, { emissive: 0xbe185d, emissiveIntensity: 0.4 }),
    );
    magBand.position.set(0, h - 0.12, 0);
    const baseBand = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.3, 0.58, d + 0.3),
      createToonMaterial(0x0f172a),
    );
    baseBand.position.set(0, 0.64, 0);
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.84, 0.36, 1.8),
      createToonMaterial(0x0f172a),
    );
    awning.position.set(0, 3.62, d / 2 + 0.85);
    awning.rotation.x = 0.2;
    const awningLed = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.86, 0.14, 0.14),
      new THREE.MeshBasicMaterial({ color: 0xf472b6 }),
    );
    awningLed.position.set(0, 3.46, d / 2 + 1.7);
    // Giant rooftop camera body & glowing lens ring
    const camBody = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 2.2, 1.85),
      createToonMaterial(0x1e293b),
    );
    camBody.position.set(0, h + 1.15, d / 5);
    camBody.castShadow = true;
    const camTopHump = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 0.65, 1.4),
      createToonMaterial(0x0f172a),
    );
    camTopHump.position.set(-0.2, h + 2.55, d / 5);
    const shutterKnob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.32, 12),
      createToonMaterial(0xf43f5e, { emissive: 0xe11d48, emissiveIntensity: 0.7 }),
    );
    shutterKnob.position.set(1.35, h + 2.38, d / 5);
    const lensRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.05, 0.95, 24),
      createToonMaterial(0x334155),
    );
    lensRing.rotation.x = Math.PI / 2;
    lensRing.position.set(0, h + 1.15, d / 5 + 1.15);
    const lensGlass = new THREE.Mesh(
      new THREE.CircleGeometry(0.72, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
    );
    lensGlass.position.set(0, h + 1.15, d / 5 + 1.64);
    const flashDome = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.45, 0.35),
      new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    );
    flashDome.position.set(1.35, h + 1.75, d / 5 + 0.92);
    group.add(magBand, baseBand, awning, awningLed, camBody, camTopHump, shutterKnob, lensRing, lensGlass, flashDome);
  }

  // 7. Crisp CanvasTexture Signboard
  const signTex = makeSignTexture(def.name, def.subtitle, '#0f172a', def.accentColor);
  const signBoard = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 1.5, 0.22),
    [
      createToonMaterial(0x0f172a),
      createToonMaterial(0x0f172a),
      createToonMaterial(0x0f172a),
      createToonMaterial(0x0f172a),
      new THREE.MeshBasicMaterial({ map: signTex }),
      createToonMaterial(0x0f172a),
    ],
  );
  signBoard.position.set(0, 4.6, d / 2 + 0.25);
  group.add(signBoard);

  // 8. Nighttime Anti-Theft Rolling Security Shutter + Padlock + CLOSED Signboard
  const supportsNightClosure = !def.isHomeLike && buildingHasAssignedNpc(def.id);
  let shutterGroup: THREE.Group | null = null;
  if (supportsNightClosure) {
    shutterGroup = new THREE.Group();
    shutterGroup.visible = false;

    const shutterDoor = new THREE.Mesh(
      new THREE.BoxGeometry(2.08, 2.58, 0.22),
      createToonMaterial(0x334155),
    );
    shutterDoor.position.set(0, 1.63, d / 2 + 0.14);
    shutterGroup.add(shutterDoor);

    const slatMat = createToonMaterial(0x475569);
    for (let sy = 0.65; sy <= 2.65; sy += 0.34) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.08, 0.26), slatMat);
      slat.position.set(0, sy, d / 2 + 0.15);
      shutterGroup.add(slat);
    }

    // Golden anti-theft security crossbar & heavy padlock
    const lockBar = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.16, 0.28),
      createToonMaterial(0xfbbf24, { emissive: 0xd97706, emissiveIntensity: 0.25 }),
    );
    lockBar.position.set(0, 1.18, d / 2 + 0.18);
    const padlockBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.44, 0.24),
      createToonMaterial(0xf59e0b, { emissive: 0xd97706, emissiveIntensity: 0.3 }),
    );
    padlockBody.position.set(0, 1.06, d / 2 + 0.25);
    shutterGroup.add(lockBar, padlockBody);

    const closedTex = makeSignTexture('CLOSED · LOCKED', 'Staff Sleeping · Anti-Theft', '#7f1d1d', '#fbbf24');
    const closedSign = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 0.72, 0.12),
      [
        createToonMaterial(0x7f1d1d),
        createToonMaterial(0x7f1d1d),
        createToonMaterial(0x7f1d1d),
        createToonMaterial(0x7f1d1d),
        new THREE.MeshBasicMaterial({ map: closedTex }),
        createToonMaterial(0x7f1d1d),
      ],
    );
    closedSign.position.set(0, 2.1, d / 2 + 0.29);
    shutterGroup.add(closedSign);

    group.add(shutterGroup);
  }

  return {
    group,
    setClosed: (closed: boolean) => {
      if (!shutterGroup) return;
      shutterGroup.visible = closed;
      winMat.emissiveIntensity = closed ? 0.03 : 0.35;
      winMat.color.setHex(closed ? 0x334155 : 0xbae6fd);
    },
  };
}

export function makeOfficialMahigoFlagTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 340;
  const ctx = c.getContext('2d')!;

  // Royal Azure Blue field (user's favorite color: Blue!)
  const grad = ctx.createLinearGradient(0, 0, 512, 340);
  grad.addColorStop(0, '#0284c7');
  grad.addColorStop(0.5, '#0ea5e9');
  grad.addColorStop(1, '#0369a1');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 340);

  // Regal Golden Border with double pinstripe
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 498, 326);

  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, 476, 304);

  // Central Golden Mahigo Emblem: Globe with tilted orbit rings
  const cx = 256;
  const cy = 150;

  // Globe
  ctx.fillStyle = '#0284c7';
  ctx.beginPath();
  ctx.arc(cx, cy, 64, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 5;
  ctx.stroke();

  // Globe latitude/longitude arcs
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 26, 64, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 64, cy);
  ctx.lineTo(cx + 64, cy);
  ctx.stroke();

  // Orbit ring
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 96, 32, -0.4, 0, Math.PI * 2);
  ctx.stroke();

  // Stylized "M" monogram for Mahigo Internationals
  ctx.fillStyle = '#fef08a';
  ctx.font = '900 68px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('M', cx, cy - 2);

  // 8 Radiant Golden Stars (representing the 8 SAARC nations & world unity)
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const sx = cx + Math.cos(angle) * 114;
    const sy = cy + Math.sin(angle) * 88;
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('★', sx, sy);
  }

  // Official Ribbon banner at bottom
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(86, 264, 340, 52, 12);
  ctx.fill();
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 24px Outfit, sans-serif';
  ctx.fillText('MAHIGO MYLIFE', cx, 290);
  ctx.fillStyle = '#38bdf8';
  ctx.font = '600 12px sans-serif';
  ctx.fillText('MAHIGO INTERNATIONALS', cx, 307);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeSaarcFlagTexture(country: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 170;
  const ctx = c.getContext('2d')!;

  switch (country) {
    case 'Bangladesh': {
      ctx.fillStyle = '#006a4e';
      ctx.fillRect(0, 0, 256, 170);
      ctx.fillStyle = '#f42a41';
      ctx.beginPath();
      ctx.arc(114, 85, 48, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'Pakistan': {
      ctx.fillStyle = '#01411c';
      ctx.fillRect(0, 0, 256, 170);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 64, 170);
      // Crescent & Star
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(164, 85, 40, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#01411c';
      ctx.beginPath();
      ctx.arc(174, 78, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText('★', 170, 72);
      break;
    }
    case 'India': {
      ctx.fillStyle = '#ff9933';
      ctx.fillRect(0, 0, 256, 56);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 56, 256, 58);
      ctx.fillStyle = '#138808';
      ctx.fillRect(0, 114, 256, 56);
      // Ashoka Chakra
      ctx.strokeStyle = '#000080';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(128, 85, 24, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'Afghanistan': {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, 85, 170);
      ctx.fillStyle = '#d32011';
      ctx.fillRect(85, 0, 86, 170);
      ctx.fillStyle = '#007a36';
      ctx.fillRect(171, 0, 85, 170);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(128, 85, 28, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'Sri Lanka': {
      ctx.fillStyle = '#ffbe29';
      ctx.fillRect(0, 0, 256, 170);
      ctx.fillStyle = '#00534e';
      ctx.fillRect(12, 12, 42, 146);
      ctx.fillStyle = '#eb7400';
      ctx.fillRect(58, 12, 42, 146);
      ctx.fillStyle = '#8d153a';
      ctx.fillRect(104, 12, 140, 146);
      ctx.fillStyle = '#ffbe29';
      ctx.font = 'bold 36px sans-serif';
      ctx.fillText('🦁', 155, 100);
      break;
    }
    case 'Nepal': {
      ctx.fillStyle = '#003893';
      ctx.fillRect(0, 0, 256, 170);
      ctx.fillStyle = '#dc143c';
      ctx.beginPath();
      ctx.moveTo(16, 16);
      ctx.lineTo(190, 85);
      ctx.lineTo(80, 85);
      ctx.lineTo(190, 154);
      ctx.lineTo(16, 154);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText('☼', 50, 70);
      ctx.fillText('☾', 50, 130);
      break;
    }
    case 'Bhutan': {
      ctx.fillStyle = '#ffcc00';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(256, 0);
      ctx.lineTo(0, 170);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ff4e12';
      ctx.beginPath();
      ctx.moveTo(256, 0);
      ctx.lineTo(256, 170);
      ctx.lineTo(0, 170);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 44px sans-serif';
      ctx.fillText('🐉', 105, 105);
      break;
    }
    case 'Maldives': {
      ctx.fillStyle = '#d21034';
      ctx.fillRect(0, 0, 256, 170);
      ctx.fillStyle = '#007e3a';
      ctx.fillRect(36, 30, 184, 110);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(136, 85, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#007e3a';
      ctx.beginPath();
      ctx.arc(144, 85, 28, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    // ── All 10 ASEAN Member Country Flags ──
    case 'Thailand': {
      ctx.fillStyle = '#a51931';
      ctx.fillRect(0, 0, 256, 28);
      ctx.fillRect(0, 142, 256, 28);
      ctx.fillStyle = '#f4f5f8';
      ctx.fillRect(0, 28, 256, 28);
      ctx.fillRect(0, 114, 256, 28);
      ctx.fillStyle = '#2d2a4a';
      ctx.fillRect(0, 56, 256, 58);
      break;
    }
    case 'Indonesia': {
      ctx.fillStyle = '#ce1126';
      ctx.fillRect(0, 0, 256, 85);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 85, 256, 85);
      break;
    }
    case 'Malaysia': {
      for (let s = 0; s < 14; s++) {
        ctx.fillStyle = s % 2 === 0 ? '#cc0001' : '#ffffff';
        ctx.fillRect(0, s * (170 / 14), 256, 170 / 14 + 1);
      }
      ctx.fillStyle = '#010066';
      ctx.fillRect(0, 0, 128, 97);
      ctx.fillStyle = '#ffcc00';
      ctx.beginPath();
      ctx.arc(54, 48, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#010066';
      ctx.beginPath();
      ctx.arc(62, 48, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffcc00';
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText('✶', 74, 58);
      break;
    }
    case 'Singapore': {
      ctx.fillStyle = '#ef3340';
      ctx.fillRect(0, 0, 256, 85);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 85, 256, 85);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(58, 42, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef3340';
      ctx.beginPath();
      ctx.arc(68, 42, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = 'bold 11px sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('★', 64, 34);
      ctx.fillText('★', 78, 34);
      ctx.fillText('★', 58, 48);
      ctx.fillText('★', 82, 48);
      ctx.fillText('★', 70, 56);
      break;
    }
    case 'Philippines': {
      ctx.fillStyle = '#0038a8';
      ctx.fillRect(0, 0, 256, 85);
      ctx.fillStyle = '#ce1126';
      ctx.fillRect(0, 85, 256, 85);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(106, 85);
      ctx.lineTo(0, 170);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fcd116';
      ctx.beginPath();
      ctx.arc(38, 85, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('★', 8, 28);
      ctx.fillText('★', 8, 152);
      ctx.fillText('★', 76, 90);
      break;
    }
    case 'Vietnam': {
      ctx.fillStyle = '#da251d';
      ctx.fillRect(0, 0, 256, 170);
      ctx.fillStyle = '#ffff00';
      ctx.font = 'bold 92px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', 128, 90);
      break;
    }
    case 'Cambodia': {
      ctx.fillStyle = '#032ea1';
      ctx.fillRect(0, 0, 256, 42);
      ctx.fillRect(0, 128, 256, 42);
      ctx.fillStyle = '#e00025';
      ctx.fillRect(0, 42, 256, 86);
      // Stylized Angkor Wat silhouette
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(88, 98, 80, 18);
      ctx.fillRect(102, 82, 14, 18);
      ctx.fillRect(121, 68, 14, 32);
      ctx.fillRect(140, 82, 14, 18);
      break;
    }
    case 'Laos': {
      ctx.fillStyle = '#ce1126';
      ctx.fillRect(0, 0, 256, 42);
      ctx.fillRect(0, 128, 256, 42);
      ctx.fillStyle = '#002868';
      ctx.fillRect(0, 42, 256, 86);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(128, 85, 32, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'Myanmar': {
      ctx.fillStyle = '#fecb00';
      ctx.fillRect(0, 0, 256, 57);
      ctx.fillStyle = '#34b233';
      ctx.fillRect(0, 57, 256, 56);
      ctx.fillStyle = '#ea2839';
      ctx.fillRect(0, 113, 256, 57);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 88px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', 128, 90);
      break;
    }
    case 'Brunei': {
      ctx.fillStyle = '#f7e017';
      ctx.fillRect(0, 0, 256, 170);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, 24);
      ctx.lineTo(256, 110);
      ctx.lineTo(256, 142);
      ctx.lineTo(0, 56);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.moveTo(0, 56);
      ctx.lineTo(256, 142);
      ctx.lineTo(256, 168);
      ctx.lineTo(0, 82);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#cf1126';
      ctx.beginPath();
      ctx.arc(128, 85, 22, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    default: {
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(0, 0, 256, 170);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(country.slice(0, 12), 128, 95);
      break;
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const makeAseanFlagTexture = makeSaarcFlagTexture;

export function buildMahigoWorld(renderer: THREE.WebGLRenderer): BuiltWorldResult {
  const plazaGroup = new THREE.Group();
  const interiorGroup = new THREE.Group();
  interiorGroup.visible = false;

  // 1. Plaza ground & extended natural rolling lawn/horizon
  const plazaTex = createPlazaTileTexture(renderer);
  const plazaFloorMat = createToonMaterial(0xffffff, { map: plazaTex });
  const plazaFloor = new THREE.Mesh(
    new THREE.CircleGeometry(38, 48),
    plazaFloorMat,
  );
  plazaFloor.rotation.x = -Math.PI / 2;
  plazaFloor.position.y = 0.01;
  plazaFloor.receiveShadow = true;
  plazaGroup.add(plazaFloor);

  // Outer lush Toon grass expanse extending cleanly into horizon fog
  const outerLawnMat = createToonMaterial(0x65b869);
  const outerLawn = new THREE.Mesh(
    new THREE.CircleGeometry(210, 64),
    outerLawnMat,
  );
  outerLawn.rotation.x = -Math.PI / 2;
  outerLawn.position.y = -0.02;
  outerLawn.receiveShadow = true;
  plazaGroup.add(outerLawn);

  // 1b. Expanded Street & Avenue Network (Ring Road + Cross Streets + Dashed Lines + Crosswalks)
  const roadMat = createToonMaterial(0x334155);
  const sidewalkMat = createToonMaterial(0xcbd5e1);
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const crosswalkMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });

  const addRoadSegment = (rx: number, rz: number, rw: number, rd: number, vertical: boolean) => {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(rw + 2.2, 0.05, rd + 2.2), sidewalkMat);
    sw.position.set(rx, 0.015, rz);
    sw.receiveShadow = true;
    const road = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.06, rd), roadMat);
    road.position.set(rx, 0.025, rz);
    road.receiveShadow = true;
    plazaGroup.add(sw, road);

    const len = vertical ? rd : rw;
    const count = Math.floor(len / 5.5);
    for (let i = -Math.floor(count / 2); i <= Math.floor(count / 2); i++) {
      const dash = new THREE.Mesh(
        new THREE.BoxGeometry(vertical ? 0.25 : 2.2, 0.02, vertical ? 2.2 : 0.25),
        stripeMat,
      );
      dash.position.set(vertical ? rx : rx + i * 5.2, 0.062, vertical ? rz + i * 5.2 : rz);
      plazaGroup.add(dash);
    }
  };

  // Ring Road around central plaza (x = ±41, z = ±39)
  addRoadSegment(0, -39, 90, 6.8, false);
  addRoadSegment(0, 39, 90, 6.8, false);
  addRoadSegment(-41, 0, 6.8, 84, true);
  addRoadSegment(41, 0, 6.8, 84, true);
  // Connecting North / South / East / West Avenues to the expanded town
  addRoadSegment(0, -50, 7.0, 22, true);
  addRoadSegment(0, 50, 7.0, 22, true);
  addRoadSegment(-54, 0, 26, 6.5, false);
  addRoadSegment(54, 0, 26, 6.5, false);

  // Zebra crosswalk bars at cardinal street entrances
  const addCrosswalk = (cx: number, cz: number, verticalRoad: boolean) => {
    for (let k = -2; k <= 2; k++) {
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(verticalRoad ? 0.65 : 2.6, 0.025, verticalRoad ? 2.6 : 0.65),
        crosswalkMat,
      );
      bar.position.set(verticalRoad ? cx + k * 1.1 : cx, 0.065, verticalRoad ? cz : cz + k * 1.1);
      plazaGroup.add(bar);
    }
  };
  addCrosswalk(0, -35.5, true);
  addCrosswalk(0, 35.5, true);
  addCrosswalk(-37.5, 0, false);
  addCrosswalk(37.5, 0, false);

  // 1c. Lively 3D Kids Playground at (PLAYGROUND_CENTER.x, PLAYGROUND_CENTER.z)
  const pgGroup = new THREE.Group();
  pgGroup.position.set(PLAYGROUND_CENTER.x, 0, PLAYGROUND_CENTER.z);

  const turf = new THREE.Mesh(new THREE.BoxGeometry(22, 0.08, 16), createToonMaterial(0x4ade80));
  turf.position.y = 0.03;
  turf.receiveShadow = true;
  pgGroup.add(turf);
  const pathBorder = new THREE.Mesh(new THREE.BoxGeometry(23.2, 0.06, 17.2), createToonMaterial(0xfbbf24));
  pathBorder.position.y = 0.015;
  pgGroup.add(pathBorder);

  // Playground Signboard
  const pgSignTex = makeSignTexture('KIDS PLAYGROUND', 'Swings · Slide · Fun!', '#0f172a', '#fbbf24');
  const pgSign = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.3, 0.2), new THREE.MeshBasicMaterial({ map: pgSignTex }));
  pgSign.position.set(0, 3.3, -8.2);
  for (const s of [-1.8, 1.8]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.2, 8), createToonMaterial(0x0284c7));
    post.position.set(s, 1.6, -8.2);
    pgGroup.add(post);
  }
  pgGroup.add(pgSign);

  // Tall Slide
  const slideTower = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.8, 2.2), createToonMaterial(0x3b82f6));
  slideTower.position.set(4.5, 1.4, -3.5);
  const slideRoof = new THREE.Mesh(new THREE.ConeGeometry(2.1, 1.3, 4), createToonMaterial(0xef4444));
  slideRoof.position.set(4.5, 3.4, -3.5);
  slideRoof.rotation.y = Math.PI / 4;
  const chute = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.2, 4.4), createToonMaterial(0xfacc15));
  chute.position.set(4.5, 1.25, -0.5);
  chute.rotation.x = 0.56;
  pgGroup.add(slideTower, slideRoof, chute);

  // Animated Swing Set (2 seats swinging back & forth)
  const swingFrameTop = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 5.2, 8), createToonMaterial(0x0284c7));
  swingFrameTop.rotation.z = Math.PI / 2;
  swingFrameTop.position.set(4.2, 3.2, 3.8);
  pgGroup.add(swingFrameTop);
  for (const sx of [-2.4, 2.4]) {
    for (const sz of [-0.9, 0.9]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 3.45, 8), createToonMaterial(0x0284c7));
      leg.position.set(4.2 + sx, 1.65, 3.8 + sz);
      leg.rotation.x = sz > 0 ? -0.26 : 0.26;
      pgGroup.add(leg);
    }
  }
  const swingPivots: THREE.Group[] = [];
  const swingSeats: THREE.Mesh[] = [];
  for (let i = 0; i < 2; i++) {
    const pivot = new THREE.Group();
    pivot.position.set(3.2 + i * 2.0, 3.15, 3.8);
    const rL = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.1, 6), createToonMaterial(0x94a3b8));
    rL.position.set(-0.35, -1.05, 0);
    const rR = rL.clone();
    rR.position.x = 0.35;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.1, 0.45), createToonMaterial(i === 0 ? 0xef4444 : 0xa855f7));
    seat.position.set(0, -2.1, 0);
    pivot.add(rL, rR, seat);
    pgGroup.add(pivot);
    swingPivots.push(pivot);
    swingSeats.push(seat);
  }

  // Animated Seesaw
  const seesawBase = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.85, 4), createToonMaterial(0xf59e0b));
  seesawBase.position.set(-0.5, 0.42, -2.5);
  const seesawPlank = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.18, 0.6), createToonMaterial(0xec4899));
  seesawPlank.position.set(-0.5, 0.88, -2.5);
  pgGroup.add(seesawBase, seesawPlank);

  // Animated Spinning Merry-Go-Round
  const merryGroup = new THREE.Group();
  merryGroup.position.set(-6, 0.15, 2);
  const merryDeck = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.25, 18), createToonMaterial(0x38bdf8));
  const merryHub = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 1.3, 12), createToonMaterial(0xfbbf24));
  merryHub.position.y = 0.65;
  merryGroup.add(merryDeck, merryHub);
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.15, 8), createToonMaterial(i % 2 === 0 ? 0xef4444 : 0x22c55e));
    bar.position.set(Math.cos(ang) * 1.8, 0.68, Math.sin(ang) * 1.8);
    merryGroup.add(bar);
  }
  pgGroup.add(merryGroup);

  // Sandbox with mini sandcastle
  const sandboxFrame = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.36, 4.0), createToonMaterial(0x78350f));
  sandboxFrame.position.set(-6.5, 0.18, -4.5);
  const sand = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.28, 3.5), createToonMaterial(0xfde68a));
  sand.position.set(-6.5, 0.25, -4.5);
  const castle = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.52, 0.7, 10), createToonMaterial(0xfcd34d));
  castle.position.set(-6.5, 0.65, -4.5);
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.35, 8), createToonMaterial(0x0ea5e9));
  bucket.position.set(-5.4, 0.5, -3.9);
  pgGroup.add(sandboxFrame, sand, castle, bucket);

  plazaGroup.add(pgGroup);

  // 2. Central Mahigo Internationals Globe Monument & Toon Fountain
  const fountainGroup = new THREE.Group();
  const outerBasin = new THREE.Mesh(
    new THREE.CylinderGeometry(3.6, 3.9, 0.65, 24),
    createToonMaterial(0xe2e8f0),
  );
  outerBasin.position.y = 0.32;
  outerBasin.castShadow = true;
  outerBasin.receiveShadow = true;
  fountainGroup.add(outerBasin);

  const waterMaterial = createToonWaterMaterial();
  const waterDisc = new THREE.Mesh(new THREE.CircleGeometry(3.3, 28), waterMaterial);
  waterDisc.rotation.x = -Math.PI / 2;
  waterDisc.position.y = 0.66;
  fountainGroup.add(waterDisc);

  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.85, 3.1, 16),
    createToonMaterial(0xf8fafc),
  );
  pillar.position.y = 1.9;
  pillar.castShadow = true;
  fountainGroup.add(pillar);

  const globeGroup = new THREE.Group();
  globeGroup.position.y = 4.35;
  const oceanSphereMat = createToonMaterial(0x0ea5e9);
  const oceanSphere = new THREE.Mesh(
    new THREE.SphereGeometry(1.15, 20, 16),
    oceanSphereMat,
  );
  oceanSphere.castShadow = true;
  const ringOrbitMat = createToonMaterial(0xf59e0b, { emissive: 0xd97706, emissiveIntensity: 0.25 });
  const ringOrbit = new THREE.Mesh(
    new THREE.TorusGeometry(1.55, 0.08, 10, 32),
    ringOrbitMat,
  );
  ringOrbit.rotation.x = 0.9;
  globeGroup.add(oceanSphere, ringOrbit);
  fountainGroup.add(globeGroup);
  plazaGroup.add(fountainGroup);

  // 3. Buildings (Mahigo Home, Apartments, Shops & Cultural Landmarks)
  const buildingControllers: Array<{
    building: BuildingDefinition;
    setClosed: (closed: boolean) => void;
  }> = [];
  for (const b of BUILDINGS) {
    const built = buildMultiPartBuilding(b);
    plazaGroup.add(built.group);
    buildingControllers.push({ building: b, setClosed: built.setClosed });
  }

  // 4. Central Grand Flagpole flying Official Flag of Mahigo MyLife
  const animatedFlags: Array<{ mesh: THREE.Mesh; baseZ: number; speed: number }> = [];
  const grandPoleMat = createToonMaterial(0xf59e0b); // Regal gold
  const grandPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 6.8, 12), grandPoleMat);
  grandPole.position.set(0, 7.7, 0);
  grandPole.castShadow = true;

  const finial = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 16, 12),
    createToonMaterial(0xfef08a, { emissive: 0xf59e0b, emissiveIntensity: 0.5 }),
  );
  finial.position.set(0, 11.2, 0);

  const officialFlagTex = makeOfficialMahigoFlagTexture();
  const officialFlagGeo = new THREE.PlaneGeometry(2.2, 1.45, 12, 6);
  officialFlagGeo.translate(1.1, 0, 0);
  const officialFlag = new THREE.Mesh(
    officialFlagGeo,
    new THREE.MeshBasicMaterial({ map: officialFlagTex, side: THREE.DoubleSide }),
  );
  officialFlag.position.set(0.06, 10.3, 0);
  plazaGroup.add(grandPole, finial, officialFlag);
  animatedFlags.push({ mesh: officialFlag, baseZ: 0, speed: 2.8 });

  // 4b. All 8 SAARC Member Country Flagpoles around inner fountain promenade
  const poleMat = createToonMaterial(0xcbd5e1);
  const plinthMat = createToonMaterial(0x475569);
  const aseanPoleMat = createToonMaterial(0xf8fafc);
  const aseanGoldMat = createToonMaterial(0xfbbf24, { emissive: 0xd97706, emissiveIntensity: 0.25 });

  SAARC_FLAG_POLES.forEach((fp, i) => {
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.26, 8), plinthMat);
    plinth.position.set(fp.x, 0.13, fp.z);
    plinth.castShadow = true;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 5.2, 8), poleMat);
    pole.position.set(fp.x, 2.6, fp.z);
    pole.castShadow = true;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), aseanGoldMat);
    cap.position.set(fp.x, 5.24, fp.z);

    const flagGeo = new THREE.PlaneGeometry(1.4, 0.9, 8, 4);
    flagGeo.translate(0.7, 0, 0);
    const flag = new THREE.Mesh(
      flagGeo,
      new THREE.MeshBasicMaterial({ map: makeSaarcFlagTexture(fp.country), side: THREE.DoubleSide }),
    );
    flag.position.set(fp.x + 0.05, 4.7, fp.z);
    plazaGroup.add(plinth, pole, cap, flag);
    animatedFlags.push({ mesh: flag, baseZ: fp.z, speed: 2.4 + (i % 3) * 0.3 });
  });

  // 4b-2. All 10 ASEAN Member Country Flagpoles along grand East & West promenade arcs
  ASEAN_FLAG_POLES.forEach((fp, i) => {
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 0.3, 8), createToonMaterial(0x1e3a8a));
    plinth.position.set(fp.x, 0.15, fp.z);
    plinth.castShadow = true;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 5.6, 8), aseanPoleMat);
    pole.position.set(fp.x, 2.8, fp.z);
    pole.castShadow = true;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), aseanGoldMat);
    cap.position.set(fp.x, 5.64, fp.z);

    const flagGeo = new THREE.PlaneGeometry(1.5, 0.96, 8, 4);
    flagGeo.translate(0.75, 0, 0);
    const flag = new THREE.Mesh(
      flagGeo,
      new THREE.MeshBasicMaterial({ map: makeAseanFlagTexture(fp.country), side: THREE.DoubleSide }),
    );
    flag.position.set(fp.x + 0.06, 5.05, fp.z);
    plazaGroup.add(plinth, pole, cap, flag);
    animatedFlags.push({ mesh: flag, baseZ: fp.z, speed: 2.2 + (i % 4) * 0.25 });
  });

  // 4c. SAARC & World International Flight Departure Terminal Kiosk
  const flightKioskGroup = new THREE.Group();
  flightKioskGroup.position.set(0, 0, -8.8);

  const kioskBase = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 0.45, 1.4),
    createToonMaterial(0x0f172a),
  );
  kioskBase.position.y = 0.22;
  kioskBase.castShadow = true;

  const kioskDisplay = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 2.6, 0.35),
    createToonMaterial(0x0284c7),
  );
  kioskDisplay.position.y = 1.65;
  kioskDisplay.castShadow = true;

  const displayScreenTex = makeSignTexture(
    '🇧🇩 BANGLADESH · DHAKA',
    'SHAGOTOM · RIVER DELTA PLAZA',
    '#0284c7',
    '#ffffff',
  );
  const displayScreenMat = new THREE.MeshBasicMaterial({ map: displayScreenTex });
  const displayScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 2.1),
    displayScreenMat,
  );
  displayScreen.position.set(0, 1.68, 0.19);

  // Hologram marker on top of kiosk
  const globeIcon = new THREE.Mesh(
    new THREE.SphereGeometry(0.35, 14, 10),
    createToonMaterial(0x38bdf8, { emissive: 0x0ea5e9, emissiveIntensity: 0.6 }),
  );
  globeIcon.position.set(0, 3.35, 0);

  // Departure interact pad
  const pad = new THREE.Mesh(
    new THREE.CircleGeometry(1.6, 20),
    createToonMaterial(0x0284c7, { emissive: 0x38bdf8, emissiveIntensity: 0.35 }),
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(0, 0.02, 1.2);

  flightKioskGroup.add(kioskBase, kioskDisplay, displayScreen, globeIcon, pad);
  plazaGroup.add(flightKioskGroup);

  // 4d. Street Lanterns along the plaza walkway for Day/Night cycle
  const lanternCount = 8;
  const streetLights: THREE.PointLight[] = [];
  const lanternGlobes: THREE.Mesh[] = [];
  const lanternHalos: THREE.Mesh[] = [];
  const lanternGlobeGeo = new THREE.SphereGeometry(0.26, 12, 10);
  const lanternHaloGeo = new THREE.SphereGeometry(0.58, 10, 8);
  const lanternGlobeMat = createToonMaterial(0xe2e8f0, { emissive: 0xf59e0b, emissiveIntensity: 0 });
  const lanternHaloMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });

  for (let i = 0; i < lanternCount; i++) {
    const angle = (i / lanternCount) * Math.PI * 2 + 0.15;
    const rad = 20;
    const lx = Math.cos(angle) * rad;
    const lz = Math.sin(angle) * rad;

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 3.8, 8), poleMat);
    post.position.set(lx, 1.9, lz);
    post.castShadow = true;

    const lamp = new THREE.Mesh(lanternGlobeGeo, lanternGlobeMat);
    lamp.position.set(lx, 3.9, lz);

    const halo = new THREE.Mesh(lanternHaloGeo, lanternHaloMat);
    halo.position.set(lx, 3.9, lz);
    halo.visible = false;

    const light = new THREE.PointLight(0xfef08a, 0, 22, 1.4);
    light.position.set(lx, 3.85, lz);

    streetLights.push(light);
    lanternGlobes.push(lamp);
    lanternHalos.push(halo);
    plazaGroup.add(post, lamp, halo, light);
  }

  // 5. InstancedMesh Stylized Toon Trees around outer promenade
  const treeCount = 26;
  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.36, 2.2, 8);
  const trunkMat = createToonMaterial(0x78350f);
  const crownGeo = new THREE.ConeGeometry(1.65, 3.3, 10);
  const crownMat = createToonMaterial(0xffffff);
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);
  trunkInst.castShadow = true;
  crownInst.castShadow = true;

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  const greenHues = [0x22c55e, 0x16a34a, 0x4ade80, 0x15803d];
  for (let i = 0; i < treeCount; i++) {
    const angle = (i / treeCount) * Math.PI * 2;
    const rad = 69 + (i % 2) * 3.5;
    const tx = Math.cos(angle) * rad;
    const tz = Math.sin(angle) * rad;
    const s = 0.88 + ((i * 37) % 30) / 100;

    dummy.position.set(tx, 1.1 * s, tz);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 3.3 * s, tz);
    dummy.updateMatrix();
    crownInst.setMatrixAt(i, dummy.matrix);

    tint.setHex(greenHues[i % greenHues.length]);
    crownInst.setColorAt(i, tint);
  }
  trunkInst.computeBoundingSphere();
  crownInst.computeBoundingSphere();
  plazaGroup.add(trunkInst, crownInst);

  // 6. Floating Collectible Azure Coins
  const coins: AzureCoinPickup[] = [];
  const coinCoords: Array<[number, number]> = [
    [-7, 6],
    [7, 6],
    [-11, -3],
    [11, -3],
    [0, -14],
    [-8, 16],
    [8, 16],
    [0, 22],
  ];
  const coinDiscGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.11, 24);
  coinDiscGeo.rotateX(Math.PI / 2);
  const coinFaceGeo = new THREE.CircleGeometry(0.39, 24);
  const coinRimGeo = new THREE.TorusGeometry(0.42, 0.055, 8, 24);
  const coinFaceTex = createAzureCoinFaceTexture(renderer);

  const coinMat = createToonMaterial(0x0284c7, {
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.35,
  });
  const coinFaceMat = createToonMaterial(0xffffff, {
    map: coinFaceTex,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.22,
  });
  const coinRimMat = createToonMaterial(0x7dd3fc, {
    emissive: 0x38bdf8,
    emissiveIntensity: 0.28,
  });

  coinCoords.forEach(([cx, cz], idx) => {
    const grp = new THREE.Group();
    grp.position.set(cx, 1.1, cz);
    const body = new THREE.Mesh(coinDiscGeo, coinMat);
    const frontFace = new THREE.Mesh(coinFaceGeo, coinFaceMat);
    frontFace.position.z = 0.068;
    const backFace = new THREE.Mesh(coinFaceGeo, coinFaceMat);
    backFace.position.z = -0.068;
    backFace.rotation.y = Math.PI;
    const rim = new THREE.Mesh(coinRimGeo, coinRimMat);
    grp.add(body, frontFace, backFace, rim);
    plazaGroup.add(grp);
    coins.push({ id: `coin-${idx}`, mesh: grp, x: cx, z: cz, collectedUntil: 0 });
  });

  // 7. Plaza & Shop NPCs (with real Arian Kordi Mii heads, accessories, expressions & patrol!)
  const npcs: WorldNpcActor[] = [];
  NPCS.forEach((npcDef, idx) => {
    const rig = createCharacterRig({
      shirtColor: npcDef.shirtColor,
      pantsColor: npcDef.pantsColor,
      accessoryId: npcDef.accessoryId ?? 'none',
    });
    rig.root.position.set(npcDef.x, 0, npcDef.z);
    rig.root.rotation.y = npcDef.yaw;
    if (npcDef.scale && npcDef.scale !== 1) {
      rig.root.scale.setScalar(npcDef.scale);
    }
    rig.setNametag(npcDef.name, npcDef.role);
    rig.setExpression(npcDef.defaultExpression ?? 1);
    const residence = getNpcResidenceInfo(npcDef);
    void rig
      .setHeadFromOptions({
        storeData: npcDef.miiStoreData,
        shaderType: 'mylife',
        texResolution: 256,
        initialExpression: npcDef.defaultExpression ?? 1,
        preloadExpressions: false,
        noProceduralFallback: true,
      })
      .then(() => {
        rig.setExpression(npcDef.defaultExpression ?? 1);
      });
    plazaGroup.add(rig.root);
    npcs.push({
      id: npcDef.id,
      rig,
      x: npcDef.x,
      z: npcDef.z,
      yaw: npcDef.yaw,
      speed: 0,
      homeX: npcDef.x,
      homeZ: npcDef.z,
      homeYaw: npcDef.yaw,
      defaultExpression: npcDef.defaultExpression ?? 1,
      routineState: 'awake',
      insideApartment: false,
      bubbleTimer: 0,
      delayTimer: 0,
      patrolCenter: npcDef.patrolCenter,
      patrolRadius: npcDef.patrolRadius,
      patrolPhase: idx * 1.4,
      randomWander: npcDef.randomWander,
      wanderRadius: npcDef.wanderRadius,
      wanderTargetX: npcDef.x,
      wanderTargetZ: npcDef.z,
      wanderPauseTimer: (idx % 5) * 0.55,
      wanderSpeed: 1.9 + (idx % 4) * 0.32,
      isKid: npcDef.isKid,
      buildingId: npcDef.buildingId,
      sleepZone: residence.homeZone,
      sleepDoorX: residence.doorX,
      sleepDoorZ: residence.doorZ,
      homeLabel: residence.homeLabel,
      isBuildingResident: residence.isBuildingResident,
    });
  });

  // 7a. Giant Double-Sided 3D LED Plaza Billboards (Daily Ads: KFC, Krungsri, Artisan & Breaking News!)
  const billboardControllers: LiveScreenController[] = [];
  const homeTvController = createHomeTvController(renderer);
  const rooftopSpinners: THREE.Object3D[] = [];
  const mylifeTvBeacons: THREE.Mesh[] = [];
  const mylifeTvDishes: THREE.Object3D[] = [];
  const policeRedLights: THREE.Mesh[] = [];
  const policeBlueLights: THREE.Mesh[] = [];

  plazaGroup.traverse((obj) => {
    if (obj.name === 'musicCafeVinyl' || obj.name === 'techHubCube') rooftopSpinners.push(obj);
    if (obj.name === 'mylifeTvBeacon' && obj instanceof THREE.Mesh) mylifeTvBeacons.push(obj);
    if (obj.name === 'mylifeTvDish') mylifeTvDishes.push(obj);
    if (obj.name === 'policeRedLight' && obj instanceof THREE.Mesh) policeRedLights.push(obj);
    if (obj.name === 'policeBlueLight' && obj instanceof THREE.Mesh) policeBlueLights.push(obj);
  });

  const steelMat = createToonMaterial(0x334155);
  const frameMat = createToonMaterial(0x0f172a);
  const accentLedMat = createToonMaterial(0xef4444, { emissive: 0xdc2626, emissiveIntensity: 0.7 });
  const floodHoodMat = createToonMaterial(0xfef08a, { emissive: 0xfde047, emissiveIntensity: 0.65 });

  PLAZA_BILLBOARDS.forEach((bb, idx) => {
    const controller = createLiveBillboardController(renderer, idx);
    billboardControllers.push(controller);

    const g = new THREE.Group();
    g.position.set(bb.x, 0, bb.z);
    g.rotation.y = bb.yaw;

    const legH = 4.65;
    const legOffset = bb.width * 0.34;
    for (const side of [-1, 1]) {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.54, 0.36, 12), frameMat);
      foot.position.set(side * legOffset, 0.18, 0);
      foot.castShadow = true;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, legH, 10), steelMat);
      pole.position.set(side * legOffset, legH / 2 + 0.18, 0);
      pole.castShadow = true;
      g.add(foot, pole);
    }

    // Horizontal cross truss bar
    const truss = new THREE.Mesh(new THREE.BoxGeometry(bb.width + 0.4, 0.28, 0.45), steelMat);
    truss.position.set(0, legH - 0.15, 0);
    g.add(truss);

    // Beveled LED housing cabinet
    const screenCenterY = legH + bb.height / 2 + 0.05;
    const cabinet = new THREE.Mesh(
      new THREE.BoxGeometry(bb.width + 0.46, bb.height + 0.46, 0.58),
      frameMat,
    );
    cabinet.position.set(0, screenCenterY, 0);
    cabinet.castShadow = true;
    g.add(cabinet);

    // Glowing red side accent bars & top floodlights
    for (const side of [-1, 1]) {
      const sideBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, bb.height + 0.3, 0.64), accentLedMat);
      sideBar.position.set(side * (bb.width / 2 + 0.26), screenCenterY, 0);
      g.add(sideBar);
    }
    const hoodY = screenCenterY + bb.height / 2 + 0.32;
    for (let li = -1; li <= 1; li++) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.12, 0.5), floodHoodMat);
      lamp.position.set(li * (bb.width * 0.3), hoodY, 0.28);
      const lampBack = lamp.clone();
      lampBack.position.z = -0.28;
      g.add(lamp, lampBack);
    }

    // Front & back live LED screens (double-sided so plaza looks alive from every angle!)
    const frontScreen = new THREE.Mesh(new THREE.PlaneGeometry(bb.width, bb.height), controller.material);
    frontScreen.position.set(0, screenCenterY, 0.31);
    const backScreen = new THREE.Mesh(new THREE.PlaneGeometry(bb.width, bb.height), controller.material);
    backScreen.position.set(0, screenCenterY, -0.31);
    backScreen.rotation.y = Math.PI;
    g.add(frontScreen, backScreen);

    plazaGroup.add(g);
  });

  // 7a2. Evening Fireflies drifting gracefully around the central plaza gardens
  const fireflyCount = 42;
  const fireflyGeo = new THREE.BufferGeometry();
  const fireflyPositions = new Float32Array(fireflyCount * 3);
  const fireflySeeds: Array<{ baseX: number; baseY: number; baseZ: number; phase: number; speed: number }> = [];
  for (let i = 0; i < fireflyCount; i++) {
    const ang = (i / fireflyCount) * Math.PI * 2 * 2.3;
    const rad = 5.5 + ((i * 19) % 34);
    const bx = Math.cos(ang) * rad;
    const bz = Math.sin(ang) * rad;
    const by = 1.0 + ((i * 7) % 24) / 10;
    fireflyPositions[i * 3] = bx;
    fireflyPositions[i * 3 + 1] = by;
    fireflyPositions[i * 3 + 2] = bz;
    fireflySeeds.push({ baseX: bx, baseY: by, baseZ: bz, phase: i * 1.13, speed: 0.55 + (i % 5) * 0.16 });
  }
  fireflyGeo.setAttribute('position', new THREE.BufferAttribute(fireflyPositions, 3));
  const fireflyMat = new THREE.PointsMaterial({
    color: 0xfef08a,
    size: 0.38,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const fireflyPoints = new THREE.Points(fireflyGeo, fireflyMat);
  fireflyPoints.visible = false;
  plazaGroup.add(fireflyPoints);

  // 7b. Lively Ambient Plaza Life: Circling Birds, Floating Blossom Petals, Bobbing Balloons & Fountain Water Jets
  const flyingBirds: Array<{
    group: THREE.Group;
    leftWing: THREE.Mesh;
    rightWing: THREE.Mesh;
    radius: number;
    height: number;
    speed: number;
    phase: number;
  }> = [];
  const birdMat = new THREE.MeshToonMaterial({ color: '#ffffff' });
  const wingMat = new THREE.MeshToonMaterial({ color: '#e2e8f0' });
  for (let i = 0; i < 8; i++) {
    const birdGroup = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.52), birdMat);
    const leftWing = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, 0.24), wingMat);
    leftWing.position.set(-0.32, 0.03, 0);
    const rightWing = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, 0.24), wingMat);
    rightWing.position.set(0.32, 0.03, 0);
    birdGroup.add(body, leftWing, rightWing);
    plazaGroup.add(birdGroup);
    flyingBirds.push({
      group: birdGroup,
      leftWing,
      rightWing,
      radius: 12 + (i % 4) * 5.2,
      height: 11.5 + (i % 3) * 2.6,
      speed: 0.24 + (i % 3) * 0.08,
      phase: (i / 8) * Math.PI * 2,
    });
  }

  const driftingPetals: Array<{
    mesh: THREE.Mesh;
    baseX: number;
    baseZ: number;
    baseY: number;
    speed: number;
    phase: number;
  }> = [];
  const petalColors = ['#fbcfe8', '#fef08a', '#bae6fd', '#bbf7d0'];
  const petalGeo = new THREE.PlaneGeometry(0.24, 0.16);
  for (let i = 0; i < 32; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: petalColors[i % petalColors.length],
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    const petal = new THREE.Mesh(petalGeo, mat);
    const angle = (i / 32) * Math.PI * 2 * 2.3;
    const dist = 4.5 + (i % 7) * 3.1;
    const baseX = Math.cos(angle) * dist;
    const baseZ = Math.sin(angle) * dist;
    const baseY = 1.2 + (i % 5) * 1.1;
    petal.position.set(baseX, baseY, baseZ);
    plazaGroup.add(petal);
    driftingPetals.push({
      mesh: petal,
      baseX,
      baseZ,
      baseY,
      speed: 0.55 + (i % 4) * 0.22,
      phase: i * 0.7,
    });
  }

  const balloonClusters: Array<{
    group: THREE.Group;
    baseY: number;
    phase: number;
  }> = [];
  const balloonCoords: Array<[number, number]> = [
    [-7.8, 7.8],
    [7.8, 7.8],
    [-7.8, -5.8],
    [7.8, -5.8],
  ];
  const balloonPalette = ['#38bdf8', '#f43f5e', '#facc15', '#34d399', '#a78bfa'];
  const stringMat = new THREE.MeshBasicMaterial({ color: '#cbd5e1' });
  balloonCoords.forEach(([bx, bz], cIdx) => {
    const cluster = new THREE.Group();
    cluster.position.set(bx, 0, bz);
    for (let b = 0; b < 3; b++) {
      const bMat = new THREE.MeshToonMaterial({
        color: balloonPalette[(cIdx + b) % balloonPalette.length],
      });
      const balloon = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), bMat);
      balloon.scale.set(1, 1.18, 1);
      balloon.position.set((b - 1) * 0.36, 3.1 + (b % 2) * 0.38, (b === 1 ? 0.2 : -0.15));
      const str = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 3.1, 4), stringMat);
      str.position.set((b - 1) * 0.18, 1.55, 0);
      cluster.add(balloon, str);
    }
    plazaGroup.add(cluster);
    balloonClusters.push({ group: cluster, baseY: 0, phase: cIdx * 1.5 });
  });

  const waterJets: Array<{ mesh: THREE.Mesh; angle: number; phase: number }> = [];
  const jetMat = new THREE.MeshBasicMaterial({
    color: '#7dd3fc',
    transparent: true,
    opacity: 0.78,
  });
  const jetGeo = new THREE.SphereGeometry(0.11, 8, 8);
  for (let i = 0; i < 12; i++) {
    const jet = new THREE.Mesh(jetGeo, jetMat);
    const angle = (i / 12) * Math.PI * 2;
    jet.position.set(Math.cos(angle) * 1.85, 0.9, Math.sin(angle) * 1.85);
    plazaGroup.add(jet);
    waterJets.push({ mesh: jet, angle, phase: (i / 12) * Math.PI * 2 });
  }

  // 7c. Real-Life Lively City & Plaza Decorations (all aligned with worldData.ts colliders!)
  const ironMat = createToonMaterial(0x1e293b);
  const darkSoilMat = createToonMaterial(0x451a03);
  const bushGreenMat = createToonMaterial(0x16a34a);
  const festiveBulbMats: THREE.MeshBasicMaterial[] = [];

  // 1) Park Benches (slatted wood seat + backrest + cast-iron legs & armrests)
  PLAZA_BENCHES.forEach((b) => {
    const bg = new THREE.Group();
    bg.position.set(b.x, 0, b.z);
    bg.rotation.y = b.yaw;
    const woodMat = createToonMaterial(b.color);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.1, 0.56), woodMat);
    seat.position.set(0, 0.48, 0);
    seat.castShadow = true;
    seat.receiveShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.5, 0.09), woodMat);
    back.position.set(0, 0.84, -0.26);
    back.rotation.x = -0.14;
    back.castShadow = true;
    for (const sx of [-0.78, 0.78]) {
      const legF = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.46, 0.1), ironMat);
      legF.position.set(sx, 0.23, 0.2);
      const legB = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.78, 0.1), ironMat);
      legB.position.set(sx, 0.39, -0.22);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.52), ironMat);
      arm.position.set(sx, 0.67, 0);
      bg.add(legF, legB, arm);
    }
    bg.add(seat, back);
    plazaGroup.add(bg);
  });

  // 2) Outdoor Cafe Patio Bistro Tables with Striped Umbrellas & Chairs
  CAFE_PATIO_SETS.forEach((c) => {
    const cg = new THREE.Group();
    cg.position.set(c.x, 0, c.z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.08, 12), ironMat);
    base.position.y = 0.04;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.74, 8), ironMat);
    stem.position.y = 0.41;
    const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.07, 16), createToonMaterial(0xfefce8));
    tableTop.position.y = 0.78;
    tableTop.castShadow = true;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.9, 8), ironMat);
    pole.position.y = 1.7;
    // Striped umbrella canopy (8 alternating wedges)
    for (let w = 0; w < 8; w++) {
      const wedge = new THREE.Mesh(
        new THREE.ConeGeometry(1.55, 0.68, 3, 1, false, (w / 8) * Math.PI * 2, Math.PI / 4 + 0.02),
        createToonMaterial(w % 2 === 0 ? c.stripeA : c.stripeB),
      );
      wedge.position.y = 2.68;
      wedge.rotation.y = (w / 8) * Math.PI * 2;
      wedge.castShadow = true;
      cg.add(wedge);
    }
    // 2 cute cafe chairs
    for (const side of [-0.95, 0.95]) {
      const chSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 10), createToonMaterial(c.stripeA));
      chSeat.position.set(side, 0.44, 0);
      const chLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.44, 6), ironMat);
      chLeg.position.set(side, 0.22, 0);
      const chBack = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.4), createToonMaterial(c.stripeA));
      chBack.position.set(side * 1.24, 0.68, 0);
      cg.add(chSeat, chLeg, chBack);
    }
    // Tiny coffee cup accent on table
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.12, 8), createToonMaterial(0xffffff));
    cup.position.set(0.18, 0.87, 0.1);
    cg.add(base, stem, tableTop, pole, cup);
    plazaGroup.add(cg);
  });

  // 3) Lush Octagonal Flower Planters with Blooming Multi-Color Flowers
  const planterTerracottaMat = createToonMaterial(0xc2410c);
  FLOWER_PLANTERS.forEach((pl, idx) => {
    const pg = new THREE.Group();
    pg.position.set(pl.x, 0, pl.z);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(pl.radius, pl.radius * 0.84, 0.56, 8), planterTerracottaMat);
    pot.position.y = 0.28;
    pot.castShadow = true;
    pot.receiveShadow = true;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(pl.radius * 1.07, pl.radius * 1.07, 0.12, 8), createToonMaterial(0xea580c));
    rim.position.y = 0.56;
    const soil = new THREE.Mesh(new THREE.CylinderGeometry(pl.radius * 0.88, pl.radius * 0.88, 0.06, 8), darkSoilMat);
    soil.position.y = 0.58;
    const foliage = new THREE.Mesh(new THREE.SphereGeometry(pl.radius * 0.72, 10, 8), bushGreenMat);
    foliage.scale.set(1, 0.58, 1);
    foliage.position.y = 0.72;
    pg.add(pot, rim, soil, foliage);
    for (let f = 0; f < 7; f++) {
      const ang = (f / 7) * Math.PI * 2 + idx * 0.4;
      const dist = f === 0 ? 0 : pl.radius * 0.46;
      const flower = new THREE.Mesh(
        new THREE.SphereGeometry(0.13, 8, 6),
        createToonMaterial(pl.flowerColors[f % pl.flowerColors.length]),
      );
      flower.position.set(Math.cos(ang) * dist, f === 0 ? 1.12 : 0.94 + (f % 2) * 0.08, Math.sin(ang) * dist);
      pg.add(flower);
    }
    plazaGroup.add(pg);
  });

  // 4) Glowing Vending Machines (Japanese/Asian Plaza style)
  PLAZA_VENDING_MACHINES.forEach((vm) => {
    const vg = new THREE.Group();
    vg.position.set(vm.x, 0, vm.z);
    vg.rotation.y = vm.yaw;
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.16, 2.05, 0.84), createToonMaterial(vm.bodyColor));
    body.position.y = 1.025;
    body.castShadow = true;
    const windowPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 1.05), new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
    windowPanel.position.set(0, 1.32, 0.43);
    const slotColors = [0xef4444, 0x3b82f6, 0x22c55e, 0xfacc15, 0xa855f7, 0xf97316];
    for (let r = 0; r < 3; r++) {
      for (let col = 0; col < 4; col++) {
        const can = new THREE.Mesh(
          new THREE.BoxGeometry(0.15, 0.2, 0.03),
          new THREE.MeshBasicMaterial({ color: slotColors[(r * 4 + col) % slotColors.length] }),
        );
        can.position.set(-0.33 + col * 0.22, 1.02 + r * 0.3, 0.44);
        vg.add(can);
      }
    }
    const chute = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.36, 0.08), createToonMaterial(0x0f172a));
    chute.position.set(0, 0.38, 0.42);
    const header = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.18, 0.08), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    header.position.set(0, 1.92, 0.43);
    vg.add(body, windowPanel, chute, header);
    plazaGroup.add(vg);
  });

  // 5) Dual Recycling / Trash Stations
  PLAZA_TRASH_BINS.forEach((tb) => {
    const tg = new THREE.Group();
    tg.position.set(tb.x, 0, tb.z);
    const binA = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.72, 10), createToonMaterial(0x0284c7));
    binA.position.set(-0.14, 0.36, 0);
    binA.castShadow = true;
    const binB = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.72, 10), createToonMaterial(0x16a34a));
    binB.position.set(0.14, 0.36, 0);
    binB.castShadow = true;
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.09, 0.38), ironMat);
    lid.position.y = 0.75;
    tg.add(binA, binB, lid);
    plazaGroup.add(tg);
  });

  // 6) City Bus Stop Shelters along the Ring Road
  PLAZA_BUS_STOPS.forEach((bs) => {
    const bg = new THREE.Group();
    bg.position.set(bs.x, 0, bs.z);
    bg.rotation.y = bs.yaw;
    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 2.3, 0.12),
      new THREE.MeshToonMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.55 }),
    );
    backWall.position.set(0, 1.25, -0.65);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.18, 1.8), createToonMaterial(0x0284c7));
    roof.position.set(0, 2.55, 0);
    roof.castShadow = true;
    for (const sx of [-1.85, 1.85]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.5, 8), ironMat);
      p.position.set(sx, 1.25, -0.65);
      bg.add(p);
    }
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 0.45), createToonMaterial(0xfbbf24));
    bench.position.set(0, 0.48, -0.2);
    const signTex = makeSignTexture('BUS STOP', bs.routeLabel, '#0f172a', '#38bdf8');
    const sign = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.65, 0.1), new THREE.MeshBasicMaterial({ map: signTex }));
    sign.position.set(0, 2.95, 0.55);
    bg.add(backWall, roof, bench, sign);
    plazaGroup.add(bg);
  });

  // 7) Tall Twin-Globe Boulevard Lampposts with Hanging SAARC/ASEAN Banners
  const bannerColors = ['#0284c7', '#f43f5e', '#10b981', '#f59e0b', '#8b5cf6', '#06b6d4'];
  AVENUE_LAMP_POSTS.forEach((lp, i) => {
    const lg = new THREE.Group();
    lg.position.set(lp.x, 0, lp.z);
    lg.rotation.y = lp.yaw;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.15, 5.2, 8), ironMat);
    post.position.y = 2.6;
    post.castShadow = true;
    const cross = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 0.08), ironMat);
    cross.position.y = 4.95;
    for (const side of [-0.78, 0.78]) {
      const globe = new THREE.Mesh(lanternGlobeGeo, lanternGlobeMat);
      globe.position.set(side, 5.2, 0);
      lanternGlobes.push(globe);
      const halo = new THREE.Mesh(lanternHaloGeo, lanternHaloMat);
      halo.position.set(side, 5.2, 0);
      halo.visible = false;
      lanternHalos.push(halo);
      lg.add(globe, halo);
    }
    if (i % 3 === 0) {
      const avLight = new THREE.PointLight(0xfef08a, 0, 26, 1.35);
      avLight.position.set(0, 5.0, 0);
      streetLights.push(avLight);
      lg.add(avLight);
    }
    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 1.15, 0.04),
      createToonMaterial(bannerColors[i % bannerColors.length]),
    );
    banner.position.set(0.32, 3.6, 0);
    lg.add(post, cross, banner);
    plazaGroup.add(lg);
  });

  // 8) Striped Curbside Safety Bollards flanking all 4 crosswalks
  PLAZA_BOLLARDS.forEach((b) => {
    const bg = new THREE.Group();
    bg.position.set(b.x, 0, b.z);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.85, 8), createToonMaterial(0x1e293b));
    body.position.y = 0.425;
    body.castShadow = true;
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.118, 0.18, 8), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    stripe.position.y = 0.65;
    bg.add(body, stripe);
    plazaGroup.add(bg);
  });

  // 9) Extra Inner Avenue & Park Greenery (Broadleaf, Tropical ASEAN Palms & Sakura Blossoms!)
  EXTRA_TREES.forEach((t) => {
    const tg = new THREE.Group();
    tg.position.set(t.x, 0, t.z);
    tg.scale.setScalar(t.scale);
    if (t.kind === 'palm') {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 4.4, 8), createToonMaterial(0x92400e));
      trunk.position.y = 2.2;
      trunk.rotation.z = 0.08;
      trunk.castShadow = true;
      tg.add(trunk);
      const frondMat = createToonMaterial(0x16a34a);
      for (let f = 0; f < 6; f++) {
        const ang = (f / 6) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.62, 2.35, 5), frondMat);
        frond.position.set(Math.cos(ang) * 0.95 + 0.18, 4.35, Math.sin(ang) * 0.95);
        frond.rotation.z = -Math.PI / 2.35;
        frond.rotation.y = -ang;
        frond.castShadow = true;
        tg.add(frond);
      }
      const coconut = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), createToonMaterial(0x78350f));
      coconut.position.set(0.16, 4.15, 0.15);
      tg.add(coconut);
    } else if (t.kind === 'sakura') {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 2.6, 8), createToonMaterial(0x5c2d16));
      trunk.position.y = 1.3;
      trunk.castShadow = true;
      const crownA = new THREE.Mesh(new THREE.SphereGeometry(1.75, 12, 10), createToonMaterial(0xfbcfe8));
      crownA.position.set(0, 3.65, 0);
      crownA.castShadow = true;
      const crownB = new THREE.Mesh(new THREE.SphereGeometry(1.25, 10, 8), createToonMaterial(0xf9a8d4));
      crownB.position.set(0.85, 3.25, 0.45);
      const crownC = new THREE.Mesh(new THREE.SphereGeometry(1.15, 10, 8), createToonMaterial(0xfce7f3));
      crownC.position.set(-0.75, 3.35, -0.4);
      tg.add(trunk, crownA, crownB, crownC);
    } else {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 2.4, 8), createToonMaterial(0x78350f));
      trunk.position.y = 1.2;
      trunk.castShadow = true;
      const c1 = new THREE.Mesh(new THREE.SphereGeometry(1.65, 12, 10), createToonMaterial(0x22c55e));
      c1.position.set(0, 3.45, 0);
      c1.castShadow = true;
      const c2 = new THREE.Mesh(new THREE.SphereGeometry(1.15, 10, 8), createToonMaterial(0x16a34a));
      c2.position.set(0.75, 3.05, 0.35);
      const c3 = new THREE.Mesh(new THREE.SphereGeometry(1.05, 10, 8), createToonMaterial(0x4ade80));
      c3.position.set(-0.68, 3.1, -0.35);
      tg.add(trunk, c1, c2, c3);
    }
    plazaGroup.add(tg);
  });

  // 10) Overhead Festive String Lights & SAARC/ASEAN Bunting Garlands (catenary arcs between plaza lanterns)
  const buntingColors = [0xf43f5e, 0xfacc15, 0x38bdf8, 0x22c55e, 0xa855f7, 0xf97316];
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x334155 });
  const bulbGeo = new THREE.SphereGeometry(0.11, 8, 6);
  for (let i = 0; i < lanternCount; i++) {
    const a1 = (i / lanternCount) * Math.PI * 2 + 0.15;
    const a2 = ((i + 1) / lanternCount) * Math.PI * 2 + 0.15;
    const p1 = new THREE.Vector3(Math.cos(a1) * 20, 3.9, Math.sin(a1) * 20);
    const p2 = new THREE.Vector3(Math.cos(a2) * 20, 3.9, Math.sin(a2) * 20);
    const segs = 10;
    for (let s = 1; s < segs; s++) {
      const t = s / segs;
      const pos = new THREE.Vector3().lerpVectors(p1, p2, t);
      pos.y -= Math.sin(t * Math.PI) * 0.95;
      const bulbMat = new THREE.MeshBasicMaterial({
        color: s % 2 === 0 ? 0xfef08a : buntingColors[(i + s) % buntingColors.length],
        transparent: true,
        opacity: 0.9,
      });
      const bulb = new THREE.Mesh(bulbGeo, bulbMat);
      bulb.position.copy(pos);
      festiveBulbMats.push(bulbMat);
      plazaGroup.add(bulb);
      // Pennant flag triangle under alternating bulbs
      if (s % 2 === 1) {
        const pennant = new THREE.Mesh(
          new THREE.ConeGeometry(0.18, 0.34, 3),
          createToonMaterial(buntingColors[(i * 2 + s) % buntingColors.length]),
        );
        pennant.rotation.x = Math.PI;
        pennant.position.set(pos.x, pos.y - 0.22, pos.z);
        plazaGroup.add(pennant);
      }
    }
    const wireLen = p1.distanceTo(p2);
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, wireLen, 4), wireMat);
    wire.position.copy(p1).lerp(p2, 0.5);
    wire.position.y -= 0.45;
    wire.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3().subVectors(p2, p1).normalize());
    plazaGroup.add(wire);
  }

  // 11) Animated Golden Butterflies & Night Fireflies hovering around flower planters
  const butterflies: Array<{ mesh: THREE.Group; baseX: number; baseZ: number; phase: number; mat: THREE.MeshBasicMaterial }> = [];
  const bfColors = [0xfef08a, 0x38bdf8, 0xf472b6, 0x4ade80];
  FLOWER_PLANTERS.forEach((pl, i) => {
    const bg = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: bfColors[i % bfColors.length], side: THREE.DoubleSide });
    const wL = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.12), mat);
    wL.position.x = -0.08;
    const wR = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.12), mat);
    wR.position.x = 0.08;
    bg.add(wL, wR);
    bg.position.set(pl.x, 1.45, pl.z);
    plazaGroup.add(bg);
    butterflies.push({ mesh: bg, baseX: pl.x, baseZ: pl.z, phase: i * 1.15, mat });
  });

  // 12) Live Animated Ring Road Vehicles (Dhaka CNG Auto, Bangkok Tuk-Tuk, Mahigo City Bus)
  interface RingVehicle {
    id: string;
    kind: VehicleKind;
    name: string;
    group: THREE.Group;
    wheels: THREE.Mesh[];
    progress: number; // 0..1 around rectangular loop x=±41, z=±39
    speed: number;
    radius: number;
    playerSeat: VehicleSeatOffset;
    x: number;
    z: number;
    yaw: number;
  }
  const makeWheel = (r = 0.36) => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.22, 12), createToonMaterial(0x0f172a));
    w.rotation.z = Math.PI / 2;
    return w;
  };
  const vehicleRiderRigs: CharacterRig[] = [];
  const makeRiderAvatar = (shirtColor: string, presetIdx: number, scale = 0.84) => {
    const preset = MII_PRESETS[presetIdx % MII_PRESETS.length];
    const rig = createCharacterRig({
      shirtColor,
      pantsColor: preset.pantsColor || '#1e293b',
      accessoryId: 'none',
    });
    rig.root.scale.setScalar(scale);
    // CharacterRig face/shoes/hands point along +Z locally, so yaw 0 faces forward (+Z)!
    rig.root.rotation.y = 0;
    rig.setExpression(1); // Smile
    rig.animate({ dt: 0, elapsed: 0, speed: 0, isJumping: false, isSitting: true, squashY: 1 });
    void rig
      .setHeadFromOptions({
        storeData: preset.storeData,
        shaderType: 'mylife',
        texResolution: 256,
        initialExpression: 1,
        preloadExpressions: false,
        noProceduralFallback: true,
      })
      .then(() => {
        rig.setExpression(1);
      });
    vehicleRiderRigs.push(rig);
    return rig.root;
  };
  const addCabinSeatCushion = (
    parent: THREE.Group,
    seat: VehicleSeatOffset,
    cushionColor: number,
    backColor: number,
    seatWidth = 0.72,
  ) => {
    // CharacterRig with isSitting has hips at seat.y + 0.56 -> place seat cushion top cleanly under hips
    const seatBase = new THREE.Mesh(
      new THREE.BoxGeometry(seatWidth, 0.16, 0.58),
      createToonMaterial(cushionColor),
    );
    seatBase.position.set(seat.x, seat.y + 0.42, seat.z + 0.04);
    const seatBack = new THREE.Mesh(
      new THREE.BoxGeometry(seatWidth, 0.56, 0.14),
      createToonMaterial(backColor),
    );
    seatBack.position.set(seat.x, seat.y + 0.74, seat.z - 0.22);
    parent.add(seatBase, seatBack);
  };
  const buildVehicle = (kind: VehicleKind) => {
    const g = new THREE.Group();
    const wheels: THREE.Mesh[] = [];
    const layout = VEHICLE_SEAT_LAYOUTS[kind];
    if (kind === 'bus') {
      // Open-cabin city bus with recessed floor, clear panoramic windows & dedicated seats for driver, Miis, and Player!
      const cabinFloor = new THREE.Mesh(
        new THREE.BoxGeometry(2.3, 0.18, 5.0),
        createToonMaterial(0x1e293b),
      );
      cabinFloor.position.y = 0.54;
      cabinFloor.receiveShadow = true;

      const skirtMat = createToonMaterial(0x0284c7);
      const sideWallL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.68, 5.0), skirtMat);
      sideWallL.position.set(-1.12, 0.92, 0);
      sideWallL.castShadow = true;
      const sideWallR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.68, 5.0), skirtMat);
      sideWallR.position.set(1.12, 0.92, 0);
      sideWallR.castShadow = true;
      const frontDash = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.72, 0.18), skirtMat);
      frontDash.position.set(0, 0.94, 2.42);
      const rearPanel = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.72, 0.18), skirtMat);
      rearPanel.position.set(0, 0.94, -2.42);

      const stripeMat = createToonMaterial(0xfacc15);
      const stripeL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 5.02), stripeMat);
      stripeL.position.set(-1.18, 0.82, 0);
      const stripeR = stripeL.clone();
      stripeR.position.x = 1.18;

      const roofGroup = new THREE.Group();
      const roofFrameMat = createToonMaterial(0x0369a1);
      const roofBeamL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 5.06), roofFrameMat);
      roofBeamL.position.set(-1.05, 2.52, 0);
      const roofBeamR = roofBeamL.clone();
      roofBeamR.position.x = 1.05;
      const roofCapF = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.16, 0.65), roofFrameMat);
      roofCapF.position.set(0, 2.52, 2.2);
      const roofCapB = roofCapF.clone();
      roofCapB.position.z = -2.2;
      const skyGlass = new THREE.Mesh(
        new THREE.BoxGeometry(1.84, 0.06, 3.76),
        new THREE.MeshToonMaterial({
          color: 0xe0f2fe,
          transparent: true,
          opacity: 0.14,
          depthWrite: false,
        }),
      );
      skyGlass.position.set(0, 2.54, 0);
      roofGroup.add(roofBeamL, roofBeamR, roofCapF, roofCapB, skyGlass);
      const routeBar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.22, 0.08), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
      routeBar.position.set(0, 2.38, 2.54);

      const busPillarMat = createToonMaterial(0x0369a1);
      for (const px of [-1.1, 1.1]) {
        for (const pz of [-2.42, -0.82, 0.82, 2.42]) {
          const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.24, 0.12), busPillarMat);
          pillar.position.set(px, 1.86, pz);
          g.add(pillar);
        }
      }
      const glassMat = new THREE.MeshToonMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      });
      const sideGlassL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.14, 4.68), glassMat);
      sideGlassL.position.set(-1.12, 1.86, 0);
      const sideGlassR = sideGlassL.clone();
      sideGlassR.position.x = 1.12;
      const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(2.08, 1.14, 0.03), glassMat);
      frontGlass.position.set(0, 1.86, 2.46);
      const rearGlass = frontGlass.clone();
      rearGlass.position.z = -2.46;

      // Steering wheel at driver station
      const steeringCol = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, 0.65, 6),
        createToonMaterial(0x0f172a),
      );
      steeringCol.position.set(layout.npcSeats[0].x, 1.22, 2.02);
      steeringCol.rotation.x = 0.5;
      const steeringWheel = new THREE.Mesh(
        new THREE.TorusGeometry(0.2, 0.035, 8, 14),
        createToonMaterial(0x334155),
      );
      steeringWheel.position.set(layout.npcSeats[0].x, 1.44, 1.9);
      steeringWheel.rotation.x = Math.PI / 3;

      const headL = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
      headL.position.set(-0.74, 0.82, 2.52);
      const headR = headL.clone();
      headR.position.x = 0.74;
      const frontGrille = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.28, 0.08), createToonMaterial(0x0f172a));
      frontGrille.position.set(0, 0.68, 2.52);
      const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.08), tailMat);
      tailL.position.set(-0.76, 0.82, -2.52);
      const tailR = tailL.clone();
      tailR.position.x = 0.76;

      // Seat cushions for all 3 NPC Miis + open Player passenger seat!
      layout.npcSeats.forEach((seat) => {
        addCabinSeatCushion(g, seat, 0x334155, 0x1e293b, 0.74);
      });
      addCabinSeatCushion(g, layout.playerSeat, 0x0ea5e9, 0x0284c7, 0.74);

      const riderColors = ['#f43f5e', '#22c55e', '#f59e0b'];
      layout.npcSeats.forEach((seat, sIdx) => {
        const rider = makeRiderAvatar(riderColors[sIdx % riderColors.length], sIdx, 0.86);
        rider.position.set(seat.x, seat.y, seat.z);
        g.add(rider);
      });

      g.add(
        cabinFloor,
        sideWallL,
        sideWallR,
        frontDash,
        rearPanel,
        stripeL,
        stripeR,
        roofGroup,
        routeBar,
        steeringCol,
        steeringWheel,
        headL,
        headR,
        frontGrille,
        tailL,
        tailR,
        sideGlassL,
        sideGlassR,
        frontGlass,
        rearGlass,
      );
      [[-1.08, 0.4, 1.56], [1.08, 0.4, 1.56], [-1.08, 0.4, -1.56], [1.08, 0.4, -1.56]].forEach(([wx, wy, wz]) => {
        const w = makeWheel(0.42);
        w.position.set(wx, wy, wz);
        wheels.push(w);
        g.add(w);
      });
    } else if (kind === 'rickshaw') {
      // Authentic Dhaka Cycle Rickshaw:
      // Front bicycle wheel + fork + handlebar + puller cyclist saddle;
      // Rear passenger carriage with colorful footboard, plush bench seat, and iconic arched foldable hood!
      const frameMat = createToonMaterial(0xdc2626);
      const goldMat = createToonMaterial(0xfacc15);
      const hoodMat = createToonMaterial(0x16a34a);
      const hoodRibMat = createToonMaterial(0xf59e0b);

      const frontStem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.85, 6), ironMat);
      frontStem.position.set(0, 0.72, 1.15);
      frontStem.rotation.x = -0.15;
      const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 6), ironMat);
      handlebar.position.set(0, 1.08, 1.05);
      handlebar.rotation.z = Math.PI / 2;
      const bell = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), goldMat);
      bell.position.set(0.24, 1.12, 1.05);
      const headlamp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.12, 8), goldMat);
      headlamp.position.set(0, 0.92, 1.25);
      headlamp.rotation.x = Math.PI / 2;
      const headGlass = new THREE.Mesh(new THREE.CircleGeometry(0.075, 8), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
      headGlass.position.set(0, 0.92, 1.32);

      const chassisTube = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.3, 6), frameMat);
      chassisTube.position.set(0, 0.42, 0.35);
      chassisTube.rotation.x = Math.PI / 2;

      const saddlePost = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.35, 6), ironMat);
      saddlePost.position.set(0, 0.45, 0.76);
      const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 0.34), createToonMaterial(0x0f172a));
      saddle.position.set(0, 0.62, 0.76);

      const footDeck = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.08, 0.82), createToonMaterial(0x1e293b));
      footDeck.position.set(0, 0.34, -0.2);
      const footTrim = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.06, 0.86), goldMat);
      footTrim.position.set(0, 0.31, -0.2);

      const hoodGroup = new THREE.Group();
      const hoodArch = new THREE.Mesh(
        new THREE.CylinderGeometry(0.68, 0.68, 1.28, 12, 1, false, 0, Math.PI),
        hoodMat,
      );
      hoodArch.rotation.z = Math.PI / 2;
      hoodArch.rotation.y = Math.PI / 2;
      hoodArch.position.set(0, 1.55, -0.45);
      hoodArch.scale.set(1.1, 0.95, 0.9);

      const hoodRibF = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.032, 6, 16, Math.PI), hoodRibMat);
      hoodRibF.rotation.y = Math.PI / 2;
      hoodRibF.position.set(0, 1.55, 0.12);
      const hoodRibB = hoodRibF.clone();
      hoodRibB.position.z = -0.72;
      hoodGroup.add(hoodArch, hoodRibF, hoodRibB);

      const artBoard = new THREE.Mesh(
        new THREE.PlaneGeometry(1.18, 0.44),
        createToonMaterial(0xf59e0b, { emissive: 0xd97706, emissiveIntensity: 0.15 }),
      );
      artBoard.position.set(0, 0.88, -0.85);

      addCabinSeatCushion(g, layout.playerSeat, 0x0ea5e9, 0x0284c7, 0.58);
      addCabinSeatCushion(g, layout.npcSeats[1], 0xbe123c, 0x9f1239, 0.58);

      const puller = makeRiderAvatar('#f97316', 7, 0.85);
      puller.position.set(layout.npcSeats[0].x, layout.npcSeats[0].y, layout.npcSeats[0].z);
      const companion = makeRiderAvatar('#ec4899', 4, 0.82);
      companion.position.set(layout.npcSeats[1].x, layout.npcSeats[1].y, layout.npcSeats[1].z);
      g.add(puller, companion);

      g.add(
        frontStem,
        handlebar,
        bell,
        headlamp,
        headGlass,
        chassisTube,
        saddlePost,
        saddle,
        footDeck,
        footTrim,
        hoodGroup,
        artBoard,
      );

      const frontW = makeWheel(0.36);
      frontW.position.set(0, 0.36, 1.15);
      const rearWL = makeWheel(0.38);
      rearWL.position.set(-0.66, 0.38, -0.62);
      const rearWR = makeWheel(0.38);
      rearWR.position.set(0.66, 0.38, -0.62);
      wheels.push(frontW, rearWL, rearWR);
      g.add(frontW, rearWL, rearWR);
    } else if (kind === 'car') {
      // Modern compact city sedan in cherry red with panoramic sunroof opening for high visibility
      const bodyColor = 0xe11d48;
      const bodyMat = createToonMaterial(bodyColor);
      const darkTrimMat = createToonMaterial(0x0f172a);
      const glassMat = new THREE.MeshToonMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      });

      const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.32, 3.9), darkTrimMat);
      chassis.position.set(0, 0.34, 0);
      chassis.receiveShadow = true;

      const bodyLower = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.44, 3.86), bodyMat);
      bodyLower.position.set(0, 0.62, 0);
      bodyLower.castShadow = true;

      const hood = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.26, 1.2), bodyMat);
      hood.position.set(0, 0.84, 1.24);
      hood.rotation.x = -0.08;

      const trunk = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.3, 0.85), bodyMat);
      trunk.position.set(0, 0.86, -1.35);

      const roofGroup = new THREE.Group();
      const roofBeams = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.1, 1.8), bodyMat);
      roofBeams.position.set(0, 1.76, -0.05);
      const sunroof = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.04, 1.2), glassMat);
      sunroof.position.set(0, 1.78, -0.05);
      roofGroup.add(roofBeams, sunroof);

      for (const px of [-0.82, 0.82]) {
        for (const [pz, ang] of [[0.78, 0.42], [0, 0], [-0.88, -0.38]]) {
          const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.82, 0.08), bodyMat);
          pillar.position.set(px, 1.34, pz);
          pillar.rotation.x = ang;
          g.add(pillar);
        }
      }

      const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.72, 0.04), glassMat);
      windshield.position.set(0, 1.32, 0.88);
      windshield.rotation.x = 0.45;
      const rearWindow = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.68, 0.04), glassMat);
      rearWindow.position.set(0, 1.32, -0.92);
      rearWindow.rotation.x = -0.42;

      const dash = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.35, 0.45), darkTrimMat);
      dash.position.set(0, 0.95, 0.72);
      const steeringCol = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.38, 6), darkTrimMat);
      steeringCol.position.set(layout.npcSeats[0].x, 1.05, 0.52);
      steeringCol.rotation.x = 0.6;
      const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.028, 6, 12), darkTrimMat);
      steeringWheel.position.set(layout.npcSeats[0].x, 1.18, 0.44);
      steeringWheel.rotation.x = 0.6;

      const headL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.08), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
      headL.position.set(-0.65, 0.76, 1.94);
      const headR = headL.clone();
      headR.position.x = 0.65;
      const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.08), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      tailL.position.set(-0.65, 0.78, -1.94);
      const tailR = tailL.clone();
      tailR.position.x = 0.65;

      addCabinSeatCushion(g, layout.npcSeats[0], 0x1e293b, 0x0f172a, 0.64);
      addCabinSeatCushion(g, layout.npcSeats[1], 0x334155, 0x1e293b, 0.64);
      addCabinSeatCushion(g, layout.playerSeat, 0x0ea5e9, 0x0284c7, 0.64);

      const driver = makeRiderAvatar('#3b82f6', 2, 0.84);
      driver.position.set(layout.npcSeats[0].x, layout.npcSeats[0].y, layout.npcSeats[0].z);
      const rearRider = makeRiderAvatar('#10b981', 8, 0.82);
      rearRider.position.set(layout.npcSeats[1].x, layout.npcSeats[1].y, layout.npcSeats[1].z);
      g.add(driver, rearRider);

      g.add(
        chassis,
        bodyLower,
        hood,
        trunk,
        roofGroup,
        windshield,
        rearWindow,
        dash,
        steeringCol,
        steeringWheel,
        headL,
        headR,
        tailL,
        tailR,
      );

      [[-0.92, 0.34, 1.25], [0.92, 0.34, 1.25], [-0.92, 0.34, -1.25], [0.92, 0.34, -1.25]].forEach(([wx, wy, wz]) => {
        const w = makeWheel(0.34);
        w.position.set(wx, wy, wz);
        wheels.push(w);
        g.add(w);
      });
    } else if (kind === 'microbus') {
      // Classic South Asian commuter microbus / Toyota HiAce style van in pearl white with dual blue/gold side stripes
      const bodyMat = createToonMaterial(0xf8fafc);
      const darkTrimMat = createToonMaterial(0x1e293b);
      const stripeBlue = createToonMaterial(0x0284c7);
      const stripeGold = createToonMaterial(0xf59e0b);
      const glassMat = new THREE.MeshToonMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
      });

      const cabinFloor = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.16, 4.6), darkTrimMat);
      cabinFloor.position.set(0, 0.52, 0);
      cabinFloor.receiveShadow = true;

      const skirt = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.54, 4.62), bodyMat);
      skirt.position.set(0, 0.82, 0);
      skirt.castShadow = true;

      const stripeL1 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 4.64), stripeBlue);
      stripeL1.position.set(-1.09, 0.88, 0);
      const stripeL2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 4.64), stripeGold);
      stripeL2.position.set(-1.09, 0.74, 0);
      const stripeR1 = stripeL1.clone();
      stripeR1.position.x = 1.09;
      const stripeR2 = stripeL2.clone();
      stripeR2.position.x = 1.09;

      const roofGroup = new THREE.Group();
      const roofShell = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.16, 4.62), bodyMat);
      roofShell.position.set(0, 2.38, 0);
      const sunroof = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.05, 3.2), glassMat);
      sunroof.position.set(0, 2.4, 0);
      const railL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 3.6), darkTrimMat);
      railL.position.set(-0.95, 2.52, 0);
      const railR = railL.clone();
      railR.position.x = 0.95;
      roofGroup.add(roofShell, sunroof, railL, railR);

      for (const px of [-1.06, 1.06]) {
        for (const pz of [-2.18, -0.72, 0.72, 2.18]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.05, 0.1), bodyMat);
          post.position.set(px, 1.78, pz);
          g.add(post);
        }
      }

      const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.98, 0.04), glassMat);
      windshield.position.set(0, 1.76, 2.22);
      windshield.rotation.x = 0.22;
      const rearWindow = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.98, 0.04), glassMat);
      rearWindow.position.set(0, 1.76, -2.22);
      const sideGlassL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.96, 4.2), glassMat);
      sideGlassL.position.set(-1.07, 1.76, 0);
      const sideGlassR = sideGlassL.clone();
      sideGlassR.position.x = 1.07;

      const grille = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.32, 0.06), createToonMaterial(0x94a3b8));
      grille.position.set(0, 0.78, 2.33);
      const headL = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
      headL.position.set(-0.76, 0.88, 2.32);
      const headR = headL.clone();
      headR.position.x = 0.76;
      const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.38, 0.06), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      tailL.position.set(-0.84, 0.88, -2.33);
      const tailR = tailL.clone();
      tailR.position.x = 0.84;

      const dash = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.45, 0.45), darkTrimMat);
      dash.position.set(0, 1.1, 1.85);
      const steeringCol = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.55, 6), darkTrimMat);
      steeringCol.position.set(layout.npcSeats[0].x, 1.25, 1.62);
      steeringCol.rotation.x = 0.5;
      const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.032, 6, 12), darkTrimMat);
      steeringWheel.position.set(layout.npcSeats[0].x, 1.42, 1.5);
      steeringWheel.rotation.x = 0.5;

      layout.npcSeats.forEach((seat, sIdx) => {
        addCabinSeatCushion(g, seat, sIdx === 0 ? 0x1e293b : 0x334155, sIdx === 0 ? 0x0f172a : 0x1e293b, 0.68);
      });
      addCabinSeatCushion(g, layout.playerSeat, 0x0ea5e9, 0x0284c7, 0.68);

      const riderColors = ['#f43f5e', '#f59e0b', '#8b5cf6'];
      layout.npcSeats.forEach((seat, sIdx) => {
        const rider = makeRiderAvatar(riderColors[sIdx % riderColors.length], 10 + sIdx, 0.84);
        rider.position.set(seat.x, seat.y, seat.z);
        g.add(rider);
      });

      g.add(
        cabinFloor,
        skirt,
        stripeL1,
        stripeL2,
        stripeR1,
        stripeR2,
        roofGroup,
        windshield,
        rearWindow,
        sideGlassL,
        sideGlassR,
        grille,
        headL,
        headR,
        tailL,
        tailR,
        dash,
        steeringCol,
        steeringWheel,
      );

      [[-1.02, 0.38, 1.48], [1.02, 0.38, 1.48], [-1.02, 0.38, -1.48], [1.02, 0.38, -1.48]].forEach(([wx, wy, wz]) => {
        const w = makeWheel(0.38);
        w.position.set(wx, wy, wz);
        wheels.push(w);
        g.add(w);
      });
    } else if (kind === 'shuttlebus') {
      // Open-air airport/resort shuttle bus in emerald green & white with full open-side panoramic sightseeing!
      const bodyMat = createToonMaterial(0x059669);
      const whiteMat = createToonMaterial(0xf8fafc);
      const chromeMat = createToonMaterial(0xe2e8f0);

      const deck = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.16, 5.1), createToonMaterial(0x1e293b));
      deck.position.set(0, 0.48, 0);
      deck.receiveShadow = true;

      const frontCowling = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.75, 0.8), bodyMat);
      frontCowling.position.set(0, 0.88, 2.15);
      const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.55, 0.25), bodyMat);
      rearBumper.position.set(0, 0.78, -2.42);

      const sideSillL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.32, 4.8), bodyMat);
      sideSillL.position.set(-1.14, 0.65, 0);
      const sideSillR = sideSillL.clone();
      sideSillR.position.x = 1.14;

      for (const px of [-1.1, 1.1]) {
        for (const pz of [-2.35, -0.85, 0.85, 2.35]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 1.75, 8), chromeMat);
          post.position.set(px, 1.62, pz);
          g.add(post);
        }
      }

      const roof = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.14, 5.15), whiteMat);
      roof.position.set(0, 2.48, 0);
      const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.08, 5.18), bodyMat);
      roofTrim.position.set(0, 2.54, 0);

      const marqueeTex = makeSignTexture('SHUTTLE EXPRESS', 'Terminal · Plaza Loop', '#0f172a', '#10b981');
      const marquee = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.44), new THREE.MeshBasicMaterial({ map: marqueeTex }));
      marquee.position.set(0, 2.34, 2.59);

      const windshield = new THREE.Mesh(
        new THREE.BoxGeometry(2.18, 0.85, 0.04),
        new THREE.MeshToonMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.22, depthWrite: false }),
      );
      windshield.position.set(0, 1.65, 2.38);

      const dash = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.45, 0.4), bodyMat);
      dash.position.set(0, 0.95, 1.95);
      const steeringCol = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.58, 6), createToonMaterial(0x0f172a));
      steeringCol.position.set(layout.npcSeats[0].x, 1.25, 1.78);
      steeringCol.rotation.x = 0.55;
      const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 6, 12), createToonMaterial(0x334155));
      steeringWheel.position.set(layout.npcSeats[0].x, 1.45, 1.66);
      steeringWheel.rotation.x = 0.55;

      const headL = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
      headL.position.set(-0.84, 0.82, 2.56);
      const headR = headL.clone();
      headR.position.x = 0.84;
      const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.06), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      tailL.position.set(-0.84, 0.82, -2.55);
      const tailR = tailL.clone();
      tailR.position.x = 0.84;

      layout.npcSeats.forEach((seat, sIdx) => {
        addCabinSeatCushion(g, seat, sIdx === 0 ? 0x1e293b : 0x047857, sIdx === 0 ? 0x0f172a : 0x065f46, 0.72);
      });
      addCabinSeatCushion(g, layout.playerSeat, 0x0ea5e9, 0x0284c7, 0.72);

      const riderColors = ['#10b981', '#06b6d4', '#f59e0b'];
      layout.npcSeats.forEach((seat, sIdx) => {
        const rider = makeRiderAvatar(riderColors[sIdx % riderColors.length], 14 + sIdx, 0.84);
        rider.position.set(seat.x, seat.y, seat.z);
        g.add(rider);
      });

      g.add(
        deck,
        frontCowling,
        rearBumper,
        sideSillL,
        sideSillR,
        roof,
        roofTrim,
        marquee,
        windshield,
        dash,
        steeringCol,
        steeringWheel,
        headL,
        headR,
        tailL,
        tailR,
      );

      [[-1.08, 0.38, 1.6], [1.08, 0.38, 1.6], [-1.08, 0.38, -1.6], [1.08, 0.38, -1.6]].forEach(([wx, wy, wz]) => {
        const w = makeWheel(0.38);
        w.position.set(wx, wy, wz);
        wheels.push(w);
        g.add(w);
      });
    } else if (kind === 'transport_truck') {
      // Heavy-duty multi-passenger transportation flatbed truck in royal blue & amber yellow with front cabin and open multi-Mii flatbed cargo bed!
      const cabMat = createToonMaterial(0x2563eb);
      const bedMat = createToonMaterial(0x1e293b);
      const sideRailMat = createToonMaterial(0xf59e0b);
      const glassMat = new THREE.MeshToonMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      });

      const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.22, 5.2), bedMat);
      chassis.position.set(0, 0.44, 0);
      chassis.receiveShadow = true;

      const cab = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.25, 1.6), cabMat);
      cab.position.set(0, 1.12, 1.35);
      cab.castShadow = true;

      const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.82, 0.04), glassMat);
      windshield.position.set(0, 1.35, 2.14);
      windshield.rotation.x = 0.28;

      const flatbed = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.28, 3.1), bedMat);
      flatbed.position.set(0, 0.72, -0.75);

      for (const px of [-1.12, 1.12]) {
        for (const pz of [-2.3, -1.25, -0.2, 0.75]) {
          const stake = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.65, 0.08), sideRailMat);
          stake.position.set(px, 1.15, pz);
          g.add(stake);
        }
      }
      const railL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 3.15), sideRailMat);
      railL.position.set(-1.12, 1.42, -0.75);
      const railR = railL.clone();
      railR.position.x = 1.12;

      const grille = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.38, 0.06), createToonMaterial(0xfacc15));
      grille.position.set(0, 0.92, 2.16);
      const headL = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
      headL.position.set(-0.86, 1.02, 2.16);
      const headR = headL.clone();
      headR.position.x = 0.86;
      const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.06), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      tailL.position.set(-1.02, 0.82, -2.32);
      const tailR = tailL.clone();
      tailR.position.x = 1.02;

      // Add seat cushions for driver, cabin passenger, player seat, and multiple Mii bed riders
      layout.npcSeats.forEach((seat, sIdx) => {
        addCabinSeatCushion(
          g,
          seat,
          sIdx < 2 ? 0x1e293b : 0x0284c7,
          sIdx < 2 ? 0x0f172a : 0x0369a1,
          sIdx < 2 ? 0.64 : 0.62,
        );
      });
      addCabinSeatCushion(g, layout.playerSeat, 0x0ea5e9, 0x0284c7, 0.62);

      const riderColors = ['#f97316', '#ec4899', '#22c55e', '#a855f7', '#06b6d4', '#eab308'];
      layout.npcSeats.forEach((seat, sIdx) => {
        const rider = makeRiderAvatar(riderColors[sIdx % riderColors.length], 20 + sIdx, 0.84);
        rider.position.set(seat.x, seat.y, seat.z);
        g.add(rider);
      });

      g.add(
        chassis,
        cab,
        windshield,
        flatbed,
        railL,
        railR,
        grille,
        headL,
        headR,
        tailL,
        tailR,
      );

      [[-1.08, 0.38, 1.65], [1.08, 0.38, 1.65], [-1.08, 0.38, -1.55], [1.08, 0.38, -1.55]].forEach(([wx, wy, wz]) => {
        const w = makeWheel(0.42);
        w.position.set(wx, wy, wz);
        wheels.push(w);
        g.add(w);
      });
    } else {
      // Spacious Dhaka CNG Auto / Bangkok Tuk-Tuk with open side canopy, front driver Mii + spacious 2-seat passenger bench!
      const bodyColor = kind === 'cng' ? 0x16a34a : 0x2563eb;
      const roofColor = kind === 'cng' ? 0x065f46 : 0xfacc15;
      const cushionColor = kind === 'cng' ? 0x334155 : 0xbe123c;
      const cushionBackColor = kind === 'cng' ? 0x1e293b : 0x9f1239;

      const bodyMat = createToonMaterial(bodyColor);
      const cabinDeck = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.14, 2.84), createToonMaterial(0x1e293b));
      cabinDeck.position.set(0, 0.48, 0);
      cabinDeck.receiveShadow = true;

      const frontCowling = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.72, 0.52), bodyMat);
      frontCowling.position.set(0, 0.84, 1.18);
      frontCowling.castShadow = true;
      const rearCowling = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.66, 0.2), bodyMat);
      rearCowling.position.set(0, 0.82, -1.34);
      rearCowling.castShadow = true;
      const sideSillL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 2.48), bodyMat);
      sideSillL.position.set(-0.88, 0.64, -0.1);
      const sideSillR = sideSillL.clone();
      sideSillR.position.x = 0.88;

      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.16, 2.82), createToonMaterial(roofColor));
      roof.position.set(0, 2.42, -0.02);
      roof.castShadow = true;
      for (const px of [-0.84, 0.84]) {
        for (const pz of [-1.28, 0.08, 1.18]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 1.62, 6), ironMat);
          post.position.set(px, 1.56, pz);
          g.add(post);
        }
      }
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
      head.position.set(0, 0.78, 1.46);
      const windshield = new THREE.Mesh(
        new THREE.BoxGeometry(1.52, 0.88, 0.04),
        new THREE.MeshToonMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.24, depthWrite: false }),
      );
      windshield.position.set(0, 1.68, 1.24);
      const handlebar = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.07, 0.07),
        createToonMaterial(0x0f172a),
      );
      handlebar.position.set(0, 1.32, 1.02);
      const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.06), tailMat);
      tailL.position.set(-0.62, 0.78, -1.45);
      const tailR = tailL.clone();
      tailR.position.x = 0.62;

      // Dedicated seat cushions for driver, companion passenger Mii, and open Player seat
      layout.npcSeats.forEach((seat, sIdx) => {
        addCabinSeatCushion(
          g,
          seat,
          sIdx === 0 ? 0x1e293b : cushionColor,
          sIdx === 0 ? 0x0f172a : cushionBackColor,
          sIdx === 0 ? 0.62 : 0.74,
        );
      });
      addCabinSeatCushion(g, layout.playerSeat, 0x0ea5e9, 0x0284c7, 0.74);

      const riderColors =
        kind === 'cng' ? ['#f97316', '#38bdf8'] : ['#ec4899', '#22c55e'];
      const basePreset = kind === 'cng' ? 3 : 5;
      layout.npcSeats.forEach((seat, sIdx) => {
        const rider = makeRiderAvatar(riderColors[sIdx % riderColors.length], basePreset + sIdx, 0.82);
        rider.position.set(seat.x, seat.y, seat.z);
        g.add(rider);
      });

      g.add(cabinDeck, frontCowling, rearCowling, sideSillL, sideSillR, roof, head, windshield, handlebar, tailL, tailR);
      [[0, 0.32, 1.18], [-0.94, 0.32, -0.95], [0.94, 0.32, -0.95]].forEach(([wx, wy, wz]) => {
        const w = makeWheel(0.32);
        w.position.set(wx, wy, wz);
        wheels.push(w);
        g.add(w);
      });
    }
    plazaGroup.add(g);
    return { group: g, wheels };
  };
  const ringVehicles: RingVehicle[] = [
    {
      id: 'bus-01',
      kind: 'bus',
      name: 'Mahigo City Bus',
      ...buildVehicle('bus'),
      progress: 0.04,
      speed: 0.019,
      radius: 2.0,
      playerSeat: VEHICLE_SEAT_LAYOUTS.bus.playerSeat,
      x: 0,
      z: -39,
      yaw: Math.PI / 2,
    },
    {
      id: 'rickshaw-01',
      kind: 'rickshaw',
      name: 'Dhaka Cycle Rickshaw',
      ...buildVehicle('rickshaw'),
      progress: 0.18,
      speed: 0.019,
      radius: 1.35,
      playerSeat: VEHICLE_SEAT_LAYOUTS.rickshaw.playerSeat,
      x: 0,
      z: -39,
      yaw: Math.PI / 2,
    },
    {
      id: 'car-01',
      kind: 'car',
      name: 'Mahigo Compact Car',
      ...buildVehicle('car'),
      progress: 0.32,
      speed: 0.019,
      radius: 1.6,
      playerSeat: VEHICLE_SEAT_LAYOUTS.car.playerSeat,
      x: 41,
      z: 0,
      yaw: 0,
    },
    {
      id: 'cng-01',
      kind: 'cng',
      name: 'Dhaka CNG Auto',
      ...buildVehicle('cng'),
      progress: 0.46,
      speed: 0.019,
      radius: 1.45,
      playerSeat: VEHICLE_SEAT_LAYOUTS.cng.playerSeat,
      x: 41,
      z: 0,
      yaw: 0,
    },
    {
      id: 'microbus-01',
      kind: 'microbus',
      name: 'Mahigo Express Microbus',
      ...buildVehicle('microbus'),
      progress: 0.60,
      speed: 0.019,
      radius: 1.9,
      playerSeat: VEHICLE_SEAT_LAYOUTS.microbus.playerSeat,
      x: 0,
      z: 39,
      yaw: -Math.PI / 2,
    },
    {
      id: 'tuktuk-01',
      kind: 'tuktuk',
      name: 'Bangkok Tuk-Tuk',
      ...buildVehicle('tuktuk'),
      progress: 0.74,
      speed: 0.019,
      radius: 1.45,
      playerSeat: VEHICLE_SEAT_LAYOUTS.tuktuk.playerSeat,
      x: -41,
      z: 0,
      yaw: Math.PI,
    },
    {
      id: 'shuttlebus-01',
      kind: 'shuttlebus',
      name: 'Plaza Airport Shuttle',
      ...buildVehicle('shuttlebus'),
      progress: 0.78,
      speed: 0.019,
      radius: 2.0,
      playerSeat: VEHICLE_SEAT_LAYOUTS.shuttlebus.playerSeat,
      x: -41,
      z: 0,
      yaw: Math.PI,
    },
    {
      id: 'transport_truck-01',
      kind: 'transport_truck',
      name: 'Mahigo Transportation Truck',
      ...buildVehicle('transport_truck'),
      progress: 0.90,
      speed: 0.019,
      radius: 2.2,
      playerSeat: VEHICLE_SEAT_LAYOUTS.transport_truck.playerSeat,
      x: -41,
      z: 0,
      yaw: Math.PI,
    },
  ];
  const sampleRingLoop = (u: number): { x: number; z: number; yaw: number } => {
    const p = ((u % 1) + 1) % 1;
    if (p < 0.25) {
      const t = p / 0.25;
      return { x: -41 + t * 82, z: -39, yaw: Math.PI / 2 };
    }
    if (p < 0.5) {
      const t = (p - 0.25) / 0.25;
      return { x: 41, z: -39 + t * 78, yaw: 0 };
    }
    if (p < 0.75) {
      const t = (p - 0.5) / 0.25;
      return { x: 41 - t * 82, z: 39, yaw: -Math.PI / 2 };
    }
    const t = (p - 0.75) / 0.25;
    return { x: -41, z: 39 - t * 78, yaw: Math.PI };
  };
  ringVehicles.forEach((v) => {
    const s = sampleRingLoop(v.progress);
    v.x = s.x;
    v.z = s.z;
    v.yaw = s.yaw;
    v.group.position.set(s.x, 0.04, s.z);
    v.group.rotation.y = s.yaw;
  });

  let vehiclesVisible = true;

  // 8. Functional 3D Interior Scene (Home, Apartments, Shops)
  const hardwoodTex = createHardwoodTexture(renderer);
  let roomLampLight: THREE.PointLight | null = null;
  let tvScreenMaterial: THREE.Material | null = null;
  let lampOn = true;
  let currentSleepPhase: boolean | null = null;
  let capsuleCurtains: THREE.Mesh[] = [];
  let capsuleGlowMats: THREE.MeshToonMaterial[] = [];
  let capsuleZSprites: THREE.Sprite[] = [];
  let interiorNpcRigs: CharacterRig[] = [];
  let interiorNpcColliders: CircleCollider[] = [];

  const updateCapsulePodVisuals = (sleeping: boolean) => {
    capsuleCurtains.forEach((curtain) => {
      curtain.visible = sleeping;
    });
    capsuleGlowMats.forEach((mat) => {
      mat.emissiveIntensity = sleeping ? 0.85 : 0.25;
      mat.color.setHex(sleeping ? 0x38bdf8 : 0xbae6fd);
    });
    capsuleZSprites.forEach((sp) => {
      sp.visible = sleeping;
    });
  };

  const makeCapsuleZSprite = () => {
    const c = document.createElement('canvas');
    c.width = 96;
    c.height = 96;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, 96, 96);
    ctx.font = '900 54px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 8;
    ctx.strokeText('Zzz', 48, 50);
    ctx.fillStyle = '#bae6fd';
    ctx.fillText('Zzz', 48, 50);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(0.55, 0.55, 1);
    return sp;
  };

  const rebuildInterior = (zone: WorldZone) => {
    for (const rig of interiorNpcRigs) {
      rig.dispose();
    }
    interiorNpcRigs = [];
    interiorNpcColliders = [];
    while (interiorGroup.children.length > 0) {
      const ch = interiorGroup.children[0];
      interiorGroup.remove(ch);
      disposeObject3D(ch);
    }
    roomLampLight = null;
    tvScreenMaterial = null;
    capsuleCurtains = [];
    capsuleGlowMats = [];
    capsuleZSprites = [];

    if (zone === 'plaza') return;

    const isHome = isHomeLikeZone(zone);

    // Floor & 4 Walls
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 14),
      createToonMaterial(
        zone === 'artisan' ? 0x86efac : 0xffffff,
        zone === 'artisan' ? undefined : { map: hardwoodTex },
      ),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    interiorGroup.add(floor);

    const wallMat = createToonMaterial(isHome ? 0xfef9c3 : zone === 'artisan' ? 0x86efac : 0xf1f5f9);
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(14, 6, 0.4), wallMat);
    backWall.position.set(0, 3, -7);
    const frontWall = new THREE.Mesh(new THREE.BoxGeometry(14, 6, 0.4), wallMat);
    frontWall.position.set(0, 3, 7);
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6, 14), wallMat);
    leftWall.position.set(-7, 3, 0);
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6, 14), wallMat);
    rightWall.position.set(7, 3, 0);
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 14),
      createToonMaterial(
        zone === 'artisan' ? 0xdcfce7 : 0xf8fafc,
        zone === 'artisan' ? { emissive: 0x22c55e, emissiveIntensity: 0.16 } : undefined,
      ),
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = 6;
    interiorGroup.add(backWall, frontWall, leftWall, rightWall, ceiling);

    // Glowing 3D Exit Door on Front Wall (+Z = 6.7)
    const exitDoorFrame = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 3.1, 0.35),
      createToonMaterial(zone === 'artisan' ? 0x14532d : 0x1e293b),
    );
    exitDoorFrame.position.set(0, 1.55, 6.75);
    const exitDoorLeaf = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 2.8, 0.4),
      createToonMaterial(
        zone === 'artisan' ? 0x22c55e : 0x0ea5e9,
        { emissive: zone === 'artisan' ? 0x15803d : 0x0284c7, emissiveIntensity: 0.35 },
      ),
    );
    exitDoorLeaf.position.set(0, 1.45, 6.75);
    const exitMat = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.04, 1.3),
      createToonMaterial(zone === 'artisan' ? 0x16a34a : 0x38bdf8),
    );
    exitMat.position.set(0, 0.02, 5.8);
    const exitSignTex = makeSignTexture(
      'EXIT DOOR',
      'Press E to Exit Outside',
      '#0f172a',
      zone === 'artisan' ? '#22c55e' : '#38bdf8',
    );
    const exitSign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 0.75),
      new THREE.MeshBasicMaterial({ map: exitSignTex }),
    );
    exitSign.rotation.y = Math.PI;
    exitSign.position.set(0, 3.55, 6.55);
    interiorGroup.add(exitDoorFrame, exitDoorLeaf, exitMat, exitSign);

    if (isHome) {
      // Window with sky view
      const winFrame = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 2.0, 0.25),
        createToonMaterial(0xbae6fd, { emissive: 0x7dd3fc, emissiveIntensity: 0.5 }),
      );
      winFrame.position.set(-1.5, 3.1, -6.75);
      interiorGroup.add(winFrame);

      // Woven Area Rug
      const rug = new THREE.Mesh(
        new THREE.BoxGeometry(5.5, 0.03, 4.0),
        createToonMaterial(zone === 'home' ? 0xf59e0b : 0x0284c7),
      );
      rug.position.set(-1.5, 0.02, -1.5);
      interiorGroup.add(rug);

      // Cozy 3D Sofa
      const sofaGroup = new THREE.Group();
      sofaGroup.position.set(-2.5, 0, -3.8);
      const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.6, 1.3), createToonMaterial(0x0ea5e9));
      sofaBase.position.y = 0.35;
      const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.1, 0.35), createToonMaterial(0x0284c7));
      sofaBack.position.set(0, 0.85, -0.48);
      sofaGroup.add(sofaBase, sofaBack);
      interiorGroup.add(sofaGroup);

      // 3D TV Stand + Live MyLife TV Screen
      const tvStand = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.65, 0.7), createToonMaterial(0x475569));
      tvStand.position.set(-2.5, 0.325, -6.2);
      const tvBezel = new THREE.Mesh(new THREE.BoxGeometry(2.42, 1.42, 0.14), createToonMaterial(0x0f172a));
      tvBezel.position.set(-2.5, 1.38, -6.22);
      tvScreenMaterial = homeTvController.material;
      const tvPanel = new THREE.Mesh(new THREE.PlaneGeometry(2.22, 1.22), tvScreenMaterial);
      tvPanel.position.set(-2.5, 1.38, -6.14);
      interiorGroup.add(tvStand, tvBezel, tvPanel);

      // Cozy Bed + Pillows
      const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.55, 3.4), createToonMaterial(0x78350f));
      bedFrame.position.set(4.1, 0.28, -4.1);
      const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.35, 3.15), createToonMaterial(0xf8fafc));
      mattress.position.set(4.1, 0.68, -4.1);
      const blanket = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.38, 2.0), createToonMaterial(0xf43f5e));
      blanket.position.set(4.1, 0.7, -3.5);
      const pillow = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.22, 0.65), createToonMaterial(0xe0f2fe));
      pillow.position.set(4.1, 0.92, -5.2);
      interiorGroup.add(bedFrame, mattress, blanket, pillow);

      // Kitchen Counter + Sink
      const counter = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.1, 3.2), createToonMaterial(0xe2e8f0));
      counter.position.set(-4.3, 0.55, 3.5);
      const counterTop = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.1, 3.3), createToonMaterial(0x334155));
      counterTop.position.set(-4.3, 1.12, 3.5);
      interiorGroup.add(counter, counterTop);

      // Interactive Floor Lamp
      const lampStand = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.22, 2.2, 10), createToonMaterial(0x1e293b));
      lampStand.position.set(4.5, 1.1, 0.5);
      const lampShade = new THREE.Mesh(
        new THREE.ConeGeometry(0.5, 0.65, 12),
        createToonMaterial(0xfef08a, { emissive: 0xf59e0b, emissiveIntensity: 0.6 }),
      );
      lampShade.position.set(4.5, 2.25, 0.5);
      roomLampLight = new THREE.PointLight(0xffedd5, lampOn ? 3.2 : 0, 14);
      roomLampLight.position.set(4.5, 2.2, 0.5);
      interiorGroup.add(lampStand, lampShade, roomLampLight);

      // Capsule Hotel Sleeping Pods inside NPC Apartments (apartment_2a)
      if (zone === 'apartment_2a') {
        const podGroup = new THREE.Group();
        const shellMat = createToonMaterial(0xf8fafc);
        const insideMat = createToonMaterial(0x1e293b);
        const pillowMat = createToonMaterial(0xe0f2fe);
        const blanketMat = createToonMaterial(0x0284c7);
        const frameMat = createToonMaterial(0x334155);
        const curtainMat = createToonMaterial(0x0f172a, {
          emissive: 0x0284c7,
          emissiveIntensity: 0.25,
        });

        // Header Neon Sign above the Capsule Pods on the right-front wall
        const headerTex = makeSignTexture('CAPSULE HOTEL', 'NPC Apartments · Sleep Pods', '#0f172a', '#38bdf8');
        const headerMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(3.4, 0.72),
          new THREE.MeshBasicMaterial({ map: headerTex }),
        );
        headerMesh.rotation.y = -Math.PI / 2;
        headerMesh.position.set(6.55, 4.18, 3.65);
        podGroup.add(headerMesh);

        // 2 columns × 3 stacked rows = 6 cozy Capsule Hotel pods facing -X into the room
        for (let row = 0; row < 3; row++) {
          for (let col = 0; col < 2; col++) {
            const podY = 0.62 + row * 1.18;
            const podZ = 2.75 + col * 1.8;
            const podX = 6.0;

            const outer = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.1, 1.62), shellMat);
            outer.position.set(podX, podY, podZ);
            podGroup.add(outer);

            const recess = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.84, 1.32), insideMat);
            recess.position.set(podX - 0.7, podY, podZ);
            podGroup.add(recess);

            const bedPad = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 1.24), blanketMat);
            bedPad.position.set(podX - 0.64, podY - 0.32, podZ);
            const podPillow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.36), pillowMat);
            podPillow.position.set(podX - 0.64, podY - 0.18, podZ - 0.38);
            podGroup.add(bedPad, podPillow);

            const glowMat = createToonMaterial(0x38bdf8, {
              emissive: 0x38bdf8,
              emissiveIntensity: 0.45,
            });
            const rimTop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 1.38), glowMat);
            rimTop.position.set(podX - 0.77, podY + 0.44, podZ);
            podGroup.add(rimTop);
            capsuleGlowMats.push(glowMat);

            // Privacy curtain (closed at night when NPCs sleep inside!)
            const curtain = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.78, 1.28), curtainMat);
            curtain.position.set(podX - 0.76, podY + 0.02, podZ);
            podGroup.add(curtain);
            capsuleCurtains.push(curtain);

            const zSp = makeCapsuleZSprite();
            zSp.position.set(podX - 0.92, podY + 0.18, podZ);
            podGroup.add(zSp);
            capsuleZSprites.push(zSp);
          }
        }

        // Steel frame rails
        const railL = new THREE.Mesh(new THREE.BoxGeometry(1.55, 3.65, 0.08), frameMat);
        railL.position.set(6.0, 1.82, 1.88);
        const railR = new THREE.Mesh(new THREE.BoxGeometry(1.55, 3.65, 0.08), frameMat);
        railR.position.set(6.0, 1.82, 5.42);
        podGroup.add(railL, railR);

        interiorGroup.add(podGroup);
        updateCapsulePodVisuals(Boolean(currentSleepPhase));
      }

      // At Night/Midnight, show real FFL.js/GLB Miis resting/sleeping inside every Family Home & Capsule Hotel!
      if ((zone.startsWith('home') || zone === 'apartment_2a') && currentSleepPhase) {
        const sleepersFromState = npcs.filter((n) => !n.buildingId && n.sleepZone === zone);
        const fallbackSleepers =
          sleepersFromState.length > 0
            ? sleepersFromState.map((s) => NPCS.find((d) => d.id === s.id)!).filter(Boolean)
            : NPCS.filter((d) => !d.buildingId && getNpcResidenceInfo(d).homeZone === zone).slice(0, 3);
        const homeSpots: Array<{ x: number; z: number; yaw: number }> =
          zone === 'apartment_2a'
            ? [
                { x: 3.6, z: 2.2, yaw: -Math.PI / 2 },
                { x: 3.6, z: 3.6, yaw: -Math.PI / 2 },
                { x: 3.6, z: 5.0, yaw: -Math.PI / 2 },
              ]
            : [
                { x: 2.3, z: -3.2, yaw: 0.4 },
                { x: -1.8, z: -2.2, yaw: -0.3 },
                { x: 0.4, z: -4.2, yaw: 0.1 },
              ];
        fallbackSleepers.slice(0, 3).forEach((guestDef, gi) => {
          const spot = homeSpots[gi];
          const guestRig = createCharacterRig({
            shirtColor: guestDef.shirtColor,
            pantsColor: guestDef.pantsColor,
            accessoryId: guestDef.accessoryId ?? 'none',
          });
          guestRig.root.position.set(spot.x, 0, spot.z);
          guestRig.root.rotation.y = spot.yaw;
          if (guestDef.scale && guestDef.scale !== 1) {
            guestRig.root.scale.setScalar(guestDef.scale);
          }
          guestRig.setNametag(
            guestDef.name,
            zone === 'apartment_2a' ? 'Capsule Hotel Guest' : 'Sleeping in Family Home',
          );
          guestRig.setSpeechBubble('Zzz... Good night! 🏠🌙');
          guestRig.setExpression(33);
          void guestRig
            .setHeadFromOptions({
              storeData: guestDef.miiStoreData,
              shaderType: 'mylife',
              texResolution: 256,
              initialExpression: 33,
              preloadExpressions: false,
              noProceduralFallback: true,
            })
            .then(() => guestRig.setExpression(33));
          interiorGroup.add(guestRig.root);
          interiorNpcRigs.push(guestRig);
          interiorNpcColliders.push({ x: spot.x, z: spot.z, radius: 0.48 });
        });
      }
    } else {
      // Branded commercial shop interior
      const themeMap: Record<
        string,
        { counter: number; wall: number; shelf: number; accent: number; title: string; sub: string }
      > = {
        kfc: {
          counter: 0xdc2626,
          wall: 0xfef2f2,
          shelf: 0xffffff,
          accent: 0xdc2626,
          title: 'KFC DINER',
          sub: 'Crispy Buckets · Upbeat OST',
        },
        muji: {
          counter: 0xb08968,
          wall: 0xf5efe6,
          shelf: 0xd6c7b2,
          accent: 0x7f1d1d,
          title: 'MUJI STATIONERY',
          sub: 'Minimalist Design · Zen OST',
        },
        bigc: {
          counter: 0x15803d,
          wall: 0xf0fdf4,
          shelf: 0xe2e8f0,
          accent: 0x84cc16,
          title: 'BIGC SUPERCENTER',
          sub: 'Groceries & Deals · Pop OST',
        },
        krungsri: {
          counter: 0xeab308,
          wall: 0xfefce8,
          shelf: 0x1e293b,
          accent: 0xca8a04,
          title: 'KRUNGSRI BANK',
          sub: 'Azure Finance · Lounge OST',
        },
        cafe_amazon: {
          counter: 0x166534,
          wall: 0xecfdf5,
          shelf: 0x78350f,
          accent: 0x22c55e,
          title: 'CAFÉ AMAZON',
          sub: 'Espresso & Matcha · Lo-Fi OST',
        },
        shwapno: {
          counter: 0xdc2626,
          wall: 0xfca5a5,
          shelf: 0xfecaca,
          accent: 0xb91c1c,
          title: 'SHWAPNO MART',
          sub: 'Fresh Snacks · Jingle OST',
        },
        artisan: {
          counter: 0x15803d,
          wall: 0x86efac,
          shelf: 0xbbf7d0,
          accent: 0x22c55e,
          title: 'ARTISAN DRESS',
          sub: 'Green Boutique · Global Fashion',
        },
        tilottoma: {
          counter: 0x0284c7,
          wall: 0xf0f9ff,
          shelf: 0xe2e8f0,
          accent: 0x0369a1,
          title: 'TILOTTOMA (TOTO)',
          sub: 'Sanitary Suites · Spa OST',
        },
        hospital: {
          counter: 0xef4444,
          wall: 0xffffff,
          shelf: 0xe2e8f0,
          accent: 0xdc2626,
          title: 'MAHIGO HOSPITAL',
          sub: '24/7 Care & Pharmacy',
        },
        mosque: {
          counter: 0x10b981,
          wall: 0xf0fdf4,
          shelf: 0xd1fae5,
          accent: 0x059669,
          title: 'BAITUL NOOR MOSQUE',
          sub: 'Peace & Heritage Courtyard',
        },
        mandir: {
          counter: 0xea580c,
          wall: 0xffedd5,
          shelf: 0xfed7aa,
          accent: 0xc2410c,
          title: 'DHAKESHWARI MANDIR',
          sub: 'Sacred Saffron Temple',
        },
        shinto: {
          counter: 0xdc2626,
          wall: 0xfef2f2,
          shelf: 0xf5efe6,
          accent: 0x991b1b,
          title: 'AOZORA SHRINE',
          sub: 'Shinto Temple & Omamori',
        },
        church: {
          counter: 0x1d4ed8,
          wall: 0xfefce8,
          shelf: 0xdbeafe,
          accent: 0x1e40af,
          title: "ST. MARY'S CHURCH",
          sub: 'Community Chapel',
        },
        bengali_store: {
          counter: 0xe11d48,
          wall: 0xfff1f2,
          shelf: 0xfde68a,
          accent: 0xfbbf24,
          title: 'BANGABAZAR STORE',
          sub: 'Biggest Bengali Market!',
        },
        fuchkawala: {
          counter: 0xea580c,
          wall: 0xfef3c7,
          shelf: 0xfdba74,
          accent: 0xd97706,
          title: 'FUCHKAWALA CART',
          sub: 'Spicy Dhaka Fuchka & Tok',
        },
        chai_stall: {
          counter: 0x92400e,
          wall: 0xfde68a,
          shelf: 0xd97706,
          accent: 0x78350f,
          title: 'TONG CHAI STALL',
          sub: 'Hot Malai Cha & Singara',
        },
        book_bazaar: {
          counter: 0x0f766e,
          wall: 0xecfeff,
          shelf: 0x99f6e4,
          accent: 0x115e59,
          title: 'BOOK BAZAAR',
          sub: 'Stories of SonarBangla',
        },
        mishti_ghar: {
          counter: 0xf59e0b,
          wall: 0xfef9c3,
          shelf: 0xfde68a,
          accent: 0xd97706,
          title: 'MISHTI GHAR',
          sub: 'Roshogolla & Mishti Doi',
        },
        bakery: {
          counter: 0xb45309,
          wall: 0xfffbeb,
          shelf: 0xfde68a,
          accent: 0xd97706,
          title: 'COMMUNITY BAKERY',
          sub: 'Fresh Playground Treats',
        },
        cinema: {
          counter: 0xbe123c,
          wall: 0x0f172a,
          shelf: 0x1e1b4b,
          accent: 0xe11d48,
          title: 'STAR CINEPLEX',
          sub: 'YouTube Screen & Snacks',
        },
        mylife_tv: {
          counter: 0xef4444,
          wall: 0x0f172a,
          shelf: 0x1e293b,
          accent: 0xfbbf24,
          title: 'MYLIFE TV STUDIO',
          sub: '24/7 News & Daily Ads',
        },
        tech_hub: {
          counter: 0x06b6d4,
          wall: 0xf1f5f9,
          shelf: 0x0f172a,
          accent: 0x0284c7,
          title: 'MAHIGO TECH HUB',
          sub: 'Cameras & Smart Gear',
        },
        music_cafe: {
          counter: 0x7c3aed,
          wall: 0xfaf5ff,
          shelf: 0x4c1d95,
          accent: 0xf59e0b,
          title: 'MELODY MUSIC CAFÉ',
          sub: 'Vinyl Lounge & Jazz',
        },
        police_station: {
          counter: 0x1d4ed8,
          wall: 0xf0f9ff,
          shelf: 0x1e3a8a,
          accent: 0xfbbf24,
          title: 'METRO POLICE HQ',
          sub: '24/7 Plaza Safety',
        },
        school: {
          counter: 0xb45309,
          wall: 0xfef3c7,
          shelf: 0x78350f,
          accent: 0xb91c1c,
          title: 'MAHIGO ACADEMY',
          sub: 'Classrooms & Learning',
        },
        photo_booth: {
          counter: 0xdb2777,
          wall: 0xfdf2f8,
          shelf: 0x0f172a,
          accent: 0xf472b6,
          title: 'MAHIGO PHOTO BOOTH',
          sub: 'Poses · Expressions · PNG',
        },
      };
      if (zone === 'mylife_tv') {
        // Custom MyLife TV Newsroom Broadcast Studio with Giant Live Screen & Anchor Desk!
        wallMat.color.setHex(0x0f172a);
        const studioFloor = new THREE.Mesh(
          new THREE.BoxGeometry(13.6, 0.06, 13.6),
          createToonMaterial(0x1e293b),
        );
        studioFloor.position.set(0, 0.03, 0);
        studioFloor.receiveShadow = true;
        const glowStrip = new THREE.Mesh(
          new THREE.BoxGeometry(10.8, 0.05, 0.16),
          new THREE.MeshBasicMaterial({ color: 0xef4444 }),
        );
        glowStrip.position.set(0, 0.06, -4.8);
        // Giant live broadcast screen fed by homeTvController!
        const tvFrame = new THREE.Mesh(
          new THREE.BoxGeometry(9.2, 4.7, 0.28),
          createToonMaterial(0x020617),
        );
        tvFrame.position.set(0, 3.25, -6.45);
        const tvWall = new THREE.Mesh(
          new THREE.PlaneGeometry(8.6, 4.3),
          homeTvController.material,
        );
        tvWall.position.set(0, 3.25, -6.29);
        // Curved anchor desk
        const desk = new THREE.Mesh(
          new THREE.BoxGeometry(5.2, 1.05, 1.3),
          createToonMaterial(0xdc2626),
        );
        desk.position.set(0, 0.525, -2.8);
        const deskTop = new THREE.Mesh(
          new THREE.BoxGeometry(5.5, 0.12, 1.5),
          createToonMaterial(0xf8fafc),
        );
        deskTop.position.set(0, 1.1, -2.8);
        const studioKeyLight = new THREE.PointLight(0xffffff, 2.8, 18);
        studioKeyLight.position.set(0, 4.8, 0.5);
        const redAccent = new THREE.PointLight(0xef4444, 1.4, 12);
        redAccent.position.set(-4.2, 3.2, -3.5);
        roomLampLight = studioKeyLight;
        interiorGroup.add(studioFloor, glowStrip, tvFrame, tvWall, desk, deskTop, studioKeyLight, redAccent);

        const tvStaff = getInteriorEmployeePlacements('mylife_tv');
        tvStaff.forEach(({ npc: emp, x, z, yaw, radius }) => {
          const empRig = createCharacterRig({
            shirtColor: emp.shirtColor,
            pantsColor: emp.pantsColor,
            accessoryId: emp.accessoryId ?? 'none',
          });
          empRig.root.position.set(x, 0, z);
          empRig.root.rotation.y = yaw;
          empRig.setNametag(emp.name, emp.role);
          empRig.setSpeechBubble('You’re live on MyLife TV!');
          empRig.setExpression(emp.defaultExpression ?? 1);
          void empRig
            .setHeadFromOptions({
              storeData: emp.miiStoreData,
              shaderType: 'mylife',
              texResolution: 256,
              initialExpression: emp.defaultExpression ?? 1,
              preloadExpressions: false,
              noProceduralFallback: true,
            })
            .then(() => empRig.setExpression(emp.defaultExpression ?? 1));
          interiorGroup.add(empRig.root);
          interiorNpcRigs.push(empRig);
          interiorNpcColliders.push({ x, z, radius });
        });
      } else if (zone === 'school') {
        // Custom Mahigo Academy Classroom Interior: oak wood floor, green chalkboard, teacher desk, globe, student desks & bookshelf!
        wallMat.color.setHex(0xfef3c7);
        const woodFloor = new THREE.Mesh(
          new THREE.BoxGeometry(13.6, 0.06, 13.6),
          createToonMaterial(0xd6a56b),
        );
        woodFloor.position.set(0, 0.03, 0);
        woodFloor.receiveShadow = true;
        // Front green chalkboard
        const boardFrame = new THREE.Mesh(
          new THREE.BoxGeometry(8.2, 3.1, 0.22),
          createToonMaterial(0x78350f),
        );
        boardFrame.position.set(0, 3.1, -6.58);
        const chalkTex = makeSignTexture(
          'MAHIGO ACADEMY',
          'Welcome to Class · 2+2=4 · Learn & Play!',
          '#14532d',
          '#fef08a',
        );
        const chalkBoard = new THREE.Mesh(
          new THREE.PlaneGeometry(7.7, 2.65),
          new THREE.MeshBasicMaterial({ map: chalkTex }),
        );
        chalkBoard.position.set(0, 3.1, -6.45);
        // Teacher desk
        const tDesk = new THREE.Mesh(
          new THREE.BoxGeometry(3.2, 0.92, 1.15),
          createToonMaterial(0x92400e),
        );
        tDesk.position.set(0, 0.46, -3.65);
        const tGlobe = new THREE.Mesh(
          new THREE.SphereGeometry(0.28, 12, 12),
          createToonMaterial(0x0284c7),
        );
        tGlobe.position.set(1.05, 1.25, -3.65);
        const tGlobeStand = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.16, 0.22, 8),
          createToonMaterial(0xfbbf24),
        );
        tGlobeStand.position.set(1.05, 0.98, -3.65);
        // 4 pairs of student desks & chairs
        const deskMat = createToonMaterial(0xf59e0b);
        const legMat = createToonMaterial(0x334155);
        const chairMat = createToonMaterial(0x2563eb);
        for (const dx of [-3.3, 3.3]) {
          for (const dz of [-0.95, 1.55]) {
            const top = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.95), deskMat);
            top.position.set(dx, 0.78, dz);
            const legL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.75, 0.85), legMat);
            legL.position.set(dx - 0.92, 0.375, dz);
            const legR = legL.clone();
            legR.position.x = dx + 0.92;
            const seat = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.46), chairMat);
            seat.position.set(dx, 0.48, dz + 0.72);
            const back = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.5, 0.09), chairMat);
            back.position.set(dx, 0.76, dz + 0.93);
            interiorGroup.add(top, legL, legR, seat, back);
          }
        }
        // Classroom wall clock & bright ceiling light
        const wallClock = new THREE.Mesh(
          new THREE.CircleGeometry(0.48, 20),
          new THREE.MeshBasicMaterial({ color: 0xf8fafc }),
        );
        wallClock.position.set(5.2, 4.2, -6.48);
        const schoolLight = new THREE.PointLight(0xfffbeb, 2.5, 18);
        schoolLight.position.set(0, 5.2, 0.2);
        roomLampLight = schoolLight;
        interiorGroup.add(woodFloor, boardFrame, chalkBoard, tDesk, tGlobe, tGlobeStand, wallClock, schoolLight);

        const schoolStaff = getInteriorEmployeePlacements('school');
        schoolStaff.forEach(({ npc: emp, x, z, yaw, radius }) => {
          const empRig = createCharacterRig({
            shirtColor: emp.shirtColor,
            pantsColor: emp.pantsColor,
            accessoryId: emp.accessoryId ?? 'backpack',
          });
          empRig.root.position.set(x, 0, z);
          empRig.root.rotation.y = yaw;
          empRig.setNametag(emp.name, emp.role);
          empRig.setSpeechBubble('Welcome to Mahigo Academy!');
          empRig.setExpression(emp.defaultExpression ?? 1);
          void empRig
            .setHeadFromOptions({
              storeData: emp.miiStoreData,
              shaderType: 'mylife',
              texResolution: 256,
              initialExpression: emp.defaultExpression ?? 1,
              preloadExpressions: false,
              noProceduralFallback: true,
            })
            .then(() => empRig.setExpression(emp.defaultExpression ?? 1));
          interiorGroup.add(empRig.root);
          interiorNpcRigs.push(empRig);
          interiorNpcColliders.push({ x, z, radius });
        });
      } else if (zone === 'photo_booth') {
        // Custom Distinct Photo Booth Studio Interior: bright seamless infinity backdrop, glowing posing stage, 3 tripod DSLR cameras, 2 softbox lights, overhead light rail!
        wallMat.color.setHex(0xfdf2f8);
        const studioFloor = new THREE.Mesh(
          new THREE.BoxGeometry(13.6, 0.06, 13.6),
          createToonMaterial(0xe2e8f0),
        );
        studioFloor.position.set(0, 0.03, 0);
        studioFloor.receiveShadow = true;

        // Curved cyclorama sweep backdrop panel on back wall (-Z)
        const backdropPanel = new THREE.Mesh(
          new THREE.BoxGeometry(10.8, 5.6, 0.25),
          createToonMaterial(0x38bdf8, { emissive: 0x0284c7, emissiveIntensity: 0.12 }),
        );
        backdropPanel.position.set(0, 2.8, -6.15);
        const backdropCurve = new THREE.Mesh(
          new THREE.CylinderGeometry(1.1, 1.1, 10.8, 20, 1, true, 0, Math.PI / 2),
          createToonMaterial(0x38bdf8, { emissive: 0x0284c7, emissiveIntensity: 0.12 }),
        );
        backdropCurve.rotation.z = Math.PI / 2;
        backdropCurve.rotation.x = Math.PI;
        backdropCurve.position.set(0, 1.12, -5.08);
        const backdropFloor = new THREE.Mesh(
          new THREE.BoxGeometry(10.8, 0.09, 4.2),
          createToonMaterial(0x7dd3fc),
        );
        backdropFloor.position.set(0, 0.045, -3.1);

        // Glowing header banner above studio sweep
        const boothSignTex = makeSignTexture(
          '★ PHOTO BOOTH STUDIO ★',
          'Press [E] · Pose, Expression & Save PNG',
          '#701a75',
          '#fbcfe8',
        );
        const boothBanner = new THREE.Mesh(
          new THREE.PlaneGeometry(7.8, 1.25),
          new THREE.MeshBasicMaterial({ map: boothSignTex }),
        );
        boothBanner.position.set(0, 5.05, -6.0);

        // Raised circular posing stage with magenta glow ring
        const stage = new THREE.Mesh(
          new THREE.CylinderGeometry(1.85, 2.0, 0.18, 32),
          createToonMaterial(0xf8fafc),
        );
        stage.position.set(0, 0.09, -1.6);
        stage.receiveShadow = true;
        const stageRing = new THREE.Mesh(
          new THREE.TorusGeometry(1.9, 0.08, 8, 36),
          new THREE.MeshBasicMaterial({ color: 0xf472b6 }),
        );
        stageRing.rotation.x = Math.PI / 2;
        stageRing.position.set(0, 0.18, -1.6);

        // 3 Tripod DSLR Studio Cameras aimed at the central posing stage
        const tripodPositions: Array<{ x: number; z: number; yaw: number }> = [
          { x: -2.65, z: 1.85, yaw: -0.58 },
          { x: 0, z: 2.45, yaw: 0 },
          { x: 2.65, z: 1.85, yaw: 0.58 },
        ];
        const metalMat = createToonMaterial(0x334155);
        const camDarkMat = createToonMaterial(0x0f172a);
        const recRedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
        const lensCyanMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
        tripodPositions.forEach((tp) => {
          const camGroup = new THREE.Group();
          camGroup.position.set(tp.x, 0, tp.z);
          camGroup.rotation.y = tp.yaw;
          for (let li = 0; li < 3; li++) {
            const ang = (li / 3) * Math.PI * 2;
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.55, 6), metalMat);
            leg.position.set(Math.cos(ang) * 0.24, 0.72, Math.sin(ang) * 0.24);
            leg.rotation.z = Math.cos(ang) * 0.28;
            leg.rotation.x = -Math.sin(ang) * 0.28;
            camGroup.add(leg);
          }
          const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.44, 0.48), camDarkMat);
          camBody.position.set(0, 1.56, 0);
          const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.38, 14), metalMat);
          lens.rotation.x = Math.PI / 2;
          lens.position.set(0, 1.56, -0.34);
          const lensGlass = new THREE.Mesh(new THREE.CircleGeometry(0.14, 14), lensCyanMat);
          lensGlass.position.set(0, 1.56, -0.54);
          lensGlass.rotation.y = Math.PI;
          const recDot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), recRedMat);
          recDot.position.set(0.24, 1.72, -0.25);
          const flashTop = new THREE.Mesh(
            new THREE.BoxGeometry(0.28, 0.16, 0.18),
            new THREE.MeshBasicMaterial({ color: 0xfef08a }),
          );
          flashTop.position.set(0, 1.85, -0.05);
          camGroup.add(camBody, lens, lensGlass, recDot, flashTop);
          interiorGroup.add(camGroup);
        });

        // 2 Angled Softbox Studio Lights flanking the backdrop
        for (const side of [-1, 1]) {
          const sx = side * 4.6;
          const sz = -2.3;
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.7, 8), metalMat);
          pole.position.set(sx, 1.35, sz);
          const baseDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.1, 12), camDarkMat);
          baseDisc.position.set(sx, 0.05, sz);
          const box = new THREE.Mesh(
            new THREE.BoxGeometry(1.15, 1.45, 0.42),
            createToonMaterial(0x1e293b),
          );
          box.position.set(sx - side * 0.25, 2.65, sz + 0.15);
          box.rotation.y = side * 0.65;
          const diffuser = new THREE.Mesh(
            new THREE.PlaneGeometry(1.0, 1.3),
            new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }),
          );
          diffuser.position.set(sx - side * 0.42, 2.65, sz + 0.3);
          diffuser.rotation.y = side * 0.65;
          interiorGroup.add(pole, baseDisc, box, diffuser);
        }

        const keyLight = new THREE.PointLight(0xffffff, 2.9, 20);
        keyLight.position.set(0, 4.8, 1.8);
        const pinkRim = new THREE.PointLight(0xf472b6, 1.2, 14);
        pinkRim.position.set(0, 3.4, -3.8);
        roomLampLight = keyLight;
        interiorGroup.add(
          studioFloor,
          backdropPanel,
          backdropCurve,
          backdropFloor,
          boothBanner,
          stage,
          stageRing,
          keyLight,
          pinkRim,
        );

        const boothStaff = getInteriorEmployeePlacements('photo_booth');
        boothStaff.forEach(({ npc: emp, x, z, yaw, radius }) => {
          const empRig = createCharacterRig({
            shirtColor: emp.shirtColor,
            pantsColor: emp.pantsColor,
            accessoryId: emp.accessoryId ?? 'cap',
          });
          empRig.root.position.set(x, 0, z);
          empRig.root.rotation.y = yaw;
          empRig.setNametag(emp.name, emp.role);
          empRig.setSpeechBubble('Say cheese! Step on stage & press [E]!');
          empRig.setExpression(emp.defaultExpression ?? 7);
          void empRig
            .setHeadFromOptions({
              storeData: emp.miiStoreData,
              shaderType: 'mylife',
              texResolution: 256,
              initialExpression: emp.defaultExpression ?? 7,
              preloadExpressions: false,
              noProceduralFallback: true,
            })
            .then(() => empRig.setExpression(emp.defaultExpression ?? 7));
          interiorGroup.add(empRig.root);
          interiorNpcRigs.push(empRig);
          interiorNpcColliders.push({ x, z, radius });
        });
      } else if (zone === 'cinema') {
        // Custom Star Cineplex Auditorium Interior: dark theater, giant glowing screen, velvet seats, glowing aisles, popcorn/Fanta/chicken pop stand!
        wallMat.color.setHex(0x0f172a);
        const carpetFloor = new THREE.Mesh(
          new THREE.BoxGeometry(13.6, 0.06, 13.6),
          createToonMaterial(0x1e1b4b),
        );
        carpetFloor.position.set(0, 0.03, 0);
        carpetFloor.receiveShadow = true;
        interiorGroup.add(carpetFloor);

        // Giant cinema screen + illuminated frame on back wall (-Z)
        const screenFrame = new THREE.Mesh(
          new THREE.BoxGeometry(9.6, 4.6, 0.28),
          createToonMaterial(0x020617),
        );
        screenFrame.position.set(0, 3.2, -6.58);
        const screenGlowTex = makeSignTexture(
          '★ STAR CINEPLEX ★',
          'Press [E] · Watch & Snacks',
          '#0c0a2a',
          '#fb7185',
        );
        const bigScreen = new THREE.Mesh(
          new THREE.PlaneGeometry(9.0, 4.1),
          new THREE.MeshBasicMaterial({ map: screenGlowTex }),
        );
        bigScreen.position.set(0, 3.2, -6.42);
        interiorGroup.add(screenFrame, bigScreen);

        // Soft stage platform under screen
        const stage = new THREE.Mesh(
          new THREE.BoxGeometry(10.6, 0.35, 1.5),
          createToonMaterial(0x4c0519),
        );
        stage.position.set(0, 0.175, -5.85);
        interiorGroup.add(stage);

        // Red velvet theater seating rows with glowing LED aisle strips
        const seatMat = createToonMaterial(0xbe123c);
        const armMat = createToonMaterial(0x1e293b);
        const rowsZ = [-2.2, -0.5, 1.2];
        rowsZ.forEach((rz, rIdx) => {
          const riserY = rIdx * 0.18;
          for (const col of [-2.4, -1.2, 1.2, 2.4, 3.6]) {
            const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.42, 0.78), seatMat);
            seatBase.position.set(col, 0.28 + riserY, rz);
            const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.92, 0.18), seatMat);
            seatBack.position.set(col, 0.72 + riserY, rz + 0.32);
            const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.32, 0.72), armMat);
            arm.position.set(col - 0.48, 0.52 + riserY, rz);
            interiorGroup.add(seatBase, seatBack, arm);
          }
        });

        // Glowing golden aisle walkway strips leading toward screen
        const aisleStripMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
        for (const ax of [-0.45, 0.45]) {
          const strip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 8.2), aisleStripMat);
          strip.position.set(ax, 0.06, -0.6);
          interiorGroup.add(strip);
        }

        // Concession stand on the left (-X) stocked with popcorn, chicken pop & Fanta!
        const snackCounter = new THREE.Mesh(
          new THREE.BoxGeometry(3.2, 1.05, 1.1),
          createToonMaterial(0xe11d48),
        );
        snackCounter.position.set(-4.6, 0.52, -1.6);
        snackCounter.rotation.y = Math.PI / 2;
        const snackSignTex = makeSignTexture('SNACK BAR', 'Popcorn · Chicken Pop · Fanta', '#0f172a', '#fbbf24');
        const snackSign = new THREE.Mesh(
          new THREE.PlaneGeometry(2.9, 0.85),
          new THREE.MeshBasicMaterial({ map: snackSignTex }),
        );
        snackSign.position.set(-5.9, 2.35, -1.6);
        snackSign.rotation.y = Math.PI / 2;
        // Display props on counter
        const popProp = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.13, 0.32, 10), createToonMaterial(0xfef08a));
        popProp.position.set(-4.55, 1.2, -2.3);
        const fantaProp = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.34, 10), createToonMaterial(0xf97316));
        fantaProp.position.set(-4.55, 1.21, -1.6);
        const chickenProp = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.12, 0.3, 10), createToonMaterial(0xd97706));
        chickenProp.position.set(-4.55, 1.19, -0.9);
        interiorGroup.add(snackCounter, snackSign, popProp, fantaProp, chickenProp);

        // Warm cinematic lighting (screen glow + cozy wall sconces)
        const screenLight = new THREE.PointLight(0x38bdf8, 2.6, 15);
        screenLight.position.set(0, 3.3, -4.8);
        roomLampLight = new THREE.PointLight(0xfde68a, 1.9, 16);
        roomLampLight.position.set(0, 4.9, 1.5);
        const snackLight = new THREE.PointLight(0xfbbf24, 1.8, 9);
        snackLight.position.set(-4.2, 3.0, -1.6);
        interiorGroup.add(screenLight, roomLampLight, snackLight);

        // Star Cineplex concession & theater employees with solid collision + real FFL.js/GLB heads
        const cinemaStaff = getInteriorEmployeePlacements('cinema');
        cinemaStaff.forEach(({ npc: emp, x, z, yaw, radius }) => {
          const empRig = createCharacterRig({
            shirtColor: emp.shirtColor,
            pantsColor: emp.pantsColor,
            accessoryId: emp.accessoryId ?? 'none',
          });
          empRig.root.position.set(x, 0, z);
          empRig.root.rotation.y = yaw;
          empRig.setNametag(emp.name, emp.role);
          empRig.setSpeechBubble('Enjoy the movie & snacks!');
          empRig.setExpression(emp.defaultExpression ?? 1);
          void empRig
            .setHeadFromOptions({
              storeData: emp.miiStoreData,
              shaderType: 'mylife',
              texResolution: 256,
              initialExpression: emp.defaultExpression ?? 1,
              preloadExpressions: false,
              noProceduralFallback: true,
            })
            .then(() => empRig.setExpression(emp.defaultExpression ?? 1));
          interiorGroup.add(empRig.root);
          interiorNpcRigs.push(empRig);
          interiorNpcColliders.push({ x, z, radius });
        });
      } else {
        const st = themeMap[zone] ?? {
          counter: 0x0284c7,
          wall: 0xf1f5f9,
          shelf: 0xe2e8f0,
          accent: 0x0284c7,
          title: zone.toUpperCase(),
          sub: 'Mahigo Plaza Store',
        };
        wallMat.color.setHex(st.wall);

        if (zone === 'artisan') {
          const artisanCarpetTrim = new THREE.Mesh(
            new THREE.BoxGeometry(11.8, 0.03, 11.8),
            createToonMaterial(0x15803d),
          );
          artisanCarpetTrim.position.set(0, 0.015, 0);
          artisanCarpetTrim.receiveShadow = true;
          const artisanCarpet = new THREE.Mesh(
            new THREE.BoxGeometry(10.8, 0.04, 10.8),
            createToonMaterial(0x16a34a),
          );
          artisanCarpet.position.set(0, 0.035, 0);
          artisanCarpet.receiveShadow = true;
          interiorGroup.add(artisanCarpetTrim, artisanCarpet);
        }

        const counter = new THREE.Mesh(
          new THREE.BoxGeometry(4.8, 1.1, 1.3),
          createToonMaterial(st.counter),
        );
        counter.position.set(0, 0.55, -3.5);
        interiorGroup.add(counter);

        // Branded back wall sign inside the building
        const backSignTex = makeSignTexture(st.title, st.sub, '#0f172a', `#${st.accent.toString(16).padStart(6, '0')}`);
        const backSign = new THREE.Mesh(
          new THREE.PlaneGeometry(5.6, 1.5),
          new THREE.MeshBasicMaterial({ map: backSignTex }),
        );
        backSign.position.set(0, 4.1, -6.72);
        interiorGroup.add(backSign);

        for (let i = -2; i <= 2; i += 2) {
          const shelf = new THREE.Mesh(
            new THREE.BoxGeometry(1.5, 2.4, 0.7),
            createToonMaterial(st.shelf),
          );
          shelf.position.set(i * 2.1, 1.2, -5.8);
          interiorGroup.add(shelf);
        }

        // Colorful merchandise cubes / decor props on shelves
        for (let i = -2; i <= 2; i += 2) {
          const prop = new THREE.Mesh(
            new THREE.BoxGeometry(0.65, 0.55, 0.45),
            createToonMaterial(st.accent, { emissive: st.accent, emissiveIntensity: 0.12 }),
          );
          prop.position.set(i * 2.1, 2.7, -5.8);
          interiorGroup.add(prop);
        }

        // Employees live inside any Selling/Buying/Service Building (except Star Cineplex, handled in branch above)
        const residentPlacements = getInteriorEmployeePlacements(zone);
        if (residentPlacements.length > 0) {
          // Cozy Employee Living Quarters corner inside the building
          const bedFrame = new THREE.Mesh(
            new THREE.BoxGeometry(2.4, 0.48, 2.8),
            createToonMaterial(0x78350f),
          );
          bedFrame.position.set(4.8, 0.24, -4.4);
          const mattress = new THREE.Mesh(
            new THREE.BoxGeometry(2.15, 0.28, 2.55),
            createToonMaterial(0xf8fafc),
          );
          mattress.position.set(4.8, 0.58, -4.4);
          const blanket = new THREE.Mesh(
            new THREE.BoxGeometry(2.2, 0.3, 1.65),
            createToonMaterial(st.accent),
          );
          blanket.position.set(4.8, 0.6, -3.95);
          const pillow = new THREE.Mesh(
            new THREE.BoxGeometry(1.15, 0.18, 0.55),
            createToonMaterial(0xe0f2fe),
          );
          pillow.position.set(4.8, 0.78, -5.35);
          const stand = new THREE.Mesh(
            new THREE.BoxGeometry(0.85, 0.65, 0.85),
            createToonMaterial(0x475569),
          );
          stand.position.set(3.05, 0.325, -5.3);
          const qSignTex = makeSignTexture(
            'EMPLOYEE QUARTERS',
            `Lives inside ${st.title}`,
            '#0f172a',
            `#${st.accent.toString(16).padStart(6, '0')}`,
          );
          const qSign = new THREE.Mesh(
            new THREE.PlaneGeometry(2.8, 0.78),
            new THREE.MeshBasicMaterial({ map: qSignTex }),
          );
          qSign.position.set(4.7, 3.85, -6.72);
          interiorGroup.add(bedFrame, mattress, blanket, pillow, stand, qSign);

          residentPlacements.forEach(({ npc: emp, x, z, yaw, radius }) => {
            const empRig = createCharacterRig({
              shirtColor: emp.shirtColor,
              pantsColor: emp.pantsColor,
              accessoryId: emp.accessoryId ?? 'none',
            });
            empRig.root.position.set(x, 0, z);
            empRig.root.rotation.y = yaw;
            empRig.setNametag(emp.name, `Lives inside ${st.title}`);
            empRig.setSpeechBubble(`Home & Shop: ${st.title}!`);
            empRig.setExpression(emp.defaultExpression ?? 1);
            void empRig
              .setHeadFromOptions({
                storeData: emp.miiStoreData,
                shaderType: 'mylife',
                texResolution: 256,
                initialExpression: emp.defaultExpression ?? 1,
                preloadExpressions: false,
                noProceduralFallback: true,
              })
              .then(() => empRig.setExpression(emp.defaultExpression ?? 1));
            interiorGroup.add(empRig.root);
            interiorNpcRigs.push(empRig);
            interiorNpcColliders.push({ x, z, radius });
          });
        }

        roomLampLight = new THREE.PointLight(0xffffff, 2.4, 16);
        roomLampLight.position.set(0, 4.8, 0);
        interiorGroup.add(roomLampLight);
      }
    }
  };

  return {
    plazaGroup,
    interiorGroup,
    waterMaterial,
    coins,
    npcs,
    globeGroup,
    tvScreenMaterial,
    roomLampLight,
    setInteriorZone: (zone: WorldZone) => {
      if (zone === 'plaza') {
        plazaGroup.visible = true;
        interiorGroup.visible = false;
      } else {
        plazaGroup.visible = false;
        rebuildInterior(zone);
        interiorGroup.visible = true;
      }
    },
    toggleRoomLamp: () => {
      lampOn = !lampOn;
      if (roomLampLight) {
        roomLampLight.intensity = lampOn ? 3.2 : 0;
      }
      return lampOn;
    },
    setWorldDayPhase: (phase: DayCyclePhase) => {
      const lightsOn = isStreetlightActivePhase(phase);
      const lanternIntensity = !lightsOn ? 0 : phase === 'midnight' ? 3.8 : phase === 'night' ? 3.2 : 1.5;
      streetLights.forEach((light) => {
        light.intensity = lanternIntensity;
      });
      lanternGlobeMat.color.setHex(lightsOn ? 0xfef08a : 0xe2e8f0);
      lanternGlobeMat.emissiveIntensity = !lightsOn ? 0 : phase === 'sunset' ? 1.1 : 1.85;
      lanternHalos.forEach((halo) => {
        halo.visible = lightsOn;
      });

      vehiclesVisible = areVehiclesActiveInPhase(phase);
      ringVehicles.forEach((v) => {
        v.group.visible = vehiclesVisible;
      });

      const nextSleeping = isNpcSleepPhase(phase);
      const greeting = getNpcPhaseGreeting(phase);
      updateCapsulePodVisuals(nextSleeping);

      // Close & lock all NPC-staffed buildings when NPCs go to sleep to prevent thieves
      buildingControllers.forEach(({ building, setClosed }) => {
        setClosed(isBuildingClosedForSleep(building, phase));
      });

      if (currentSleepPhase === null) {
        // Initial load: align NPCs cleanly with current real-world Day/Night state
        currentSleepPhase = nextSleeping;
        npcs.forEach((npc) => {
          const def = NPCS.find((item) => item.id === npc.id);
          if (def && nextSleeping) {
            const picked = pickNightResidenceForNpc(def);
            npc.sleepZone = picked.homeZone;
            npc.sleepDoorX = picked.doorX;
            npc.sleepDoorZ = picked.doorZ;
            npc.homeLabel = picked.homeLabel;
            npc.isBuildingResident = picked.isBuildingResident;
          }
          if (nextSleeping) {
            npc.routineState = 'sleeping';
            npc.insideApartment = true;
            npc.speed = 0;
            npc.bubbleTimer = 0;
            npc.rig.setSpeechBubble(null);
            npc.rig.root.visible = false;
          } else {
            npc.routineState = 'awake';
            npc.insideApartment = false;
            npc.x = npc.homeX;
            npc.z = npc.homeZ;
            npc.yaw = npc.homeYaw;
            npc.rig.root.position.set(npc.x, 0, npc.z);
            npc.rig.root.rotation.y = npc.yaw;
            npc.rig.setExpression(npc.defaultExpression);
            npc.rig.setSpeechBubble(null);
            npc.rig.root.visible = true;
          }
        });
      } else if (currentSleepPhase !== nextSleeping) {
        currentSleepPhase = nextSleeping;
        if (nextSleeping) {
          // Day -> Night: Employees return inside their Selling/Buying Building (except Star Cineplex);
          // Random citizens head to Family Homes (or Capsule Hotel) to sleep!
          npcs.forEach((npc, idx) => {
            const def = NPCS.find((item) => item.id === npc.id);
            if (def) {
              const picked = pickNightResidenceForNpc(def);
              npc.sleepZone = picked.homeZone;
              npc.sleepDoorX = picked.doorX;
              npc.sleepDoorZ = picked.doorZ;
              npc.homeLabel = picked.homeLabel;
              npc.isBuildingResident = picked.isBuildingResident;
            }
            npc.routineState = 'going_to_sleep';
            npc.insideApartment = false;
            npc.delayTimer = (idx % 6) * 0.18;
            npc.bubbleTimer = 6.2 + (idx % 4) * 0.5;
            npc.rig.setExpression(greeting.expression); // Sleepy expression
            const customBubble = npc.isBuildingResident
              ? `Locking up & sleeping inside ${npc.homeLabel}! 🏪🌙`
              : npc.sleepZone.startsWith('home')
                ? `Going to ${npc.homeLabel} to sleep! 🏠🌙`
                : greeting.bubble;
            npc.rig.setSpeechBubble(customBubble);
            npc.rig.root.visible = true;
          });
        } else {
          // Night -> Day: Everyone wakes up at their actual home or shop door!
          npcs.forEach((npc, idx) => {
            const doorSpawn = getBuildingFrontSpawn(npc.sleepZone, idx);
            npc.x = doorSpawn.x;
            npc.z = doorSpawn.z;
            npc.yaw = 0;
            npc.routineState = 'waking_up';
            npc.insideApartment = false;
            npc.delayTimer = (idx % 8) * 0.22;
            npc.bubbleTimer = 6.5 + (idx % 4) * 0.45;
            npc.rig.root.position.set(npc.x, 0, npc.z);
            npc.rig.root.rotation.y = npc.yaw;
            npc.rig.setExpression(greeting.expression); // Happy morning smile
            npc.rig.setSpeechBubble(greeting.bubble);
            npc.rig.root.visible = true;
          });
        }
      }
    },
    setWorldCountry: (country: string) => {
      const theme = getCountryWorldTheme(country);
      outerLawnMat.color.set(theme.lawnColor);
      plazaFloorMat.color.set(theme.plazaTint);
      oceanSphereMat.color.set(theme.globeAccent);
      ringOrbitMat.color.set(theme.ringColor);
      ringOrbitMat.emissive.set(theme.ringColor);

      // Update Flight Terminal / Welcome Monument sign texture dynamically
      const oldTex = displayScreenMat.map;
      displayScreenMat.map = makeSignTexture(
        theme.bannerTitle,
        theme.bannerSubtitle,
        theme.globeAccent,
        theme.ringColor,
      );
      displayScreenMat.needsUpdate = true;
      oldTex?.dispose();
    },
    animateWorld: (elapsed: number, dt: number, nightFactor = 0) => {
      // Update live MyLife TV billboard & home TV shaders / Canvas2D textures
      billboardControllers.forEach((ctrl) => ctrl.update(elapsed, nightFactor));
      homeTvController.update(elapsed, nightFactor);

      // Animate rooftop spinning vinyl record, floating tech cube, satellite dish & blinking aviation/police beacons
      for (const s of rooftopSpinners) {
        if (s.name === 'musicCafeVinyl') {
          s.rotation.z = -elapsed * 1.15;
        } else {
          s.rotation.y = elapsed * 0.9;
          s.rotation.x = Math.sin(elapsed * 0.7) * 0.25;
        }
      }
      for (const dish of mylifeTvDishes) {
        dish.rotation.y = Math.sin(elapsed * 0.42) * 0.55;
      }
      const beaconOn = Math.floor(elapsed * 2.2) % 2 === 0;
      for (const b of mylifeTvBeacons) {
        (b.material as THREE.MeshBasicMaterial).color.setHex(beaconOn ? 0xff3b30 : 0x450a0a);
      }
      const flashPolice = Math.floor(elapsed * 4.5) % 2 === 0;
      for (const r of policeRedLights) {
        (r.material as THREE.MeshBasicMaterial).color.setHex(flashPolice ? 0xff2d20 : 0x450a0a);
      }
      for (const bl of policeBlueLights) {
        (bl.material as THREE.MeshBasicMaterial).color.setHex(flashPolice ? 0x172554 : 0x3b82f6);
      }

      // Evening Fireflies appear softly during sunset / night / midnight
      const fireflyActive = nightFactor > 0.22;
      fireflyPoints.visible = fireflyActive;
      if (fireflyActive) {
        fireflyMat.opacity = Math.min(0.9, (nightFactor - 0.15) * 1.1) * (0.72 + Math.sin(elapsed * 3.2) * 0.25);
        const posAttr = fireflyGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < fireflySeeds.length; i++) {
          const s = fireflySeeds[i];
          posAttr.setXYZ(
            i,
            s.baseX + Math.sin(elapsed * s.speed + s.phase) * 1.4,
            s.baseY + Math.cos(elapsed * s.speed * 1.3 + s.phase) * 0.55,
            s.baseZ + Math.cos(elapsed * s.speed * 0.9 + s.phase) * 1.4,
          );
        }
        posAttr.needsUpdate = true;
      }

      // Wind wave flutter animation on flags
      animatedFlags.forEach(({ mesh, speed }, idx) => {
        mesh.rotation.y = Math.sin(elapsed * speed + idx * 0.8) * 0.08;
        mesh.rotation.z = Math.cos(elapsed * speed * 0.85 + idx) * 0.04;
      });
      // Animate circling birds gliding overhead
      for (const b of flyingBirds) {
        const a = elapsed * b.speed + b.phase;
        const bx = Math.cos(a) * b.radius;
        const bz = Math.sin(a) * b.radius;
        b.group.position.set(bx, b.height + Math.sin(elapsed * 1.4 + b.phase) * 0.65, bz);
        b.group.rotation.y = -a;
        const flap = Math.sin(elapsed * 7.5 + b.phase) * 0.52;
        b.leftWing.rotation.z = flap;
        b.rightWing.rotation.z = -flap;
      }

      // Gently drifting plaza blossom petals / breeze sparkles
      for (const p of driftingPetals) {
        p.mesh.position.x = p.baseX + Math.sin(elapsed * p.speed + p.phase) * 1.8;
        p.mesh.position.z = p.baseZ + Math.cos(elapsed * p.speed * 0.8 + p.phase) * 1.8;
        p.mesh.position.y = p.baseY + Math.sin(elapsed * p.speed * 1.2 + p.phase) * 0.6;
        p.mesh.rotation.x = elapsed * 1.1 + p.phase;
        p.mesh.rotation.y = elapsed * 0.9 + p.phase;
      }

      // Animate Playground Equipment continuously day and night
      swingPivots.forEach((pv, si) => {
        pv.rotation.x = Math.sin(elapsed * 2.1 + si * 1.4) * 0.45;
      });
      seesawPlank.rotation.z = Math.sin(elapsed * 1.8) * 0.24;
      merryGroup.rotation.y = elapsed * 1.1;

      // Bobbing festival balloon clusters
      for (const c of balloonClusters) {
        c.group.position.y = c.baseY + Math.sin(elapsed * 1.5 + c.phase) * 0.14;
        c.group.rotation.y = Math.sin(elapsed * 0.8 + c.phase) * 0.16;
      }

      // Sparkling animated fountain water jet ring
      for (const j of waterJets) {
        const t = (elapsed * 2.2 + j.phase) % (Math.PI * 2);
        const arc = Math.abs(Math.sin(t * 0.5));
        const r = 1.15 + arc * 1.65;
        j.mesh.position.set(Math.cos(j.angle) * r, 0.72 + Math.sin(arc * Math.PI) * 1.45, Math.sin(j.angle) * r);
      }

      // Animated golden butterflies / night fireflies fluttering above flower planters
      for (const bf of butterflies) {
        const bx = bf.baseX + Math.cos(elapsed * 1.6 + bf.phase) * 0.82;
        const bz = bf.baseZ + Math.sin(elapsed * 2.1 + bf.phase) * 0.82;
        const by = 1.38 + Math.sin(elapsed * 3.2 + bf.phase) * 0.24;
        bf.mesh.position.set(bx, by, bz);
        bf.mesh.rotation.y = elapsed * 2.0 + bf.phase;
        const flap = Math.sin(elapsed * 16 + bf.phase) * 0.65;
        bf.mesh.children[0].rotation.y = flap;
        bf.mesh.children[1].rotation.y = -flap;
      }

      // Animate Ring Road vehicles (Bus, CNG Auto, Tuk-Tuk) during daytime; hidden & paused at Night!
      if (vehiclesVisible) {
        const LOOP_LEN = 320;
        for (const v of ringVehicles) {
          let effectiveSpeed = v.speed;
          for (const other of ringVehicles) {
            if (other.id === v.id) continue;
            const forwardArc = ((other.progress - v.progress + 1) % 1) * LOOP_LEN;
            const safeGap = v.radius + other.radius + 3.2;
            const slowGap = safeGap + 5.0;
            if (forwardArc > 0 && forwardArc < safeGap) {
              effectiveSpeed = 0;
              break;
            }
            if (forwardArc > 0 && forwardArc < slowGap) {
              const blend = (forwardArc - safeGap) / (slowGap - safeGap);
              effectiveSpeed = Math.min(effectiveSpeed, Math.min(other.speed, v.speed * Math.max(0.15, blend)));
            }
          }
          const nextProgress = (v.progress + effectiveSpeed * dt) % 1;
          const candidate = sampleRingLoop(nextProgress);
          const wouldCollide = ringVehicles.some(
            (other) =>
              other.id !== v.id &&
              Math.hypot(candidate.x - other.x, candidate.z - other.z) < v.radius + other.radius + 1.8,
          );
          if (!wouldCollide) {
            v.progress = nextProgress;
            const ahead = sampleRingLoop((v.progress + 0.004) % 1);
            const dx = ahead.x - candidate.x;
            const dz = ahead.z - candidate.z;
            const heading = Math.hypot(dx, dz) > 1e-4 ? Math.atan2(dx, dz) : candidate.yaw;
            v.x = candidate.x;
            v.z = candidate.z;
            v.yaw = heading;
            v.group.position.set(candidate.x, 0.04, candidate.z);
            v.group.rotation.y = heading;
            for (const w of v.wheels) {
              w.rotation.x += dt * (effectiveSpeed / 0.022) * 7.5;
            }
          }
        }
        for (const riderRig of vehicleRiderRigs) {
          riderRig.animate({ dt, elapsed, speed: 0, isJumping: false, isSitting: true, squashY: 1 });
        }
      }
      for (const intRig of interiorNpcRigs) {
        intRig.animate({ dt, elapsed, speed: 0, isJumping: false, isSitting: false, squashY: 1 });
      }

      // Gentle festive string light twinkle
      festiveBulbMats.forEach((m, i) => {
        m.opacity = 0.78 + Math.sin(elapsed * 3.1 + i * 0.9) * 0.22;
      });

      // Gentle float animation for Capsule Hotel sleeping Zzz sprites inside NPC Apartments
      capsuleZSprites.forEach((sp, i) => {
        if (!sp.visible) return;
        const baseY = 0.8 + Math.floor(i / 2) * 1.18;
        sp.position.y = baseY + Math.sin(elapsed * 2.1 + i * 1.1) * 0.1;
        (sp.material as THREE.SpriteMaterial).opacity = 0.65 + Math.sin(elapsed * 2.8 + i) * 0.3;
      });

      // NPC Day/Night Routine: walk to NPC Apartments Capsule Hotel at night, come outside at day!
      npcs.forEach((npc, idx) => {
        if (npc.bubbleTimer > 0) {
          npc.bubbleTimer = Math.max(0, npc.bubbleTimer - dt);
          if (npc.bubbleTimer <= 0) {
            npc.rig.setSpeechBubble(null);
          }
        }

        if (npc.routineState === 'sleeping') {
          npc.speed = 0;
          npc.insideApartment = true;
          return;
        }

        if (npc.routineState === 'going_to_sleep') {
          if (npc.delayTimer > 0) {
            npc.delayTimer = Math.max(0, npc.delayTimer - dt);
            npc.speed = 0;
            return;
          }
          const dx = npc.sleepDoorX - npc.x;
          const dz = npc.sleepDoorZ - npc.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 1.25) {
            npc.routineState = 'sleeping';
            npc.insideApartment = true;
            npc.speed = 0;
            npc.bubbleTimer = 0;
            npc.rig.setSpeechBubble(null);
            return;
          }
          const walkSpeed = 4.2 + (idx % 4) * 0.45;
          const step = Math.min(dist, walkSpeed * dt);
          npc.x += (dx / dist) * step;
          npc.z += (dz / dist) * step;
          npc.yaw = Math.atan2(dx, dz);
          npc.speed = walkSpeed;
          npc.rig.root.position.set(npc.x, 0, npc.z);
          npc.rig.root.rotation.y = npc.yaw;
          return;
        }

        if (npc.routineState === 'waking_up') {
          if (npc.delayTimer > 0) {
            npc.delayTimer = Math.max(0, npc.delayTimer - dt);
            npc.speed = 0;
            return;
          }
          const targetX = npc.patrolCenter
            ? npc.patrolCenter[0] + Math.cos(elapsed * (0.36 + (idx % 5) * 0.08) + npc.patrolPhase) * (npc.patrolRadius ?? 0)
            : npc.homeX;
          const targetZ = npc.patrolCenter
            ? npc.patrolCenter[1] + Math.sin(elapsed * (0.36 + (idx % 5) * 0.08) + npc.patrolPhase) * (npc.patrolRadius ?? 0)
            : npc.homeZ;
          const dx = targetX - npc.x;
          const dz = targetZ - npc.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.75) {
            npc.routineState = 'awake';
            npc.x = targetX;
            npc.z = targetZ;
            npc.yaw = npc.homeYaw;
            npc.speed = 0;
            npc.rig.setExpression(npc.defaultExpression);
            npc.rig.root.position.set(npc.x, 0, npc.z);
            npc.rig.root.rotation.y = npc.yaw;
            return;
          }
          const walkSpeed = 4.4 + (idx % 4) * 0.45;
          const step = Math.min(dist, walkSpeed * dt);
          npc.x += (dx / dist) * step;
          npc.z += (dz / dist) * step;
          npc.yaw = Math.atan2(dx, dz);
          npc.speed = walkSpeed;
          npc.rig.root.position.set(npc.x, 0, npc.z);
          npc.rig.root.rotation.y = npc.yaw;
          return;
        }

        // Normal daytime behavior: true random-waypoint plaza wandering, patrol walking, or gentle shopkeeper sway
        if (npc.randomWander) {
          const radius = npc.wanderRadius ?? 18;
          const pause = npc.wanderPauseTimer ?? 0;
          if (pause > 0) {
            npc.wanderPauseTimer = pause - dt;
            npc.speed = 0;
            npc.rig.root.rotation.y = npc.yaw + Math.sin(elapsed * 1.4 + idx) * 0.18;
          } else {
            const tx = npc.wanderTargetX ?? npc.homeX;
            const tz = npc.wanderTargetZ ?? npc.homeZ;
            const dx = tx - npc.x;
            const dz = tz - npc.z;
            const dist = Math.hypot(dx, dz);
            if (dist < 0.85) {
              // Pick a new open random waypoint inside plaza (avoid fountain core)
              for (let tries = 0; tries < 6; tries++) {
                const ang = Math.random() * Math.PI * 2;
                const rad = 5.2 + Math.random() * Math.min(radius, 30);
                const candX = Math.max(-34, Math.min(34, npc.homeX * 0.35 + Math.cos(ang) * rad));
                const candZ = Math.max(-34, Math.min(36, npc.homeZ * 0.35 + Math.sin(ang) * rad));
                if (Math.hypot(candX, candZ) > 5.2) {
                  npc.wanderTargetX = candX;
                  npc.wanderTargetZ = candZ;
                  break;
                }
              }
              npc.wanderPauseTimer = 1.2 + Math.random() * 2.6;
              npc.speed = 0;
            } else {
              const walkSpeed = npc.wanderSpeed ?? 2.1;
              const step = Math.min(dist, walkSpeed * dt);
              const moveX = (dx / dist) * step;
              const moveZ = (dz / dist) * step;
              const resolvedNpc = resolveMovement(npc.x, npc.z, moveX, moveZ, 'plaza', 0.48);
              const moved = Math.hypot(resolvedNpc.x - npc.x, resolvedNpc.z - npc.z);
              if (moved < step * 0.25) {
                // Hit an obstacle or building — quickly re-route to a fresh waypoint!
                npc.wanderTargetX = npc.homeX + (Math.random() - 0.5) * radius;
                npc.wanderTargetZ = npc.homeZ + (Math.random() - 0.5) * radius;
                npc.wanderPauseTimer = 0.45 + Math.random() * 0.7;
                npc.speed = 0;
              } else {
                npc.x = resolvedNpc.x;
                npc.z = resolvedNpc.z;
                npc.yaw = Math.atan2(resolvedNpc.x - (tx - dx), resolvedNpc.z - (tz - dz));
                npc.speed = dt > 0.0001 ? Math.min(3.2, moved / dt) : walkSpeed;
                npc.rig.root.position.set(npc.x, 0, npc.z);
                npc.rig.root.rotation.y = npc.yaw;
              }
            }
          }
        } else if (npc.patrolCenter && npc.patrolRadius && npc.patrolRadius > 0) {
          const [cx, cz] = npc.patrolCenter;
          const angularSpeed = npc.isKid ? 0.95 + (idx % 4) * 0.14 : 0.36 + (idx % 5) * 0.08;
          const angle = elapsed * angularSpeed + npc.patrolPhase;
          const rawX = cx + Math.cos(angle) * npc.patrolRadius;
          const rawZ = cz + Math.sin(angle) * npc.patrolRadius;
          const resolvedNpc = resolveMovement(
            npc.x,
            npc.z,
            rawX - npc.x,
            rawZ - npc.z,
            'plaza',
            npc.isKid ? 0.38 : 0.48,
          );
          const vx = resolvedNpc.x - npc.x;
          const vz = resolvedNpc.z - npc.z;
          const dist = Math.hypot(vx, vz);
          npc.x = resolvedNpc.x;
          npc.z = resolvedNpc.z;
          npc.speed = dt > 0.0001 ? Math.min(npc.isKid ? 4.2 : 2.6, dist / dt) : 0;
          if (dist > 0.0005) {
            npc.yaw = Math.atan2(vx, vz);
          }
          const hopY = npc.isKid ? Math.abs(Math.sin(elapsed * 5.8 + idx)) * 0.28 : 0;
          npc.rig.root.position.set(npc.x, hopY, npc.z);
          npc.rig.root.rotation.y = npc.yaw;
        } else {
          npc.speed = 0;
          npc.rig.root.rotation.y = npc.yaw + Math.sin(elapsed * 1.1 + idx) * 0.14;
        }
      });
    },
    getSwingSeatTransform: (index = 0) => {
      const seat = swingSeats[index] ?? swingSeats[0];
      const pivot = swingPivots[index] ?? swingPivots[0];
      if (!seat || !pivot) {
        return { x: PLAYGROUND_CENTER.x + 3.2, y: 1.05, z: PLAYGROUND_CENTER.z + 3.8, angle: 0 };
      }
      pgGroup.updateMatrixWorld(true);
      const pos = new THREE.Vector3();
      seat.getWorldPosition(pos);
      return { x: pos.x, y: pos.y, z: pos.z, angle: pivot.rotation.x };
    },
    getDynamicObjectColliders: (zone: WorldZone = 'plaza') =>
      zone === 'plaza'
        ? vehiclesVisible
          ? ringVehicles.map((v) => ({ x: v.x, z: v.z, radius: v.radius }))
          : []
        : interiorNpcColliders,
    getVehicles: () =>
      vehiclesVisible
        ? ringVehicles.map((v) => ({
            id: v.id,
            name: v.name,
            x: v.x,
            z: v.z,
            yaw: v.yaw,
            radius: v.radius,
          }))
        : [],
    getVehicleTransform: (vehicleId: string) => {
      if (!vehiclesVisible) return null;
      const v = ringVehicles.find((item) => item.id === vehicleId);
      if (!v) return null;
      const seatWorld = computeVehicleSeatWorldPosition(v.x, 0.04, v.z, v.yaw, v.playerSeat);
      return {
        x: seatWorld.x,
        y: seatWorld.y,
        z: seatWorld.z,
        yaw: v.yaw,
        name: v.name,
        vehicleX: v.x,
        vehicleZ: v.z,
      };
    },
    dispose: () => {
      billboardControllers.forEach((ctrl) => ctrl.dispose());
      homeTvController.dispose();
      for (const n of npcs) n.rig.dispose();
      for (const r of vehicleRiderRigs) r.dispose();
      for (const r of interiorNpcRigs) r.dispose();
      disposeObject3D(plazaGroup);
      disposeObject3D(interiorGroup);
    },
  };
}
