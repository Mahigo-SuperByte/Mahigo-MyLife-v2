import React, { useState } from 'react';
import { X, Send, Globe, Cloud, Wifi, WifiOff, UserPlus, Check, KeyRound, Copy, Volume2 } from 'lucide-react';
import type { ChatMessageItem, RemotePlayerState } from '../game/types';
import type { CloudPlayerData } from '../services/firebase';
import { switchAudio } from '../audio/switchAudio';
import { MII_TTS_VOICES, getSavedTtsVoice, saveTtsVoice, speakMiiText } from '../services/miiTts';

interface SocialChatDrawerProps {
  open: boolean;
  localDisplayName: string;
  localCountry: string;
  netStatus: {
    wsConnected: boolean;
    peerReady: boolean;
    peerId: string | null;
    onlineInternet: boolean;
  };
  cloudUserEmail: string | null;
  worldCode: string;
  remotePlayers: RemotePlayerState[];
  cloudDirectory: CloudPlayerData[];
  messages: ChatMessageItem[];
  friends: string[];
  onAddFriend: (playerName: string) => void;
  onJoinWorldCode: (rawCode: string) => { ok: boolean; message: string };
  onSendMessage: (channel: 'plaza' | 'global' | 'friends', text: string) => void;
  onCloudSignIn: () => void;
  onCloudSignOut: () => void;
  onClose: () => void;
}

