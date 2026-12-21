import React, { useEffect } from 'react';
import { X, Globe, Sparkles, Music, Users, Building2, Newspaper } from 'lucide-react';
import { CURRENT_GAME_VERSION } from '../game/mylifeMedia';
import { BUILDINGS, NPCS, OST_TRACKS } from '../game/worldData';
import { MII_EXPRESSIONS } from '../game/expressions';
import { AzureCoinIcon } from './AzureCoinIcon';
import { switchAudio } from '../audio/switchAudio';

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
  onOpenChangelog?: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({
  open,
  onClose,
  onOpenChangelog,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        switchAudio.playUiBack();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          switchAudio.playUiBack();
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="About Mahigo MyLife"
        data-testid="about-dialog"
        className="w-full max-w-2xl bg-slate-900 text-white rounded-2xl border border-sky-400/35 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
      >
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-sky-950 via-slate-900 to-indigo-950 border-b border-sky-400/25 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <svg
              viewBox="0 0 36 24"
              className="w-9 h-6 rounded-sm border border-amber-300/90 shrink-0 shadow"
              aria-hidden="true"
            >
              <rect width="36" height="24" fill="#0284c7" />
              <rect x="1.5" y="1.5" width="33" height="21" fill="none" stroke="#fbbf24" strokeWidth="1.2" />
              <circle cx="18" cy="11.5" r="6" fill="none" stroke="#fef08a" strokeWidth="1.1" />
              <ellipse
                cx="18"
                cy="11.5"
                rx="9.5"
                ry="3"
                fill="none"
                stroke="#fbbf24"
                strokeWidth="0.9"
                transform="rotate(-22 18 11.5)"
              />
              <text
                x="18"
                y="14.2"
                textAnchor="middle"
                fill="#fef08a"
                fontSize="8"
                fontWeight="900"
                fontFamily="Outfit, sans-serif"
              >
                M
              </text>
            </svg>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-white">
                  About Mahigo MyLife
                </h2>
                <span className="px-2 py-0.5 rounded-md bg-sky-500/20 border border-sky-400/40 text-sky-300 text-xs font-mono-num font-bold">
                  {CURRENT_GAME_VERSION}
                </span>
              </div>
              <p className="text-xs text-sky-200/85">
                Affiliated to Mahigo Internationals (SAARC &amp; ASEAN) · 3D Virtual Plaza
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close About Mahigo MyLife"
            data-testid="about-close-btn"
            onClick={() => {
              switchAudio.playUiBack();
              onClose();
            }}
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 overflow-y-auto mahigo-scroll space-y-5 text-sm leading-relaxed text-slate-200">
          {/* Intro Story */}
          <div className="p-4 rounded-xl bg-slate-800/80 border border-sky-400/20 space-y-2">
            <div className="flex items-center gap-2 text-sky-300 font-bold text-xs uppercase tracking-wider">
              <Globe className="w-4 h-4" />
              <span>Welcome to Mahigo MyLife</span>
            </div>
            <p className="text-slate-100">
              <strong className="text-white">Mahigo MyLife</strong> is an interactive 3D Mii social plaza
              created by <strong className="text-emerald-300">SonarBangla (Nintendo of Bangladesh)</strong>{' '}
              and <strong className="text-sky-300">Mahir</strong>, bringing together communities across{' '}
              <strong className="text-amber-200">SAARC, ASEAN, and the world</strong> in one lively virtual town.
            </p>
            <p className="text-slate-300 text-xs sm:text-sm">
              Explore 3D shops, street markets, homes, schools, a live cinema theater, MyLife TV broadcast studio,
              Photo Booth portraits, drivable vehicles, and a playable playground — with synchronized MyLife 4-band
              Toon shaders across every Mii avatar, friend, and citizen.
            </p>
          </div>

          {/* World Stats Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-800/70 border border-white/10 flex items-start gap-3">
              <Building2 className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-white text-sm">{BUILDINGS.length} Enterable 3D Buildings</div>
                <p className="text-xs text-slate-300 mt-0.5">
                  Mahigo Home, Shwapno, KFC, Artisan, Krungsri, Star Cineplex, MyLife TV Studio, Mahigo Academy, Photo Booth &amp; more.
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-800/70 border border-white/10 flex items-start gap-3">
              <Users className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-white text-sm">
                  {NPCS.length} NPCs &amp; {MII_EXPRESSIONS.length} Mii Expressions
                </div>
                <p className="text-xs text-slate-300 mt-0.5">
                  Real 3D FFL Mii heads synced to MyLife’s Toon world shader with day/night routines and live multiplayer World Codes.
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-800/70 border border-white/10 flex items-start gap-3">
              <Music className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-white text-sm">{OST_TRACKS.length} Original OST Tracks</div>
                <p className="text-xs text-slate-300 mt-0.5">
                  Adaptive Chiptune &amp; Switch-style melodies per venue, dynamic day/night cycles, and real country UTC time sync.
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-800/70 border border-white/10 flex items-start gap-3">
              <AzureCoinIcon className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-white text-sm">Mahigo Azure Coins (MhAC)</div>
                <p className="text-xs text-slate-300 mt-0.5">
                  Collect floating Azure Coins across the plaza to purchase carried items, cinema snacks, vending treats &amp; property deeds.
                </p>
              </div>
            </div>
          </div>

          {/* Creator & Affiliation Footer */}
          <div className="p-4 rounded-xl bg-slate-950/75 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                <Sparkles className="w-4 h-4" />
                <span>Mahir · SonarBangla (Nintendo of Bangladesh)</span>
              </div>
              <p className="text-xs text-slate-400">
                Fan-crafted Mii social experience built with Three.js, FFL.js / Arian Kordi Mii Renderer, WebRTC voice chat &amp; Firebase Cloud Save.
              </p>
            </div>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white text-black text-xs font-black shrink-0 self-start sm:self-center">
              <span>ESRB: EVERYONE</span>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-3.5 bg-slate-950/80 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
          {onOpenChangelog ? (
            <button
              type="button"
              onClick={() => {
                switchAudio.playUiClick();
                onClose();
                onOpenChangelog();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-600/90 hover:bg-red-500 text-white text-xs font-bold transition-colors"
            >
              <Newspaper className="w-4 h-4 text-amber-200" />
              <span>View Latest News ({CURRENT_GAME_VERSION})</span>
            </button>
          ) : (
            <span />
          )}

          <button
            type="button"
            onClick={() => {
              switchAudio.playUiBack();
              onClose();
            }}
            className="px-5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-extrabold transition-colors"
          >
            Back to Title Screen
          </button>
        </div>
      </div>
    </div>
  );
};
