import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Newspaper,
  Pause,
  Play,
  Radio,
  Sparkles,
  Tag,
  Tv,
  X,
} from 'lucide-react';
import {
  CURRENT_GAME_VERSION,
  DAILY_ADS,
  LATEST_NEWS_CHANGELOG,
  getBreakingNewsTickerText,
  getMyLifeTvPlaylist,
  type NewsCategory,
} from '../game/mylifeMedia';
import type { DayCycleConfig } from '../game/types';
import { switchAudio } from '../audio/switchAudio';

export type MyLifeTvTab = 'live' | 'news' | 'ads' | 'changelog';

interface MyLifeTvModalProps {
  open: boolean;
  initialTab?: MyLifeTvTab;
  dayCycle: DayCycleConfig;
  onClose: () => void;
}

const CATEGORY_STYLE: Record<NewsCategory, string> = {
  BREAKING: 'bg-red-600 text-white border-red-400/70',
  BUILDING: 'bg-emerald-600 text-white border-emerald-400/70',
  FEATURE: 'bg-sky-600 text-white border-sky-400/70',
  UPDATE: 'bg-indigo-600 text-white border-indigo-400/70',
  VEHICLE: 'bg-amber-500 text-slate-950 border-amber-300/70',
  FIX: 'bg-violet-600 text-white border-violet-400/70',
};

