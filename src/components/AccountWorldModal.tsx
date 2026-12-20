import React, { useState } from 'react';
import { X, KeyRound, Copy, Check, Save, Users, LogOut, ShieldCheck, Server } from 'lucide-react';
import type { SavedWorldCodeRecord } from '../game/worldCode';
import { switchAudio } from '../audio/switchAudio';

interface AccountWorldModalProps {
  open: boolean;
  worldCode: string;
  cloudUserEmail: string | null;
  cloudUserName: string | null;
  authProvider: 'server' | 'firebase' | null;
  savedFriendCodes: SavedWorldCodeRecord[];
  onSignInServer: (email: string, password: string) => Promise<void>;
  onSignUpServer: (email: string, password: string, displayName: string) => Promise<void>;
  onSignInEmail: (email: string, password: string) => Promise<void>;
  onSignUpEmail: (email: string, password: string, displayName: string) => Promise<void>;
  onSignInGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSaveWorldCode: () => void;
  onJoinWorldCode: (rawCode: string) => { ok: boolean; message: string };
  onClose: () => void;
}

export const AccountWorldModal: React.FC<AccountWorldModalProps> = ({
  open,
  worldCode,
  cloudUserEmail,
  cloudUserName,
  authProvider,
  savedFriendCodes,
  onSignInServer,
  onSignUpServer,
  onSignInEmail,
  onSignUpEmail,
  onSignInGoogle,
  onSignOut,
  onSaveWorldCode,
  onJoinWorldCode,
  onClose,
}) => {
  const [providerTab, setProviderTab] = useState<'server' | 'firebase'>(() => {
    try {
      const saved = localStorage.getItem('mahigo_auth_provider_pref');
      return saved === 'firebase' ? 'firebase' : 'server';
    } catch {
      return 'server';
    }
  });
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [joinInput, setJoinInput] = useState('');
  const [joinMsg, setJoinMsg] = useState<{ ok: boolean; message: string } | null>(null);

  if (!open) return null;

  const selectProviderTab = (tab: 'server' | 'firebase') => {
    setProviderTab(tab);
    setError(null);
    try {
      localStorage.setItem('mahigo_auth_provider_pref', tab);
    } catch {
      // ignore storage failure
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanEmail = email.trim();
    if (!cleanEmail || password.length < 6) {
      setError('Enter a valid email and a password of at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      if (providerTab === 'server') {
        if (mode === 'signup') {
          await onSignUpServer(cleanEmail, password, displayName.trim() || cleanEmail.split('@')[0]);
        } else {
          await onSignInServer(cleanEmail, password);
        }
      } else {
        if (mode === 'signup') {
          await onSignUpEmail(cleanEmail, password, displayName.trim() || cleanEmail.split('@')[0]);
        } else {
          await onSignInEmail(cleanEmail, password);
        }
      }
      switchAudio.playInteractChime();
      setPassword('');
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err && typeof (err as { code?: unknown }).code === 'string'
          ? (err as { code: string }).code
          : '';
      if (code === 'auth/email-already-in-use' || code === 'email_already_in_use') {
        setMode('signin');
      }
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setBusy(true);
    try {
      await onSignInGoogle();
      switchAudio.playInteractChime();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in unavailable.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = () => {
    if (!worldCode) return;
    navigator.clipboard?.writeText(worldCode).catch(() => {});
    setCopied(true);
    switchAudio.playUiClick();
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-label="Mahigo Account and World Code"
        className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
      >
        <div className="flex items-center justify-between px-5 py-4 bg-sky-600 text-white">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5" />
            <div>
              <h2 className="font-display text-lg font-bold leading-tight">Mahigo Account</h2>
              <p className="text-[11px] text-sky-100">
                Server Auth (Render / No Firebase) &amp; Optional Google Sync
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close Account Modal"
            onClick={() => {
              switchAudio.playUiBack();
              onClose();
            }}
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto mahigo-scroll space-y-4">
          {cloudUserEmail ? (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-emerald-900">
                    Signed in as {cloudUserName || cloudUserEmail.split('@')[0]}
                  </div>
                  <div className="text-[11px] text-emerald-700 truncate">
                    {cloudUserEmail} · {authProvider === 'server' ? 'Mahigo Server Account' : 'Firebase Cloud'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void onSignOut();
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-emerald-900 text-xs font-semibold hover:bg-emerald-100 shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
              <p className="text-[11px] text-emerald-800">
                Your World Code is synced with your{' '}
                {authProvider === 'server' ? 'Mahigo Server Account' : 'Firebase Account'} and saved locally in IndexedDB.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Provider selector: Mahigo Server (No Firebase, Render ready) vs Firebase/Google */}
              <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  data-testid="auth-provider-server"
                  onClick={() => selectProviderTab('server')}
                  className={`inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] font-bold ${
                    providerTab === 'server' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600'
                  }`}
                >
                  <Server className="w-3.5 h-3.5" />
                  <span>Mahigo Server</span>
                </button>
                <button
                  type="button"
                  data-testid="auth-provider-firebase"
                  onClick={() => selectProviderTab('firebase')}
                  className={`py-1.5 rounded-lg text-[11px] font-bold ${
                    providerTab === 'firebase' ? 'bg-sky-600 text-white shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Google / Firebase
                </button>
              </div>

              {providerTab === 'server' ? (
                <div className="px-3 py-2 rounded-xl bg-sky-50 border border-sky-200 text-[11px] text-sky-900 leading-relaxed">
                  <strong>No Firebase needed.</strong> Works directly on Render and local hosting with encrypted server-side credentials and World Code sync.
                </div>
              ) : (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      void handleGoogleSignIn();
                    }}
                    className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-bold shadow-sm"
                  >
                    Continue with Google
                  </button>
                  <div className="flex items-center gap-2 text-[11px] text-slate-400">
                    <div className="h-px flex-1 bg-slate-200" />
                    <span>or Firebase Email / Password</span>
                    <div className="h-px flex-1 bg-slate-200" />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setError(null);
                  }}
                  className={`py-1.5 rounded-lg text-xs font-bold ${
                    mode === 'signin' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setError(null);
                  }}
                  className={`py-1.5 rounded-lg text-xs font-bold ${
                    mode === 'signup' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Sign Up
                </button>
              </div>

              <form onSubmit={handleAuthSubmit} className="space-y-2.5">
                {mode === 'signup' && (
                  <input
                    type="text"
                    name="displayName"
                    autoComplete="nickname"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Display Name (e.g. Mahir)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-sky-500"
                  />
                )}
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email address"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-sky-500"
                />
                <input
                  type="password"
                  name="password"
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password (min 6 chars)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-sky-500"
                />
                {error && (
                  <div
                    role="alert"
                    className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium leading-relaxed"
                  >
                    {error}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 disabled:opacity-60 text-white text-sm font-bold"
                >
                  {busy
                    ? 'Please wait...'
                    : mode === 'signup'
                      ? providerTab === 'server'
                        ? 'Create Server Account'
                        : 'Create Firebase Account'
                      : providerTab === 'server'
                        ? 'Sign In (Mahigo Server)'
                        : 'Sign In (Firebase)'}
                </button>
              </form>
            </div>
          )}

          {/* World Code (WLD[Peer Code]) */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <KeyRound className="w-4 h-4 text-indigo-600" />
              <span>Your World Code</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                aria-label="Your World Code"
                value={worldCode || 'Generating...'}
                className="flex-1 px-2.5 py-2 rounded-lg bg-white border border-slate-300 font-mono text-[11px] text-slate-900"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="p-2 rounded-lg bg-slate-900 text-white hover:bg-slate-800 shrink-0"
                aria-label="Copy World Code"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={onSaveWorldCode}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shrink-0"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save</span>
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setJoinMsg(onJoinWorldCode(joinInput));
              }}
              className="flex items-center gap-2 pt-1"
            >
              <input
                type="text"
                value={joinInput}
                onChange={(e) => setJoinInput(e.target.value)}
                placeholder="Friend code: WLD..."
                className="flex-1 px-2.5 py-2 rounded-lg bg-white border border-slate-300 text-xs focus:outline-none focus:border-indigo-500"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-sky-500 hover:bg-sky-600 text-white text-xs font-bold shrink-0"
              >
                <Users className="w-3.5 h-3.5" />
                <span>Join</span>
              </button>
            </form>
            {joinMsg && (
              <p className={`text-[11px] font-medium ${joinMsg.ok ? 'text-emerald-700' : 'text-rose-600'}`}>
                {joinMsg.message}
              </p>
            )}
            {savedFriendCodes.length > 0 && (
              <div className="pt-2 border-t border-slate-200 space-y-1">
                <div className="text-[11px] font-semibold text-slate-500">Recent Friends (IndexedDB)</div>
                {savedFriendCodes.slice(0, 3).map((fc) => (
                  <div key={fc.key} className="flex items-center justify-between text-[11px] bg-white px-2 py-1 rounded border border-slate-200">
                    <span className="font-mono truncate">{fc.worldCode}</span>
                    <button
                      type="button"
                      onClick={() => setJoinMsg(onJoinWorldCode(fc.worldCode))}
                      className="text-sky-600 font-bold ml-2 shrink-0"
                    >
                      Join
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
