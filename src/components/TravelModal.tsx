import React from 'react';
import { X, Plane, Globe, Compass, CheckCircle2 } from 'lucide-react';
import { SAARC_COUNTRIES, GLOBAL_COUNTRIES, COUNTRY_METADATA } from '../game/worldData';
import { switchAudio } from '../audio/switchAudio';

interface TravelModalProps {
  open: boolean;
  activeCountry: string;
  onSelectCountry: (country: string) => void;
  onClose: () => void;
}

export const TravelModal: React.FC<TravelModalProps> = ({
  open,
  activeCountry,
  onSelectCountry,
  onClose,
}) => {
  if (!open) return null;

  const currentMeta = COUNTRY_METADATA[activeCountry] || {
    name: activeCountry,
    flag: '🌐',
    greeting: 'Welcome!',
    capital: 'Global Plaza',
    accent: '#0284c7',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-label="Mahigo World & SAARC International Travel Portal"
        className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[82vh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-linear-to-r from-sky-600 to-blue-700 text-white">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-white/15">
              <Plane className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold">
                Mahigo World Flight · SAARC &amp; Global Departures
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

        {/* Content */}
        <div className="p-5 overflow-y-auto mahigo-scroll space-y-5">
          {/* Official Flag Banner */}
          <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 flex items-center gap-3.5">
            <div className="w-12 h-8 rounded-md bg-sky-600 border border-amber-300 flex items-center justify-center text-white font-bold text-xs shadow-xs">
              M ★
            </div>
            <div className="text-xs text-sky-950">
              <span className="font-bold">Official World of Mahigo MyLife:</span> Welcoming all players from Afghanistan to Bangladesh, India, Pakistan, and all SAARC &amp; world countries into one shared 3D social plaza!
            </div>
          </div>

          {/* SAARC Member Countries Section */}
          <div>
            <div className="flex items-center gap-2 mb-2.5">
              <Compass className="w-4 h-4 text-emerald-600" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                ⭐ SAARC Member Countries (South Asia)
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
                          {info?.greeting} · Capital: {info?.capital}
                        </div>
                      </div>
                    </div>
                    {isCurrent && <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Global Nations Section */}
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
        </div>
      </div>
    </div>
  );
};
