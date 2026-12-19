import React, { useEffect, useRef, useState } from 'react';
import { detectMobileTouchDevice } from '../game/device';

interface CustomCursorProps {
  enabled: boolean;
  pointerLocked: boolean;
}

interface TrailParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

const TRAIL_COLORS = ['#38bdf8', '#0ea5e9', '#fbbf24', '#7dd3fc', '#fef08a'];

export const CustomCursor: React.FC<CustomCursorProps> = ({ enabled, pointerLocked }) => {
  const cursorRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<TrailParticle[]>([]);
  const lastSpawnRef = useRef({ x: 0, y: 0, t: 0 });
  const [hoveringInteractive, setHoveringInteractive] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [visible, setVisible] = useState(false);

  const [isMobileDevice, setIsMobileDevice] = useState(() => detectMobileTouchDevice());

  useEffect(() => {
    const sync = () => setIsMobileDevice(detectMobileTouchDevice());
    const coarseMq = window.matchMedia?.('(pointer: coarse)');
    coarseMq?.addEventListener?.('change', sync);
    window.addEventListener('resize', sync);
    return () => {
      coarseMq?.removeEventListener?.('change', sync);
      window.removeEventListener('resize', sync);
    };
  }, []);

  const isPcCursorActive = enabled && !pointerLocked && !isMobileDevice;

  useEffect(() => {
    if (!isPcCursorActive) {
      document.body.classList.remove('custom-cursor-active');
      particlesRef.current = [];
      setVisible(false);
      return;
    }
    document.body.classList.add('custom-cursor-active');

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d') || null;
    const resize = () => {
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const spawnTrail = (x: number, y: number, burst = false) => {
      const count = burst ? 8 : 2;
      for (let i = 0; i < count; i++) {
        if (particlesRef.current.length > 72) {
          particlesRef.current.shift();
        }
        const angle = Math.random() * Math.PI * 2;
        const speed = burst ? 0.9 + Math.random() * 1.9 : 0.15 + Math.random() * 0.45;
        particlesRef.current.push({
          x: x + (Math.random() - 0.5) * 4,
          y: y + (Math.random() - 0.5) * 4,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1,
          maxLife: burst ? 26 + Math.random() * 12 : 20 + Math.random() * 10,
          size: burst ? 4.5 + Math.random() * 3.5 : 3.5 + Math.random() * 3,
          color: TRAIL_COLORS[Math.floor(Math.random() * TRAIL_COLORS.length)],
        });
      }
    };

    let rafId = 0;
    const tick = () => {
      if (ctx && canvas) {
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        const list = particlesRef.current;
        for (let i = list.length - 1; i >= 0; i--) {
          const p = list[i];
          p.x += p.vx;
          p.y += p.vy;
          p.life -= 1 / p.maxLife;
          if (p.life <= 0) {
            list.splice(i, 1);
            continue;
          }
          ctx.save();
          ctx.globalAlpha = Math.max(0, p.life * 0.85);
          ctx.fillStyle = p.color;
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') {
        setVisible(false);
        return;
      }
      setVisible(true);
      if (cursorRef.current) {
        cursorRef.current.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
      }
      const now = performance.now();
      const dist = Math.hypot(e.clientX - lastSpawnRef.current.x, e.clientY - lastSpawnRef.current.y);
      if (dist > 4 || now - lastSpawnRef.current.t > 24) {
        spawnTrail(e.clientX, e.clientY, false);
        lastSpawnRef.current = { x: e.clientX, y: e.clientY, t: now };
      }
      const target = e.target as HTMLElement | null;
      const isInteractive = Boolean(
        target?.closest('button, a, input, select, textarea, [role="button"]'),
      );
      setHoveringInteractive(isInteractive);
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') {
        setVisible(false);
        return;
      }
      setPressed(true);
      spawnTrail(e.clientX, e.clientY, true);
    };
    const onUp = () => setPressed(false);
    const onLeave = () => setVisible(false);

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    document.addEventListener('mouseleave', onLeave);

    return () => {
      window.cancelAnimationFrame(rafId);
      document.body.classList.remove('custom-cursor-active');
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, [isPcCursorActive]);

  if (!isPcCursorActive) return null;

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="fixed inset-0 z-[99] pointer-events-none"
      />
      {visible && (
        <div
          ref={cursorRef}
          aria-hidden="true"
          className="fixed top-0 left-0 z-[100] pointer-events-none will-change-transform"
          style={{ marginLeft: '-4px', marginTop: '-4px' }}
        >
          <svg
            width={hoveringInteractive ? 34 : 28}
            height={hoveringInteractive ? 34 : 28}
            viewBox="0 0 32 32"
            className={`transition-transform duration-100 ${pressed ? 'scale-90' : 'scale-100'}`}
          >
            <path
              d="M4 3 L26 14 L16 17 L13 27 Z"
              fill={hoveringInteractive ? '#38bdf8' : '#ffffff'}
              stroke="#0f172a"
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
            <circle cx="14" cy="14" r="2.2" fill="#0284c7" />
          </svg>
        </div>
      )}
    </>
  );
};
