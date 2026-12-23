import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { resolveAutoExpression, type PlayerActionType } from '../game/expressions';
import type {
  BuildingDefinition,
  CameraPOV,
  CarriedItemId,
  DayCycleConfig,
  DayCyclePhase,
  DroppedItemState,
  GameScreenState,
  PlayerAvatarConfig,
  PlaygroundActivityId,
  RemotePlayerState,
  WorldZone,
} from '../game/types';
import {
  BUILDINGS,
  DAY_CYCLE_PROFILES,
  NPCS,
  PLAYGROUND_ACTIVITIES,
  PLAYGROUND_CENTER,
  SWING_SEAT_CAMERA_YAW,
  clampCameraLookDelta,
  clampVehicleLookPitch,
  computeAngleDelta,
  computeSwingHeadYawOffset,
  computeVehicleHeadYawOffset,
  findNearestInteractable,
  getSpawnForZone,
  getSyncedTrackForPhase,
  isBuildingClosedForSleep,
  isShiftSneakingWhenIdle,
  resolveMovement,
  shouldSnapCameraImmediately,
  updateVehicleRideYaw,
  type InteractTarget,
  type LiveVehicleRef,
} from '../game/worldData';
import { switchAudio } from '../audio/switchAudio';
import { createCharacterRig, createFirstPersonArm, type CharacterRig } from '../three/characterRig';
import {
  MYLIFE_RENDERER_TONE_EXPOSURE,
  MYLIFE_RENDERER_TONE_MAPPING,
  MYLIFE_WORLD_LIGHT_PRESET,
  createAmbientToonSkyDome,
} from '../three/toonMaterials';
import { buildMahigoWorld } from '../three/worldBuilder';
import { buildCarriedItemMesh } from '../three/carriedItems';
import { localFflRuntime, disposeObject3D } from '../three/miiHeadLoader';

export interface MobileInputState {
  moveX: number; // -1..1
  moveY: number; // -1..1
  sprint: boolean;
  lookTurnX: number; // -1..1 continuous yaw turn buttons
  deltaYaw: number; // accumulated radians from touch look pad
  deltaPitch: number; // accumulated radians from touch look pad
}

export interface LiveMapSnapshot {
  x: number;
  z: number;
  yaw: number;
  zone: WorldZone;
  npcs: Array<{ id: string; name: string; x: number; z: number }>;
  vehicles: LiveVehicleRef[];
}

export interface WorldCanvasHandle {
  enterZone: (zone: WorldZone) => void;
  warpToPlazaPoint: (x: number, z: number, yaw?: number) => void;
  triggerInteract: () => void;
  triggerJump: () => void;
  triggerEmote: (emote: 'love' | 'wink' | 'money' | 'cheeky') => void;
  triggerUseItem: (itemId: CarriedItemId, sfxKind: 'sip' | 'eat' | 'shutter' | 'strum' | 'bounce' | 'toggle', actionType: PlayerActionType) => void;
  triggerAction: (action: PlayerActionType, duration?: number) => void;
  getDropPosition: () => { x: number; y: number; z: number; zone: WorldZone };
  loadLocalFflResource: (buffer: ArrayBuffer) => Promise<boolean>;
  requestPointerLock: () => void;
  getPlayerPosition: () => { x: number; y: number; z: number; yaw: number };
  sitInCinemaSeat: () => void;
  standUpFromCinemaSeat: () => void;
}

interface WorldCanvasProps {
  screenState: GameScreenState;
  pov: CameraPOV;
  zone: WorldZone;
  avatar: PlayerAvatarConfig;
  manualExpression: number | null;
  remotePlayers: RemotePlayerState[];
  droppedItems: DroppedItemState[];
  dayCycle: DayCycleConfig;
  mobileInputRef: React.MutableRefObject<MobileInputState>;
  worldHandleRef: React.MutableRefObject<WorldCanvasHandle | null>;
  onCoinCollected: (amount: number) => void;
  onInteractTargetChange: (target: InteractTarget | null) => void;
  onZoneChange: (nextZone: WorldZone) => void;
  onTalkNpc: (npcId: string) => void;
  onOpenTravel: () => void;
  onOpenCinema: () => void;
  onOpenMyLifeTv: () => void;
  onOpenPhotoBooth: () => void;
  onOpenVending: (machineLabel: string) => void;
  liveMapRef?: React.MutableRefObject<LiveMapSnapshot | null>;
  onActiveExpressionChange: (exp: number) => void;
  onPointerLockChange: (locked: boolean) => void;
  onMiiSourceResolved: (source: 'ffl-wasm' | 'arian-glb' | 'procedural-fallback') => void;
  onTogglePov: () => void;
  onUseCarriedItem: () => void;
  onCycleCarriedItem: () => void;
  onDropCarriedItem: () => void;
  onPickupItem: (dropped: DroppedItemState) => void;
  onSleepInBed: () => void;
  onBuildingLocked: (building: BuildingDefinition) => void;
  onPlayPlayground: (activity: PlaygroundActivityId) => void;
  onStateBroadcast: (state: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    expression: number;
    zone: WorldZone;
    isMoving: boolean;
    isSprinting: boolean;
    isJumping: boolean;
    isSneaking?: boolean;
  }) => void;
}

// Reusable scratch vectors (zero GC in render loop)
const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();
const _currentLook = new THREE.Vector3();

