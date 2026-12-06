import { useEffect, useState } from 'react';
import { FileScan, Layers, Smartphone } from 'lucide-react';
import type { AppMode, ChatMessage, LanguageCode } from './types';
import { TopBar } from './components/TopBar';
import { ScanFormWorkspace } from './components/ScanFormWorkspace';
import { DemoScanWorkspace } from './components/DemoScanWorkspace';
import { OutsideAppWorkspace } from './components/OutsideAppWorkspace';
import { FloatingFlowBubble } from './components/FloatingFlowBubble';
import { LiveChatDrawer } from './components/LiveChatDrawer';
import { AndroidUsbModal } from './components/AndroidUsbModal';
import { useGeminiLive } from './hooks/useGeminiLive';
import {
  formatShortSpokenGuidance,
  SUPPORTED_LANGUAGES,
} from './utils/formLogic';
import { parseApiJsonResponse } from './utils/apiClient';
import {
  playChime,
  speakGuidance,
  stopSpeaking,
  subscribeSpeakingState,
  warmUpVoices,
} from './utils/speechEngine';

function formatTime(): string {
  return new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function App() {
  const [mode, setMode] = useState<AppMode>('scan');
  const [language, setLanguage] = useState<LanguageCode>('en-IN');
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [chatOpen, setChatOpen] = useState(false);
  const [usbModalOpen, setUsbModalOpen] = useState(false);
  const [chatSending, setChatSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [latestCopyValue, setLatestCopyValue] = useState('');
  const [formContext, setFormContext] = useState(
    'Indus Bank Savings Account & KYC Application Form'
  );
  const [isTtsSpeaking, setIsTtsSpeaking] = useState(false);

  const {
    liveStatus,
    isLiveActive,
    startLiveSession,
    stopLiveSession,
    toggleLiveSession,
  } = useGeminiLive(language, voiceEnabled);

  useEffect(() => {
    warmUpVoices();
    const synth =
      typeof window !== 'undefined' && 'speechSynthesis' in window
        ? window.speechSynthesis
        : null;
    if (synth) {
      synth.addEventListener?.('voiceschanged', warmUpVoices);
    }
    const unsub = subscribeSpeakingState(setIsTtsSpeaking);
    return () => {
      unsub();
      if (synth) {
        synth.removeEventListener?.('voiceschanged', warmUpVoices);
      }
    };
  }, []);

  const handleLanguageChange = (nextLang: LanguageCode) => {
    setLanguage(nextLang);
    if (isLiveActive) {
      stopLiveSession(false);
    }
    const langMeta = SUPPORTED_LANGUAGES.find((l) => l.code === nextLang);
    playChime('activate');
    if (langMeta && mode !== 'outside') {
      const greetings: Record<LanguageCode, { local: string; en: string }> = {
        'en-IN': {
          local: 'Simple English voice ready.',
          en: 'Simple English voice ready.',
        },
        'hi-IN': {
          local: 'हिन्दी वॉइस सहायता तैयार है।',
          en: 'Hindi voice guidance ready.',
        },
        'mr-IN': {
          local: 'मराठी व्हॉइस मदत तयार आहे.',
          en: 'Marathi voice guidance ready.',
        },
        'ta-IN': {
          local: 'தமிழ் குரல் உதவி தயாராக உள்ளது.',
          en: 'Tamil voice guidance ready.',
        },
      };
      speakGuidance(greetings[nextLang].local, nextLang, voiceEnabled, {
        englishFallbackText: greetings[nextLang].en,
      });
    }
  };

  const handleToggleVoice = () => {
    const next = !voiceEnabled;
    setVoiceEnabled(next);
    if (!next) {
      stopSpeaking();
      if (isLiveActive) stopLiveSession(false);
    } else {
      playChime('activate');
    }
  };

  const handleLogExplanation = (payload: {
    text: string;
    spokenSummary: string;
    copyValue?: string;
    source: 'scan' | 'pin' | 'problem' | 'demo' | 'chat';
  }) => {
    const msg: ChatMessage = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: 'assistant',
      text: payload.text,
      spokenSummary: payload.spokenSummary,
      copyValue: payload.copyValue,
      language,
      timestamp: formatTime(),
      source: payload.source,
    };
    setMessages((prev) => [...prev, msg]);
    if (payload.copyValue) {
      setLatestCopyValue(payload.copyValue);
    }
  };

  const handleSendChatQuestion = async (question: string) => {
    const userMsg: ChatMessage = {
      id: `usr-${Date.now()}`,
      role: 'user',
      text: question,
      language,
      timestamp: formatTime(),
      source: 'chat',
    };
    setMessages((prev) => [...prev, userMsg]);
    setChatSending(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: question,
          language,
          formContext,
          history: messages.slice(-6).map((m) => ({
            role: m.role,
            text: m.text,
          })),
        }),
      });
      const data = await parseApiJsonResponse<{
        spokenText?: string;
        englishFallbackSpoken?: string;
        detailedText?: string;
        copyValue?: string;
        error?: string;
      }>(res);

      const spoken = formatShortSpokenGuidance(
        data.spokenText || 'Here is your form answer.'
      );
      const assistantMsg: ChatMessage = {
        id: `ast-${Date.now()}`,
        role: 'assistant',
        text: data.detailedText || spoken,
        spokenSummary: spoken,
        copyValue: data.copyValue || undefined,
        language,
        timestamp: formatTime(),
        source: 'chat',
      };
      setMessages((prev) => [...prev, assistantMsg]);
      if (data.copyValue) {
        setLatestCopyValue(data.copyValue);
      }

      speakGuidance(spoken, language, voiceEnabled, {
        englishFallbackText: data.englishFallbackSpoken,
      });
    } catch (err) {
      const errorText =
        err instanceof Error ? err.message : 'Unable to reach FormFlow AI.';
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: errorText,
          language,
          timestamp: formatTime(),
          source: 'chat',
          isError: true,
        },
      ]);
    } finally {
      setChatSending(false);
    }
  };

  const handleReplayMessage = (msg: ChatMessage) => {
    playChime('activate');
    const textToSpeak = msg.spokenSummary || formatShortSpokenGuidance(msg.text, 24);
    speakGuidance(textToSpeak, language, true);
  };

  const handleSwitchMode = (nextMode: AppMode) => {
    setMode(nextMode);
    if (nextMode === 'outside') {
      // Strictly voice-only outside the app — close text/setup modals if open
      setChatOpen(false);
      setUsbModalOpen(false);
      stopSpeaking();
    }
  };

  const handleBubblePress = () => {
    stopSpeaking();
    toggleLiveSession(
      mode === 'outside'
        ? 'Greet the user in 6 short words and ask what form field they need help with.'
        : `Context: ${formContext}. Greet briefly in 6 words and ask which field they need help with.`
    );
  };

  return (
    <div
      className="min-h-screen flex flex-col bg-slate-50 text-slate-900"
      data-app-mode={mode}
    >
      <TopBar
        language={language}
        onLanguageChange={handleLanguageChange}
        voiceEnabled={voiceEnabled}
        onToggleVoice={handleToggleVoice}
        onOpenUsbSetup={() => setUsbModalOpen(true)}
        onOpenChat={() => {
          if (mode === 'outside') {
            setMode('scan');
          }
          setChatOpen(true);
        }}
        messageCount={messages.length}
      />

      {/* Mode Switcher Bar */}
      <nav
        aria-label="FormFlow Mode Selector"
        className="w-full max-w-5xl mx-auto px-3 sm:px-6 pt-3"
      >
        <div
          role="tablist"
          aria-label="Workspace modes"
          className="grid grid-cols-3 gap-1 p-1 bg-slate-200/75 rounded-2xl"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'scan'}
            onClick={() => handleSwitchMode('scan')}
            className={`min-h-[42px] px-2 sm:px-4 rounded-xl text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
              mode === 'scan'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileScan className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Scan Form</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'demo'}
            onClick={() => handleSwitchMode('demo')}
            className={`min-h-[42px] px-2 sm:px-4 rounded-xl text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
              mode === 'demo'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Demo Scan</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'outside'}
            onClick={() => handleSwitchMode('outside')}
            className={`min-h-[42px] px-2 sm:px-4 rounded-xl text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
              mode === 'outside'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Outside App</span>
          </button>
        </div>
      </nav>

      {/* Main Content */}
      <main className="flex-1 w-full">
        {mode === 'scan' && (
          <ScanFormWorkspace
            language={language}
            voiceEnabled={voiceEnabled}
            onLogExplanation={handleLogExplanation}
            onUpdateFormContext={setFormContext}
          />
        )}

        {mode === 'demo' && (
          <DemoScanWorkspace
            language={language}
            voiceEnabled={voiceEnabled}
            onLogExplanation={handleLogExplanation}
            onStartLiveAsk={(prompt) => {
              if (!isLiveActive) {
                startLiveSession(prompt);
              }
            }}
          />
        )}

        {mode === 'outside' && (
          <OutsideAppWorkspace
            language={language}
            isLiveActive={isLiveActive}
          />
        )}
      </main>

      {/* Compact Circular Wispr-Flow-Style Bubble */}
      <FloatingFlowBubble
        isSpeaking={isTtsSpeaking}
        liveStatus={liveStatus}
        onPress={handleBubblePress}
        outsideMode={mode === 'outside'}
      />

      {/* Live Chat & Copyable Text Drawer (Modal) — Inside-the-App only */}
      {mode !== 'outside' && (
        <>
          <LiveChatDrawer
            open={chatOpen}
            onClose={() => setChatOpen(false)}
            messages={messages}
            language={language}
            latestCopyValue={latestCopyValue}
            onReplayMessage={handleReplayMessage}
            onSendQuestion={handleSendChatQuestion}
            sending={chatSending}
          />
          <AndroidUsbModal
            open={usbModalOpen}
            onClose={() => setUsbModalOpen(false)}
          />
        </>
      )}
    </div>
  );
}
