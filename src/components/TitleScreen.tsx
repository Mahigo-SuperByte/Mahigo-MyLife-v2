import React from 'react';
import {
  Globe,
  Settings,
  Sparkles,
  UserCheck,
  UserCircle,
  KeyRound,
  Music,
  Volume2,
  VolumeX,
  Newspaper,
  Info,
} from 'lucide-react';
import { getUiStrings } from '../game/i18n';
import { OST_TRACKS } from '../game/worldData';
import type { OstTrackId } from '../game/types';
import { switchAudio } from '../audio/switchAudio';

interface TitleScreenProps {
  country: string;
  miiName: string;
  miiSourceId: string;
  language: string;
  cloudUserEmail: string | null;
  worldCode: string;
  ostTrack: OstTrackId;
  muted: boolean;
  onSelectTrack: (track: OstTrackId) => void;
  onToggleMute: () => void;
  onCountryChange: (country: string) => void;
  onOpenAvatarStudio: () => void;
  onOpenSettings: () => void;
  onOpenAccount: () => void;
  onOpenNews: () => void;
  onOpenAbout: () => void;
  onStart: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  country,
  miiName,
  miiSourceId,
  language,
  cloudUserEmail,
  worldCode,
  ostTrack,
  muted,
  onSelectTrack,
  onToggleMute,
  onCountryChange,
  onOpenAvatarStudio,
  onOpenSettings,
  onOpenAccount,
  onOpenNews,
  onOpenAbout,
  onStart,
}) => {
  const t = getUiStrings(language);
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-10 pointer-events-none">
      {/* Top Affiliation Line with Official Flag emblem */}
      <div className="flex items-center justify-between">
        <div className="pointer-events-auto inline-flex items-center gap-2.5 bg-slate-950/85 text-white px-4 py-2 rounded-xl border border-sky-400/30 shadow-lg">
          <svg viewBox="0 0 36 24" className="w-7 h-5 rounded-xs border border-amber-300/90 shrink-0" aria-label="Official Flag of Mahigo MyLife">
            <rect width="36" height="24" fill="#0284c7" />
            <rect x="1.5" y="1.5" width="33" height="21" fill="none" stroke="#fbbf24" strokeWidth="1.2" />
            <circle cx="18" cy="11.5" r="6" fill="none" stroke="#fef08a" strokeWidth="1.1" />
            <ellipse cx="18" cy="11.5" rx="9.5" ry="3" fill="none" stroke="#fbbf24" strokeWidth="0.9" transform="rotate(-22 18 11.5)" />
            <text x="18" y="14.2" textAnchor="middle" fill="#fef08a" fontSize="8" fontWeight="900" fontFamily="Outfit, sans-serif">M</text>
          </svg>
          <Globe className="w-4 h-4 text-sky-400" />
          <span className="text-xs font-semibold tracking-wide">
            Mahigo Internationals (SAARC &amp; ASEAN) · Virtual Plaza
          </span>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2">
          {/* Title Screen OST Player */}
          <div
            data-testid="title-ost-bar"
            className="inline-flex items-center gap-1.5 bg-slate-950/90 text-white px-2.5 py-1.5 rounded-xl border border-sky-400/35 shadow-lg"
          >
            <Music className="w-4 h-4 text-amber-300 shrink-0" />
            <select
              data-testid="title-ost-select"
              aria-label="Select Title Screen OST"
              value={ostTrack}
              onChange={(e) => {
                switchAudio.unlock();
                switchAudio.startMusic();
                switchAudio.playUiClick();
                onSelectTrack(e.target.value as OstTrackId);
              }}
              className="bg-transparent text-xs font-semibold text-white focus:outline-none cursor-pointer max-w-[138px]"
            >
              {OST_TRACKS.map((tr) => (
                <option key={tr.id} value={tr.id} className="bg-slate-900 text-white">
                  {tr.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              data-testid="title-ost-toggle-btn"
              aria-label={muted ? 'Play Title Screen OST' : 'Mute Title Screen OST'}
              title={muted ? 'Play OST' : 'Mute OST'}
              onClick={() => {
                switchAudio.unlock();
                if (muted) {
                  switchAudio.startMusic();
                }
                onToggleMute();
              }}
              className="p-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 text-sky-200 transition-colors"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-sky-300" />}
            </button>
          </div>

          <button
            type="button"
            data-testid="title-news-btn"
            onClick={() => {
              switchAudio.playUiClick();
              onOpenNews();
            }}
            className="inline-flex items-center gap-1.5 bg-red-600/95 hover:bg-red-500 text-white px-3.5 py-2.5 rounded-xl border border-red-300/60 shadow-lg text-xs font-bold transition-transform active:scale-95 whitespace-nowrap"
          >
            <Newspaper className="w-4 h-4 text-amber-200" />
            <span>News &amp; Updates</span>
          </button>

          <button
            type="button"
            data-testid="title-about-btn"
            onClick={() => {
              switchAudio.playUiClick();
              onOpenAbout();
            }}
            className="inline-flex items-center gap-1.5 bg-sky-700/95 hover:bg-sky-600 text-white px-3.5 py-2.5 rounded-xl border border-sky-300/55 shadow-lg text-xs font-bold transition-transform active:scale-95 whitespace-nowrap"
          >
            <Info className="w-4 h-4 text-sky-200" />
            <span>About Us</span>
          </button>

          <button
            type="button"
            onClick={() => {
              switchAudio.playUiClick();
              onOpenAccount();
            }}
            className="inline-flex items-center gap-1.5 bg-slate-950/88 hover:bg-slate-900 text-white px-3.5 py-2.5 rounded-xl border border-sky-400/35 shadow-lg text-xs font-semibold transition-transform active:scale-95 whitespace-nowrap"
          >
            <UserCircle className="w-4 h-4 text-sky-400" />
            <span>{cloudUserEmail ? cloudUserEmail.split('@')[0] : 'Sign In / Sign Up'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              switchAudio.playUiClick();
              onOpenSettings();
            }}
            aria-label={t.settings}
            className="inline-flex items-center gap-1.5 bg-slate-950/88 hover:bg-slate-900 text-white px-3 py-2.5 rounded-xl border border-white/20 shadow-lg text-xs font-semibold transition-transform active:scale-95 whitespace-nowrap"
          >
            <Settings className="w-4 h-4 text-sky-300" />
            <span className="hidden sm:inline">{t.settings}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              switchAudio.playUiClick();
              onOpenAvatarStudio();
            }}
            className="inline-flex items-center gap-2 bg-white/95 hover:bg-sky-50 text-slate-900 px-4 py-2.5 rounded-xl border border-slate-200 shadow-lg text-sm font-semibold transition-transform active:scale-95 whitespace-nowrap"
          >
            <UserCheck className="w-4 h-4 text-sky-600" />
            <span>Customize Mii ({miiName})</span>
          </button>
        </div>
      </div>

      {/* Main Title Emblem & Start Card over calm lower-left negative space */}
      <div className="max-w-xl pointer-events-auto bg-slate-950/88 text-white p-6 md:p-8 rounded-2xl border border-sky-400/25 shadow-2xl">
        {/* Official Glossy Title Screen Game Logo Lockup */}
        <div className="mb-5" data-testid="title-main-logo">
          <svg
            viewBox="0 0 490 128"
            className="w-full max-w-[440px] h-auto drop-shadow-[0_6px_16px_rgba(14,165,233,0.45)]"
            role="img"
            aria-label="Mahigo MyLife Official Logo"
          >
            <defs>
              <linearGradient id="mlGlobeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#38bdf8" />
                <stop offset="55%" stopColor="#0284c7" />
                <stop offset="100%" stopColor="#1d4ed8" />
              </linearGradient>
              <linearGradient id="mlWordGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="58%" stopColor="#e0f2fe" />
                <stop offset="100%" stopColor="#7dd3fc" />
              </linearGradient>
              <linearGradient id="mlGoldGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#fde047" />
                <stop offset="50%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#fde047" />
              </linearGradient>
              <linearGradient id="mlRibbonGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#059669" />
                <stop offset="50%" stopColor="#0ea5e9" />
                <stop offset="100%" stopColor="#e11d48" />
              </linearGradient>
            </defs>

            {/* Emblem Crest Badge */}
            <g transform="translate(8, 12)">
              <rect x="0" y="0" width="96" height="96" rx="26" fill="url(#mlGlobeGrad)" stroke="#fde047" strokeWidth="4" />
              <ellipse cx="48" cy="48" rx="40" ry="13" fill="none" stroke="url(#mlGoldGrad)" strokeWidth="4" transform="rotate(-24 48 48)" />
              <circle cx="48" cy="48" r="28" fill="none" stroke="#ffffff" strokeWidth="3.5" />
              <ellipse cx="48" cy="48" rx="13" ry="28" fill="none" stroke="#bae6fd" strokeWidth="2.5" />
              <line x1="20" y1="48" x2="76" y2="48" stroke="#bae6fd" strokeWidth="2.5" />
              {/* Sparkling Star Crown */}
              <polygon points="48,4 52,14 62,14 54,20 57,30 48,24 39,30 42,20 34,14 44,14" fill="#fde047" stroke="#0f172a" strokeWidth="1.2" />
              {/* Center M Monogram */}
              <text x="48" y="57" textAnchor="middle" fill="#fef08a" stroke="#0f172a" strokeWidth="2" paintOrder="stroke" fontFamily="Outfit, sans-serif" fontWeight="900" fontSize="28">M</text>
            </g>

            {/* Glossy 3D Extruded Wordmark */}
            <text
              x="122"
              y="55"
              fill="#0284c7"
              stroke="#0f172a"
              strokeWidth="9"
              strokeLinejoin="round"
              paintOrder="stroke"
              fontFamily="Outfit, sans-serif"
              fontWeight="900"
              fontSize="44"
              letterSpacing="-1"
            >
              Mahigo
            </text>
            <text
              x="122"
              y="52"
              fill="url(#mlWordGrad)"
              fontFamily="Outfit, sans-serif"
              fontWeight="900"
              fontSize="44"
              letterSpacing="-1"
            >
              Mahigo
            </text>

            <text
              x="292"
              y="55"
              fill="#f59e0b"
              stroke="#0f172a"
              strokeWidth="9"
              strokeLinejoin="round"
              paintOrder="stroke"
              fontFamily="Outfit, sans-serif"
              fontWeight="900"
              fontSize="44"
              letterSpacing="-1"
            >
              MyLife
            </text>
            <text
              x="292"
              y="52"
              fill="#fef08a"
              fontFamily="Outfit, sans-serif"
              fontWeight="900"
              fontSize="44"
              letterSpacing="-1"
            >
              MyLife
            </text>

            {/* Subtitle Ribbon */}
            <rect x="122" y="69" width="352" height="24" rx="12" fill="url(#mlRibbonGrad)" stroke="#ffffff" strokeWidth="1.5" />
            <text
              x="298"
              y="85.5"
              textAnchor="middle"
              fill="#ffffff"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="800"
              fontSize="12"
              letterSpacing="1.6"
            >
              SAARC &amp; ASEAN · VIRTUAL PLAZA
            </text>

            {/* Playful Twinkle Dots */}
            <circle cx="468" cy="24" r="4" fill="#fde047" />
            <circle cx="456" cy="14" r="2.5" fill="#38bdf8" />
            <text x="298" y="114" textAnchor="middle" fill="#7dd3fc" fontFamily="Plus Jakarta Sans, sans-serif" fontWeight="700" fontSize="10.5" letterSpacing="0.8">
              AFFILIATED TO MAHIGO INTERNATIONALS · 3D MII WORLD
            </text>
          </svg>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
          <div>
            <label
              htmlFor="title-country-select"
              className="block text-xs font-medium text-sky-200 mb-1.5"
            >
              {t.livingCountry}
            </label>
            <select
              id="title-country-select"
              value={country}
              onChange={(e) => {
                switchAudio.playUiClick();
                onCountryChange(e.target.value);
              }}
              className="w-full bg-slate-900 text-white text-sm font-medium px-3 py-2.5 rounded-xl border border-slate-700 focus:outline-none focus:border-sky-400"
            >
              <optgroup label="⭐ SAARC Member Countries (South Asia)">
                <option value="Bangladesh">🇧🇩 Bangladesh</option>
                <option value="Afghanistan">🇦🇫 Afghanistan</option>
                <option value="Pakistan">🇵🇰 Pakistan</option>
                <option value="India">🇮🇳 India</option>
                <option value="Sri Lanka">🇱🇰 Sri Lanka</option>
                <option value="Nepal">🇳🇵 Nepal</option>
                <option value="Bhutan">🇧🇹 Bhutan</option>
                <option value="Maldives">🇲🇻 Maldives</option>
              </optgroup>
              <optgroup label="🌏 ASEAN Member Countries (Southeast Asia)">
                <option value="Brunei">🇧🇳 Brunei</option>
                <option value="Cambodia">🇰🇭 Cambodia</option>
                <option value="Indonesia">🇮🇩 Indonesia</option>
                <option value="Laos">🇱🇦 Laos</option>
                <option value="Malaysia">🇲🇾 Malaysia</option>
                <option value="Myanmar">🇲🇲 Myanmar</option>
                <option value="Philippines">🇵🇭 Philippines</option>
                <option value="Singapore">🇸🇬 Singapore</option>
                <option value="Thailand">🇹🇭 Thailand</option>
                <option value="Vietnam">🇻🇳 Vietnam</option>
              </optgroup>
              <optgroup label="🌍 Global Nations">
                <option value="Japan">🇯🇵 Japan</option>
                <option value="United States">🇺🇸 United States</option>
                <option value="United Kingdom">🇬🇧 United Kingdom</option>
                <option value="Canada">🇨🇦 Canada</option>
                <option value="South Korea">🇰🇷 South Korea</option>
                <option value="Germany">🇩🇪 Germany</option>
                <option value="France">🇫🇷 France</option>
                <option value="Brazil">🇧🇷 Brazil</option>
                <option value="Australia">🇦🇺 Australia</option>
                <option value="Italy">🇮🇹 Italy</option>
                <option value="Spain">🇪🇸 Spain</option>
              </optgroup>
            </select>
          </div>

          <div className="bg-slate-900/90 px-3.5 py-2.5 rounded-xl border border-slate-800 flex flex-col justify-center">
            <span className="text-[11px] text-slate-400 font-medium">Active Mii Profile</span>
            <span className="text-sm font-semibold text-white truncate">
              {miiName} · {miiSourceId}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={() => {
              switchAudio.unlock();
              switchAudio.playInteractChime();
              onStart();
            }}
            className="flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 bg-sky-500 hover:bg-sky-400 text-slate-950 font-display font-bold text-base px-6 py-3.5 rounded-xl shadow-lg transition-transform active:scale-95 whitespace-nowrap"
          >
            <Sparkles className="w-5 h-5" />
            <span>{t.play}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              switchAudio.playUiClick();
              onOpenAvatarStudio();
            }}
            className="px-4 py-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold border border-slate-700 transition-colors whitespace-nowrap"
          >
            {t.miiStudio}
          </button>
        </div>

        {worldCode && (
          <div className="mt-4 flex items-center justify-between gap-2 bg-slate-900/90 px-3 py-2 rounded-xl border border-sky-400/20 text-[11px]">
            <span className="inline-flex items-center gap-1.5 text-sky-300 font-semibold shrink-0">
              <KeyRound className="w-3.5 h-3.5" />
              <span>{t.worldCode}:</span>
            </span>
            <span className="font-mono text-white truncate">{worldCode}</span>
            <button
              type="button"
              onClick={() => {
                switchAudio.playUiClick();
                onOpenAccount();
              }}
              className="text-sky-300 hover:text-sky-200 font-bold shrink-0"
            >
              Join / Save
            </button>
          </div>
        )}
      </div>

      {/* Bottom Branding Row (ESRB Everyone + Mahir + SonarBangla), Control Hint & Disclaimer */}
      <div className="flex flex-col items-center gap-2">
        <div
          data-testid="title-branding-bar"
          className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 bg-white/95 px-4 py-2 rounded-xl border border-slate-300 shadow-xl"
        >
          {/* ESRB Rating: EVERYONE (E) */}
          <div
            data-testid="esrb-rating-badge"
            aria-label="ESRB Rating: Everyone"
            className="flex items-stretch border-2 border-black bg-white text-black rounded-[2px] overflow-hidden leading-none select-none shrink-0"
          >
            <div className="bg-black text-white px-1.5 py-1 flex items-center justify-center text-[7px] font-black tracking-tight [writing-mode:vertical-rl] rotate-180">
              ESRB
            </div>
            <div className="flex flex-col items-center justify-center px-2 py-0.5 min-w-[46px]">
              <span className="text-[7px] font-black tracking-tight uppercase">EVERYONE</span>
              <span className="text-2xl font-black leading-[0.9] -my-0.5 font-sans">E</span>
              <span className="text-[5.5px] font-bold tracking-tight">Mild Fantasy</span>
            </div>
          </div>

          <div className="h-7 w-px bg-slate-300 hidden sm:block" aria-hidden="true" />

          {/* Mahir Logo (Amaranth font, bold black) */}
          <div
            data-testid="mahir-logo"
            aria-label="Mahir Logo"
            className="text-2xl sm:text-[26px] font-bold text-black tracking-tight leading-none select-none px-1"
            style={{ fontFamily: "'Amaranth', sans-serif" }}
          >
            Mahir
          </div>

          <div className="h-7 w-px bg-slate-300 hidden sm:block" aria-hidden="true" />

          {/* SonarBangla Logo (Green text, 'o' replaced with circular Bangladesh flag) */}
          <div
            data-testid="sonarbangla-logo"
            aria-label="SonarBangla Logo"
            className="inline-flex items-center text-xl sm:text-[22px] font-extrabold tracking-tight leading-none select-none px-1"
            style={{ color: '#006a4e', fontFamily: "'Outfit', sans-serif" }}
          >
            <span>S</span>
            <svg
              viewBox="0 0 24 24"
              className="w-[0.78em] h-[0.78em] mx-[0.02em] inline-block shrink-0"
              role="img"
              aria-label="o (Bangladesh flag)"
            >
              <circle cx="12" cy="12" r="11.2" fill="#006a4e" stroke="#004d38" strokeWidth="0.8" />
              <circle cx="10.8" cy="12" r="5.3" fill="#f42a41" />
            </svg>
            <span>narBangla</span>
          </div>
        </div>

        <p className="text-xs font-medium text-slate-900 bg-white/90 px-4 py-1.5 rounded-lg shadow text-center">
          WASD Move · Shift / Ctrl Run &amp; Sprint · Space Jump · V POV · Q Use · M Map · X Drop/Pickup · E Interact
        </p>
        <p className="text-[11px] font-semibold text-white bg-slate-950/80 px-3.5 py-1 rounded-lg border border-white/15 shadow text-center">
          This Game is Created by Nintendo of Bangladesh (SonarBangla). · {t.nintendoDisclaimer}
        </p>
      </div>
    </div>
  );
};