export const WorldCanvas: React.FC<WorldCanvasProps> = (props) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  // Store reactive props in refs so WebGLRenderer mounts ONCE and never resets
  const propsRef = useRef(props);
  propsRef.current = props;

  const avatarKeyRef = useRef('');
  const localRigRef = useRef<CharacterRig | null>(null);
  const fpsArmRef = useRef<ReturnType<typeof createFirstPersonArm> | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneZoneSetterRef = useRef<((zone: WorldZone) => void) | null>(null);
  const applyDayCycleRef = useRef<((phase: DayCyclePhase, zone: WorldZone) => void) | null>(null);
  const applyCountryRef = useRef<((country: string) => void) | null>(null);
  const liveZoneRef = useRef<WorldZone>(props.zone);

  // Reload local Mii head & outfit whenever avatar config changes
  useEffect(() => {
    const rig = localRigRef.current;
    if (!rig) return;
    rig.updateAppearance({
      shirtColor: props.avatar.shirtColor,
      pantsColor: props.avatar.pantsColor,
      accessoryId: props.avatar.accessoryId,
      outfitStyle: props.avatar.outfitStyle,
    });
    rig.setCarriedItem(props.avatar.carriedItemId ?? 'none');
    fpsArmRef.current?.updateColor(props.avatar.shirtColor);
    fpsArmRef.current?.setCarriedItem(props.avatar.carriedItemId ?? 'none');
    applyCountryRef.current?.(props.avatar.country);

    const headKey = `${props.avatar.miiStoreData}|mylife|${props.avatar.texResolution}`;
    if (headKey !== avatarKeyRef.current) {
      avatarKeyRef.current = headKey;
      void rig
        .setHeadFromOptions({
          storeData: props.avatar.miiStoreData,
          shaderType: 'mylife',
          texResolution: props.avatar.texResolution,
        })
        .then((src) => propsRef.current.onMiiSourceResolved(src));
    }
  }, [props.avatar]);

  // Sync zone visibility & day/night lighting when zone or dayCycle changes
  useEffect(() => {
    liveZoneRef.current = props.zone;
    sceneZoneSetterRef.current?.(props.zone);
    applyDayCycleRef.current?.(props.dayCycle.phase, props.zone);
  }, [props.zone, props.dayCycle.phase]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    rendererRef.current = renderer;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = MYLIFE_RENDERER_TONE_MAPPING;
    renderer.toneMappingExposure = MYLIFE_RENDERER_TONE_EXPOSURE;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);
    renderer.domElement.style.touchAction = 'none';

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#ccebff');
    scene.fog = new THREE.Fog('#ccebff', 45, 145);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      68,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.1,
      280,
    );
    scene.add(camera);

    // Ambient Toon Sky Dome
    const skyDome = createAmbientToonSkyDome();
    scene.add(skyDome.mesh);

    // Balanced 3-point warm/cool lighting rig
    const hemiLight = new THREE.HemisphereLight(
      MYLIFE_WORLD_LIGHT_PRESET.hemiSkyColor,
      MYLIFE_WORLD_LIGHT_PRESET.hemiGroundColor,
      MYLIFE_WORLD_LIGHT_PRESET.hemiIntensity,
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(
      MYLIFE_WORLD_LIGHT_PRESET.keyColor,
      MYLIFE_WORLD_LIGHT_PRESET.keyIntensity,
    );
    keyLight.position.set(28, 42, 24);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -40;
    keyLight.shadow.camera.right = 40;
    keyLight.shadow.camera.top = 40;
    keyLight.shadow.camera.bottom = -40;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(
      MYLIFE_WORLD_LIGHT_PRESET.rimColor,
      MYLIFE_WORLD_LIGHT_PRESET.rimIntensity,
    );
    rimLight.position.set(-22, 18, -28);
    scene.add(rimLight);

    // Build Mahigo Internationals World & Functional 3D Interiors
    const world = buildMahigoWorld(renderer);
    scene.add(world.plazaGroup);
    scene.add(world.interiorGroup);
    const applyDayCycle = (phase: DayCyclePhase, activeZone: WorldZone) => {
      const profile = DAY_CYCLE_PROFILES[phase];
      skyDome.material.uniforms.uTopColor.value.set(profile.topColor);
      skyDome.material.uniforms.uMidColor.value.set(profile.midColor);
      skyDome.material.uniforms.uHorizonColor.value.set(profile.horizonColor);
      skyDome.material.uniforms.uSunDir.value
        .set(profile.sunDir[0], profile.sunDir[1], profile.sunDir[2])
        .normalize();
      skyDome.material.uniforms.uNightFactor.value = profile.nightFactor;

      keyLight.color.set(profile.sunColor);
      keyLight.intensity = activeZone === 'plaza' ? profile.sunIntensity : 1.05;
      keyLight.position.set(
        profile.sunDir[0] * 48,
        Math.max(14, profile.sunDir[1] * 48),
        profile.sunDir[2] * 48,
      );

      hemiLight.color.set(activeZone === 'plaza' ? profile.hemiSky : '#e2e8f0');
      hemiLight.groundColor.set(activeZone === 'plaza' ? profile.hemiGround : '#475569');
      hemiLight.intensity = activeZone === 'plaza' ? profile.hemiIntensity : 0.85;

      world.setWorldDayPhase(phase);

      if (activeZone === 'plaza') {
        scene.fog = new THREE.Fog(profile.fogColor, 45, 145);
        scene.background = new THREE.Color(profile.fogColor);
      } else {
        scene.fog = null;
        scene.background = new THREE.Color('#1e293b');
      }
    };

    applyCountryRef.current = (country: string) => {
      world.setWorldCountry(country);
    };
    world.setWorldCountry(propsRef.current.avatar.country);

    applyDayCycleRef.current = applyDayCycle;
    sceneZoneSetterRef.current = (z: WorldZone) => {
      world.setInteriorZone(z);
      skyDome.mesh.visible = z === 'plaza';
      applyDayCycle(propsRef.current.dayCycle.phase, z);
    };
    applyDayCycle(propsRef.current.dayCycle.phase, propsRef.current.zone);

    // Build Local Player Articulated 3D Rig + Neck-Mounted Real Mii Head
    const initialAvatar = propsRef.current.avatar;
    const localRig = createCharacterRig({
      shirtColor: initialAvatar.shirtColor,
      pantsColor: initialAvatar.pantsColor,
      accessoryId: initialAvatar.accessoryId,
    });
    localRigRef.current = localRig;
    const initSpawn = getSpawnForZone(propsRef.current.zone);
    localRig.root.position.set(initSpawn.x, initSpawn.y, initSpawn.z);
    scene.add(localRig.root);

    avatarKeyRef.current = `${initialAvatar.miiStoreData}|mylife|${initialAvatar.texResolution}`;
    void localRig
      .setHeadFromOptions({
        storeData: initialAvatar.miiStoreData,
        shaderType: 'mylife',
        texResolution: initialAvatar.texResolution,
      })
      .then((src) => propsRef.current.onMiiSourceResolved(src));

    localRig.setCarriedItem(initialAvatar.carriedItemId ?? 'bubble_tea');

    // Minecraft-style 1st-person viewmodel arm + carried 3D item
    const fpsArm = createFirstPersonArm(initialAvatar.shirtColor);
    fpsArm.setCarriedItem(initialAvatar.carriedItemId ?? 'bubble_tea');
    fpsArmRef.current = fpsArm;
    camera.add(fpsArm.group);
    fpsArm.group.visible = false;

    // Dropped 3D items group rendered on plaza/interior floor
    const droppedGroup = new THREE.Group();
    scene.add(droppedGroup);
    const droppedMeshes = new Map<string, THREE.Group>();

    // Remote Multiplayer Player Rigs
    const remoteRigs = new Map<
      string,
      { rig: CharacterRig; storeData: string; x: number; y: number; z: number; yaw: number }
    >();

    // Mutable simulation state (decoupled from React 60Hz)
    const sim = {
      x: initSpawn.x,
      y: initSpawn.y,
      z: initSpawn.z,
      vy: 0,
      yaw: initSpawn.yaw,
      pitch: 0.08,
      isGrounded: true,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      footstepTimer: 0,
      squashY: 1,
      sneakCameraOffset: 0,
      sitting: false,
      playgroundRide: null as { activity: PlaygroundActivityId; timer: number } | null,
      vehicleRide: null as { id: string; name: string } | null,
      lastVehicleYaw: null as number | null,
      activeEmote: null as 'love' | 'wink' | 'money' | 'cheeky' | null,
      emoteTimer: 0,
      activeAction: 'none' as PlayerActionType,
      actionTimer: 0,
      itemActionTimer: 0,
      bumpCooldown: 0,
      armSwingTimer: 0,
      blinkTimer: 3.4,
      isBlinking: false,
      lastExpression: -1,
      lastInteractKey: '',
      lastHudSync: 0,
      lastMapSync: 0,
      lastNetSync: 0,
      draggingLook: false,
      lookPointerId: null as number | null,
      lastPointerX: 0,
      lastPointerY: 0,
    };

    const keys = new Set<string>();
    let jumpQueued = false;

    const triggerAction = (action: PlayerActionType, duration = 1.6) => {
      sim.activeAction = action;
      sim.actionTimer = duration;
    };

    const getLiveNpcPositions = () =>
      world.npcs.map((n) =>
        n.insideApartment ? { id: n.id, x: 9999, z: 9999 } : { id: n.id, x: n.x, z: n.z },
      );

    const dismountPlayground = (keepJump = false) => {
      const ride = sim.playgroundRide;
      if (!ride) return;
      sim.playgroundRide = null;
      sim.sitting = false;
      sim.y = 0;
      sim.vy = 0;
      sim.isGrounded = true;
      if (ride.activity === 'swing') {
        sim.x = PLAYGROUND_CENTER.x + 3.2;
        sim.z = PLAYGROUND_CENTER.z + 1.5;
        localRig.torso.rotation.x = 0;
      } else if (ride.activity === 'seesaw') {
        sim.x = PLAYGROUND_CENTER.x - 2.15;
        sim.z = PLAYGROUND_CENTER.z - 4.1;
      } else if (ride.activity === 'merry_go_round') {
        sim.x = PLAYGROUND_CENTER.x - 6;
        sim.z = PLAYGROUND_CENTER.z - 0.9;
      } else if (ride.activity === 'slide') {
        sim.x = PLAYGROUND_CENTER.x + 4.5;
        sim.z = PLAYGROUND_CENTER.z + 2.3;
      }
      localRig.torso.rotation.x = 0;
      localRig.neckSocket.rotation.y = computeAngleDelta(localRig.neckSocket.rotation.y, 0);
      if (!keepJump) {
        localRig.root.position.set(sim.x, sim.y, sim.z);
      }
    };

    const dismountVehicle = (keepJump = false) => {
      const ride = sim.vehicleRide;
      if (!ride) return;
      const tf = world.getVehicleTransform(ride.id);
      sim.vehicleRide = null;
      sim.lastVehicleYaw = null;
      sim.sitting = false;
      sim.y = 0;
      sim.vy = 0;
      sim.isGrounded = true;
      if (tf) {
        const sideX = Math.cos(tf.yaw);
        const sideZ = -Math.sin(tf.yaw);
        const baseX = tf.vehicleX ?? tf.x;
        const baseZ = tf.vehicleZ ?? tf.z;
        const resolved = resolveMovement(baseX + sideX * 2.5, baseZ + sideZ * 2.5, 0, 0, 'plaza', 0.55);
        sim.x = resolved.x;
        sim.z = resolved.z;
      } else {
        const resolved = resolveMovement(sim.x, sim.z, 0, 0, 'plaza', 0.55);
        sim.x = resolved.x;
        sim.z = resolved.z;
      }
      if (!keepJump) {
        localRig.root.position.set(sim.x, sim.y, sim.z);
      }
    };

    const warpToPlazaPoint = (x: number, z: number, yaw = 0) => {
      dismountPlayground();
      dismountVehicle();
      liveZoneRef.current = 'plaza';
      sim.x = x;
      sim.y = 0;
      sim.z = z;
      sim.vy = 0;
      sim.yaw = yaw;
      sim.sitting = false;
      sim.isGrounded = true;
      localRig.root.position.set(sim.x, sim.y, sim.z);
      sceneZoneSetterRef.current?.('plaza');
      const sinY = Math.sin(sim.yaw);
      const cosY = Math.cos(sim.yaw);
      camera.position.set(sim.x + sinY * 5.0, sim.y + 2.35, sim.z + cosY * 5.0);
      _currentLook.set(sim.x - sinY * 1.5, sim.y + 1.45, sim.z - cosY * 1.5);
      camera.lookAt(_currentLook);
      propsRef.current.onZoneChange('plaza');
      if (propsRef.current.screenState === 'playing') {
        switchAudio.setTrack(getSyncedTrackForPhase(propsRef.current.dayCycle.phase, 'plaza'), {
          immediate: true,
        });
      }
      switchAudio.playInteractChime();
    };

    const enterZone = (nextZone: WorldZone) => {
      if (nextZone !== 'plaza' && isBuildingClosedForSleep(nextZone, propsRef.current.dayCycle.phase)) {
        const lockedBld = BUILDINGS.find((b) => b.zone === nextZone || b.id === nextZone);
        switchAudio.playDoorLocked();
        if (lockedBld) propsRef.current.onBuildingLocked(lockedBld);
        return;
      }
      dismountPlayground();
      dismountVehicle();
      const prevZone = liveZoneRef.current;
      const sp = getSpawnForZone(nextZone, prevZone);
      liveZoneRef.current = nextZone;
      sim.x = sp.x;
      sim.y = sp.y;
      sim.z = sp.z;
      sim.vy = 0;
      sim.yaw = sp.yaw;
      sim.sitting = false;
      sim.isGrounded = true;
      triggerAction('door', 1.2);
      localRig.root.position.set(sim.x, sim.y, sim.z);
      sceneZoneSetterRef.current?.(nextZone);
      const dist = nextZone === 'plaza' ? 5.0 : 3.2;
      const sinY = Math.sin(sim.yaw);
      const cosY = Math.cos(sim.yaw);
      camera.position.set(sim.x + sinY * dist, sim.y + 2.35, sim.z + cosY * dist);
      _currentLook.set(sim.x - sinY * 1.5, sim.y + 1.45, sim.z - cosY * 1.5);
      camera.lookAt(_currentLook);
      const immediateTarget = findNearestInteractable(
        sim.x,
        sim.z,
        liveZoneRef.current,
        getLiveNpcPositions(),
        propsRef.current.dayCycle.phase,
        propsRef.current.droppedItems,
        world.getVehicles(),
      );
      sim.lastInteractKey = immediateTarget ? `${immediateTarget.type}:${immediateTarget.label}` : '';
      propsRef.current.onInteractTargetChange(immediateTarget);
      switchAudio.playDoorTransition();
      if (propsRef.current.screenState === 'playing') {
        switchAudio.setTrack(getSyncedTrackForPhase(propsRef.current.dayCycle.phase, nextZone), {
          immediate: true,
        });
      }
      propsRef.current.onZoneChange(nextZone);
    };

    const triggerInteract = () => {
      if (propsRef.current.screenState !== 'playing') return;
      sim.armSwingTimer = 0.22;

      if (sim.vehicleRide) {
        switchAudio.playUiClick();
        dismountVehicle();
        sim.lastInteractKey = '';
        return;
      }

      if (sim.playgroundRide && sim.playgroundRide.activity !== 'slide') {
        switchAudio.playUiClick();
        dismountPlayground();
        sim.lastInteractKey = '';
        return;
      }

      const target = findNearestInteractable(
        sim.x,
        sim.z,
        liveZoneRef.current,
        getLiveNpcPositions(),
        propsRef.current.dayCycle.phase,
        propsRef.current.droppedItems,
        world.getVehicles(),
      );
      if (!target) return;

      if (target.type === 'pickup_item') {
        triggerAction('pickup', 1.4);
        switchAudio.playCoinPickup();
        propsRef.current.onPickupItem(target.dropped);
      } else if (target.type === 'play_playground') {
        if (target.activity === 'sandbox') {
          triggerAction('play', 1.6);
          switchAudio.playSparkle();
          propsRef.current.onPlayPlayground('sandbox');
        } else if (target.activity === 'slide') {
          sim.playgroundRide = { activity: 'slide', timer: 0 };
          sim.sitting = true;
          triggerAction('play', 1.3);
          switchAudio.playJump();
          propsRef.current.onPlayPlayground('slide');
        } else {
          sim.playgroundRide = { activity: target.activity, timer: 0 };
          sim.sitting = target.activity !== 'merry_go_round';
          if (target.activity === 'swing') {
            sim.yaw = SWING_SEAT_CAMERA_YAW;
            sim.pitch = 0;
          }
          triggerAction('play', 2.2);
          switchAudio.playLaugh();
          propsRef.current.onPlayPlayground(target.activity);
        }
      } else if (target.type === 'enter_building') {
        enterZone(target.building.zone);
      } else if (target.type === 'building_closed') {
        switchAudio.playDoorLocked();
        triggerAction('bump', 0.8);
        propsRef.current.onBuildingLocked(target.building);
      } else if (target.type === 'exit_building') {
        enterZone('plaza');
      } else if (target.type === 'talk_npc') {
        triggerAction('talk', 2.4);
        switchAudio.playInteractChime();
        if (document.pointerLockElement === renderer.domElement) {
          document.exitPointerLock?.();
        }
        propsRef.current.onTalkNpc(target.npc.id);
      } else if (target.type === 'toggle_lamp') {
        triggerAction('lamp', 1.5);
        switchAudio.playUiClick();
        world.toggleRoomLamp();
      } else if (target.type === 'sit_sofa') {
        switchAudio.playUiClick();
        sim.sitting = !sim.sitting;
        if (sim.sitting) {
          sim.x = -2.5;
          sim.z = -3.4;
          sim.y = 0;
          sim.yaw = Math.PI;
          triggerAction('sit', 1.0);
        }
      } else if (target.type === 'bed_sit') {
        switchAudio.playUiClick();
        sim.sitting = !sim.sitting;
        if (sim.sitting) {
          sim.x = 4.1;
          sim.y = 0.35;
          sim.z = -2.6;
          sim.yaw = 0;
          triggerAction('sit', 1.2);
        } else {
          sim.y = 0;
        }
      } else if (target.type === 'bed_sleep') {
        switchAudio.playDoorTransition();
        sim.sitting = true;
        sim.x = 4.1;
        sim.y = 0.35;
        sim.z = -3.8;
        sim.yaw = 0;
        triggerAction('sleep', 2.4);
        propsRef.current.onSleepInBed();
        window.setTimeout(() => {
          sim.sitting = false;
          sim.x = 2.6;
          sim.y = 0;
          sim.z = -2.2;
        }, 1200);
      } else if (target.type === 'travel_portal') {
        triggerAction('travel', 2.0);
        switchAudio.playInteractChime();
        if (document.pointerLockElement === renderer.domElement) {
          document.exitPointerLock?.();
        }
        propsRef.current.onOpenTravel();
      } else if (target.type === 'ride_vehicle') {
        if (sim.vehicleRide) {
          switchAudio.playUiClick();
          dismountVehicle(false);
        } else {
          switchAudio.playInteractChime();
          sim.vehicleRide = { id: target.vehicleId, name: target.vehicleName };
          sim.sitting = true;
          sim.isGrounded = true;
          triggerAction('sit', 1.4);
          const tf = world.getVehicleTransform(target.vehicleId);
          if (tf) {
            sim.x = tf.x;
            sim.y = tf.y;
            sim.z = tf.z;
            sim.yaw = tf.yaw + Math.PI;
            sim.pitch = 0.08;
            sim.lastVehicleYaw = tf.yaw;
          }
        }
      } else if (target.type === 'sit_seat') {
        switchAudio.playUiClick();
        sim.sitting = !sim.sitting;
        if (sim.sitting) {
          sim.x = target.seatX;
          sim.y = target.seatY;
          sim.z = target.seatZ;
          sim.yaw = target.seatYaw;
          triggerAction('sit', 1.2);
        } else {
          sim.y = 0;
        }
      } else if (target.type === 'use_vending') {
        switchAudio.playInteractChime();
        if (document.pointerLockElement === renderer.domElement) {
          document.exitPointerLock?.();
        }
        propsRef.current.onOpenVending(target.machineLabel);
      } else if (target.type === 'watch_cinema') {
        switchAudio.playInteractChime();
        if (document.pointerLockElement === renderer.domElement) {
          document.exitPointerLock?.();
        }
        propsRef.current.onOpenCinema();
      } else if (target.type === 'watch_mylife_tv' || target.type === 'watch_billboard') {
        switchAudio.playInteractChime();
        if (document.pointerLockElement === renderer.domElement) {
          document.exitPointerLock?.();
        }
        propsRef.current.onOpenMyLifeTv();
      } else if (target.type === 'open_photo_booth') {
        switchAudio.playInteractChime();
        if (document.pointerLockElement === renderer.domElement) {
          document.exitPointerLock?.();
        }
        propsRef.current.onOpenPhotoBooth();
      }
    };

    const triggerJump = () => {
      if (propsRef.current.screenState !== 'playing') return;
      jumpQueued = true;
      sim.jumpBufferTimer = 0.12;
      sim.sitting = false;
    };

    const triggerEmote = (emote: 'love' | 'wink' | 'money' | 'cheeky') => {
      sim.activeEmote = emote;
      sim.emoteTimer = 2.4;
      sim.armSwingTimer = 0.22;
      if (emote === 'love') switchAudio.playSparkle();
      else if (emote === 'cheeky' || emote === 'money') switchAudio.playLaugh();
      else switchAudio.playInteractChime();
    };

    const triggerUseItem = (
      itemId: CarriedItemId,
      sfxKind: 'sip' | 'eat' | 'shutter' | 'strum' | 'bounce' | 'toggle',
      actionType: PlayerActionType,
    ) => {
      sim.itemActionTimer = 0.65;
      sim.armSwingTimer = 0.22;
      triggerAction(actionType, 2.2);
      localRig.triggerItemFx(itemId);
      fpsArm.triggerItemFx(itemId);
      switchAudio.playItemAction(sfxKind);
    };

    propsRef.current.worldHandleRef.current = {
      enterZone,
      warpToPlazaPoint,
      triggerInteract,
      triggerJump,
      triggerEmote,
      triggerUseItem,
      triggerAction,
      getDropPosition: () => ({
        x: Number((sim.x - Math.sin(sim.yaw) * 1.15).toFixed(2)),
        y: 0.22,
        z: Number((sim.z - Math.cos(sim.yaw) * 1.15).toFixed(2)),
        zone: liveZoneRef.current,
      }),
      loadLocalFflResource: async (buffer: ArrayBuffer) => {
        const ok = await localFflRuntime.initWithResourceBuffer(buffer, renderer);
        if (ok) {
          const av = propsRef.current.avatar;
          const src = await localRig.setHeadFromOptions({
            storeData: av.miiStoreData,
            shaderType: 'mylife',
            texResolution: av.texResolution,
          });
          propsRef.current.onMiiSourceResolved(src);
        }
        return ok;
      },
      requestPointerLock: () => {
        try {
          renderer.domElement.requestPointerLock?.();
        } catch {
          // ignore pointer lock denial
        }
      },
      getPlayerPosition: () => ({ x: sim.x, y: sim.y, z: sim.z, yaw: sim.yaw }),
      sitInCinemaSeat: () => {
        if (liveZoneRef.current !== 'cinema') return;
        sim.sitting = true;
        sim.x = 1.2;
        sim.y = 0.36;
        sim.z = -0.5;
        sim.yaw = 0;
        sim.pitch = 0.08;
        localRig.root.position.set(sim.x, sim.y, sim.z);
        localRig.root.rotation.y = sim.yaw;
      },
      standUpFromCinemaSeat: () => {
        if (liveZoneRef.current !== 'cinema') return;
        sim.sitting = false;
        sim.x = 0;
        sim.y = 0;
        sim.z = 1.2;
        sim.yaw = 0;
        sim.pitch = 0;
        localRig.root.position.set(sim.x, sim.y, sim.z);
        localRig.root.rotation.y = sim.yaw;
      },
    };

    // Input Listeners (Window keyboard + Canvas pointer lock / mouse look)
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (propsRef.current.screenState !== 'playing') return;

      if (!switchAudio.isRunning()) {
        switchAudio.unlock();
      }

      const code = e.code;
      if (
        code === 'ShiftLeft' ||
        code === 'ShiftRight' ||
        code === 'ControlLeft' ||
        code === 'ControlRight' ||
        code === 'KeyW' ||
        code === 'KeyA' ||
        code === 'KeyS' ||
        code === 'KeyD'
      ) {
        switchAudio.keepAlive();
      }
      keys.add(code);

      if (code === 'Space' && !e.repeat) {
        e.preventDefault();
        triggerJump();
      } else if (code === 'KeyE' && !e.repeat) {
        e.preventDefault();
        triggerInteract();
      } else if (code === 'KeyV' && !e.repeat) {
        e.preventDefault();
        switchAudio.playUiClick();
        propsRef.current.onTogglePov();
      } else if (code === 'KeyF' && !e.repeat) {
        triggerEmote('love');
      } else if (code === 'KeyG' && !e.repeat) {
        triggerEmote('wink');
      } else if (code === 'KeyQ' && !e.repeat) {
        e.preventDefault();
        propsRef.current.onUseCarriedItem();
      } else if (code === 'KeyR' && !e.repeat) {
        e.preventDefault();
        propsRef.current.onCycleCarriedItem();
      } else if (code === 'KeyX' && !e.repeat) {
        e.preventDefault();
        const near = findNearestInteractable(
          sim.x,
          sim.z,
          liveZoneRef.current,
          getLiveNpcPositions(),
          propsRef.current.dayCycle.phase,
          propsRef.current.droppedItems,
          world.getVehicles(),
        );
        if (near?.type === 'pickup_item') {
          triggerAction('pickup', 1.4);
          switchAudio.playCoinPickup();
          propsRef.current.onPickupItem(near.dropped);
        } else {
          triggerAction('drop', 1.1);
          propsRef.current.onDropCarriedItem();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.code);
      if (e.code === 'Space' && sim.vy > 0) {
        sim.vy *= 0.45; // Variable jump height
      }
    };

    const releaseLookDrag = (pointerId?: number) => {
      if (pointerId !== undefined && sim.lookPointerId !== null && sim.lookPointerId !== pointerId) {
        return;
      }
      if (sim.lookPointerId !== null) {
        try {
          renderer.domElement.releasePointerCapture?.(sim.lookPointerId);
        } catch {
          // ignore if capture already released
        }
      }
      sim.draggingLook = false;
      sim.lookPointerId = null;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (propsRef.current.screenState !== 'playing') return;
      switchAudio.unlock();
      if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
      if (sim.draggingLook && sim.lookPointerId !== null && sim.lookPointerId !== e.pointerId) {
        return;
      }
      sim.draggingLook = true;
      sim.lookPointerId = e.pointerId;
      sim.lastPointerX = e.clientX;
      sim.lastPointerY = e.clientY;
      try {
        renderer.domElement.setPointerCapture?.(e.pointerId);
      } catch {
        // ignore if pointer capture is unsupported in emulated browser
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (propsRef.current.screenState !== 'playing') return;
      const freeVerticalLook = Boolean(sim.vehicleRide || sim.playgroundRide?.activity === 'swing');
      if (document.pointerLockElement === renderer.domElement) {
        const clamped = clampCameraLookDelta(e.movementX, e.movementY, 48);
        sim.yaw -= clamped.dx * 0.0026;
        const nextPitch = sim.pitch - clamped.dy * 0.0022;
        sim.pitch = freeVerticalLook
          ? clampVehicleLookPitch(nextPitch)
          : THREE.MathUtils.clamp(nextPitch, -0.65, 0.72);
      } else if (sim.draggingLook && (sim.lookPointerId === null || e.pointerId === sim.lookPointerId)) {
        // Guard against missed pointerup events in VNC / Browserling / Browser.lol
        if (e.pointerType === 'mouse' && e.buttons === 0) {
          releaseLookDrag(e.pointerId);
          return;
        }
        const rawDx = e.clientX - sim.lastPointerX;
        const rawDy = e.clientY - sim.lastPointerY;
        sim.lastPointerX = e.clientX;
        sim.lastPointerY = e.clientY;
        const clamped = clampCameraLookDelta(rawDx, rawDy, 72);
        sim.yaw -= clamped.dx * 0.0055;
        const nextPitch = sim.pitch - clamped.dy * 0.0045;
        sim.pitch = freeVerticalLook
          ? clampVehicleLookPitch(nextPitch)
          : THREE.MathUtils.clamp(nextPitch, -0.65, 0.72);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      releaseLookDrag(e.pointerId);
    };

    const onPointerCancel = () => {
      releaseLookDrag();
    };

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const onDocumentMouseLeave = () => {
      releaseLookDrag();
    };

    const onPointerLockChange = () => {
      propsRef.current.onPointerLockChange(document.pointerLockElement === renderer.domElement);
    };

    const onBlur = () => {
      keys.clear();
      releaseLookDrag();
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        keys.clear();
        releaseLookDrag();
      }
    };

    const onFocus = () => {
      if (propsRef.current.screenState === 'playing') {
        switchAudio.keepAlive();
      }
    };

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    window.addEventListener('resize', onResize);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    document.addEventListener('mouseleave', onDocumentMouseLeave);
    document.addEventListener('visibilitychange', onVisibilityChange);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);

    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const clock = new THREE.Clock();
    let frameId = 0;
    let destroyed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (destroyed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 24);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function syncRemotePlayers(dt: number, elapsed: number) {
      const currentZone = liveZoneRef.current;
      const list = propsRef.current.remotePlayers;
      const activeIds = new Set<string>();

      for (const rp of list) {
        activeIds.add(rp.id);
        let entry = remoteRigs.get(rp.id);
        if (!entry) {
          const rig = createCharacterRig({
            shirtColor: rp.shirtColor || '#0ea5e9',
            pantsColor: rp.pantsColor || '#1e293b',
            accessoryId: rp.accessoryId || 'none',
          });
          rig.setNametag(rp.miiName || rp.displayName, rp.country);
          void rig.setHeadFromOptions({
            storeData: rp.miiStoreData,
            shaderType: 'mylife',
            texResolution: 256,
          });
          scene.add(rig.root);
          entry = { rig, storeData: rp.miiStoreData, x: rp.x, y: rp.y, z: rp.z, yaw: rp.yaw };
          remoteRigs.set(rp.id, entry);
        } else if (entry.storeData !== rp.miiStoreData) {
          entry.storeData = rp.miiStoreData;
          entry.rig.setNametag(rp.miiName || rp.displayName, rp.country);
          void entry.rig.setHeadFromOptions({
            storeData: rp.miiStoreData,
            shaderType: 'mylife',
            texResolution: 256,
          });
        }

        const tooCloseInFps =
          propsRef.current.pov === '1st' && Math.hypot(entry.x - sim.x, entry.z - sim.z) < 0.75;
        entry.rig.root.visible = rp.zone === currentZone && !tooCloseInFps;
        entry.x = THREE.MathUtils.damp(entry.x, rp.x, 12, dt);
        entry.y = THREE.MathUtils.damp(entry.y, rp.y, 12, dt);
        entry.z = THREE.MathUtils.damp(entry.z, rp.z, 12, dt);
        entry.yaw = rp.yaw;
        entry.rig.root.position.set(entry.x, entry.y, entry.z);
        entry.rig.root.rotation.y = entry.yaw;
        entry.rig.updateAppearance({
          shirtColor: rp.shirtColor || '#0ea5e9',
          pantsColor: rp.pantsColor || '#1e293b',
          accessoryId: rp.accessoryId || 'none',
          outfitStyle: rp.outfitStyle,
        });
        entry.rig.setCarriedItem(rp.carriedItemId || 'none');
        entry.rig.setExpression(rp.expression || 0);
        entry.rig.animate({
          dt,
          elapsed,
          speed: rp.isMoving ? (rp.isSprinting ? 8 : 5) : 0,
          isJumping: rp.isJumping,
          isSneaking: Boolean(rp.isSneaking),
          squashY: 1,
        });
      }

      for (const [id, entry] of remoteRigs.entries()) {
        if (!activeIds.has(id)) {
          scene.remove(entry.rig.root);
          entry.rig.dispose();
          remoteRigs.delete(id);
        }
      }
    }

    function tick() {
      if (destroyed) return;
      const rawDt = clock.getDelta();
      const dt = Math.min(rawDt, 0.05);
      const elapsed = clock.elapsedTime;

      const { screenState, pov, manualExpression } = propsRef.current;
      const zone = liveZoneRef.current;

      // Animate world ambient elements (Toon sky, flags, fountain water, globe, live billboards, TV, fireflies, coins)
      skyDome.material.uniforms.uTime.value = elapsed;
      const currentNightFactor = Number(skyDome.material.uniforms.uNightFactor.value ?? 0);
      world.waterMaterial.uniforms.uTime.value = elapsed;
      world.globeGroup.rotation.y = elapsed * 0.45;
      world.animateWorld(elapsed, dt, currentNightFactor);

      for (const npc of world.npcs) {
        npc.rig.root.visible = zone === 'plaza' && !npc.insideApartment;
        npc.rig.animate({ dt, elapsed, speed: npc.speed, isJumping: false, squashY: 1 });
      }

      for (const c of world.coins) {
        const available = elapsed > c.collectedUntil;
        c.mesh.visible = zone === 'plaza' && available;
        if (c.mesh.visible) {
          c.mesh.rotation.y = elapsed * 2.2;
          c.mesh.position.y = 1.05 + Math.sin(elapsed * 3.1 + c.x) * 0.14;
        }
      }

      // Title screen: smooth World Camera Tour flyover around Mahigo Plaza
      if (screenState === 'title') {
        localRig.root.visible = true;
        fpsArm.group.visible = false;
        localRig.animate({ dt, elapsed, speed: 0, isJumping: false, squashY: 1 });

        const orbitAngle = elapsed * 0.18 + 0.6;
        _camGoal.set(Math.sin(orbitAngle) * 24, 10.5 + Math.sin(elapsed * 0.4) * 1.2, Math.cos(orbitAngle) * 24);
        _lookGoal.set(0, 2.2, -3);
        camera.position.copy(_camGoal);
        camera.lookAt(_lookGoal);

        renderer.render(scene, camera);
        if (isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
        return;
      }

      // Playing / Paused simulation
      let speed = 0;
      let isSprinting = false;
      let isSneaking = false;
      let swingSeatAngle: number | null = null;

      if (screenState === 'playing') {
        const mob = propsRef.current.mobileInputRef.current;
        let forwardInput = 0;
        let strafeInput = 0;
        const onSwing = sim.playgroundRide?.activity === 'swing';

        const freeVerticalLook = Boolean(sim.vehicleRide || onSwing);
        if (Math.abs(mob.deltaYaw) > 0 || Math.abs(mob.deltaPitch) > 0) {
          sim.yaw += mob.deltaYaw;
          const nextPitch = sim.pitch + mob.deltaPitch;
          sim.pitch = freeVerticalLook
            ? clampVehicleLookPitch(nextPitch)
            : THREE.MathUtils.clamp(nextPitch, -0.65, 0.72);
          mob.deltaYaw = 0;
          mob.deltaPitch = 0;
        }
        if (Math.abs(mob.lookTurnX) > 0.01) {
          sim.yaw += mob.lookTurnX * 2.2 * dt;
        }

        if (sim.vehicleRide || onSwing) {
          // Horizontal look view (Yaw): ArrowLeft / ArrowRight, KeyJ / KeyL, (KeyA / KeyD on swing), or mobile joystick X
          if (keys.has('KeyJ') || keys.has('ArrowLeft') || (onSwing && keys.has('KeyA'))) {
            sim.yaw += 2.4 * dt;
          }
          if (keys.has('KeyL') || keys.has('ArrowRight') || (onSwing && keys.has('KeyD'))) {
            sim.yaw -= 2.4 * dt;
          }
          if (Math.abs(mob.moveX) > 0.08) {
            sim.yaw -= mob.moveX * 2.6 * dt;
          }

          // Vertical look view (Pitch): ArrowUp / ArrowDown, KeyI / KeyK, or mobile joystick Y
          if (keys.has('KeyI') || keys.has('ArrowUp')) {
            sim.pitch = clampVehicleLookPitch(sim.pitch + 2.0 * dt);
          }
          if (keys.has('KeyK') || keys.has('ArrowDown')) {
            sim.pitch = clampVehicleLookPitch(sim.pitch - 2.0 * dt);
          }
          if (Math.abs(mob.moveY) > 0.08) {
            sim.pitch = clampVehicleLookPitch(sim.pitch + mob.moveY * 2.2 * dt);
          }
        } else {
          if (keys.has('KeyW') || keys.has('ArrowUp')) forwardInput += 1;
          if (keys.has('KeyS') || keys.has('ArrowDown')) forwardInput -= 1;
          if (keys.has('KeyD') || keys.has('ArrowRight')) strafeInput += 1;
          if (keys.has('KeyA') || keys.has('ArrowLeft')) strafeInput -= 1;

          if (Math.abs(mob.moveX) > 0.05 || Math.abs(mob.moveY) > 0.05) {
            strafeInput += mob.moveX;
            forwardInput -= mob.moveY;
          }

          // Camera turn with J/L and pitch with I/K
          if (keys.has('KeyJ')) sim.yaw += 2.2 * dt;
          if (keys.has('KeyL')) sim.yaw -= 2.2 * dt;
          if (keys.has('KeyI')) sim.pitch = THREE.MathUtils.clamp(sim.pitch + 1.8 * dt, -0.65, 0.72);
          if (keys.has('KeyK')) sim.pitch = THREE.MathUtils.clamp(sim.pitch - 1.8 * dt, -0.65, 0.72);
        }

        const inputLen = Math.hypot(forwardInput, strafeInput);
        if (sim.playgroundRide) {
          const ride = sim.playgroundRide;
          ride.timer += dt;
          const swingDismount = keys.has('KeyW') || keys.has('KeyS') || jumpQueued || sim.jumpBufferTimer > 0;
          const shouldDismount =
            ride.activity === 'swing'
              ? swingDismount
              : ride.activity !== 'slide' && (inputLen > 0.25 || jumpQueued || sim.jumpBufferTimer > 0);
          if (shouldDismount) {
            dismountPlayground(jumpQueued || sim.jumpBufferTimer > 0);
          } else if (ride.activity === 'swing') {
            const seatTf = world.getSwingSeatTransform(0);
            sim.x = seatTf.x;
            sim.y = seatTf.y - 0.42;
            sim.z = seatTf.z;
            sim.sitting = true;
            sim.isGrounded = true;
            swingSeatAngle = seatTf.angle;
          } else if (ride.activity === 'seesaw') {
            const tilt = Math.sin(elapsed * 1.8) * 0.24;
            sim.x = PLAYGROUND_CENTER.x - 2.15;
            sim.y = 0.88 - Math.sin(tilt) * 1.65;
            sim.z = PLAYGROUND_CENTER.z - 2.5;
            sim.yaw = -Math.PI / 2;
            sim.sitting = true;
            sim.isGrounded = true;
          } else if (ride.activity === 'merry_go_round') {
            const rot = elapsed * 1.1;
            sim.x = PLAYGROUND_CENTER.x - 6 + Math.cos(rot) * 1.35;
            sim.z = PLAYGROUND_CENTER.z + 2 + Math.sin(rot) * 1.35;
            sim.y = 0.28;
            sim.yaw = -rot;
            sim.sitting = false;
            sim.isGrounded = true;
          } else if (ride.activity === 'slide') {
            const p = Math.min(1, ride.timer / 1.05);
            sim.x = PLAYGROUND_CENTER.x + 4.5;
            sim.y = 2.35 * (1 - p) + 0.35 * p;
            sim.z = (PLAYGROUND_CENTER.z - 2.3) * (1 - p) + (PLAYGROUND_CENTER.z + 1.6) * p;
            sim.yaw = Math.PI;
            sim.sitting = true;
            sim.isGrounded = true;
            if (p >= 1) {
              dismountPlayground();
              switchAudio.playLandStomp(0.65);
            }
          }
        }

        if (sim.vehicleRide) {
          const walkDismount = keys.has('KeyW') || keys.has('KeyS') || jumpQueued || sim.jumpBufferTimer > 0;
          if (walkDismount) {
            dismountVehicle(jumpQueued || sim.jumpBufferTimer > 0);
          } else {
            const tf = world.getVehicleTransform(sim.vehicleRide.id);
            if (tf) {
              sim.x = tf.x;
              sim.y = tf.y;
              sim.z = tf.z;
              sim.yaw = updateVehicleRideYaw(sim.yaw, tf.yaw, sim.lastVehicleYaw);
              sim.lastVehicleYaw = tf.yaw;
              sim.sitting = true;
              sim.isGrounded = true;
            } else {
              // Vehicles disappear at Night: safely dismount player onto plaza ground
              dismountVehicle(false);
            }
          }
        }

        if (!sim.playgroundRide && !sim.vehicleRide) {
          const dynamicCircles =
            zone === 'plaza'
              ? [
                  ...world.npcs
                    .filter((n) => !n.insideApartment)
                    .map((n) => ({ x: n.x, z: n.z, radius: n.isKid ? 0.38 : 0.48 })),
                  ...world.getDynamicObjectColliders('plaza'),
                ]
              : world.getDynamicObjectColliders(zone);

          const shiftHeld = keys.has('ShiftLeft') || keys.has('ShiftRight');

          if (inputLen > 0.05) {
            if (sim.sitting) {
              sim.sitting = false;
              sim.y = 0;
            }
            const nf = forwardInput / Math.max(1, inputLen);
            const ns = strafeInput / Math.max(1, inputLen);
            isSprinting =
              shiftHeld ||
              keys.has('ControlLeft') ||
              keys.has('ControlRight') ||
              mob.sprint;
            const moveSpeed = isSprinting ? 8.4 : 5.2;
            speed = moveSpeed * Math.min(1, inputLen);

            // In 2nd POV (front-facing), movement still follows character forward relative to camera yaw
            const sinY = Math.sin(sim.yaw);
            const cosY = Math.cos(sim.yaw);
            const vx = (-sinY * nf + cosY * ns) * speed * dt;
            const vz = (-cosY * nf - sinY * ns) * speed * dt;

            const resolved = resolveMovement(sim.x, sim.z, vx, vz, zone, 0.55, dynamicCircles);
            sim.x = resolved.x;
            sim.z = resolved.z;

            if (resolved.collided && isSprinting && sim.bumpCooldown <= 0) {
              sim.bumpCooldown = 1.4;
              sim.squashY = 0.86;
              triggerAction('bump', 1.1);
              switchAudio.playBump();
            }

            // Walk out through the glowing 3D Exit Door inside any Home/Building
            if (zone !== 'plaza' && sim.z > 5.7 && Math.abs(sim.x) < 1.35) {
              enterZone('plaza');
            }

            // Collect Azure Coins
            if (zone === 'plaza') {
              for (const c of world.coins) {
                if (elapsed > c.collectedUntil && Math.hypot(sim.x - c.x, sim.z - c.z) < 1.25) {
                  c.collectedUntil = elapsed + 22;
                  triggerAction('coin', 1.4);
                  switchAudio.playCoinPickup();
                  propsRef.current.onCoinCollected(15);
                }
              }
            }
          } else {
            isSneaking = isShiftSneakingWhenIdle(inputLen, shiftHeld, {
              isSitting: sim.sitting,
              isGrounded: sim.isGrounded,
              isRiding: Boolean(sim.playgroundRide || sim.vehicleRide),
            });
            if (!sim.sitting && dynamicCircles && dynamicCircles.length > 0) {
              // Solid collision pushout across plaza & building interiors even when standing still
              const pushed = resolveMovement(sim.x, sim.z, 0, 0, zone, 0.55, dynamicCircles);
              if (pushed.collided) {
                sim.x = pushed.x;
                sim.z = pushed.z;
              }
            }
          }

          // Jump & Gravity with coyote time + input buffer
          if (sim.isGrounded) {
            sim.coyoteTimer = 0.1;
          } else {
            sim.coyoteTimer = Math.max(0, sim.coyoteTimer - dt);
          }
          sim.jumpBufferTimer = Math.max(0, sim.jumpBufferTimer - dt);

          if ((jumpQueued || sim.jumpBufferTimer > 0) && sim.coyoteTimer > 0) {
            sim.vy = 7.4;
            sim.isGrounded = false;
            sim.coyoteTimer = 0;
            sim.jumpBufferTimer = 0;
            sim.squashY = 1.18;
            switchAudio.playJump();
          }
          jumpQueued = false;

          if (!sim.isGrounded || sim.y > 0) {
            sim.vy -= 21 * dt;
            sim.y += sim.vy * dt;
            if (sim.y <= 0) {
              const impactSpeed = Math.abs(sim.vy);
              sim.y = 0;
              sim.vy = 0;
              sim.isGrounded = true;
              sim.squashY = 0.8;
              switchAudio.playLandStomp(Math.min(1.3, Math.max(0.55, impactSpeed / 9.5)));
            }
          } else if (speed > 0.6) {
            sim.footstepTimer -= dt;
            if (sim.footstepTimer <= 0) {
              switchAudio.playFootstep(isSprinting);
              sim.footstepTimer = isSprinting ? 0.25 : 0.39;
            }
          } else {
            sim.footstepTimer = 0.08;
          }
        }
        jumpQueued = false;

        sim.squashY = THREE.MathUtils.damp(sim.squashY, 1, 12, dt);

        if (sim.armSwingTimer > 0) sim.armSwingTimer = Math.max(0, sim.armSwingTimer - dt);
        if (sim.itemActionTimer > 0) sim.itemActionTimer = Math.max(0, sim.itemActionTimer - dt);
        if (sim.bumpCooldown > 0) sim.bumpCooldown = Math.max(0, sim.bumpCooldown - dt);
        if (sim.actionTimer > 0) {
          sim.actionTimer = Math.max(0, sim.actionTimer - dt);
          if (sim.actionTimer === 0) sim.activeAction = 'none';
        }
        if (sim.emoteTimer > 0) {
          sim.emoteTimer = Math.max(0, sim.emoteTimer - dt);
          if (sim.emoteTimer === 0) sim.activeEmote = null;
        }

        // Auto-Blink Timer (triggers expression 5 for ~150ms every 3-5 seconds)
        sim.blinkTimer -= dt;
        if (sim.blinkTimer <= 0) {
          if (sim.isBlinking) {
            sim.isBlinking = false;
            sim.blinkTimer = 3.0 + Math.random() * 2.0;
          } else {
            sim.isBlinking = true;
            sim.blinkTimer = 0.15;
          }
        }
      }

      // Resolve dynamic Mii facial expression (0-37) synced with player actions
      const activeExp = resolveAutoExpression({
        isMoving: speed > 0.25,
        isSprinting,
        isJumping: !sim.isGrounded && sim.vy > 0.2,
        isFalling: !sim.isGrounded && sim.vy < -1.5,
        isHazard: false,
        isSitting: sim.sitting,
        activeEmote: sim.activeEmote,
        activeAction: sim.activeAction,
        isBlinking: sim.isBlinking,
        manualExpression,
      });

      if (activeExp !== sim.lastExpression) {
        sim.lastExpression = activeExp;
        localRig.setExpression(activeExp);
        propsRef.current.onActiveExpressionChange(activeExp);
      }

      sim.sneakCameraOffset = THREE.MathUtils.damp(
        sim.sneakCameraOffset,
        isSneaking ? -0.44 : 0,
        14,
        dt,
      );

      // Update local rig transform
      const isOnSwing = sim.playgroundRide?.activity === 'swing';
      localRig.root.position.set(sim.x, sim.y, sim.z);
      if (sim.vehicleRide) {
        // When seated inside a vehicle, the body remains seated facing forward in the vehicle
        const tf = world.getVehicleTransform(sim.vehicleRide.id);
        localRig.root.rotation.y = tf ? tf.yaw : (sim.yaw + Math.PI);
      } else if (isOnSwing) {
        // When riding the swing, the body stays seated facing +Z while the head rotates full 360 degrees
        localRig.root.rotation.y = 0;
      } else {
        localRig.root.rotation.y = sim.yaw + Math.PI; // Model faces -Z forward in world
      }

      // Seated head tracking towards camera look direction
      let headYawOffset = 0;
      if (sim.vehicleRide) {
        const tf = world.getVehicleTransform(sim.vehicleRide.id);
        if (tf) {
          headYawOffset = computeVehicleHeadYawOffset(sim.yaw, tf.yaw);
        }
      } else if (isOnSwing) {
        headYawOffset = computeSwingHeadYawOffset(sim.yaw);
      }

      localRig.animate({
        dt,
        elapsed,
        speed,
        isJumping: !sim.isGrounded,
        isSitting: sim.sitting,
        isSneaking,
        itemActionTimer: sim.itemActionTimer,
        headYawOffset,
        headPitch: isOnSwing ? -sim.pitch * 0.85 : -sim.pitch * 0.65,
        allowFullHeadRotation: isOnSwing,
        squashY: sim.squashY,
      });

      if (isOnSwing && swingSeatAngle !== null) {
        localRig.torso.rotation.x = swingSeatAngle;
      }

      // Camera POV Transitions (1st POV cockpit / 2nd POV front selfie / 3rd POV follow orbit)
      const sinY = Math.sin(sim.yaw);
      const cosY = Math.cos(sim.yaw);

      if (pov === '1st') {
        localRig.root.visible = false;
        fpsArm.group.visible = true;
        fpsArm.animate(dt, elapsed, speed, sim.armSwingTimer, sim.itemActionTimer);

        const eyeY =
          sim.y +
          (sim.vehicleRide ? 1.28 : sim.sitting ? 1.15 : 1.56) +
          sim.sneakCameraOffset;
        _camGoal.set(sim.x, eyeY, sim.z);
        _lookGoal.set(
          sim.x - sinY * 10 * Math.cos(sim.pitch),
          eyeY + Math.sin(sim.pitch) * 10,
          sim.z - cosY * 10 * Math.cos(sim.pitch),
        );
        const snapNow = shouldSnapCameraImmediately({
          rawDt,
          isSoftwareGl,
          isFirstPersonOnFoot: !sim.vehicleRide,
          distanceToGoal: camera.position.distanceTo(_camGoal),
        });
        if (snapNow) {
          camera.position.copy(_camGoal);
          _currentLook.copy(_lookGoal);
        } else {
          const posLerpRate = sim.vehicleRide ? 38 : 26;
          camera.position.lerp(_camGoal, 1 - Math.exp(-posLerpRate * dt));
          _currentLook.lerp(_lookGoal, 1 - Math.exp(-posLerpRate * dt));
        }
        camera.lookAt(_currentLook);
      } else if (pov === '2nd') {
        localRig.root.visible = true;
        fpsArm.group.visible = false;

        const dist = zone === 'plaza' ? (sim.vehicleRide ? 3.5 : 3.2) : 2.3;
        _camGoal.set(
          sim.x - sinY * dist,
          sim.y + 1.55 - sim.pitch * 1.4 + sim.sneakCameraOffset * 0.65,
          sim.z - cosY * dist,
        );
        _lookGoal.set(sim.x, sim.y + 1.48 + sim.pitch * 0.7 + sim.sneakCameraOffset * 0.85, sim.z);
        const snapNow = shouldSnapCameraImmediately({
          rawDt,
          isSoftwareGl,
          isFirstPersonOnFoot: false,
          distanceToGoal: camera.position.distanceTo(_camGoal),
        });
        if (snapNow) {
          camera.position.copy(_camGoal);
          _currentLook.copy(_lookGoal);
        } else {
          const posLerpRate = sim.vehicleRide ? 26 : 12;
          camera.position.lerp(_camGoal, 1 - Math.exp(-posLerpRate * dt));
          _currentLook.lerp(_lookGoal, 1 - Math.exp(-posLerpRate * dt));
        }
        camera.lookAt(_currentLook);
      } else {
        // 3rd POV Follow / Orbit Camera
        localRig.root.visible = true;
        fpsArm.group.visible = false;

        const dist = zone === 'plaza' ? (sim.vehicleRide ? 5.4 : 5.0) : 3.2;
        const desiredX = sim.x + sinY * dist;
        const desiredZ = sim.z + cosY * dist;
        // Clamp camera inside room bounds or generous expanded town bounds
        const maxRoom = zone === 'plaza' ? 95 : 6.2;
        _camGoal.set(
          THREE.MathUtils.clamp(desiredX, -maxRoom, maxRoom),
          sim.y + 2.35 - sim.pitch * 2.2 + sim.sneakCameraOffset * 0.5,
          THREE.MathUtils.clamp(desiredZ, -maxRoom, maxRoom),
        );
        _lookGoal.set(
          sim.x - sinY * 1.5,
          sim.y + 1.45 + sim.pitch * 1.5 + sim.sneakCameraOffset * 0.75,
          sim.z - cosY * 1.5,
        );
        const snapNow = shouldSnapCameraImmediately({
          rawDt,
          isSoftwareGl,
          isFirstPersonOnFoot: false,
          distanceToGoal: camera.position.distanceTo(_camGoal),
        });
        if (snapNow) {
          camera.position.copy(_camGoal);
          _currentLook.copy(_lookGoal);
        } else {
          const posLerpRate = sim.vehicleRide ? 24 : 12;
          camera.position.lerp(_camGoal, 1 - Math.exp(-posLerpRate * dt));
          _currentLook.lerp(_lookGoal, 1 - Math.exp(-posLerpRate * dt));
        }
        camera.lookAt(_currentLook);
      }

      // Sync dropped 3D items in current zone with gentle hover bob
      const currentDrops = propsRef.current.droppedItems;
      const activeDropIds = new Set<string>();
      for (const drop of currentDrops) {
        activeDropIds.add(drop.id);
        let meshGrp = droppedMeshes.get(drop.id);
        if (!meshGrp) {
          meshGrp = new THREE.Group();
          const built = buildCarriedItemMesh(drop.itemId);
          built.group.scale.setScalar(1.25);
          const shadowRing = new THREE.Mesh(
            new THREE.CircleGeometry(0.32, 16),
            new THREE.MeshBasicMaterial({
              color: 0x0ea5e9,
              transparent: true,
              opacity: 0.42,
              depthWrite: false,
            }),
          );
          shadowRing.rotation.x = -Math.PI / 2;
          shadowRing.position.y = -0.19;
          meshGrp.add(built.group, shadowRing);
          droppedGroup.add(meshGrp);
          droppedMeshes.set(drop.id, meshGrp);
        }
        meshGrp.visible = drop.zone === zone;
        meshGrp.position.set(drop.x, drop.y + Math.sin(elapsed * 2.8 + drop.x) * 0.06, drop.z);
        meshGrp.rotation.y = elapsed * 1.1;
      }
      for (const [id, meshGrp] of droppedMeshes.entries()) {
        if (!activeDropIds.has(id)) {
          droppedGroup.remove(meshGrp);
          disposeObject3D(meshGrp);
          droppedMeshes.delete(id);
        }
      }

      // Sync remote players smoothly
      syncRemotePlayers(dt, elapsed);

      // Throttled live map snapshot (~10Hz) for Draggable World Map overlay
      if (propsRef.current.liveMapRef && elapsed - sim.lastMapSync > 0.1) {
        sim.lastMapSync = elapsed;
        propsRef.current.liveMapRef.current = {
          x: sim.x,
          z: sim.z,
          yaw: sim.yaw,
          zone,
          npcs: world.npcs
            .filter((n) => !n.insideApartment)
            .map((n) => ({
              id: n.id,
              name: NPCS.find((d) => d.id === n.id)?.name ?? n.id,
              x: n.x,
              z: n.z,
            })),
          vehicles: world.getVehicles(),
        };
      }

      // Throttled HUD interaction check (~10Hz) with live patrolling NPC positions, dropped items & vehicles
      if (elapsed - sim.lastHudSync > 0.1) {
        sim.lastHudSync = elapsed;
        let nearest: InteractTarget | null = null;
        if (sim.vehicleRide) {
          nearest = {
            type: 'ride_vehicle',
            vehicleId: sim.vehicleRide.id,
            vehicleName: sim.vehicleRide.name,
            label: `Hop Off ${sim.vehicleRide.name}`,
          };
        } else if (sim.playgroundRide) {
          const def = PLAYGROUND_ACTIVITIES.find((a) => a.id === sim.playgroundRide!.activity);
          nearest = {
            type: 'play_playground',
            activity: sim.playgroundRide.activity,
            label: def ? def.stopLabel : 'Hop Off Ride',
            x: sim.x,
            z: sim.z,
          };
        } else {
          nearest = findNearestInteractable(
            sim.x,
            sim.z,
            zone,
            getLiveNpcPositions(),
            propsRef.current.dayCycle.phase,
            propsRef.current.droppedItems,
            world.getVehicles(),
          );
        }
        const nextKey = nearest ? `${nearest.type}:${nearest.label}` : '';
        if (nextKey !== sim.lastInteractKey) {
          sim.lastInteractKey = nextKey;
          propsRef.current.onInteractTargetChange(nearest);
        }
      }

      // Throttled multiplayer state broadcast (~12Hz)
      if (elapsed - sim.lastNetSync > 0.085) {
        sim.lastNetSync = elapsed;
        propsRef.current.onStateBroadcast({
          x: Number(sim.x.toFixed(2)),
          y: Number(sim.y.toFixed(2)),
          z: Number(sim.z.toFixed(2)),
          yaw: Number(sim.yaw.toFixed(3)),
          expression: activeExp,
          zone,
          isMoving: speed > 0.25,
          isSprinting,
          isJumping: !sim.isGrounded,
          isSneaking,
        });
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    tick();

    return () => {
      destroyed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      document.removeEventListener('mouseleave', onDocumentMouseLeave);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);

      for (const entry of remoteRigs.values()) {
        entry.rig.dispose();
      }
      remoteRigs.clear();
      for (const meshGrp of droppedMeshes.values()) {
        disposeObject3D(meshGrp);
      }
      droppedMeshes.clear();
      localRig.dispose();
      fpsArm.dispose();
      world.dispose();
      skyDome.mesh.geometry.dispose();
      skyDome.material.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      data-testid="world-canvas"
      className="fixed inset-0 w-full h-full overflow-hidden bg-sky-200"
    />
  );
};
