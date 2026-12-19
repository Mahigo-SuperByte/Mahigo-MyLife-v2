import React, { useState } from 'react';
import {
  X,
  Volume2,
  VolumeX,
  Globe,
  KeyRound,
  Copy,
  Check,
  UserCircle,
  Save,
  Users,
  Type,
  Clock,
} from 'lucide-react';
import type { AppSettings } from '../game/types';
import { SUPPORTED_LANGUAGES, getUiStrings } from '../game/i18n';
import { GAME_FONTS } from '../game/fonts';
import type { SavedWorldCodeRecord } from '../game/worldCode';
import { switchAudio } from '../audio/switchAudio';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  worldCode: string;
  cloudUserEmail: string | null;
  savedFriendCodes: SavedWorldCodeRecord[];
  onChangeSettings: (next: AppSettings) => void;
  onSaveWorldCode: () => void;
  onJoinWorldCode: (rawCode: string) => { ok: boolean; message: string };
  onOpenAccount: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  worldCode,
  cloudUserEmail,
  savedFriendCodes,
  onChangeSettings,
  onSaveWorldCode,
  onJoinWorldCode,
  onOpenAccount,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);
  const [joinInput, setJoinInput] = useState('');
  const [joinStatus, setJoinStatus] = useState<{ ok: boolean; message: string } | null>(null);

  if (!open) return null;

  const t = getUiStrings(settings.language);

  const handleCopy = () => {
    if (!worldCode) return;
    navigator.clipboard?.writeText(worldCode).catch(() => {});
    setCopied(true);
    switchAudio.playUiClick();
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onJoinWorldCode(joinInput);
    setJoinStatus(res);
    if (res.ok) {
      switchAudio.playInteractChime();
      setJoinInput('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-label="Game Settings"
        className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[86vh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-900 text-white">
          <div>
            <h2 className="font-display text-lg font-bold">{t.settings}</h2>
            <p className="text-xs text-sky-300">Audio, Language (Afrikaans–Zulu) &amp; World Code</p>
          </div>
          <button
            type="button"
            aria-label="Close Settings"
            onClick={() => {
              switchAudio.playUiBack();
              onClose();
            }}
            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto mahigo-scroll space-y-5">
          {/* Music On/Off Toggle */}
          <div className="flex items-center justify-between p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${settings.musicEnabled ? 'bg-sky-100 text-sky-700' : 'bg-rose-100 text-rose-700'}`}>
                {settings.musicEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
              </div>
              <div>
                <div className="text-sm font-bold text-slate-900">{t.music}</div>
                <div className="text-xs text-slate-500">
                  {settings.musicEnabled ? 'Synced OST plays automatically' : 'Background music turned off (SFX kept on)'}
                </div>
              </div>
            </div>
            <button
              type="button"
              data-testid="settings-music-toggle"
              aria-pressed={settings.musicEnabled}
              onClick={() => {
                switchAudio.playUiClick();
                onChangeSettings({ ...settings, musicEnabled: !settings.musicEnabled });
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold border transition-colors ${
                settings.musicEnabled
                  ? 'bg-sky-500 border-sky-600 text-white hover:bg-sky-600'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {settings.musicEnabled ? t.musicOn : t.musicOff}
            </button>
          </div>

          {/* Time Sync Clock Toggle (ON: Live Country Time e.g. UTC+6 -> World Time, OFF: EWC Easiest World Clock -> World Time) */}
          <div className="flex items-center justify-between p-4 rounded-xl bg-slate-50 border border-slate-200 gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`p-2 rounded-lg shrink-0 ${
                  settings.timeSyncClock !== false
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-amber-100 text-amber-700'
                }`}
              >
                <Clock className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-900">Time Sync Clock</div>
                <div className="text-xs text-slate-500">
                  {settings.timeSyncClock !== false
                    ? 'ON · Sets live local Country Time (e.g. Bangladesh UTC+6) to World Time'
                    : 'OFF · Sets EWC (Easiest World Clock) to World Time'}
                </div>
              </div>
            </div>
            <button
              type="button"
              data-testid="settings-time-sync-toggle"
              aria-label="Time Sync Clock"
              aria-pressed={settings.timeSyncClock !== false}
              onClick={() => {
                switchAudio.playUiClick();
                const current = settings.timeSyncClock !== false;
                onChangeSettings({ ...settings, timeSyncClock: !current });
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors shrink-0 ${
                settings.timeSyncClock !== false
                  ? 'bg-emerald-600 border-emerald-700 text-white hover:bg-emerald-700'
                  : 'bg-amber-500 border-amber-600 text-slate-950 hover:bg-amber-400'
              }`}
            >
              {settings.timeSyncClock !== false ? 'ON · Live' : 'OFF · EWC'}
            </button>
          </div>

          {/* Language Selector (Afrikaans to Zulu, including Bengali) */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <label
              htmlFor="settings-language-select"
              className="flex items-center gap-2 text-sm font-bold text-slate-900"
            >
              <Globe className="w-4 h-4 text-sky-600" />
              <span>{t.language}</span>
            </label>
            <select
              id="settings-language-select"
              data-testid="settings-language-select"
              value={settings.language}
              onChange={(e) => {
                switchAudio.playUiClick();
                onChangeSettings({ ...settings, language: e.target.value });
              }}
              className="w-full px-3 py-2.5 rounded-xl bg-white border border-slate-300 text-sm font-medium text-slate-900 focus:outline-none focus:border-sky-500"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.name} ({lang.nativeName})
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-500">
              {SUPPORTED_LANGUAGES.length} languages available from Afrikaans to Zulu — including বাংলা (Bengali).
            </p>
          </div>

          {/* Game Font Selector (Roboto, Inter, Amaranth, Atkinson, Plus Jakarta Sans, Anek, Atma, Baloo, etc.) */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <label
              htmlFor="settings-font-select"
              className="flex items-center gap-2 text-sm font-bold text-slate-900"
            >
              <Type className="w-4 h-4 text-sky-600" />
              <span>Game Font</span>
            </label>
            <select
              id="settings-font-select"
              data-testid="settings-font-select"
              value={settings.fontFamily || 'plus-jakarta'}
              onChange={(e) => {
                switchAudio.playUiClick();
                onChangeSettings({ ...settings, fontFamily: e.target.value });
              }}
              className="w-full px-3 py-2.5 rounded-xl bg-white border border-slate-300 text-sm font-medium text-slate-900 focus:outline-none focus:border-sky-500"
            >
              {GAME_FONTS.map((font) => (
                <option key={font.id} value={font.id}>
                  {font.label} — {font.note}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-500">
              Live UI &amp; Bangla font preview: Mahigo MyLife · মাহিগো মাইলাইফ
            </p>
          </div>

          {/* Mahigo Account Summary */}
          <div className="p-4 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <UserCircle className="w-5 h-5 text-sky-600 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-sky-950">{t.account}</div>
                <div className="text-[11px] text-sky-800 truncate">
                  {cloudUserEmail ? cloudUserEmail : 'Guest mode · Sign in to sync World Code'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                switchAudio.playUiClick();
                onClose();
                onOpenAccount();
              }}
              className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shrink-0"
            >
              {cloudUserEmail ? 'Manage' : 'Sign In / Up'}
            </button>
          </div>

          {/* World Code (WLD[Peer Code]) Save to IndexedDB & Account + Join Friend */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <KeyRound className="w-4 h-4 text-indigo-600" />
              <span>{t.worldCode} (WLD[Peer Code])</span>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                aria-label="Your World Code"
                value={worldCode || 'Generating peer code...'}
                className="flex-1 px-3 py-2 rounded-lg bg-white border border-slate-300 font-mono text-xs text-slate-900"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? t.copied : t.copy}</span>
              </button>
              <button
                type="button"
                title="Save World Code to IndexedDB & Account"
                onClick={() => {
                  switchAudio.playUiClick();
                  onSaveWorldCode();
                }}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shrink-0"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save</span>
              </button>
            </div>

            <form onSubmit={handleJoinSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={joinInput}
                onChange={(e) => setJoinInput(e.target.value)}
                placeholder="Paste friend code: WLDmahigo-..."
                aria-label="Friend World Code"
                className="flex-1 px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs focus:outline-none focus:border-indigo-500"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-sky-500 hover:bg-sky-600 text-white text-xs font-bold shrink-0"
              >
                <Users className="w-3.5 h-3.5" />
                <span>{t.joinFriend}</span>
              </button>
            </form>

            {joinStatus && (
              <p className={`text-[11px] font-medium ${joinStatus.ok ? 'text-emerald-700' : 'text-rose-600'}`}>
                {joinStatus.message}
              </p>
            )}

            {savedFriendCodes.length > 0 && (
              <div className="pt-2 border-t border-slate-200 space-y-1.5">
                <div className="text-[11px] font-bold text-slate-500">Saved Friend World Codes (IndexedDB)</div>
                {savedFriendCodes.slice(0, 4).map((fc) => (
                  <div key={fc.key} className="flex items-center justify-between text-[11px] bg-white px-2.5 py-1.5 rounded-lg border border-slate-200">
                    <span className="font-mono text-slate-700 truncate">{fc.worldCode}</span>
                    <button
                      type="button"
                      onClick={() => setJoinStatus(onJoinWorldCode(fc.worldCode))}
                      className="text-sky-600 hover:text-sky-800 font-bold shrink-0 ml-2"
                    >
                      Join
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Creator Credit & Disclaimer */}
          <div className="text-[11px] text-center text-slate-500 pt-1 space-y-0.5">
            <p className="font-semibold text-slate-700">
              This Game is Created by Nintendo of Bangladesh (SonarBangla).
            </p>
            <p>{t.nintendoDisclaimer}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