export const MyLifeTvModal: React.FC<MyLifeTvModalProps> = ({
  open,
  initialTab = 'live',
  dayCycle,
  onClose,
}) => {
  const [tab, setTab] = useState<MyLifeTvTab>(initialTab);
  const [playing, setPlaying] = useState(true);
  const [progIdx, setProgIdx] = useState(0);
  const [tickerOffset, setTickerOffset] = useState(0);

  const playlist = useMemo(() => getMyLifeTvPlaylist(), []);
  const tickerText = useMemo(() => getBreakingNewsTickerText(), []);
  const breakingItems = useMemo(
    () => LATEST_NEWS_CHANGELOG.filter((n) => n.isBreaking),
    [],
  );

  useEffect(() => {
    if (open) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open || !playing || tab !== 'live') return;
    const id = window.setInterval(() => {
      setProgIdx((prev) => (prev + 1) % playlist.length);
    }, 6000);
    return () => window.clearInterval(id);
  }, [open, playing, tab, playlist.length]);

  useEffect(() => {
    if (!open) return;
    const id = window.setInterval(() => {
      setTickerOffset((prev) => (prev + 1) % 2400);
    }, 45);
    return () => window.clearInterval(id);
  }, [open]);

  if (!open) return null;

  const current = playlist[progIdx % playlist.length];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/75"
      role="dialog"
      aria-modal="true"
      aria-label="MyLife TV Channel"
      data-testid="mylife-tv-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          switchAudio.playUiClick();
          onClose();
        }
      }}
    >
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col bg-slate-950 text-white rounded-2xl border-2 border-red-500/60 shadow-2xl overflow-hidden">
        {/* Studio Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 bg-gradient-to-r from-slate-950 via-red-950 to-slate-950 border-b border-white/15">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-600 border border-red-300/70 flex items-center justify-center shadow-lg">
              <Tv className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display font-black text-lg sm:text-xl tracking-tight text-white">
                  MyLife TV
                </h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-600 text-[10px] font-black tracking-wider uppercase text-white">
                  <Radio className="w-3 h-3" />
                  CH 01 · LIVE
                </span>
              </div>
              <p className="text-[11px] text-sky-200/90 font-medium">
                Daily Ads (KFC · Krungsri · Artisan &amp; More) · Breaking News · Game Changelog {CURRENT_GAME_VERSION}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 border border-white/15 text-xs font-mono text-amber-300">
              <Clock className="w-3.5 h-3.5" />
              <span>{dayCycle.timeLabel ?? '12:00'}</span>
            </div>
            <button
              type="button"
              data-testid="mylife-tv-close-btn"
              onClick={() => {
                switchAudio.playUiClick();
                onClose();
              }}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
              aria-label="Close MyLife TV"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 px-4 sm:px-6 py-2.5 bg-slate-900 border-b border-white/10">
          {([
            { id: 'live', label: 'Live TV', icon: Tv },
            { id: 'news', label: `Breaking News (${breakingItems.length})`, icon: Newspaper },
            { id: 'ads', label: `Daily Ads (${DAILY_ADS.length})`, icon: Tag },
            { id: 'changelog', label: `Changelog (${LATEST_NEWS_CHANGELOG.length})`, icon: Sparkles },
          ] as const).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`mylife-tv-tab-${item.id}`}
                onClick={() => {
                  switchAudio.playUiClick();
                  setTab(item.id);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-red-600 text-white shadow'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Main Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-950">
          {tab === 'live' && current && (
            <div className="space-y-4">
              {/* Broadcast Monitor Screen */}
              <div
                data-testid="mylife-tv-screen"
                className="relative rounded-2xl overflow-hidden border-2 border-slate-700 shadow-2xl min-h-[260px] sm:min-h-[300px] flex flex-col justify-between"
                style={
                  current.kind === 'ad' && current.ad
                    ? {
                        background: `linear-gradient(135deg, ${current.ad.bgStart} 0%, ${current.ad.bgEnd} 100%)`,
                      }
                    : {
                        background:
                          'linear-gradient(135deg, #0f172a 0%, #1e1b4b 55%, #7f1d1d 100%)',
                      }
                }
              >
                {/* Top Corner Channel Bug */}
                <div className="flex items-center justify-between px-4 pt-4">
                  <span className="px-2.5 py-1 rounded-lg bg-slate-950/85 border border-white/20 text-[11px] font-black tracking-wide text-amber-300 uppercase">
                    {current.kind === 'ad'
                      ? `DAILY AD · ${current.ad?.category}`
                      : `NEWS · ${current.news?.version}`}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-slate-950/85 border border-sky-400/50 text-[11px] font-black text-white">
                    ● MYLIFE TV · LIVE
                  </span>
                </div>

                {/* Slide Body */}
                <div className="px-5 sm:px-8 py-5">
                  {current.kind === 'ad' && current.ad ? (
                    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
                      <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-white/15 border-4 border-amber-200/80 flex items-center justify-center text-4xl sm:text-5xl shrink-0">
                        {current.ad.icon}
                      </div>
                      <div className="space-y-1.5">
                        <p
                          className="text-xs font-black tracking-widest uppercase"
                          style={{ color: current.ad.accent }}
                        >
                          {current.ad.locationNote}
                        </p>
                        <h3 className="font-display font-black text-3xl sm:text-4xl text-white leading-tight">
                          {current.ad.brand}
                        </h3>
                        <p className="text-lg sm:text-xl font-bold text-white/95">
                          {current.ad.headline}
                        </p>
                        <p className="text-sm text-white/85 max-w-xl">
                          {current.ad.tagline}
                        </p>
                        <div className="pt-2">
                          <span
                            className="inline-block px-3.5 py-1.5 rounded-lg text-xs font-black text-slate-950 shadow"
                            style={{ backgroundColor: current.ad.accent }}
                          >
                            {current.ad.promo}
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : current.news ? (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2.5 py-1 rounded text-[11px] font-black border ${CATEGORY_STYLE[current.news.category]}`}
                        >
                          {current.news.isBreaking
                            ? '⚡ BREAKING NEWS'
                            : current.news.category}
                        </span>
                        <span className="text-xs font-semibold text-amber-300">
                          {current.news.version} · {current.news.date}
                        </span>
                      </div>
                      <h3 className="font-display font-black text-2xl sm:text-3xl text-white leading-snug">
                        {current.news.headline}
                      </h3>
                      <p className="text-sm sm:text-base text-slate-200 max-w-2xl leading-relaxed">
                        {current.news.summary}
                      </p>
                    </div>
                  ) : null}
                </div>

                {/* Integrated Red Ticker Inside Monitor */}
                <div className="flex items-stretch bg-red-700 border-t border-red-400/50 text-xs font-bold overflow-hidden">
                  <span className="shrink-0 bg-amber-300 text-red-950 px-3 py-2 font-black tracking-wide uppercase">
                    BREAKING
                  </span>
                  <div className="relative flex-1 overflow-hidden py-2">
                    <div
                      className="whitespace-nowrap px-4 text-white"
                      style={{ transform: `translateX(-${tickerOffset}px)` }}
                    >
                      {tickerText} &nbsp;&nbsp;&nbsp; • &nbsp;&nbsp;&nbsp; {tickerText}
                    </div>
                  </div>
                </div>
              </div>

              {/* Remote Control Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 px-4 py-3 rounded-xl border border-white/10">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      switchAudio.playUiClick();
                      setProgIdx((prev) => (prev - 1 + playlist.length) % playlist.length);
                    }}
                    className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white"
                    aria-label="Previous program"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      switchAudio.playUiClick();
                      setPlaying((p) => !p);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-black"
                  >
                    {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{playing ? 'Pause Channel' : 'Resume Live'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      switchAudio.playUiClick();
                      setProgIdx((prev) => (prev + 1) % playlist.length);
                    }}
                    className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white"
                    aria-label="Next program"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <span className="text-xs font-semibold text-slate-300">
                  Program {(progIdx % playlist.length) + 1} of {playlist.length} · Synced with Plaza Billboards
                </span>
              </div>
            </div>
          )}

          {tab === 'news' && (
            <div className="space-y-3">
              <div className="px-4 py-3 rounded-xl bg-red-950/70 border border-red-500/40 text-xs text-red-100 font-medium">
                Live headlines shown across all 4 giant LED billboards in Mahigo Plaza. Latest news is updated with every new release!
              </div>
              {LATEST_NEWS_CHANGELOG.map((n) => (
                <div
                  key={n.id}
                  className="p-4 rounded-xl bg-slate-900 border border-white/10 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-black border ${CATEGORY_STYLE[n.category]}`}
                      >
                        {n.isBreaking ? 'BREAKING' : n.category}
                      </span>
                      <span className="text-xs font-bold text-amber-300">{n.version}</span>
                    </div>
                    <span className="text-[11px] text-slate-400">{n.date}</span>
                  </div>
                  <h3 className="font-display font-bold text-base text-white">{n.headline}</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">{n.summary}</p>
                </div>
              ))}
            </div>
          )}

          {tab === 'ads' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {DAILY_ADS.map((ad) => (
                <div
                  key={ad.id}
                  className="p-4 rounded-xl border border-white/20 shadow-lg flex flex-col justify-between gap-3"
                  style={{
                    background: `linear-gradient(135deg, ${ad.bgStart} 0%, ${ad.bgEnd} 100%)`,
                  }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p
                        className="text-[10px] font-black uppercase tracking-wider"
                        style={{ color: ad.accent }}
                      >
                        {ad.category}
                      </p>
                      <h3 className="font-display font-black text-xl text-white">
                        {ad.brand}
                      </h3>
                      <p className="text-sm font-bold text-white/95 mt-0.5">
                        {ad.headline}
                      </p>
                    </div>
                    <span className="text-3xl shrink-0">{ad.icon}</span>
                  </div>
                  <p className="text-xs text-white/85 leading-relaxed">{ad.tagline}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span
                      className="px-2.5 py-1 rounded text-[10px] font-black text-slate-950"
                      style={{ backgroundColor: ad.accent }}
                    >
                      {ad.promo}
                    </span>
                    <span className="text-[11px] font-semibold text-white/90">
                      {ad.locationNote}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'changelog' && (
            <div className="space-y-3" data-testid="mylife-tv-changelog-list">
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-xl bg-sky-950/60 border border-sky-400/40">
                <div>
                  <p className="text-xs font-black text-sky-200 uppercase tracking-wide">
                    Mahigo MyLife Official Changelog · {CURRENT_GAME_VERSION}
                  </p>
                  <p className="text-[11px] text-slate-300 mt-0.5">
                    Every game update is published right here as Latest News and broadcast live on MyLife TV &amp; plaza billboards.
                  </p>
                </div>
              </div>
              {LATEST_NEWS_CHANGELOG.map((n) => (
                <div
                  key={n.id}
                  className="p-4 rounded-xl bg-slate-900 border border-slate-800 hover:border-sky-500/40 transition-colors"
                >
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-amber-300 font-mono text-[11px] font-bold">
                      {n.version}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-black border ${CATEGORY_STYLE[n.category]}`}
                    >
                      {n.category}
                    </span>
                    <span className="text-[11px] text-slate-400 ml-auto">{n.date}</span>
                  </div>
                  <h3 className="font-display font-bold text-sm sm:text-base text-white">
                    {n.headline}
                  </h3>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">{n.summary}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
