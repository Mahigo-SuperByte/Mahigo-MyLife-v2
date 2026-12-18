import * as THREE from 'three';
import { BUILDINGS, NPCS } from '../game/worldData';
import type { BuildingDefinition, WorldZone } from '../game/types';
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

function makeFlagTexture(colors: string[]): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 84;
  const ctx = c.getContext('2d')!;
  if (colors.length === 2 && colors[0] === '#006a4e' && colors[1] === '#f42a41') {
    // Bangladesh flag
    ctx.fillStyle = '#006a4e';
    ctx.fillRect(0, 0, 128, 84);
    ctx.fillStyle = '#f42a41';
    ctx.beginPath();
    ctx.arc(58, 42, 22, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const h = 84 / colors.length;
    colors.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(0, i * h, 128, h + 1);
    });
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
  const plazaFloor = new THREE.Mesh(
    new THREE.CircleGeometry(38, 48),
    createToonMaterial(0xffffff, { map: plazaTex }),
  );
  plazaFloor.rotation.x = -Math.PI / 2;
  plazaFloor.position.y = 0.01;
  plazaFloor.receiveShadow = true;
  plazaGroup.add(plazaFloor);

  // Outer lush Toon grass expanse extending cleanly into horizon fog
  const outerLawn = new THREE.Mesh(
    new THREE.CircleGeometry(180, 48),
    createToonMaterial(0x65b869),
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
  const oceanSphere = new THREE.Mesh(
    new THREE.SphereGeometry(1.15, 20, 16),
    createToonMaterial(0x0ea5e9),
  );
  oceanSphere.castShadow = true;
  const ringOrbit = new THREE.Mesh(
    new THREE.TorusGeometry(1.55, 0.08, 10, 32),
    createToonMaterial(0xf59e0b, { emissive: 0xd97706, emissiveIntensity: 0.25 }),
  );
  ringOrbit.rotation.x = 0.9;
  globeGroup.add(oceanSphere, ringOrbit);
  fountainGroup.add(globeGroup);
  plazaGroup.add(fountainGroup);

  // 3. Buildings (Mahigo Home, Apartments, Shwapno, Artisan, Tilottoma)
  for (const b of BUILDINGS) {
    plazaGroup.add(buildMultiPartBuilding(b));
  }

  // 4. International Flagpoles celebrating players around the world
  const flagPalettes: string[][] = [
    ['#006a4e', '#f42a41'], // Bangladesh
    ['#ffffff', '#bc002d', '#ffffff'], // Japan-inspired
    ['#00247d', '#ffffff', '#cf142b'],
    ['#000000', '#dd0000', '#ffce00'],
    ['#009c3b', '#ffdf00', '#002776'],
    ['#0055a4', '#ffffff', '#ef4135'],
  ];
  const poleMat = createToonMaterial(0xcbd5e1);
  flagPalettes.forEach((cols, i) => {
    const angle = (i / flagPalettes.length) * Math.PI * 2 + 0.4;
    const fx = Math.cos(angle) * 9.5;
    const fz = Math.sin(angle) * 9.5;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 5.2, 8), poleMat);
    pole.position.set(fx, 2.6, fz);
    pole.castShadow = true;
    const flag = new THREE.Mesh(
      new THREE.PlaneGeometry(1.4, 0.9),
      new THREE.MeshBasicMaterial({ map: makeFlagTexture(cols), side: THREE.DoubleSide }),
    );
    flag.position.set(fx + 0.72, 4.7, fz);
    plazaGroup.add(pole, flag);
  });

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

  // 7. Plaza & Shop NPCs (with real Arian Kordi Mii heads!)
  const npcs: WorldNpcActor[] = [];
  for (const npcDef of NPCS) {
    const rig = createCharacterRig({
      shirtColor: npcDef.shirtColor,
      pantsColor: npcDef.pantsColor,
      accessoryId: 'none',
    });
    rig.root.position.set(npcDef.x, 0, npcDef.z);
    rig.root.rotation.y = npcDef.yaw;
    rig.setNametag(npcDef.name, npcDef.role);
    void rig.setHeadFromOptions({
      storeData: npcDef.miiStoreData,
      shaderType: 'switch',
      texResolution: 256,
    });
    plazaGroup.add(rig.root);
    npcs.push({ id: npcDef.id, rig, x: npcDef.x, z: npcDef.z, yaw: npcDef.yaw });
  }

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
    dispose: () => {
      for (const n of npcs) n.rig.dispose();
      disposeObject3D(plazaGroup);
      disposeObject3D(interiorGroup);
    },
  };
}
