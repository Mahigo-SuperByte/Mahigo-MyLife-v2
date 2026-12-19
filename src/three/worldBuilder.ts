import * as THREE from 'three';
import { BUILDINGS, NPCS, getCountryWorldTheme } from '../game/worldData';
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
  patrolCenter?: [number, number];
  patrolRadius?: number;
  patrolPhase: number;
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

function buildMultiPartBuilding(def: BuildingDefinition): THREE.Group {
  const group = new THREE.Group();
  group.position.set(def.x, 0, def.z);
  group.rotation.y = def.facingYaw;

  const w = def.width;
  const d = def.depth;
  const h = def.height;

  // Color palette per building
  const bodyColors: Record<string, number> = {
    home: 0xfef3c7,
    apartment_2a: 0xe0f2fe,
    shwapno: 0xf0fdf4,
    artisan: 0xfff1f2,
    tilottoma: 0xf8fafc,
  };
  const roofColors: Record<string, number> = {
    home: 0xd97706,
    apartment_2a: 0x0284c7,
    shwapno: 0x16a34a,
    artisan: 0xdb2777,
    tilottoma: 0x0369a1,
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

  return group;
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
    new THREE.CircleGeometry(180, 48),
    outerLawnMat,
  );
  outerLawn.rotation.x = -Math.PI / 2;
  outerLawn.position.y = -0.02;
  outerLawn.receiveShadow = true;
  plazaGroup.add(outerLawn);

  // Distant rolling Toon hills around perimeter (no boxy void walls!)
  const hillMat = createToonMaterial(0x4ea358);
  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * Math.PI * 2;
    const dist = 74 + (i % 3) * 12;
    const hill = new THREE.Mesh(new THREE.SphereGeometry(18 + (i % 4) * 5, 16, 12), hillMat);
    hill.scale.set(1.8, 0.45, 1.4);
    hill.position.set(Math.cos(angle) * dist, -1.5, Math.sin(angle) * dist);
    plazaGroup.add(hill);
  }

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

  // 3. Buildings (Mahigo Home, Apartments, Shwapno, Artisan, Tilottoma)
  for (const b of BUILDINGS) {
    plazaGroup.add(buildMultiPartBuilding(b));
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
    const rad = 36 + (i % 3) * 5;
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
      patrolCenter: npcDef.patrolCenter,
      patrolRadius: npcDef.patrolRadius,
      patrolPhase: idx * 1.4,
    });
  });

  // 8. Functional 3D Interior Scene (Home, Apartments, Shops)
  const hardwoodTex = createHardwoodTexture(renderer);
  let roomLampLight: THREE.PointLight | null = null;
  let tvScreenMaterial: THREE.MeshBasicMaterial | null = null;
  let lampOn = true;

  const rebuildInterior = (zone: WorldZone) => {
    while (interiorGroup.children.length > 0) {
      const ch = interiorGroup.children[0];
      interiorGroup.remove(ch);
      disposeObject3D(ch);
    }
    roomLampLight = null;
    tvScreenMaterial = null;

    if (zone === 'plaza') return;

    const isHome = zone === 'home' || zone === 'apartment_2a' || zone === 'apartment_1b';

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
    const exitSignTex = makeSignTexture('EXIT TO PLAZA', 'Press E at Door', '#0f172a', '#38bdf8');
    const exitSign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 0.75),
      new THREE.MeshBasicMaterial({ map: exitSignTex }),
    );
    exitSign.rotation.y = Math.PI;
    exitSign.position.set(0, 3.55, 6.55);
    interiorGroup.add(exitDoorFrame, exitDoorLeaf, exitMat, exitSign);

    // Window with sky view
    const winFrame = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 2.0, 0.25),
      createToonMaterial(0xbae6fd, { emissive: 0x7dd3fc, emissiveIntensity: 0.5 }),
    );
    winFrame.position.set(-1.5, 3.1, -6.75);
    interiorGroup.add(winFrame);

    if (isHome) {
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
    } else {
      // Shop interior: counter + merchandise racks
      const counter = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.1, 1.3), createToonMaterial(0x0284c7));
      counter.position.set(0, 0.55, -3.5);
      interiorGroup.add(counter);

      for (let i = -2; i <= 2; i += 2) {
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.4, 0.7), createToonMaterial(0xe2e8f0));
        shelf.position.set(i * 2.1, 1.2, -5.8);
        interiorGroup.add(shelf);
      }

      roomLampLight = new THREE.PointLight(0xffffff, 2.4, 16);
      roomLampLight.position.set(0, 4.8, 0);
      interiorGroup.add(roomLampLight);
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
    },
    setWorldCountry: (country: string) => {
      const theme = getCountryWorldTheme(country);
      outerLawnMat.color.set(theme.lawnColor);
      hillMat.color.set(theme.hillColor);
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
      // Smooth patrol walking for roaming NPCs (Jasmine, Rohan, Zoya)
      for (const npc of npcs) {
        if (npc.patrolCenter && npc.patrolRadius && npc.patrolRadius > 0) {
          const [cx, cz] = npc.patrolCenter;
          const angularSpeed = 0.52;
          const angle = elapsed * angularSpeed + npc.patrolPhase;
          const nextX = cx + Math.cos(angle) * npc.patrolRadius;
          const nextZ = cz + Math.sin(angle) * npc.patrolRadius;
          const vx = nextX - npc.x;
          const vz = nextZ - npc.z;
          const dist = Math.hypot(vx, vz);
          npc.x = nextX;
          npc.z = nextZ;
          npc.speed = dt > 0.0001 ? Math.min(2.6, dist / dt) : 0;
          if (dist > 0.0005) {
            npc.yaw = Math.atan2(vx, vz);
          }
          npc.rig.root.position.set(npc.x, 0, npc.z);
          npc.rig.root.rotation.y = npc.yaw;
        } else {
          npc.speed = 0;
        }
      }
    },
    dispose: () => {
      for (const n of npcs) n.rig.dispose();
      disposeObject3D(plazaGroup);
      disposeObject3D(interiorGroup);
    },
  };
}
