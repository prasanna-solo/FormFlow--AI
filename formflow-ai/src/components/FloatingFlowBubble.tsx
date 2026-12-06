import { AudioLines, Mic, Square } from 'lucide-react';
import type { LiveSessionStatus } from '../hooks/useGeminiLive';

interface FloatingFlowBubbleProps {
  isSpeaking: boolean;
  liveStatus: LiveSessionStatus;
  onPress: () => void;
  outsideMode: boolean;
}

export function FloatingFlowBubble({
  isSpeaking,
  liveStatus,
  onPress,
  outsideMode,
}: FloatingFlowBubbleProps) {
  const isLiveActive =
    liveStatus === 'connecting' ||
    liveStatus === 'listening' ||
    liveStatus === 'speaking';
  const showPulseRing = isSpeaking || isLiveActive;

  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex items-center justify-center"
      data-testid="floating-flow-bubble-wrapper"
    >
      {showPulseRing && (
        <span
          aria-hidden="true"
          className={`absolute inset-0 rounded-full animate-voice-pulse pointer-events-none ${
            liveStatus === 'speaking' || isSpeaking
              ? 'bg-emerald-500/45'
              : 'bg-blue-500/45'
          }`}
        />
      )}

      {isLiveActive && (
        <span
          aria-hidden="true"
          className="absolute -inset-1.5 rounded-full border-2 border-blue-500/35 pointer-events-none"
        />
      )}

      <button
        type="button"
        onClick={onPress}
        data-testid="floating-flow-bubble"
        data-live-status={liveStatus}
        aria-pressed={isLiveActive}
        aria-label={
          outsideMode
            ? isLiveActive
              ? 'Stop voice-only live chat'
              : 'Start voice-only live chat'
            : isLiveActive
              ? 'Stop live voice assistant'
              : 'Start live voice assistant'
        }
        className={`relative w-14 h-14 rounded-full flex items-center justify-center shadow-lg transition-transform active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
          isLiveActive
            ? 'bg-emerald-600 text-white shadow-emerald-900/25 hover:bg-emerald-700'
            : isSpeaking
              ? 'bg-blue-600 text-white shadow-blue-900/25'
              : 'bg-slate-900 text-white shadow-slate-900/25 hover:bg-slate-800'
        }`}
      >
        {liveStatus === 'speaking' || isSpeaking ? (
          <AudioLines className="w-6 h-6" aria-hidden="true" />
        ) : isLiveActive ? (
          <Square className="w-5 h-5 fill-current" aria-hidden="true" />
        ) : (
          <Mic className="w-6 h-6" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
