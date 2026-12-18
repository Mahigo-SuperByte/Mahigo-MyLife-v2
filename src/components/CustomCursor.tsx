import React, { useEffect, useRef, useState } from 'react';

interface CustomCursorProps {
  enabled: boolean;
  pointerLocked: boolean;
}

export const CustomCursor: React.FC<CustomCursorProps> = ({ enabled, pointerLocked }) => {
  const cursorRef = useRef<HTMLDivElement | null>(null);
  const [hoveringInteractive, setHoveringInteractive] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!enabled || pointerLocked) {
      document.body.classList.remove('custom-cursor-active');
      return;
    }
    document.body.classList.add('custom-cursor-active');

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        setVisible(false);
        return;
      }
      setVisible(true);
      if (cursorRef.current) {
        cursorRef.current.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
      }
      const target = e.target as HTMLElement | null;
      const isInteractive = Boolean(
        target?.closest('button, a, input, select, textarea, [role="button"]'),
      );
      setHoveringInteractive(isInteractive);
    };

    const onDown = () => setPressed(true);
    const onUp = () => setPressed(false);
    const onLeave = () => setVisible(false);

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    document.addEventListener('mouseleave', onLeave);

    return () => {
      document.body.classList.remove('custom-cursor-active');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, [enabled, pointerLocked]);

  if (!enabled || pointerLocked || !visible) return null;

  return (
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
  );
};
