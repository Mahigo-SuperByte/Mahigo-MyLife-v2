import * as THREE from 'three';
import {
  BUILDINGS,
  NPCS,
  NPC_APARTMENT_DOOR,
  PLAYGROUND_CENTER,
  buildingHasAssignedNpc,
  getCountryWorldTheme,
  getNpcDoorSpawn,
  getNpcPhaseGreeting,
  isBuildingClosedForSleep,
  isHomeLikeZone,
  isNpcSleepPhase,
} from '../game/worldData';
import type { BuildingDefinition, DayCyclePhase, WorldZone } from '../game/types';
import {
  createHardwoodTexture,
  createPlazaTileTexture,
  createToonMaterial,
  createToonWaterMaterial,
} from './toonMaterials';
import { createCharacterRig, type CharacterRig } from './characterRig';
import { disposeObject3D } from './miiHeadLoader';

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
  isKid?: boolean;
}

export interface BuiltWorldResult {
  plazaGroup: THREE.Group;
  interiorGroup: THREE.Group;
  waterMaterial: THREE.ShaderMaterial;
  coins: AzureCoinPickup[];
  npcs: WorldNpcActor[];
  globeGroup: THREE.Group;
  tvScreenMaterial: THREE.MeshBasicMaterial | null;
  roomLampLight: THREE.PointLight | null;
  setInteriorZone: (zone: WorldZone) => void;
  toggleRoomLamp: () => boolean;
  setWorldDayPhase: (phase: DayCyclePhase) => void;
  setWorldCountry: (country: string) => void;
  animateWorld: (elapsed: number, dt: number) => void;
  getSwingSeatTransform: (index?: number) => { x: number; y: number; z: number; angle: number };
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
    shwapno: 0xf0fdf4,
    artisan: 0xfff1f2,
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
  };
  const roofColors: Record<string, number> = {
    home: 0xd97706,
    home_maple: 0xea580c,
    home_bluebell: 0x0284c7,
    home_rose: 0xe11d48,
    apartment_2a: 0x0284c7,
    shwapno: 0x16a34a,
    artisan: 0xdb2777,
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
      createToonMaterial(0x1e293b),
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
    createToonMaterial(def.isHomeLike ? 0x7c2d12 : 0x38bdf8, {
      emissive: def.isHomeLike ? 0x451a03 : 0x0284c7,
      emissiveIntensity: 0.25,
    }),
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

  // 4b. All 8 SAARC Member Country Flagpoles around fountain promenade
  const saarcMembers = [
    'Bangladesh',
    'Pakistan',
    'India',
    'Afghanistan',
    'Sri Lanka',
    'Nepal',
    'Bhutan',
    'Maldives',
  ];
  const poleMat = createToonMaterial(0xcbd5e1);
  saarcMembers.forEach((country, i) => {
    const angle = (i / saarcMembers.length) * Math.PI * 2 + 0.35;
    const fx = Math.cos(angle) * 9.8;
    const fz = Math.sin(angle) * 9.8;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 5.2, 8), poleMat);
    pole.position.set(fx, 2.6, fz);
    pole.castShadow = true;

    const flagGeo = new THREE.PlaneGeometry(1.4, 0.9, 8, 4);
    flagGeo.translate(0.7, 0, 0);
    const flag = new THREE.Mesh(
      flagGeo,
      new THREE.MeshBasicMaterial({ map: makeSaarcFlagTexture(country), side: THREE.DoubleSide }),
    );
    flag.position.set(fx + 0.05, 4.7, fz);
    plazaGroup.add(pole, flag);
    animatedFlags.push({ mesh: flag, baseZ: fz, speed: 2.4 + (i % 3) * 0.3 });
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
  const lanternGlobeGeo = new THREE.SphereGeometry(0.26, 12, 10);
  const lanternGlobeMat = createToonMaterial(0xfef08a, { emissive: 0xf59e0b, emissiveIntensity: 0.8 });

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

    const light = new THREE.PointLight(0xfef08a, 0, 16);
    light.position.set(lx, 3.8, lz);

    streetLights.push(light);
    lanternGlobes.push(lamp);
    plazaGroup.add(post, lamp, light);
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
  const coinDiscGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.12, 16);
  coinDiscGeo.rotateX(Math.PI / 2);
  const coinMat = createToonMaterial(0x0ea5e9, {
    emissive: 0x38bdf8,
    emissiveIntensity: 0.45,
  });
  const coinRimMat = createToonMaterial(0xfef08a);

  coinCoords.forEach(([cx, cz], idx) => {
    const grp = new THREE.Group();
    grp.position.set(cx, 1.1, cz);
    const body = new THREE.Mesh(coinDiscGeo, coinMat);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 8, 18), coinRimMat);
    grp.add(body, rim);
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
    void rig
      .setHeadFromOptions({
        storeData: npcDef.miiStoreData,
        shaderType: 'switch',
        texResolution: 256,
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
      isKid: npcDef.isKid,
    });
  });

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

  // 8. Functional 3D Interior Scene (Home, Apartments, Shops)
  const hardwoodTex = createHardwoodTexture(renderer);
  let roomLampLight: THREE.PointLight | null = null;
  let tvScreenMaterial: THREE.MeshBasicMaterial | null = null;
  let lampOn = true;
  let currentSleepPhase: boolean | null = null;
  let capsuleCurtains: THREE.Mesh[] = [];
  let capsuleGlowMats: THREE.MeshToonMaterial[] = [];
  let capsuleZSprites: THREE.Sprite[] = [];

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
      createToonMaterial(0xffffff, { map: hardwoodTex }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    interiorGroup.add(floor);

    const wallMat = createToonMaterial(isHome ? 0xfef9c3 : 0xf1f5f9);
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(14, 6, 0.4), wallMat);
    backWall.position.set(0, 3, -7);
    const frontWall = new THREE.Mesh(new THREE.BoxGeometry(14, 6, 0.4), wallMat);
    frontWall.position.set(0, 3, 7);
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6, 14), wallMat);
    leftWall.position.set(-7, 3, 0);
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6, 14), wallMat);
    rightWall.position.set(7, 3, 0);
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), createToonMaterial(0xf8fafc));
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = 6;
    interiorGroup.add(backWall, frontWall, leftWall, rightWall, ceiling);

    // Glowing 3D Exit Door on Front Wall (+Z = 6.7)
    const exitDoorFrame = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 3.1, 0.35),
      createToonMaterial(0x1e293b),
    );
    exitDoorFrame.position.set(0, 1.55, 6.75);
    const exitDoorLeaf = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 2.8, 0.4),
      createToonMaterial(0x0ea5e9, { emissive: 0x0284c7, emissiveIntensity: 0.35 }),
    );
    exitDoorLeaf.position.set(0, 1.45, 6.75);
    const exitMat = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.04, 1.3),
      createToonMaterial(0x38bdf8),
    );
    exitMat.position.set(0, 0.02, 5.8);
    const exitSignTex = makeSignTexture('EXIT DOOR', 'Press E to Exit Outside', '#0f172a', '#38bdf8');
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

      // 3D TV Stand + Animated Screen
      const tvStand = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.65, 0.7), createToonMaterial(0x475569));
      tvStand.position.set(-2.5, 0.325, -6.2);
      tvScreenMaterial = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      const tvPanel = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.25, 0.12), tvScreenMaterial);
      tvPanel.position.set(-2.5, 1.35, -6.2);
      interiorGroup.add(tvStand, tvPanel);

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
          counter: 0x16a34a,
          wall: 0xf0fdf4,
          shelf: 0xe2e8f0,
          accent: 0x16a34a,
          title: 'SHWAPNO MART',
          sub: 'Fresh Snacks · Jingle OST',
        },
        artisan: {
          counter: 0xdb2777,
          wall: 0xfff1f2,
          shelf: 0xfce7f3,
          accent: 0xec4899,
          title: 'ARTISAN DRESS',
          sub: 'Global Fashion · Chic OST',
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
      };
      if (zone === 'cinema') {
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
      const isNight = phase === 'night' || phase === 'midnight' || phase === 'sunset';
      const lanternIntensity = phase === 'midnight' ? 2.8 : phase === 'night' ? 2.4 : phase === 'sunset' ? 1.2 : 0;
      streetLights.forEach((light) => {
        light.intensity = lanternIntensity;
      });
      lanternGlobes.forEach((globe) => {
        const mat = globe.material as THREE.MeshToonMaterial;
        mat.emissiveIntensity = isNight ? 0.9 : 0.1;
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
          // Day -> Night: Everyone says "Good Night!" and walks to NPC Apartments to sleep in Capsule Hotel
          npcs.forEach((npc, idx) => {
            npc.routineState = 'going_to_sleep';
            npc.insideApartment = false;
            npc.delayTimer = (idx % 6) * 0.18;
            npc.bubbleTimer = 6.2 + (idx % 4) * 0.5;
            npc.rig.setExpression(greeting.expression); // Sleepy expression
            npc.rig.setSpeechBubble(greeting.bubble);
            npc.rig.root.visible = true;
          });
        } else {
          // Night -> Day: Everyone says "Good Morning!" and walks outside from NPC Apartments!
          npcs.forEach((npc, idx) => {
            const doorSpawn = getNpcDoorSpawn(idx);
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
    animateWorld: (elapsed: number, dt: number) => {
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
          const dx = NPC_APARTMENT_DOOR.x - npc.x;
          const dz = NPC_APARTMENT_DOOR.z - npc.z;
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

        // Normal daytime behavior: playful hopping kids, patrol walking, or gentle shopkeeper sway
        if (npc.patrolCenter && npc.patrolRadius && npc.patrolRadius > 0) {
          const [cx, cz] = npc.patrolCenter;
          const angularSpeed = npc.isKid ? 0.95 + (idx % 4) * 0.14 : 0.36 + (idx % 5) * 0.08;
          const angle = elapsed * angularSpeed + npc.patrolPhase;
          const nextX = cx + Math.cos(angle) * npc.patrolRadius;
          const nextZ = cz + Math.sin(angle) * npc.patrolRadius;
          const vx = nextX - npc.x;
          const vz = nextZ - npc.z;
          const dist = Math.hypot(vx, vz);
          npc.x = nextX;
          npc.z = nextZ;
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
    dispose: () => {
      for (const n of npcs) n.rig.dispose();
      disposeObject3D(plazaGroup);
      disposeObject3D(interiorGroup);
    },
  };
}
