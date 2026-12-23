import React, { useRef, useState } from 'react';
import { Camera, Hand, ArrowUp, Zap, ChevronLeft, ChevronRight, Move } from 'lucide-react';
import type { MobileInputState } from './WorldCanvas';
import { clampCameraLookDelta } from '../game/worldData';

interface MobileControlsProps {
  visible: boolean;
  mobileInputRef: React.MutableRefObject<MobileInputState>;
  canInteract: boolean;
  interactLabel?: string;
  onJump: () => void;
  onInteract: () => void;
  onTogglePov: () => void;
}

/**
 * Smooth, zero-drift circular virtual joystick + dedicated touch Camera Look pad
 * & Turn buttons. Each control locks onto its own pointerId so multi-touch moving
 * and looking simultaneously never fight or jump.
 */
export const MobileControls: React.FC<MobileControlsProps> = ({
  visible,
  mobileInputRef,
  canInteract,
  interactLabel,
  onJump,
  onInteract,
  onTogglePov,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const lookPointerId = useRef<number | null>(null);
  const lastLookPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [sprintActive, setSprintActive] = useState(false);

  if (!visible) return null;

  const MAX_RADIUS = 44;
  const DEADZONE = 0.12;

  const updateStick = (clientX: number, clientY: number) => {
    const pad = padRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);

    if (dist > MAX_RADIUS) {
      dx = (dx / dist) * MAX_RADIUS;
      dy = (dy / dist) * MAX_RADIUS;
    }

    setKnobOffset({ x: dx, y: dy });

    const normX = dx / MAX_RADIUS;
    const normY = dy / MAX_RADIUS;
    const mag = Math.hypot(normX, normY);
    if (mag < DEADZONE) {
      mobileInputRef.current.moveX = 0;
      mobileInputRef.current.moveY = 0;
    } else {
      const scaled = (mag - DEADZONE) / (1 - DEADZONE);
      mobileInputRef.current.moveX = (normX / mag) * scaled;
      mobileInputRef.current.moveY = (normY / mag) * scaled;
    }
  };

  const resetStick = () => {
    activePointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    mobileInputRef.current.moveX = 0;
    mobileInputRef.current.moveY = 0;
  };

  const resetLook = () => {
    lookPointerId.current = null;
  };

  return (
    <div className="fixed inset-x-0 bottom-5 z-30 flex items-end justify-between px-4 sm:px-5 pointer-events-none select-none">
      {/* Left Circular Virtual Joystick */}
      <div
        ref={padRef}
        role="application"
        aria-label="Movement Joystick"
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          activePointerId.current = e.pointerId;
          e.currentTarget.setPointerCapture?.(e.pointerId);
          updateStick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (activePointerId.current !== e.pointerId) return;
          updateStick(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (activePointerId.current === e.pointerId) resetStick();
        }}
        onPointerCancel={(e) => {
          if (activePointerId.current === e.pointerId) resetStick();
        }}
        className="pointer-events-auto relative w-28 h-28 rounded-full bg-slate-950/65 border-2 border-white/35 touch-none flex items-center justify-center shadow-2xl"
      >
        <span className="absolute top-2 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-white/45 pointer-events-none" />
        <span className="absolute bottom-2 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-white/45 pointer-events-none" />
        <span className="absolute left-2 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-white/45 pointer-events-none" />
        <span className="absolute right-2 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-white/45 pointer-events-none" />

        <div
          className="w-12 h-12 rounded-full bg-sky-400 border-2 border-white shadow-lg pointer-events-none transition-transform duration-75"
          style={{
            transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
          }}
        />
      </div>

      {/* Right Camera Look Pad + Turn Buttons + Touch Action Buttons */}
      <div className="pointer-events-auto flex flex-col items-end gap-2">
        {/* Compact Swipe-to-Look Pad + Left/Right Turn buttons for laggy/mobile screens */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Turn Camera Left"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              mobileInputRef.current.lookTurnX = 1;
            }}
            onPointerUp={() => {
              mobileInputRef.current.lookTurnX = 0;
            }}
            onPointerCancel={() => {
              mobileInputRef.current.lookTurnX = 0;
            }}
            onPointerLeave={() => {
              mobileInputRef.current.lookTurnX = 0;
            }}
            className="w-10 h-10 rounded-full bg-slate-950/75 border border-white/35 text-white flex items-center justify-center shadow-lg active:bg-sky-500 active:text-slate-950 touch-none"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div
            role="application"
            aria-label="Camera Look Pad"
            data-testid="mobile-look-pad"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              lookPointerId.current = e.pointerId;
              lastLookPos.current = { x: e.clientX, y: e.clientY };
              e.currentTarget.setPointerCapture?.(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (lookPointerId.current !== e.pointerId) return;
              const rawDx = e.clientX - lastLookPos.current.x;
              const rawDy = e.clientY - lastLookPos.current.y;
              lastLookPos.current = { x: e.clientX, y: e.clientY };
              const clamped = clampCameraLookDelta(rawDx, rawDy, 64);
              mobileInputRef.current.deltaYaw -= clamped.dx * 0.007;
              mobileInputRef.current.deltaPitch -= clamped.dy * 0.0055;
            }}
            onPointerUp={(e) => {
              if (lookPointerId.current === e.pointerId) resetLook();
            }}
            onPointerCancel={(e) => {
              if (lookPointerId.current === e.pointerId) resetLook();
            }}
            className="h-10 px-3.5 rounded-full bg-slate-950/70 border border-sky-300/45 text-sky-100 text-[11px] font-semibold flex items-center gap-1.5 shadow-lg touch-none"
          >
            <Move className="w-3.5 h-3.5 text-sky-300" />
            <span>Look</span>
          </div>

          <button
            type="button"
            aria-label="Turn Camera Right"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              mobileInputRef.current.lookTurnX = -1;
            }}
            onPointerUp={() => {
              mobileInputRef.current.lookTurnX = 0;
            }}
            onPointerCancel={() => {
              mobileInputRef.current.lookTurnX = 0;
            }}
            onPointerLeave={() => {
              mobileInputRef.current.lookTurnX = 0;
            }}
            className="w-10 h-10 rounded-full bg-slate-950/75 border border-white/35 text-white flex items-center justify-center shadow-lg active:bg-sky-500 active:text-slate-950 touch-none"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        {canInteract && interactLabel && (
          <div className="px-3 py-1 rounded-full bg-emerald-600/95 border border-white/40 text-white text-[11px] font-semibold shadow-lg max-w-[200px] truncate">
            {interactLabel}
          </div>
        )}
        <div className="flex items-end gap-2.5">
          <button
            type="button"
            aria-label="Toggle Sprint"
            onClick={() => {
              const next = !sprintActive;
              setSprintActive(next);
              mobileInputRef.current.sprint = next;
            }}
            className={`w-12 h-12 rounded-full border-2 flex items-center justify-center shadow-lg active:scale-95 ${
              sprintActive
                ? 'bg-amber-400 border-white text-slate-950'
                : 'bg-slate-950/75 border-white/30 text-white'
            }`}
          >
            <Zap className="w-5 h-5" />
          </button>

          <button
            type="button"
            aria-label="Toggle Camera POV"
            onClick={onTogglePov}
            className="w-12 h-12 rounded-full bg-slate-950/75 border-2 border-white/30 text-white flex items-center justify-center shadow-lg active:scale-95"
          >
            <Camera className="w-5 h-5" />
          </button>

          <button
            type="button"
            aria-label={interactLabel || 'Interact'}
            onClick={onInteract}
            className={`w-14 h-14 rounded-full border-2 flex flex-col items-center justify-center shadow-lg active:scale-95 ${
              canInteract
                ? 'bg-emerald-500 border-white text-white'
                : 'bg-slate-950/75 border-white/30 text-slate-300'
            }`}
          >
            <Hand className="w-5 h-5" />
            <span className="text-[9px] font-bold leading-none mt-0.5">Use</span>
          </button>

          <button
            type="button"
            aria-label="Jump"
            onClick={onJump}
            className="w-16 h-16 rounded-full bg-sky-500 border-2 border-white text-slate-950 flex items-center justify-center shadow-xl active:scale-95"
          >
            <ArrowUp className="w-7 h-7" />
          </button>
        </div>
      </div>
    </div>
  );
};
