import React, { useRef, useState } from 'react';
import { Camera, Hand, ArrowUp, Zap } from 'lucide-react';
import type { MobileInputState } from './WorldCanvas';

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
 * Smooth, zero-drift circular virtual joystick + touch action buttons.
 * Locks onto the initiating pointerId and resets cleanly on release/cancel.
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

  return (
    <div className="fixed inset-x-0 bottom-4 z-30 flex items-end justify-between px-5 pointer-events-none">
      {/* Left Circular Virtual Joystick */}
      <div
        ref={padRef}
        role="application"
        aria-label="Movement Joystick"
        onPointerDown={(e) => {
          e.preventDefault();
          activePointerId.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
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
        className="pointer-events-auto relative w-28 h-28 rounded-full bg-slate-950/60 border-2 border-white/30 touch-none flex items-center justify-center shadow-xl"
      >
        <div
          className="w-12 h-12 rounded-full bg-sky-400 border-2 border-white shadow-md pointer-events-none transition-transform duration-75"
          style={{
            transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
          }}
        />
      </div>

      {/* Right Touch Action Buttons */}
      <div className="pointer-events-auto flex items-end gap-2.5">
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
          className={`w-14 h-14 rounded-full border-2 flex items-center justify-center shadow-lg active:scale-95 ${
            canInteract
              ? 'bg-emerald-500 border-white text-white'
              : 'bg-slate-950/75 border-white/30 text-slate-300'
          }`}
        >
          <Hand className="w-6 h-6" />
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
  );
};
