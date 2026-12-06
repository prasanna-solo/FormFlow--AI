import { Globe, MessageSquareText, Usb, Volume2, VolumeX } from 'lucide-react';
import type { LanguageCode } from '../types';
import { SUPPORTED_LANGUAGES } from '../utils/formLogic';

interface TopBarProps {
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  voiceEnabled: boolean;
  onToggleVoice: () => void;
  onOpenUsbSetup: () => void;
  onOpenChat: () => void;
  messageCount: number;
}

export function TopBar({
  language,
  onLanguageChange,
  voiceEnabled,
  onToggleVoice,
  onOpenUsbSetup,
  onOpenChat,
  messageCount,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 h-14 w-full bg-white/95 backdrop-blur-md border-b border-slate-200 px-2.5 sm:px-6 flex items-center justify-between gap-1.5 sm:gap-4 overflow-hidden">
      <div className="flex items-center min-w-0 shrink">
        <span className="font-display text-sm sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap truncate">
          FormFlow AI
        </span>
      </div>

      <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
        <label className="relative flex items-center bg-slate-100 hover:bg-slate-200/70 rounded-xl px-1.5 sm:px-2.5 min-h-[40px] sm:min-h-[44px] transition-colors cursor-pointer">
          <Globe className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-600 shrink-0 mr-1" aria-hidden="true" />
          <span className="sr-only">Guidance Language</span>
          <select
            aria-label="Guidance Language"
            value={language}
            onChange={(e) => onLanguageChange(e.target.value as LanguageCode)}
            className="bg-transparent text-xs sm:text-sm font-medium text-slate-800 focus:outline-none cursor-pointer max-w-[96px] sm:max-w-none"
          >
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.nativeLabel}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          onClick={onOpenUsbSetup}
          aria-label="Open Android USB Cable Setup"
          title="Launch on Android via USB Cable"
          className="min-h-[40px] min-w-[40px] sm:min-h-[44px] px-2 sm:px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          <Usb className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="hidden md:inline">USB</span>
        </button>

        <button
          type="button"
          onClick={onToggleVoice}
          aria-pressed={voiceEnabled}
          aria-label={voiceEnabled ? 'Mute spoken voice' : 'Enable spoken voice'}
          className={`min-h-[40px] min-w-[40px] sm:min-h-[44px] px-2 sm:px-3.5 rounded-xl text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
            voiceEnabled
              ? 'bg-slate-900 text-white hover:bg-slate-800'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          {voiceEnabled ? (
            <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <VolumeX className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span className="hidden sm:inline">
            {voiceEnabled ? 'Voice On' : 'Muted'}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenChat}
          aria-label="Open Live Chat and Copyable Text Drawer"
          className="min-h-[40px] sm:min-h-[44px] px-2.5 sm:px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-medium flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          <MessageSquareText className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Chat</span>
          {messageCount > 0 && (
            <span className="font-mono tabular-nums text-xs opacity-90 pl-0.5">
              {messageCount}
            </span>
          )}
        </button>
      </div>
    </header>
  );
}
