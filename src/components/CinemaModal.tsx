import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ExternalLink,
  Film,
  Lightbulb,
  Play,
  Popcorn,
  ShoppingBag,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { AzureCoinIcon } from './AzureCoinIcon';
import type { CarriedItemDef, PlayerProgress, ShopItem } from '../game/types';
import { CARRIED_ITEMS, SHOP_ITEMS } from '../game/worldData';
import { switchAudio } from '../audio/switchAudio';

interface CinemaModalProps {
  open: boolean;
  progress: PlayerProgress;
  activeCarriedItem: CarriedItemDef;
  onBuyItem: (item: ShopItem) => { ok: boolean; reason?: string };
  onUseCarriedItem: () => void;
  onSitInSeat: () => void;
  onStandUp: () => void;
  onClose: () => void;
}

interface CinemaPreset {
  id: string;
  videoId: string;
  title: string;
  category: string;
  description: string;
}

const CINEMA_PRESETS: CinemaPreset[] = [
  {
    id: 'bigbuck',
    videoId: 'aqz-KE-bpKQ',
    title: 'Big Buck Bunny 4K 60fps',
    category: 'Family Movie',
    description: 'Classic colorful animated comedy ideal for a cinema snack break.',
  },
  {
    id: 'sintel',
    videoId: 'eRsGyueVLvQ',
    title: 'Sintel — Open Movie Short Film',
    category: 'Animation',
    description: 'Award-winning Blender Foundation fantasy short film on the big screen.',
  },
  {
    id: 'blender-spring',
    videoId: 'WhWc3b3KhnY',
    title: 'Spring — Animated Short Film',
    category: 'Short Film',
    description: 'Poetic open animated adventure set high above the misty clouds.',
  },
  {
    id: 'elephants-dream',
    videoId: 'TLkA0RELQ1g',
    title: 'Elephants Dream — Open Movie',
    category: 'Sci-Fi Classic',
    description: 'Surreal pioneering Blender open short film for big-screen viewing.',
  },
];

/**
 * Safely parses any YouTube URL (watch?v=, youtu.be/, embed/, shorts/) or raw 11-char ID.
 * Returns null if invalid so the player never breaks with a malformed iframe URL.
 */
export function parseYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  try {
    const url = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'youtu.be') {
      const id = url.pathname.slice(1).split('/')[0];
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }

    if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      const vParam = url.searchParams.get('v');
      if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) {
        return vParam;
      }
      const match = url.pathname.match(/^\/(?:embed|shorts|live)\/([a-zA-Z0-9_-]{11})/);
      if (match) {
        return match[1];
      }
    }
  } catch {
    return null;
  }

  return null;
}

