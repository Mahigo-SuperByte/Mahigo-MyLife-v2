import React, { useState } from 'react';
import { X, Plane, Globe, Compass, CheckCircle2, Sparkles } from 'lucide-react';
import {
  SAARC_COUNTRIES,
  ASEAN_COUNTRIES,
  GLOBAL_COUNTRIES,
  COUNTRY_METADATA,
} from '../game/worldData';
import { switchAudio } from '../audio/switchAudio';

interface TravelModalProps {
  open: boolean;
  activeCountry: string;
  onSelectCountry: (country: string) => void;
  onClose: () => void;
}

type RegionFilter = 'all' | 'SAARC' | 'ASEAN' | 'Global';

export const TravelModal: React.FC<TravelModalProps> = ({
  open,
  activeCountry,
  onSelectCountry,
  onClose,
}) => {
  const [filter, setFilter] = useState<RegionFilter>('all');
  if (!open) return null;

  const currentMeta = COUNTRY_METADATA[activeCountry] || {
    name: activeCountry,
    flag: '🌐',
    greeting: 'Welcome!',
    capital: 'Global Plaza',
    accent: '#0284c7',
    region: 'Global',
  };

  const showSaarc = filter === 'all' || filter === 'SAARC';
  const showAsean = filter === 'all' || filter === 'ASEAN';
  const showGlobal = filter === 'all' || filter === 'Global';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-label="Mahigo Internationals (SAARC & ASEAN) Travel Portal"
        className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[84vh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-linear-to-r from-sky-600 via-blue-700 to-indigo-700 text-white">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-white/15">
              <Plane className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold">
                Mahigo Internationals · SAARC &amp; ASEAN Flight Portal
              </h2>
              <p className="text-xs text-sky-100">
                Current Origin: {currentMeta.flag} {activeCountry} · {currentMeta.greeting}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close Travel Portal"
            onClick={() => {
              switchAudio.playUiBack();
              onClose();
            }}
            className="p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/15 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center gap-1.5 px-5 py-3 bg-slate-50 border-b border-slate-200">
          {(
            [
              ['all', 'All Countries'],
              ['SAARC', `SAARC (${SAARC_COUNTRIES.length})`],
              ['ASEAN', `ASEAN (${ASEAN_COUNTRIES.length})`],
              ['Global', `Global (${GLOBAL_COUNTRIES.length})`],
            ] as Array<[RegionFilter, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                switchAudio.playUiClick();
                setFilter(key);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                filter === key
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-sky-50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto mahigo-scroll space-y-5">
          {/* Official Flag Banner */}
          <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 flex items-center gap-3.5">
            <div className="w-12 h-8 rounded-md bg-sky-600 border border-amber-300 flex items-center justify-center text-white font-bold text-xs shadow-xs shrink-0">
              M ★
            </div>
            <div className="text-xs text-sky-950">
              <span className="font-bold">Mahigo Internationals (SAARC &amp; ASEAN):</span> Connecting all 8 South Asian SAARC nations, all 10 Southeast Asian ASEAN nations, and global partners into one live 3D plaza!
            </div>
          </div>

          {/* SAARC Member Countries */}
          {showSaarc && (
            <div>
              <div className="flex items-center gap-2 mb-2.5">
                <Compass className="w-4 h-4 text-emerald-600" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  ⭐ SAARC Member Countries (South Asia · {SAARC_COUNTRIES.length})
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {SAARC_COUNTRIES.map((name) => {
                  const info = COUNTRY_METADATA[name];
                  const isCurrent = activeCountry === name;
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => {
                        switchAudio.playInteractChime();
                        onSelectCountry(name);
                        onClose();
                      }}
                      className={`flex items-center justify-between p-3 rounded-xl border text-left transition-all ${
                        isCurrent
                          ? 'bg-emerald-50 border-emerald-500 text-emerald-950 ring-2 ring-emerald-400/30'
                          : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-white hover:shadow-sm'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">{info?.flag || '🏳️'}</span>
                        <div>
                          <div className="text-sm font-bold text-slate-900">{name}</div>
                          <div className="text-[11px] text-emerald-700 font-medium">
                            {info?.greeting} · {info?.capital}
                          </div>
                        </div>
                      </div>
                      {isCurrent && <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ASEAN Member Countries */}
          {showAsean && (
            <div>
              <div className="flex items-center gap-2 mb-2.5">
                <Sparkles className="w-4 h-4 text-indigo-600" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  🌏 ASEAN Member Countries (Southeast Asia · {ASEAN_COUNTRIES.length})
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {ASEAN_COUNTRIES.map((name) => {
                  const info = COUNTRY_METADATA[name];
                  const isCurrent = activeCountry === name;
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => {
                        switchAudio.playInteractChime();
                        onSelectCountry(name);
                        onClose();
                      }}
                      className={`flex items-center justify-between p-3 rounded-xl border text-left transition-all ${
                        isCurrent
                          ? 'bg-indigo-50 border-indigo-500 text-indigo-950 ring-2 ring-indigo-400/30'
                          : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-white hover:shadow-sm'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">{info?.flag || '🏳️'}</span>
                        <div>
                          <div className="text-sm font-bold text-slate-900">{name}</div>
                          <div className="text-[11px] text-indigo-700 font-medium">
                            {info?.greeting} · {info?.capital}
                          </div>
                        </div>
                      </div>
                      {isCurrent && <CheckCircle2 className="w-5 h-5 text-indigo-600 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Global Nations */}
          {showGlobal && (
            <div>
              <div className="flex items-center gap-2 mb-2.5">
                <Globe className="w-4 h-4 text-sky-600" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  🌍 Global Partner Countries
                </h3>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {GLOBAL_COUNTRIES.map((name) => {
                  const info = COUNTRY_METADATA[name];
                  const isCurrent = activeCountry === name;
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => {
                        switchAudio.playInteractChime();
                        onSelectCountry(name);
                        onClose();
                      }}
                      className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-all ${
                        isCurrent
                          ? 'bg-sky-50 border-sky-500 text-sky-950 font-bold ring-2 ring-sky-400/30'
                          : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-white'
                      }`}
                    >
                      <span className="text-xl">{info?.flag || '🏳️'}</span>
                      <span className="text-xs truncate">{name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
