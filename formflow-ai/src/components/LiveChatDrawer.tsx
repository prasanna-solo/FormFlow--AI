import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Send, Volume2, X } from 'lucide-react';
import type { ChatMessage, LanguageCode } from '../types';
import { SUPPORTED_LANGUAGES } from '../utils/formLogic';

interface LiveChatDrawerProps {
  open: boolean;
  onClose: () => void;
  messages: ChatMessage[];
  language: LanguageCode;
  latestCopyValue: string;
  onReplayMessage: (msg: ChatMessage) => void;
  onSendQuestion: (question: string) => Promise<void>;
  sending: boolean;
}

export function LiveChatDrawer({
  open,
  onClose,
  messages,
  language,
  latestCopyValue,
  onReplayMessage,
  onSendQuestion,
  sending,
}: LiveChatDrawerProps) {
  const [input, setInput] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [open, messages.length]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const activeLang = SUPPORTED_LANGUAGES.find((l) => l.code === language);

  const handleCopy = async (text: string, id: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedId(id);
    setTimeout(() => {
      setCopiedId((prev) => (prev === id ? null : prev));
    }, 1800);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || sending) return;
    setInput('');
    await onSendQuestion(trimmed);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end items-end sm:items-stretch bg-slate-950/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="live-chat-drawer-title"
      data-testid="live-chat-drawer"
    >
      <div
        className="fixed inset-0"
        aria-hidden="true"
        onClick={onClose}
      />

      <div className="relative z-10 w-full sm:max-w-md h-[88vh] sm:h-full bg-white rounded-t-3xl sm:rounded-none sm:rounded-l-3xl shadow-2xl flex flex-col overflow-hidden">
        {/* Mobile grab handle */}
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-slate-300" />
        </div>

        {/* Drawer Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2
              id="live-chat-drawer-title"
              className="font-display text-base sm:text-lg font-bold text-slate-900 truncate"
            >
              Live Chat & Copyable Text
            </h2>
            <p className="text-xs text-slate-500 truncate">
              {activeLang?.nativeLabel} · Full written guidance
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Live Chat Drawer"
            className="min-h-[44px] min-w-[44px] rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* One-Tap Copy Bar */}
        <div
          className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3"
          data-testid="one-tap-copy-bar"
        >
          <div className="min-w-0 flex-1">
            <div className="text-xs font-medium text-slate-500">
              One-Tap Copy Answer
            </div>
            <div className="text-sm font-mono font-medium text-slate-900 truncate mt-0.5">
              {latestCopyValue || 'Tap any field or pin to generate ready text'}
            </div>
          </div>
          <button
            type="button"
            disabled={!latestCopyValue}
            onClick={() => handleCopy(latestCopyValue, 'top-bar')}
            aria-label="Copy latest answer to clipboard"
            className="min-h-[44px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs sm:text-sm font-medium flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
          >
            {copiedId === 'top-bar' ? (
              <>
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" aria-hidden="true" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>

        {/* Messages List */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {messages.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-medium text-slate-700">
                No written explanations yet
              </p>
              <p className="text-xs text-slate-500 max-w-xs mx-auto">
                Tap any spot on a scanned form, tap a demo field, or ask a question below to see full text and copyable values here.
              </p>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-900'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.text}</p>

                  {msg.role === 'assistant' && !msg.isError && (
                    <div className="mt-2.5 pt-2 border-t border-slate-200/80 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onReplayMessage(msg)}
                        aria-label={`Listen to explanation: ${msg.text.slice(0, 30)}`}
                        className="min-h-[36px] px-3 rounded-lg bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                        <span>Listen</span>
                      </button>

                      {msg.copyValue && (
                        <button
                          type="button"
                          onClick={() => handleCopy(msg.copyValue!, msg.id)}
                          aria-label={`Copy value ${msg.copyValue}`}
                          className="min-h-[36px] px-3 rounded-lg bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                              <span className="font-mono truncate max-w-[140px]">
                                {msg.copyValue}
                              </span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  )}
                </div>
                <span className="text-[11px] text-slate-400 mt-1 px-1 tabular-nums">
                  {msg.timestamp}
                </span>
              </div>
            ))
          )}
          <div ref={bottomRef} />
        </div>

        {/* Question Input Box */}
        <form
          onSubmit={handleSubmit}
          className="p-4 border-t border-slate-200 bg-white flex items-center gap-2"
        >
          <label htmlFor="drawer-question-input" className="sr-only">
            Ask a follow-up question about this form
          </label>
          <input
            id="drawer-question-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type a question about any field..."
            className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:bg-white"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            aria-label="Send question"
            className="min-h-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-medium flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            <span>{sending ? 'Asking' : 'Send'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
