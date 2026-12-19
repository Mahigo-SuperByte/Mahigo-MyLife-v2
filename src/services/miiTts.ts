export interface MiiTtsVoice {
  id: string;
  label: string;
  lang: string;
  fallbackTikTok: string;
}

export const MII_TTS_VOICES: MiiTtsVoice[] = [
  { id: 'en-US-AriaNeural', label: 'Bing Aria (English US)', lang: 'en-US', fallbackTikTok: 'en_us_001' },
  { id: 'en-US-GuyNeural', label: 'Bing Guy (English US)', lang: 'en-US', fallbackTikTok: 'en_us_006' },
  { id: 'en-GB-SoniaNeural', label: 'Bing Sonia (English UK)', lang: 'en-GB', fallbackTikTok: 'en_uk_001' },
  { id: 'bn-BD-NabanitaNeural', label: 'Bing Nabanita (Bengali BD)', lang: 'bn-BD', fallbackTikTok: 'en_us_001' },
  { id: 'bn-BD-PradeepNeural', label: 'Bing Pradeep (Bengali BD)', lang: 'bn-BD', fallbackTikTok: 'en_us_006' },
  { id: 'hi-IN-SwaraNeural', label: 'Bing Swara (Hindi IN)', lang: 'hi-IN', fallbackTikTok: 'en_us_001' },
  { id: 'ja-JP-NanamiNeural', label: 'Bing Nanami (Japanese)', lang: 'ja-JP', fallbackTikTok: 'jp_001' },
  { id: 'en-US-AnaNeural', label: 'Bing Ana (Cute Mii)', lang: 'en-US', fallbackTikTok: 'en_us_002' },
];

const TTS_VOICE_STORAGE_KEY = 'mahigo_mylife_tts_voice_v1';

let activeAudio: HTMLAudioElement | null = null;
let activeObjectUrl: string | null = null;
let activeAbortController: AbortController | null = null;
let speechRequestId = 0;

export function getSavedTtsVoice(): string {
  try {
    const saved = localStorage.getItem(TTS_VOICE_STORAGE_KEY);
    if (saved && MII_TTS_VOICES.some((v) => v.id === saved)) return saved;
  } catch {
    // ignore storage errors
  }
  return MII_TTS_VOICES[0].id;
}

export function saveTtsVoice(voiceId: string): void {
  try {
    localStorage.setItem(TTS_VOICE_STORAGE_KEY, voiceId);
  } catch {
    // ignore storage errors
  }
}

export function pickTtsVoiceForNpc(npc: { name?: string; country?: string; role?: string }): string {
  const c = (npc.country || '').toLowerCase();
  const n = (npc.name || '').toLowerCase();
  const maleNames = new Set([
    'tariq', 'rohan', 'tenzin', 'akira', 'rafiq', 'somchai', 'niran',
    'farhan', 'imran', 'karma', 'kasun', 'omar',
  ]);
  const isMale = maleNames.has(n);
  if (c.includes('bangladesh')) {
    return isMale ? 'bn-BD-PradeepNeural' : 'bn-BD-NabanitaNeural';
  }
  if (c.includes('india')) {
    return isMale ? 'en-US-GuyNeural' : 'hi-IN-SwaraNeural';
  }
  if (c.includes('japan')) {
    return isMale ? 'en-US-GuyNeural' : 'ja-JP-NanamiNeural';
  }
  if (c.includes('sri lanka') || c.includes('nepal') || c.includes('bhutan')) {
    return isMale ? 'en-US-GuyNeural' : 'en-GB-SoniaNeural';
  }
  return isMale ? 'en-US-GuyNeural' : 'en-US-AriaNeural';
}

export function stopMiiSpeech(): void {
  speechRequestId += 1;
  if (activeAbortController) {
    try {
      activeAbortController.abort();
    } catch {
      // ignore
    }
    activeAbortController = null;
  }
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.src = '';
    } catch {
      // ignore
    }
    activeAudio = null;
  }
  if (activeObjectUrl) {
    try {
      URL.revokeObjectURL(activeObjectUrl);
    } catch {
      // ignore
    }
    activeObjectUrl = null;
  }
}

export type MiiTtsResult = 'bing-lazypy' | 'tiktok-lazypy' | 'google-lazypy' | 'unavailable' | 'empty';

/**
 * Speaks Mii dialogue or chat text exclusively via the server-side lazypy.ro TTS proxy
 * (no Web Speech API). Tries Microsoft Bing TTS first, then TikTok / GoogleTranslate on lazypy.ro.
 */
export async function speakMiiText(
  rawText: string,
  voiceId?: string,
  onStateChange?: (speaking: boolean) => void,
): Promise<MiiTtsResult> {
  const text = rawText.trim().slice(0, 240);
  if (!text) return 'empty';

  const voice =
    MII_TTS_VOICES.find((v) => v.id === (voiceId || getSavedTtsVoice())) || MII_TTS_VOICES[0];

  stopMiiSpeech();
  const requestId = speechRequestId;
  const controller = new AbortController();
  activeAbortController = controller;

  try {
    const res = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        text,
        service: 'BingTranslator',
        voice: voice.id,
        lang: voice.lang,
        fallbackVoice: voice.fallbackTikTok,
      }),
    });
    if (requestId !== speechRequestId) return 'unavailable';
    if (!res.ok) {
      onStateChange?.(false);
      return 'unavailable';
    }
    const providerHeader = res.headers.get('X-TTS-Provider') || '';
    const blob = await res.blob();
    if (requestId !== speechRequestId) return 'unavailable';
    if (!blob.size) {
      onStateChange?.(false);
      return 'unavailable';
    }
    const url = URL.createObjectURL(blob);
    activeObjectUrl = url;
    const audio = new Audio(url);
    activeAudio = audio;
    audio.volume = 0.85;
    const finish = () => {
      if (activeAudio === audio) activeAudio = null;
      if (activeObjectUrl === url) {
        URL.revokeObjectURL(url);
        activeObjectUrl = null;
      }
      if (requestId === speechRequestId) onStateChange?.(false);
    };
    audio.onended = finish;
    audio.onerror = finish;
    onStateChange?.(true);
    await audio.play();
    if (requestId !== speechRequestId) {
      audio.pause();
      return 'unavailable';
    }
    if (providerHeader === 'BingTranslator') return 'bing-lazypy';
    if (providerHeader === 'GoogleTranslate') return 'google-lazypy';
    return 'tiktok-lazypy';
  } catch {
    if (requestId === speechRequestId) onStateChange?.(false);
    return 'unavailable';
  } finally {
    if (activeAbortController === controller) {
      activeAbortController = null;
    }
  }
}
