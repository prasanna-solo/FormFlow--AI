import { useEffect } from 'react';
import type { LanguageCode } from '../types';
import {
  isAndroidNativeContainer,
  toggleNativeBubbleOverlay,
} from '../utils/androidBridge';

interface OutsideAppWorkspaceProps {
  language: LanguageCode;
  isLiveActive: boolean;
}

/**
 * Outside-the-App Mode (Voice-Only):
 * Strictly zero text, zero captions, and zero floating text boxes.
 * The user interacts solely with the compact circular Floating Flow Bubble
 * in the bottom-right corner via real-time Gemini Live voice audio.
 */
export function OutsideAppWorkspace({
  language,
  isLiveActive,
}: OutsideAppWorkspaceProps) {
  useEffect(() => {
    if (isAndroidNativeContainer()) {
      toggleNativeBubbleOverlay(true, language);
      return () => {
        toggleNativeBubbleOverlay(false, language);
      };
    }
    return undefined;
  }, [language]);

  return (
    <section
      aria-label="Outside the app voice-only overlay mode"
      data-testid="outside-app-workspace"
      data-voice-only="true"
      data-live-active={isLiveActive ? 'true' : 'false'}
      className="w-full max-w-2xl mx-auto px-4 pt-6 pb-24"
    >
      {/* Pure silent wireframe representing another app on the user's phone — strictly NO text, NO captions, NO floating text boxes */}
      <div
        aria-hidden="true"
        className="rounded-3xl border border-slate-200 bg-white/80 p-6 space-y-6 shadow-xs"
      >
        <div className="flex items-center justify-between">
          <div className="h-4 w-32 rounded-md bg-slate-200" />
          <div className="h-4 w-12 rounded-md bg-slate-100" />
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <div className="h-3 w-24 rounded bg-slate-200" />
            <div className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50" />
          </div>
          <div className="space-y-2">
            <div className="h-3 w-28 rounded bg-slate-200" />
            <div className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <div className="h-3 w-20 rounded bg-slate-200" />
              <div className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50" />
            </div>
            <div className="space-y-2">
              <div className="h-3 w-16 rounded bg-slate-200" />
              <div className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50" />
            </div>
          </div>
          <div className="space-y-2">
            <div className="h-3 w-36 rounded bg-slate-200" />
            <div className="h-20 w-full rounded-xl border border-slate-200 bg-slate-50" />
          </div>
          <div className="h-12 w-full rounded-xl bg-slate-200/80" />
        </div>
      </div>
    </section>
  );
}
