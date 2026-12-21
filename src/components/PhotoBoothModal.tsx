import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Camera, Download, RotateCcw, Sparkles, X } from 'lucide-react';
import type { PlayerAvatarConfig } from '../game/types';
import { MII_EXPRESSIONS } from '../game/expressions';
import {
  PHOTO_BOOTH_BACKDROPS,
  PHOTO_BOOTH_POSES,
  PHOTO_BOOTH_ZOOMS,
  QUICK_PHOTO_EXPRESSIONS,
  buildPhotoFileName,
  computePhotoBoothPose,
  type PhotoBoothPoseId,
  type PhotoBoothZoomId,
} from '../game/photoBooth';
import { createCharacterRig, type CharacterRig } from '../three/characterRig';
import { applyMyLifeWorldShader } from '../three/miiHeadLoader';
import {
  MYLIFE_RENDERER_TONE_EXPOSURE,
  MYLIFE_RENDERER_TONE_MAPPING,
  MYLIFE_WORLD_LIGHT_PRESET,
} from '../three/toonMaterials';
import { switchAudio } from '../audio/switchAudio';

interface PhotoBoothModalProps {
  open: boolean;
  avatar: PlayerAvatarConfig;
  initialExpression?: number;
  onClose: () => void;
}

interface CapturedShot {
  id: string;
  dataUrl: string;
  fileName: string;
  poseLabel: string;
  expressionName: string;
  bgColor: string;
}