export const CinemaModal: React.FC<CinemaModalProps> = ({
  open,
  progress,
  activeCarriedItem,
  onBuyItem,
  onUseCarriedItem,
  onSitInSeat,
  onStandUp,
  onClose,
}) => {
  // Two-step cinema flow:
  // 'selector' -> OST muted, choose movie/URL & order snacks
  // 'screening' -> Player sits in velvet chair, YouTube plays with sound replacing big screen!
  const [mode, setMode] = useState<'selector' | 'screening'>('selector');
  const [selectedVideoId, setSelectedVideoId] = useState<string>(CINEMA_PRESETS[0].videoId);
  const [selectedTitle, setSelectedTitle] = useState<string>(CINEMA_PRESETS[0].title);
  const [urlInput, setUrlInput] = useState<string>('');
  const [urlError, setUrlError] = useState<string | null>(null);
  const [lightsDimmed, setLightsDimmed] = useState<boolean>(true);
  const [snackFeedback, setSnackFeedback] = useState<string | null>(null);

  const cinemaSnacks = useMemo(
    () => SHOP_ITEMS.filter((item) => item.buildingId === 'cinema'),
    [],
  );

  if (!open) return null;

  const screeningEmbedUrl = `https://www.youtube-nocookie.com/embed/${selectedVideoId}?rel=0&modestbranding=1&autoplay=1&mute=0`;
  const watchUrl = `https://www.youtube.com/watch?v=${selectedVideoId}`;

  const startScreening = (videoId: string, title: string) => {
    setSelectedVideoId(videoId);
    setSelectedTitle(title);
    setUrlError(null);
    setMode('screening');
    onSitInSeat();
    switchAudio.playUiClick();
  };

  const handleLoadCustomUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseYouTubeVideoId(urlInput);
    if (!parsed) {
      setUrlError('Please paste a valid YouTube link or 11-character video ID.');
      return;
    }
    startScreening(parsed, `Custom YouTube Screening (${parsed})`);
  };

  const handleOrderSnack = (item: ShopItem) => {
    switchAudio.playUiClick();
    const res = onBuyItem(item);
    if (res.ok) {
      const prop = CARRIED_ITEMS.find((c) => c.id === item.carriedItemId);
      setSnackFeedback(
        `Got ${prop?.icon ?? '🍿'} ${item.name}! Equipped in your hand — enjoy during the movie!`,
      );
    } else {
      setSnackFeedback(res.reason || 'Not enough MhAC coins.');
    }
  };

  const handleFinishWatching = () => {
    setMode('selector');
    onStandUp();
    switchAudio.playUiBack();
    onClose();
  };

  // Stage 2: Seated Big-Screen Screening Mode (replaces the 3D [STAR CINEPLEX] screen with live YouTube video + sound!)
  if (mode === 'screening') {
    return (
      <div
        data-testid="cinema-screening-view"
        className={`fixed inset-0 z-40 flex flex-col justify-between transition-colors ${
          lightsDimmed ? 'bg-black/92' : 'bg-slate-950/75'
        }`}
      >
        {/* Subtle top theater bar */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-2.5 bg-gradient-to-b from-black/90 to-transparent">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-extrabold uppercase tracking-wider shrink-0">
              <Volume2 className="w-3.5 h-3.5" />
              Now Playing · Sound On
            </span>
            <span className="text-sm font-bold text-white truncate">{selectedTitle}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setLightsDimmed((prev) => !prev)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold"
            >
              <Lightbulb className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden sm:inline">{lightsDimmed ? 'Lights Dim' : 'Lights On'}</span>
            </button>
            <a
              href={watchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-rose-200 text-xs font-semibold"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">YouTube</span>
            </a>
          </div>
        </div>

        {/* Center: Giant Theater Screen framed with glowing marquee bezel */}
        <div className="flex-1 flex items-center justify-center px-3 sm:px-8 py-2 min-h-0">
          <div className="w-full max-w-5xl max-h-full aspect-video rounded-2xl overflow-hidden bg-black border-4 border-rose-500/70 shadow-[0_0_80px_rgba(225,29,72,0.35)]">
            <iframe
              key={`screen-${selectedVideoId}`}
              src={screeningEmbedUrl}
              title={selectedTitle}
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          </div>
        </div>

        {/* Bottom: Seated Chair Controls & Snack Enjoyment Bar */}
        <div className="px-4 sm:px-6 py-3 bg-gradient-to-t from-black via-black/90 to-transparent flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-rose-100">
            <span className="px-2.5 py-1 rounded-lg bg-rose-950/90 border border-rose-400/40 font-semibold">
              🪑 Seated in Velvet Chair · OST Paused
            </span>
            <button
              type="button"
              data-testid="cinema-enjoy-item-btn"
              onClick={onUseCarriedItem}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold"
            >
              <span>{activeCarriedItem.icon}</span>
              <span>{activeCarriedItem.actionLabel}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setMode('selector');
                switchAudio.playUiClick();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Change Movie / Snacks</span>
            </button>
            <button
              type="button"
              data-testid="cinema-finish-btn"
              onClick={handleFinishWatching}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold shadow-lg"
            >
              <X className="w-4 h-4" />
              <span>Finish Watching &amp; Stand Up (Resume OST)</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Stage 1: Movie Selector & Concession Bar (OST automatically silenced!)
  return (
    <div
      data-testid="cinema-modal"
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-black/88 backdrop-blur-sm"
    >
      <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-slate-950 text-white rounded-3xl border border-rose-500/40 shadow-2xl">
        {/* Marquee Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 bg-gradient-to-r from-rose-950 via-slate-950 to-indigo-950 border-b border-rose-500/30 sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-600 flex items-center justify-center shadow-lg">
              <Film className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold tracking-tight text-white flex items-center gap-2">
                Star Cineplex Movie Selector &amp; Snacks
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-400 text-slate-950">
                  MUSIC MUTED
                </span>
              </h2>
              <p className="text-xs text-rose-200">
                Pick a movie or paste any YouTube link, grab snacks, then sit in your chair to watch with sound!
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-sky-400/30 font-mono-num text-sm font-bold text-sky-200">
              <AzureCoinIcon className="w-4 h-4 shrink-0" />
              <span>{Math.round(progress.azureCoins)} MhAC</span>
            </div>
            <button
              type="button"
              aria-label="Close Star Cineplex"
              onClick={handleFinishWatching}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 p-4 sm:p-5">
          {/* Left 2 Columns: Movie Selector & Custom YouTube URL */}
          <div className="lg:col-span-2 space-y-4">
            {/* Custom YouTube URL Input */}
            <form onSubmit={handleLoadCustomUrl} className="space-y-2 p-4 rounded-2xl bg-slate-900/75 border border-white/10">
              <label className="text-xs font-bold uppercase tracking-wider text-rose-300 block">
                Paste Any YouTube Video or Link
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  data-testid="cinema-url-input"
                  value={urlInput}
                  onChange={(e) => {
                    setUrlInput(e.target.value);
                    if (urlError) setUrlError(null);
                  }}
                  placeholder="https://youtube.com/watch?v=... or video ID"
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-rose-400"
                />
                <button
                  type="submit"
                  data-testid="cinema-play-btn"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold shrink-0"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Sit &amp; Watch</span>
                </button>
              </div>
              {urlError && (
                <p className="text-xs text-amber-300 font-semibold">{urlError}</p>
              )}
            </form>

            {/* Preloaded Screenings */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Preloaded Movies (Click to Sit &amp; Watch on Big Screen)</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {CINEMA_PRESETS.map((preset) => {
                  const active = selectedVideoId === preset.videoId;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      data-testid={`cinema-preset-${preset.id}`}
                      onClick={() => startScreening(preset.videoId, preset.title)}
                      className={`text-left p-3.5 rounded-2xl border transition-all group ${
                        active
                          ? 'bg-rose-600/20 border-rose-400 text-white'
                          : 'bg-slate-900/80 border-white/10 hover:border-rose-400/60 hover:bg-slate-900 text-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                          {preset.category}
                        </span>
                        <Play className="w-3.5 h-3.5 text-rose-400 group-hover:scale-110 transition-transform fill-current" />
                      </div>
                      <div className="font-bold text-sm text-white leading-snug">
                        {preset.title}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1 line-clamp-2">
                        {preset.description}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              data-testid="cinema-sit-watch-btn"
              onClick={() => startScreening(selectedVideoId, selectedTitle)}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white font-display font-extrabold text-sm shadow-xl flex items-center justify-center gap-2 transition-transform active:scale-99"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>Sit in Chair &amp; Watch &ldquo;{selectedTitle}&rdquo; on Big Screen</span>
            </button>
          </div>

          {/* Right Column: Concession Bar */}
          <div className="space-y-3 bg-slate-900/70 p-4 rounded-2xl border border-amber-400/20">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-amber-300 flex items-center gap-2">
                <Popcorn className="w-5 h-5" />
                <span>Concession Bar</span>
              </h3>
              <ShoppingBag className="w-4 h-4 text-rose-300" />
            </div>

            <div className="p-2.5 rounded-xl bg-slate-950 border border-sky-400/30 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xl leading-none">{activeCarriedItem.icon}</span>
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                    In Hand
                  </div>
                  <div className="text-xs font-bold text-white truncate">
                    {activeCarriedItem.name}
                  </div>
                </div>
              </div>
              <button
                type="button"
                data-testid="cinema-enjoy-item-btn"
                onClick={() => {
                  onUseCarriedItem();
                  setSnackFeedback(`${activeCarriedItem.icon} Enjoyed ${activeCarriedItem.name}!`);
                }}
                className="px-2 py-1 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-[11px] font-bold shrink-0"
              >
                {activeCarriedItem.actionLabel}
              </button>
            </div>

            {snackFeedback && (
              <div className="p-2.5 rounded-xl bg-emerald-950/80 border border-emerald-400/40 text-emerald-200 text-xs font-semibold">
                {snackFeedback}
              </div>
            )}

            <div className="space-y-2">
              {cinemaSnacks.map((item) => {
                const prop = CARRIED_ITEMS.find((c) => c.id === item.carriedItemId);
                return (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-xl bg-slate-950/90 border border-white/10 space-y-1.5"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-xl leading-none">{prop?.icon ?? '🍿'}</span>
                      <div>
                        <div className="text-xs font-bold text-white leading-tight">
                          {item.name}
                        </div>
                        <div className="text-[10px] text-slate-400 leading-snug line-clamp-1">
                          {item.description}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid={`buy-cinema-${item.id}`}
                      onClick={() => handleOrderSnack(item)}
                      className="w-full py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1 transition-transform active:scale-95"
                    >
                      <AzureCoinIcon className="w-4 h-4 shrink-0" />
                      <span>Order · {item.price} MhAC</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
