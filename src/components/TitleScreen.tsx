import React from 'react';
import { Globe, Settings, Sparkles, UserCheck, UserCircle, KeyRound } from 'lucide-react';
import { getUiStrings } from '../game/i18n';
import { switchAudio } from '../audio/switchAudio';

interface TitleScreenProps {
  country: string;
  miiName: string;
  miiSourceId: string;
  language: string;
  cloudUserEmail: string | null;
  worldCode: string;
  onCountryChange: (country: string) => void;
  onOpenAvatarStudio: () => void;
  onOpenSettings: () => void;
  onOpenAccount: () => void;
  onStart: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  country,
  miiName,
  miiSourceId,
  language,
  cloudUserEmail,
  worldCode,
  onCountryChange,
  onOpenAvatarStudio,
  onOpenSettings,
  onOpenAccount,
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
        {/* Custom Inline SVG Emblem Lockup */}
        <div className="mb-5">
          <svg
            viewBox="0 0 460 94"
            className="w-full max-w-[380px] h-auto"
            role="img"
            aria-label="Mahigo MyLife"
          >
            <rect x="2" y="10" width="68" height="68" rx="18" fill="#0ea5e9" />
            <circle cx="36" cy="44" r="22" fill="none" stroke="#ffffff" strokeWidth="3.5" />
            <ellipse cx="36" cy="44" rx="10" ry="22" fill="none" stroke="#bae6fd" strokeWidth="2.5" />
            <line x1="14" y1="44" x2="58" y2="44" stroke="#bae6fd" strokeWidth="2.5" />
            <text
              x="86"
              y="46"
              fill="#ffffff"
              fontFamily="Outfit, sans-serif"
              fontWeight="800"
              fontSize="36"
              letterSpacing="-0.5"
            >
              Mahigo MyLife
            </text>
            <text
              x="88"
              y="72"
              fill="#7dd3fc"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="600"
              fontSize="14"
              letterSpacing="1.2"
            >
              AFFILIATED TO MAHIGO INTERNATIONALS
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

      {/* Bottom Control Hint & Required Nintendo Non-Affiliation Disclaimer */}
      <div className="flex flex-col items-center gap-1.5">
        <p className="text-xs font-medium text-slate-900 bg-white/90 px-4 py-1.5 rounded-lg shadow text-center">
          WASD Move · Shift / Ctrl Run &amp; Sprint · Space Jump · V POV · Q Use · X Drop/Pickup · E Interact · Click Play Locks Cursor
        </p>
        <p className="text-[11px] font-semibold text-white bg-slate-950/80 px-3.5 py-1 rounded-lg border border-white/15 shadow text-center">
          This Game is Created by Nintendo of Bangladesh (SonarBangla). · {t.nintendoDisclaimer}
        </p>
      </div>
    </div>
  );
};
