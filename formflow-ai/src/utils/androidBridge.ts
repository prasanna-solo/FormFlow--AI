export interface AndroidOverlayBridge {
  hasOverlayPermission?: () => boolean;
  requestOverlayPermission?: () => void;
  startBubbleOverlay?: (languageCode: string) => void;
  stopBubbleOverlay?: () => void;
}

declare global {
  interface Window {
    AndroidOverlay?: AndroidOverlayBridge;
    Capacitor?: {
      isNativePlatform?: () => boolean;
      getPlatform?: () => string;
    };
  }
}

export function isAndroidNativeContainer(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.AndroidOverlay) return true;
  if (window.Capacitor?.isNativePlatform?.()) return true;
  return false;
}

export function hasSystemAlertWindowPermission(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.AndroidOverlay?.hasOverlayPermission?.());
}

export function requestSystemAlertWindowPermission(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.AndroidOverlay?.requestOverlayPermission) {
    window.AndroidOverlay.requestOverlayPermission();
    return true;
  }
  return false;
}

export function toggleNativeBubbleOverlay(
  active: boolean,
  languageCode: string
): boolean {
  if (typeof window === 'undefined') return false;
  if (active && window.AndroidOverlay?.startBubbleOverlay) {
    window.AndroidOverlay.startBubbleOverlay(languageCode);
    return true;
  }
  if (!active && window.AndroidOverlay?.stopBubbleOverlay) {
    window.AndroidOverlay.stopBubbleOverlay();
    return true;
  }
  return false;
}