export const SocialChatDrawer: React.FC<SocialChatDrawerProps> = ({
  open,
  localDisplayName,
  localCountry,
  netStatus,
  cloudUserEmail,
  worldCode,
  remotePlayers,
  cloudDirectory,
  messages,
  friends,
  onAddFriend,
  onJoinWorldCode,
  onSendMessage,
  onCloudSignIn,
  onCloudSignOut,
  onClose,
}) => {
  const [channel, setChannel] = useState<'plaza' | 'global' | 'friends'>('plaza');
  const [input, setInput] = useState('');
  const [ttsVoice, setTtsVoice] = useState<string>(getSavedTtsVoice);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [friendCodeInput, setFriendCodeInput] = useState('');
  const [joinMsg, setJoinMsg] = useState<{ ok: boolean; message: string } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  if (!open) return null;

  const filteredMessages = messages.filter((m) =>
    channel === 'global' ? true : m.channel === channel,
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = input.trim();
    if (!clean) return;
    switchAudio.playUiClick();
    onSendMessage(channel, clean);
    setInput('');
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-end bg-slate-950/45 p-3 sm:p-5">
      <div
        role="dialog"
        aria-label="Social Chat and Multiplayer Cloud"
        className="w-full max-w-md h-full max-h-[88vh] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-bold">
              Mahigo Social &amp; Multiplayer Cloud
            </h2>
            <div className="flex items-center gap-2 text-[11px] text-sky-300 mt-0.5">
              {netStatus.onlineInternet ? (
                <Wifi className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <WifiOff className="w-3.5 h-3.5 text-rose-400" />
              )}
              <span>
                {netStatus.wsConnected ? 'Server Live' : 'Reconnecting'} ·{' '}
                {netStatus.peerReady ? 'PeerJS Ready' : 'PeerJS Init'}
              </span>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close Social Drawer"
            onClick={() => {
              switchAudio.playUiBack();
              onClose();
            }}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cloud Account Persistence Bar */}
        <div className="px-4 py-2.5 bg-sky-50 border-b border-sky-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-slate-700 truncate">
            <Cloud className="w-4 h-4 text-sky-600 shrink-0" />
            <span className="truncate">
              {cloudUserEmail ? `Cloud Sync: ${cloudUserEmail}` : 'Sign in for Firebase Cloud Sync'}
            </span>
          </div>
          {cloudUserEmail ? (
            <button
              type="button"
              onClick={onCloudSignOut}
              className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 shrink-0"
            >
              Sign Out
            </button>
          ) : (
            <button
              type="button"
              onClick={onCloudSignIn}
              className="px-3 py-1 rounded-lg bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold shrink-0"
            >
              Google Cloud Save
            </button>
          )}
        </div>

        {/* World Code (WLD[Peer Code]) Share & Join Friend */}
        <div className="px-4 py-2.5 bg-indigo-50/80 border-b border-indigo-100 space-y-2">
          <div className="flex items-center gap-2 text-[11px]">
            <KeyRound className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span className="font-mono text-indigo-950 truncate flex-1">{worldCode || 'Generating WLD...'}</span>
            <button
              type="button"
              onClick={() => {
                if (!worldCode) return;
                navigator.clipboard?.writeText(worldCode).catch(() => {});
                setCopiedCode(true);
                window.setTimeout(() => setCopiedCode(false), 1600);
              }}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-600 text-white font-semibold shrink-0"
            >
              {copiedCode ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              <span>{copiedCode ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const res = onJoinWorldCode(friendCodeInput);
              setJoinMsg(res);
              if (res.ok) setFriendCodeInput('');
            }}
            className="flex items-center gap-1.5"
          >
            <input
              type="text"
              value={friendCodeInput}
              onChange={(e) => setFriendCodeInput(e.target.value)}
              placeholder="Join friend World Code: WLD..."
              className="flex-1 px-2.5 py-1 rounded-lg bg-white border border-indigo-200 text-[11px] focus:outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              className="px-2.5 py-1 rounded-lg bg-sky-500 hover:bg-sky-600 text-white text-[11px] font-bold shrink-0"
            >
              Join
            </button>
          </form>
          {joinMsg && (
            <p className={`text-[10px] font-medium ${joinMsg.ok ? 'text-emerald-700' : 'text-rose-600'}`}>
              {joinMsg.message}
            </p>
          )}
        </div>

        {/* Live & Cloud Players Around the World */}
        <div className="px-4 py-3 border-b border-slate-200 max-h-40 overflow-y-auto mahigo-scroll">
          <div className="text-[11px] font-bold text-slate-500 mb-2 flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5" />
            <span>
              Players Online ({remotePlayers.length + 1}) · Cloud Saved ({cloudDirectory.length})
            </span>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs bg-sky-50 px-2.5 py-1.5 rounded-lg">
              <span className="font-semibold text-slate-900">
                {localDisplayName} (You) · {localCountry}
              </span>
              <span className="text-[11px] text-sky-700 font-medium">In World</span>
            </div>

            {remotePlayers.map((rp) => {
              const isFriend = friends.includes(rp.displayName);
              return (
                <div
                  key={rp.id}
                  className="flex items-center justify-between text-xs bg-slate-50 px-2.5 py-1.5 rounded-lg"
                >
                  <span className="font-medium text-slate-800 truncate">
                    {rp.miiName || rp.displayName} · {rp.country}
                  </span>
                  <button
                    type="button"
                    onClick={() => onAddFriend(rp.displayName)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-600 hover:text-sky-800 shrink-0"
                  >
                    {isFriend ? <Check className="w-3 h-3" /> : <UserPlus className="w-3 h-3" />}
                    <span>{isFriend ? 'Friend' : 'Add'}</span>
                  </button>
                </div>
              );
            })}

            {cloudDirectory
              .filter((cp) => !remotePlayers.some((r) => r.id === cp.uid))
              .slice(0, 6)
              .map((cp) => (
                <div
                  key={cp.uid}
                  className="flex items-center justify-between text-xs bg-slate-50/60 px-2.5 py-1.5 rounded-lg text-slate-500"
                >
                  <span className="truncate">
                    {cp.miiName || cp.displayName} · {cp.country}
                  </span>
                  <span className="text-[11px]">Cloud</span>
                </div>
              ))}
          </div>
        </div>

        {/* Channel Switcher */}
        <div className="px-4 pt-3 flex items-center gap-1 bg-white">
          {(['plaza', 'global', 'friends'] as const).map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => {
                switchAudio.playUiClick();
                setChannel(ch);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize ${
                channel === ch
                  ? 'bg-sky-500 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {ch}
            </button>
          ))}
        </div>

        {/* Chat Feed */}
        <div className="flex-1 p-4 overflow-y-auto mahigo-scroll space-y-2.5">
          {filteredMessages.length === 0 ? (
            <div className="text-xs text-slate-400 text-center py-8">
              No messages in #{channel} yet. Say hello to players worldwide!
            </div>
          ) : (
            filteredMessages.map((msg) => (
              <div key={msg.id} className="bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2">
                <div className="flex items-center justify-between text-[11px] text-slate-500 mb-0.5 gap-2">
                  <span className="font-bold text-slate-900 truncate">
                    {msg.authorName} · {msg.country}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      aria-label={`Speak message from ${msg.authorName}`}
                      title="Speak with Mii TTS"
                      onClick={() => {
                        void speakMiiText(msg.text, ttsVoice);
                      }}
                      className="p-0.5 rounded text-sky-600 hover:bg-sky-100"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                    <span>{msg.source?.toUpperCase() || 'LIVE'}</span>
                  </div>
                </div>
                <p className="text-xs text-slate-800 break-words">{msg.text}</p>
              </div>
            ))
          )}
        </div>

        {/* Mii TTS Voice Bar (Microsoft Bing / lazypy.ro) */}
        <div className="px-3 py-2 border-t border-slate-100 bg-slate-50 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            <Volume2 className="w-3.5 h-3.5 text-sky-600 shrink-0" />
            <select
              aria-label="Mii TTS Voice"
              value={ttsVoice}
              onChange={(e) => {
                setTtsVoice(e.target.value);
                saveTtsVoice(e.target.value);
              }}
              className="flex-1 min-w-0 text-[11px] bg-white border border-slate-200 rounded-lg px-2 py-1 text-slate-700"
            >
              {MII_TTS_VOICES.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => setAutoSpeak((prev) => !prev)}
            className={`px-2 py-1 rounded-lg text-[11px] font-bold shrink-0 ${
              autoSpeak ? 'bg-sky-500 text-white' : 'bg-slate-200 text-slate-600'
            }`}
          >
            {autoSpeak ? 'TTS On' : 'TTS Off'}
          </button>
        </div>

        {/* Message Input */}
        <form
          onSubmit={(e) => {
            const textToSpeak = input.trim();
            handleSubmit(e);
            if (autoSpeak && textToSpeak) {
              void speakMiiText(textToSpeak, ttsVoice);
            }
          }}
          className="p-3 border-t border-slate-200 flex gap-2"
        >
          <input
            type="text"
            maxLength={240}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              netStatus.onlineInternet
                ? `Message #${channel}...`
                : 'Internet required for live multiplayer'
            }
            className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-sky-500"
          />
          <button
            type="submit"
            aria-label="Send Chat Message"
            className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-semibold inline-flex items-center gap-1.5"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
