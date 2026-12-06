import type { LanguageCode } from '../types';
import { selectBestVoice } from './formLogic';

export type ChimeKind = 'activate' | 'pin' | 'problem' | 'complete';

let sharedAudioCtx: AudioContext | null = null;
let speakingListeners = new Set<(speaking: boolean) => void>();
let currentlySpeaking = false;

function notifySpeaking(value: boolean) {
  currentlySpeaking = value;
  speakingListeners.forEach((cb) => cb(value));
}

export function isCurrentlySpeaking(): boolean {
  return currentlySpeaking;
}

export function subscribeSpeakingState(
  listener: (speaking: boolean) => void
): () => void {
  speakingListeners.add(listener);
  listener(currentlySpeaking);
  return () => {
    speakingListeners.delete(listener);
  };
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new AudioCtx();
    } catch {
      return null;
    }
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

/**
 * Plays a subtle Web Audio API chime when the assistant activates or a pin/field is tapped.
 */
export function playChime(kind: ChimeKind = 'pin'): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.connect(ctx.destination);

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'sine';
    osc2.type = 'triangle';

    if (kind === 'activate') {
      osc1.frequency.setValueAtTime(523.25, now); // C5
      osc1.frequency.exponentialRampToValueAtTime(659.25, now + 0.09); // E5
      osc2.frequency.setValueAtTime(783.99, now + 0.06); // G5
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.08, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc1.connect(gain);
      osc2.connect(gain);
      osc1.start(now);
      osc2.start(now + 0.06);
      osc1.stop(now + 0.24);
      osc2.stop(now + 0.25);
    } else if (kind === 'problem') {
      osc1.frequency.setValueAtTime(440, now);
      osc2.frequency.setValueAtTime(554.37, now + 0.07);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.075, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc1.connect(gain);
      osc2.connect(gain);
      osc1.start(now);
      osc2.start(now + 0.07);
      osc1.stop(now + 0.22);
      osc2.stop(now + 0.23);
    } else if (kind === 'complete') {
      osc1.frequency.setValueAtTime(587.33, now);
      osc2.frequency.setValueAtTime(880, now + 0.08);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.07, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc1.connect(gain);
      osc2.connect(gain);
      osc1.start(now);
      osc2.start(now + 0.08);
      osc1.stop(now + 0.26);
      osc2.stop(now + 0.27);
    } else {
      // subtle single tap pin chime
      osc1.frequency.setValueAtTime(659.25, now);
      osc2.frequency.setValueAtTime(987.77, now + 0.04);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.065, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc1.connect(gain);
      osc2.connect(gain);
      osc1.start(now);
      osc2.start(now + 0.04);
      osc1.stop(now + 0.16);
      osc2.stop(now + 0.17);
    }
  } catch {
    // Ignore audio context autoplay errors in restricted contexts
  }
}

export function stopSpeaking(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    notifySpeaking(false);
    return;
  }
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
  notifySpeaking(false);
}

/**
 * Speaks short guidance using the Web Speech API with regional voice matching
 * and automatic fallback to an available English voice if missing.
 */
export function speakGuidance(
  text: string,
  language: LanguageCode,
  enabled: boolean,
  options?: { englishFallbackText?: string; rate?: number }
): { spoken: boolean; usedFallbackEnglish: boolean } {
  if (!enabled || !text.trim()) {
    return { spoken: false, usedFallbackEnglish: false };
  }

  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return { spoken: false, usedFallbackEnglish: false };
  }

  const synth = window.speechSynthesis;
  try {
    synth.cancel();
  } catch {
    // ignore
  }

  const voices = synth.getVoices();
  const { voice, usedFallbackEnglish } = selectBestVoice(voices, language);

  const spokenContent =
    usedFallbackEnglish && options?.englishFallbackText
      ? options.englishFallbackText
      : text;

  const utterance = new SpeechSynthesisUtterance(spokenContent);
  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  } else {
    utterance.lang = usedFallbackEnglish ? 'en-IN' : language;
  }
  utterance.rate = options?.rate ?? 0.98;
  utterance.pitch = 1.0;

  utterance.onstart = () => notifySpeaking(true);
  utterance.onend = () => notifySpeaking(false);
  utterance.onerror = () => notifySpeaking(false);

  try {
    notifySpeaking(true);
    synth.speak(utterance);
    // Fallback safety timer in case headless browser doesn't fire onend
    setTimeout(() => {
      if (!synth.speaking) {
        notifySpeaking(false);
      }
    }, Math.min(8000, Math.max(1800, spokenContent.length * 75)));
    return { spoken: true, usedFallbackEnglish };
  } catch {
    notifySpeaking(false);
    return { spoken: false, usedFallbackEnglish };
  }
}

export function warmUpVoices(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.getVoices();
  } catch {
    // ignore
  }
}