export const PhotoBoothModal: React.FC<PhotoBoothModalProps> = ({
  open,
  avatar,
  initialExpression = 1,
  onClose,
}) => {
  const [poseId, setPoseId] = useState<PhotoBoothPoseId>('wave');
  const [expression, setExpression] = useState<number>(initialExpression);
  const [bgColor, setBgColor] = useState<string>('#38bdf8');
  const [zoomId, setZoomId] = useState<PhotoBoothZoomId>('half');
  const [rotationDeg, setRotationDeg] = useState<number>(0);
  const [showStamp, setShowStamp] = useState<boolean>(true);
  const [showAllExpressions, setShowAllExpressions] = useState<boolean>(false);
  const [flashActive, setFlashActive] = useState<boolean>(false);
  const [shots, setShots] = useState<CapturedShot[]>([]);
  const [selectedShotId, setSelectedShotId] = useState<string | null>(null);
  const [headReady, setHeadReady] = useState<boolean>(false);

  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rigRef = useRef<CharacterRig | null>(null);

  const stateRef = useRef({
    poseId,
    expression,
    bgColor,
    zoomId,
    rotationDeg,
  });
  stateRef.current = { poseId, expression, bgColor, zoomId, rotationDeg };

  useEffect(() => {
    if (open) {
      setExpression(initialExpression);
    }
  }, [open, initialExpression]);

  // Mount dedicated Three.js studio preview renderer when modal opens
  useEffect(() => {
    if (!open || !canvasHostRef.current) return;
    const host = canvasHostRef.current;
    const width = 640;
    const height = 640;

    setHeadReady(false);
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: 'default',
    });
    renderer.setSize(width, height, false);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = MYLIFE_RENDERER_TONE_MAPPING;
    renderer.toneMappingExposure = MYLIFE_RENDERER_TONE_EXPOSURE;
    renderer.domElement.className = 'w-full h-full block rounded-2xl';
    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(stateRef.current.bgColor);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);
    const initialZoom = PHOTO_BOOTH_ZOOMS.find((z) => z.id === stateRef.current.zoomId) ?? PHOTO_BOOTH_ZOOMS[1];
    camera.position.set(0, initialZoom.cameraY, initialZoom.cameraZ);
    camera.lookAt(0, initialZoom.targetY, 0);

    // Synced MyLife 3-point warm/cool toon lighting rig
    const hemi = new THREE.HemisphereLight(
      MYLIFE_WORLD_LIGHT_PRESET.hemiSkyColor,
      MYLIFE_WORLD_LIGHT_PRESET.hemiGroundColor,
      MYLIFE_WORLD_LIGHT_PRESET.hemiIntensity,
    );
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(
      MYLIFE_WORLD_LIGHT_PRESET.keyColor,
      MYLIFE_WORLD_LIGHT_PRESET.keyIntensity,
    );
    keyLight.position.set(2.8, 3.8, 4.2);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(
      MYLIFE_WORLD_LIGHT_PRESET.rimColor,
      MYLIFE_WORLD_LIGHT_PRESET.rimIntensity,
    );
    rimLight.position.set(-2.8, 2.6, -2.5);
    scene.add(rimLight);

    // Subtle circular studio pedestal shadow disc
    const floorDisc = new THREE.Mesh(
      new THREE.CircleGeometry(1.15, 36),
      new THREE.MeshBasicMaterial({
        color: 0x0f172a,
        transparent: true,
        opacity: 0.12,
      }),
    );
    floorDisc.rotation.x = -Math.PI / 2;
    floorDisc.position.y = 0.01;
    scene.add(floorDisc);

    const rig = createCharacterRig({
      shirtColor: avatar.shirtColor,
      pantsColor: avatar.pantsColor,
      accessoryId: avatar.accessoryId,
      outfitStyle: avatar.outfitStyle,
    });
    scene.add(rig.root);

    let disposed = false;
    void rig
      .setHeadFromOptions({
        storeData: avatar.miiStoreData,
        shaderType: 'mylife',
        texResolution: 512,
        initialExpression: stateRef.current.expression,
        preloadExpressions: false,
        noProceduralFallback: false,
      })
      .then(() => {
        if (disposed) return;
        applyMyLifeWorldShader(rig.root);
        rig.setExpression(stateRef.current.expression);
        setHeadReady(true);
      });

    rendererRef.current = renderer;
    sceneRef.current = scene;
    cameraRef.current = camera;
    rigRef.current = rig;

    const startTime = performance.now();
    let rafId = 0;

    const renderFrame = () => {
      if (disposed) return;
      const elapsed = (performance.now() - startTime) / 1000;
      const { poseId: pId, bgColor: bg, zoomId: zId, rotationDeg: rot } = stateRef.current;

      if (scene.background instanceof THREE.Color) {
        scene.background.set(bg);
      }

      const z = PHOTO_BOOTH_ZOOMS.find((item) => item.id === zId) ?? PHOTO_BOOTH_ZOOMS[1];
      camera.position.set(0, z.cameraY, z.cameraZ);
      camera.lookAt(0, z.targetY, 0);

      const pose = computePhotoBoothPose(pId, elapsed);
      rig.root.rotation.y = (rot * Math.PI) / 180;
      rig.hips.position.y = pose.hipsY;
      rig.torso.rotation.set(pose.torsoRotX, pose.torsoRotY, pose.torsoRotZ);
      rig.neckSocket.rotation.set(pose.headRotX, pose.headRotY, pose.headRotZ);
      rig.leftArm.rotation.set(pose.leftArmRotX, 0, pose.leftArmRotZ);
      rig.rightArm.rotation.set(pose.rightArmRotX, 0, pose.rightArmRotZ);
      rig.leftLeg.rotation.set(pose.leftLegRotX, 0, 0);
      rig.rightLeg.rotation.set(pose.rightLegRotX, 0, 0);

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(renderFrame);
    };
    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      rig.dispose();
      envTarget.dispose();
      renderer.dispose();
      rendererRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      rigRef.current = null;
      host.innerHTML = '';
    };
  }, [
    open,
    avatar.miiStoreData,
    avatar.shirtColor,
    avatar.pantsColor,
    avatar.accessoryId,
    avatar.outfitStyle,
  ]);

  // Apply expression immediately on click
  useEffect(() => {
    if (rigRef.current) {
      rigRef.current.setExpression(expression);
    }
  }, [expression]);

  const activePose = useMemo(
    () => PHOTO_BOOTH_POSES.find((p) => p.id === poseId) ?? PHOTO_BOOTH_POSES[0],
    [poseId],
  );
  const activeExpr = useMemo(
    () => MII_EXPRESSIONS.find((e) => e.index === expression) ?? MII_EXPRESSIONS[0],
    [expression],
  );
  const displayedExpressions = useMemo(
    () =>
      showAllExpressions
        ? MII_EXPRESSIONS
        : MII_EXPRESSIONS.filter((e) => QUICK_PHOTO_EXPRESSIONS.includes(e.index)),
    [showAllExpressions],
  );
  const selectedShot = useMemo(
    () => shots.find((s) => s.id === selectedShotId) ?? shots[0] ?? null,
    [shots, selectedShotId],
  );

  const handleDownloadShot = useCallback((shot: CapturedShot) => {
    const link = document.createElement('a');
    link.href = shot.dataUrl;
    link.download = shot.fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, []);

  const handleShutter = useCallback(() => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (!renderer || !scene || !camera) return;

    switchAudio.playCameraShutter();
    setFlashActive(true);
    window.setTimeout(() => setFlashActive(false), 180);

    // Force an immediate fresh frame before reading pixels
    renderer.render(scene, camera);

    const glCanvas = renderer.domElement;
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = glCanvas.width;
    exportCanvas.height = glCanvas.height;
    const ctx = exportCanvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(glCanvas, 0, 0, exportCanvas.width, exportCanvas.height);

    if (showStamp) {
      const pad = 20;
      const barH = 44;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.beginPath();
      ctx.roundRect(pad, exportCanvas.height - barH - pad, 340, barH, 12);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 18px Outfit, sans-serif';
      const label = `📸 Mahigo Photo Booth · ${avatar.miiName || avatar.displayName}`;
      ctx.fillText(label.slice(0, 34), pad + 14, exportCanvas.height - pad - 16);
    }

    const dataUrl = exportCanvas.toDataURL('image/png');
    const fileName = buildPhotoFileName(avatar.miiName || avatar.displayName, poseId, expression);
    const shot: CapturedShot = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      dataUrl,
      fileName,
      poseLabel: activePose.label,
      expressionName: activeExpr.name,
      bgColor,
    };

    setShots((prev) => [shot, ...prev].slice(0, 8));
    setSelectedShotId(shot.id);
  }, [avatar.miiName, avatar.displayName, poseId, expression, activePose.label, activeExpr.name, bgColor, showStamp]);

  // Press Space inside the Photo Booth modal to snap a photo
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'BUTTON' || tag === 'TEXTAREA') return;
        e.preventDefault();
        handleShutter();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, handleShutter]);

  if (!open) return null;

  return (
    <div
      data-testid="photo-booth-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 sm:p-5"
    >
      <div className="relative w-full max-w-5xl max-h-[92vh] overflow-hidden rounded-3xl border-2 border-fuchsia-400/60 bg-slate-900 text-white shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-gradient-to-r from-fuchsia-950 via-slate-900 to-indigo-950 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-fuchsia-500 flex items-center justify-center shadow-lg">
              <Camera className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="font-display font-extrabold text-lg leading-tight tracking-tight">
                Mahigo Photo Booth Studio
              </h2>
              <p className="text-xs text-fuchsia-200/90">
                Choose a pose, expression &amp; backdrop color, shutter the camera, then download as PNG
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Photo Booth"
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-4 p-4 sm:p-5">
          {/* Left: Live Camera Viewfinder + Shutter */}
          <div className="lg:col-span-6 flex flex-col items-center gap-3">
            <div className="relative w-full max-w-[440px] aspect-square rounded-2xl border-2 border-white/20 bg-slate-950 shadow-2xl overflow-hidden">
              <div ref={canvasHostRef} className="w-full h-full" />

              {/* Subtle viewfinder corner guides */}
              <div className="pointer-events-none absolute inset-3 border border-white/25 rounded-xl" />
              <div className="pointer-events-none absolute top-4 left-4 flex items-center gap-1.5 rounded-lg bg-slate-950/75 px-2.5 py-1 text-[11px] font-bold text-white">
                <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                LIVE · {activePose.label.toUpperCase()}
              </div>
              <div className="pointer-events-none absolute top-4 right-4 rounded-lg bg-slate-950/75 px-2.5 py-1 text-[11px] font-semibold text-fuchsia-200">
                #{activeExpr.index} {activeExpr.name}
              </div>

              {!headReady && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-950/45 text-xs font-semibold text-white">
                  Warming up studio camera…
                </div>
              )}

              {flashActive && (
                <div className="pointer-events-none absolute inset-0 bg-white opacity-95" />
              )}
            </div>

            {/* Camera Controls: Zoom + Rotation + Shutter */}
            <div className="w-full max-w-[440px] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                {PHOTO_BOOTH_ZOOMS.map((z) => (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => setZoomId(z.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      zoomId === z.id
                        ? 'bg-fuchsia-500 text-white'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                    }`}
                  >
                    {z.label}
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-300 font-semibold">
                <input
                  type="checkbox"
                  checked={showStamp}
                  onChange={(e) => setShowStamp(e.target.checked)}
                  className="accent-fuchsia-500"
                />
                Studio Stamp
              </label>
            </div>

            <div className="w-full max-w-[440px] flex items-center gap-3 bg-slate-800/80 px-3 py-2 rounded-xl">
              <span className="text-xs font-semibold text-slate-300 whitespace-nowrap">
                Angle {rotationDeg}°
              </span>
              <input
                type="range"
                min={-180}
                max={180}
                step={5}
                value={rotationDeg}
                onChange={(e) => setRotationDeg(Number(e.target.value))}
                className="flex-1 accent-fuchsia-500"
              />
              <button
                type="button"
                onClick={() => setRotationDeg(0)}
                title="Reset angle"
                className="p-1 rounded-lg hover:bg-slate-700 text-slate-300"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              data-testid="photo-booth-shutter-btn"
              onClick={handleShutter}
              className="w-full max-w-[440px] flex items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-fuchsia-500 via-pink-500 to-rose-500 hover:from-fuchsia-400 hover:to-rose-400 text-white font-display font-extrabold text-base py-3 shadow-xl active:scale-[0.98] transition-all"
            >
              <Camera className="w-5 h-5" />
              Shutter — Take Photo (Space)
            </button>
          </div>

          {/* Right: Pose, Expression, Backdrop Color, Saved Snapshots */}
          <div className="lg:col-span-6 flex flex-col gap-4 min-h-0">
            {/* Poses */}
            <section className="rounded-2xl bg-slate-800/70 border border-white/10 p-3.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-fuchsia-300 mb-2">
                1. Choose Pose
              </h3>
              <div className="grid grid-cols-4 gap-2">
                {PHOTO_BOOTH_POSES.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setPoseId(p.id);
                      switchAudio.playUiClick();
                    }}
                    className={`flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-xs font-bold border transition-colors ${
                      poseId === p.id
                        ? 'bg-fuchsia-500/25 border-fuchsia-400 text-white'
                        : 'bg-slate-900/70 border-white/10 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    <span className="text-base leading-none">{p.icon}</span>
                    <span>{p.label}</span>
                  </button>
                ))}
              </div>
            </section>

            {/* Backdrop Color */}
            <section className="rounded-2xl bg-slate-800/70 border border-white/10 p-3.5">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-sky-300">
                  2. Background Color
                </h3>
                <label className="flex items-center gap-2 text-xs text-slate-300 font-semibold cursor-pointer">
                  Custom
                  <input
                    type="color"
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                    aria-label="Custom background color"
                    className="w-7 h-7 rounded cursor-pointer border border-white/25 bg-transparent"
                  />
                </label>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {PHOTO_BOOTH_BACKDROPS.map((sw) => (
                  <button
                    key={sw.id}
                    type="button"
                    title={sw.label}
                    onClick={() => setBgColor(sw.hex)}
                    className={`h-8 rounded-xl border-2 transition-transform active:scale-95 ${
                      bgColor.toLowerCase() === sw.hex.toLowerCase()
                        ? 'border-white scale-105 shadow-lg'
                        : 'border-white/20 hover:border-white/60'
                    }`}
                    style={{ backgroundColor: sw.hex }}
                  />
                ))}
              </div>
            </section>

            {/* Expressions */}
            <section className="rounded-2xl bg-slate-800/70 border border-white/10 p-3.5">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  3. Expression ({activeExpr.name})
                </h3>
                <button
                  type="button"
                  onClick={() => setShowAllExpressions((prev) => !prev)}
                  className="text-xs font-bold text-amber-300 hover:text-amber-200 underline underline-offset-2"
                >
                  {showAllExpressions ? 'Show Favorites' : 'Show All 46'}
                </button>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 max-h-36 overflow-y-auto pr-1">
                {displayedExpressions.map((exp) => (
                  <button
                    key={exp.index}
                    type="button"
                    onClick={() => {
                      setExpression(exp.index);
                      switchAudio.playExpressionSound(exp.index);
                    }}
                    className={`px-2 py-1.5 rounded-lg text-[11px] font-bold text-left truncate border transition-colors ${
                      expression === exp.index
                        ? 'bg-amber-400 text-slate-950 border-white'
                        : 'bg-slate-900/75 text-slate-200 border-white/10 hover:bg-slate-700'
                    }`}
                  >
                    #{exp.index} {exp.name}
                  </button>
                ))}
              </div>
            </section>

            {/* Captured Snapshot Preview & Download PNG */}
            <section className="rounded-2xl bg-slate-800/70 border border-white/10 p-3.5 flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Saved Snapshots ({shots.length})
                </h3>
                {selectedShot && (
                  <button
                    type="button"
                    data-testid="photo-booth-download-btn"
                    onClick={() => handleDownloadShot(selectedShot)}
                    className="flex items-center gap-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs px-3 py-1.5 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download PNG
                  </button>
                )}
              </div>

              {selectedShot ? (
                <div className="flex items-center gap-3">
                  <img
                    src={selectedShot.dataUrl}
                    alt={`${selectedShot.poseLabel} ${selectedShot.expressionName}`}
                    className="w-24 h-24 rounded-xl border-2 border-white/30 object-cover bg-white shrink-0"
                  />
                  <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                    <div className="text-xs font-bold text-white truncate">
                      {selectedShot.poseLabel} · {selectedShot.expressionName}
                    </div>
                    <div className="flex gap-1.5 overflow-x-auto pb-1">
                      {shots.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setSelectedShotId(s.id)}
                          className={`w-11 h-11 rounded-lg overflow-hidden border-2 shrink-0 ${
                            selectedShot.id === s.id ? 'border-emerald-400' : 'border-white/20'
                          }`}
                        >
                          <img src={s.dataUrl} alt={s.poseLabel} className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-400">
                  Press <strong className="text-white">Shutter</strong> to snap your first portrait and save it as a PNG!
                </p>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
