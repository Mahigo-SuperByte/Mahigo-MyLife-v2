import React, { useEffect, useRef, useState } from 'react';
import { GripHorizontal, MapPin, X } from 'lucide-react';
import {
  ASEAN_FLAG_POLES,
  BUILDINGS,
  PLAYGROUND_CENTER,
  PLAZA_BUS_STOPS,
  PLAZA_VENDING_MACHINES,
  SAARC_FLAG_POLES,
  getSpawnForZone,
} from '../game/worldData';
import type { LiveMapSnapshot } from './WorldCanvas';
import { switchAudio } from '../audio/switchAudio';

interface WorldMapOverlayProps {
  open: boolean;
  liveMapRef: React.MutableRefObject<LiveMapSnapshot | null>;
  onWarpToPoint?: (x: number, z: number) => void;
  onClose: () => void;
}

const WORLD_MIN = -68;
const WORLD_MAX = 68;
const SVG_SIZE = 280;

function toMapCoord(val: number): number {
  const clamped = Math.max(WORLD_MIN, Math.min(WORLD_MAX, val));
  return ((clamped - WORLD_MIN) / (WORLD_MAX - WORLD_MIN)) * SVG_SIZE;
}

export const WorldMapOverlay: React.FC<WorldMapOverlayProps> = ({
  open,
  liveMapRef,
  onWarpToPoint,
  onClose,
}) => {
  const [pos, setPos] = useState({ x: 18, y: 84 });
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const [snap, setSnap] = useState<LiveMapSnapshot | null>(null);

  useEffect(() => {
    if (!open) return;
    setSnap(liveMapRef.current);
    const id = window.setInterval(() => {
      if (liveMapRef.current) {
        setSnap({ ...liveMapRef.current });
      }
    }, 140);
    return () => window.clearInterval(id);
  }, [open, liveMapRef]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      const maxX = Math.max(8, window.innerWidth - 310);
      const maxY = Math.max(8, window.innerHeight - 360);
      setPos({
        x: Math.max(8, Math.min(maxX, drag.origX + dx)),
        y: Math.max(8, Math.min(maxY, drag.origY + dy)),
      });
    };
    const onUp = () => {
      dragRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  if (!open) return null;

  const px = snap ? toMapCoord(snap.x) : SVG_SIZE / 2;
  const pz = snap ? toMapCoord(snap.z) : toMapCoord(14);
  const playerDeg = snap ? (-snap.yaw * 180) / Math.PI : 180;

  return (
    <div
      data-testid="world-map-overlay"
      style={{ left: `${pos.x}px`, top: `${pos.y}px` }}
      className="fixed z-30 w-[300px] bg-slate-950/95 text-white rounded-2xl border border-sky-400/40 shadow-2xl overflow-hidden select-none pointer-events-auto"
    >
      {/* Draggable Header */}
      <div
        onPointerDown={(e) => {
          dragRef.current = {
            startX: e.clientX,
            startY: e.clientY,
            origX: pos.x,
            origY: pos.y,
          };
        }}
        className="flex items-center justify-between px-3 py-2 bg-slate-900 border-b border-white/10 cursor-grab active:cursor-grabbing"
      >
        <div className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-sky-300">
          <GripHorizontal className="w-4 h-4 text-slate-400" />
          <MapPin className="w-3.5 h-3.5 text-sky-400" />
          <span>Mahigo Plaza Map (Drag)</span>
        </div>
        <button
          type="button"
          aria-label="Hide Map"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => {
            switchAudio.playUiBack();
            onClose();
          }}
          className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/10"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Live SVG Map */}
      <div className="p-2.5 bg-slate-950">
        <svg
          viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
          className="w-full h-auto rounded-xl border border-white/10 bg-[#86efac]/90"
          role="img"
          aria-label="Interactive Mahigo Plaza World Map"
        >
          {/* Ring Road Loop */}
          <rect
            x={toMapCoord(-31)}
            y={toMapCoord(-31)}
            width={toMapCoord(31) - toMapCoord(-31)}
            height={toMapCoord(31) - toMapCoord(-31)}
            rx={16}
            fill="none"
            stroke="#334155"
            strokeWidth={11}
          />
          <rect
            x={toMapCoord(-31)}
            y={toMapCoord(-31)}
            width={toMapCoord(31) - toMapCoord(-31)}
            height={toMapCoord(31) - toMapCoord(-31)}
            rx={16}
            fill="none"
            stroke="#facc15"
            strokeWidth={1}
            strokeDasharray="4 4"
          />

          {/* Cross Streets */}
          <line x1={toMapCoord(-62)} y1={toMapCoord(0)} x2={toMapCoord(62)} y2={toMapCoord(0)} stroke="#475569" strokeWidth={5} opacity={0.45} />
          <line x1={toMapCoord(0)} y1={toMapCoord(-62)} x2={toMapCoord(0)} y2={toMapCoord(62)} stroke="#475569" strokeWidth={5} opacity={0.45} />

          {/* Central Plaza Circle & Fountain */}
          <circle cx={toMapCoord(0)} cy={toMapCoord(0)} r={32} fill="#e2e8f0" stroke="#94a3b8" strokeWidth={1.5} />
          <circle cx={toMapCoord(0)} cy={toMapCoord(0)} r={6} fill="#38bdf8" stroke="#0284c7" strokeWidth={1.5} />

          {/* Playground Zone */}
          <rect
            x={toMapCoord(PLAYGROUND_CENTER.x - 10)}
            y={toMapCoord(PLAYGROUND_CENTER.z - 9)}
            width={toMapCoord(PLAYGROUND_CENTER.x + 10) - toMapCoord(PLAYGROUND_CENTER.x - 10)}
            height={toMapCoord(PLAYGROUND_CENTER.z + 8) - toMapCoord(PLAYGROUND_CENTER.z - 9)}
            rx={5}
            fill="#fde68a"
            stroke="#d97706"
            strokeWidth={1.2}
          />
          <text
            x={toMapCoord(PLAYGROUND_CENTER.x)}
            y={toMapCoord(PLAYGROUND_CENTER.z)}
            textAnchor="middle"
            fontSize="6"
            fontWeight="700"
            fill="#92400e"
          >
            Playground
          </text>

          {/* Buildings */}
          {BUILDINGS.map((b) => {
            const x = toMapCoord(b.x - b.width / 2);
            const y = toMapCoord(b.z - b.depth / 2);
            const w = Math.max(8, toMapCoord(b.x + b.width / 2) - x);
            const h = Math.max(8, toMapCoord(b.z + b.depth / 2) - y);
            const fill =
              b.id === 'cinema'
                ? '#e11d48'
                : b.id === 'hospital'
                  ? '#ef4444'
                  : b.id === 'apartment_2a'
                    ? '#6366f1'
                    : b.zone.startsWith('home')
                      ? '#10b981'
                      : '#0f172a';
            const shortName =
              b.id === 'cinema'
                ? 'Cine'
                : b.id === 'hospital'
                  ? 'Hosp'
                  : b.id === 'apartment_2a'
                    ? 'Apts'
                    : b.name.split(' ')[0].slice(0, 6);
            return (
              <g
                key={b.id}
                onClick={() => {
                  const sp = getSpawnForZone('plaza', b.zone);
                  onWarpToPoint?.(sp.x, sp.z);
                }}
                className="cursor-pointer"
              >
                <title>{b.name}</title>
                <rect x={x} y={y} width={w} height={h} rx={2.5} fill={fill} stroke="#ffffff" strokeWidth={0.9} opacity={0.92} />
                <text
                  x={x + w / 2}
                  y={y + h / 2 + 1.8}
                  textAnchor="middle"
                  fontSize="4.6"
                  fontWeight="700"
                  fill="#ffffff"
                  pointerEvents="none"
                >
                  {shortName}
                </text>
              </g>
            );
          })}

          {/* SAARC & ASEAN Flag Arcs */}
          {SAARC_FLAG_POLES.map((fp) => (
            <circle key={`s-${fp.country}`} cx={toMapCoord(fp.x)} cy={toMapCoord(fp.z)} r={1.8} fill="#f59e0b" />
          ))}
          {ASEAN_FLAG_POLES.map((fp) => (
            <circle key={`a-${fp.country}`} cx={toMapCoord(fp.x)} cy={toMapCoord(fp.z)} r={1.8} fill="#0284c7" />
          ))}

          {/* Vending Machines */}
          {PLAZA_VENDING_MACHINES.map((vm, i) => (
            <rect
              key={`vm-${i}`}
              x={toMapCoord(vm.x) - 2.3}
              y={toMapCoord(vm.z) - 2.3}
              width={4.6}
              height={4.6}
              rx={1}
              fill="#a855f7"
              stroke="#ffffff"
              strokeWidth={0.6}
            >
              <title>Vending Machine: {vm.label}</title>
            </rect>
          ))}

          {/* Bus Stops */}
          {PLAZA_BUS_STOPS.map((bs, i) => (
            <rect
              key={`bs-${i}`}
              x={toMapCoord(bs.x) - 3}
              y={toMapCoord(bs.z) - 2}
              width={6}
              height={4}
              rx={1}
              fill="#0ea5e9"
              stroke="#ffffff"
              strokeWidth={0.6}
            >
              <title>{bs.routeLabel}</title>
            </rect>
          ))}

          {/* Live NPC Dots */}
          {snap?.npcs.map((n) => (
            <circle key={n.id} cx={toMapCoord(n.x)} cy={toMapCoord(n.z)} r={1.7} fill="#f43f5e" opacity={0.88}>
              <title>{n.name}</title>
            </circle>
          ))}

          {/* Live Moving Vehicles (Bus, CNG Auto, Tuk-Tuk) */}
          {snap?.vehicles.map((v) => {
            const color = v.id.startsWith('bus') ? '#facc15' : v.id.startsWith('cng') ? '#22c55e' : '#38bdf8';
            return (
              <g key={v.id} transform={`translate(${toMapCoord(v.x)}, ${toMapCoord(v.z)})`}>
                <title>{v.name}</title>
                <rect x={-3.5} y={-2.3} width={7} height={4.6} rx={1.2} fill={color} stroke="#0f172a" strokeWidth={0.9} />
              </g>
            );
          })}

          {/* Live Player Directional Marker */}
          <g transform={`translate(${px}, ${pz}) rotate(${playerDeg})`}>
            <circle r={4.5} fill="#0284c7" stroke="#ffffff" strokeWidth={1.4} />
            <polygon points="0,-6.5 2.8,-1.5 -2.8,-1.5" fill="#ffffff" />
          </g>
        </svg>

        {/* Compact Legend */}
        <div className="mt-2 grid grid-cols-3 gap-x-2 gap-y-1 text-[10px] text-slate-300 font-semibold">
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-sky-500 inline-block" />You</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-500 inline-block" />NPCs</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-xs bg-yellow-400 inline-block" />Bus/Car</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-xs bg-emerald-500 inline-block" />Homes</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-xs bg-indigo-500 inline-block" />Apts</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-xs bg-purple-500 inline-block" />Vending</span>
        </div>
        <div className="mt-1 text-[10px] text-slate-400 flex items-center justify-between">
          <span>Click a building to jump outside</span>
          <span className="font-mono">
            {snap ? `${Math.round(snap.x)}, ${Math.round(snap.z)}` : '0, 14'}
          </span>
        </div>
      </div>
    </div>
  );
};
