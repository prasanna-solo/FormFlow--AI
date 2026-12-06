import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Smartphone,
  Terminal,
  Usb,
  X,
} from 'lucide-react';
import {
  ANDROID_ADB_USB_FILTER,
  buildLauncherScript,
  getUsbCommands,
  type HostOs,
  type UsbLaunchMethod,
} from '../utils/usbLaunchLogic';

interface AndroidUsbModalProps {
  open: boolean;
  onClose: () => void;
}

interface UsbDeviceLike {
  productName?: string;
  manufacturerName?: string;
  serialNumber?: string;
}

interface NavigatorWithUsb extends Navigator {
  usb?: {
    requestDevice: (options: {
      filters: Array<{
        classCode?: number;
        subclassCode?: number;
        protocolCode?: number;
      }>;
    }) => Promise<UsbDeviceLike>;
  };
}

export function AndroidUsbModal({ open, onClose }: AndroidUsbModalProps) {
  const [method, setMethod] = useState<UsbLaunchMethod>('adb-reverse');
  const [copied, setCopied] = useState(false);
  const [usbStatus, setUsbStatus] = useState<string>('');
  const [usbConnectedName, setUsbConnectedName] = useState<string>('');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const currentOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
  const details = getUsbCommands(method, currentOrigin);
  const usbAvailable =
    typeof navigator !== 'undefined' &&
    Boolean((navigator as NavigatorWithUsb).usb?.requestDevice);

  const handleCopyCommands = async () => {
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
    try {
      await navigator.clipboard.writeText(details.commands);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = details.commands;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
  };

  const handleDownloadScript = (os: HostOs) => {
    const { filename, content } = buildLauncherScript(method, os);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDetectUsbDevice = async () => {
    const navUsb = (navigator as NavigatorWithUsb).usb;
    if (!navUsb?.requestDevice) {
      setUsbStatus(
        'Direct browser USB check is unavailable here. Use the USB commands or launcher script below.'
      );
      return;
    }
    try {
      setUsbStatus('Waiting for you to pick your Android phone in the browser prompt...');
      const device = await navUsb.requestDevice({
        filters: [ANDROID_ADB_USB_FILTER],
      });
      const label = [device.manufacturerName, device.productName]
        .filter(Boolean)
        .join(' ')
        .trim();
      setUsbConnectedName(label || 'Android ADB Device');
      setUsbStatus(
        `Connected over USB: ${label || 'Android ADB Device'}. Now run the USB script below on your computer.`
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      if (message.toLowerCase().includes('no device selected')) {
        setUsbStatus('No phone selected. Make sure USB debugging is enabled on your Android phone.');
      } else if (message.toLowerCase().includes('permissions policy')) {
        setUsbStatus(
          'Browser preview blocks direct USB hardware access. Download and run the USB script on your computer.'
        );
      } else {
        setUsbStatus(
          'Could not read USB device in browser. Connect your cable and run the USB script below.'
        );
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/45 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="android-usb-modal-title"
      data-testid="android-usb-modal"
    >
      <div className="fixed inset-0" aria-hidden="true" onClick={onClose} />

      <div className="relative z-10 w-full sm:max-w-lg max-h-[90vh] bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-slate-300" />
        </div>

        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
              <Usb className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="android-usb-modal-title"
                className="font-display text-base sm:text-lg font-bold text-slate-900"
              >
                Android via USB Cable
              </h2>
              <p className="text-xs text-slate-500">
                {usbConnectedName
                  ? `Detected: ${usbConnectedName}`
                  : 'Connect phone with USB debugging enabled'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Android USB Setup"
            className="min-h-[44px] min-w-[44px] rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Select USB Method */}
          <div className="space-y-1.5">
            <label
              htmlFor="usb-method-select"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Select USB Launch Method
            </label>
            <select
              id="usb-method-select"
              data-testid="usb-method-select"
              value={method}
              onChange={(e) => {
                setMethod(e.target.value as UsbLaunchMethod);
                setCopied(false);
              }}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-slate-50 text-sm font-medium text-slate-900 focus:outline-none focus:border-blue-600 focus:bg-white cursor-pointer"
            >
              <option value="adb-reverse">
                Quick Browser via USB (ADB Reverse — Port 3000)
              </option>
              <option value="capacitor-usb">
                Native Android App via USB (Capacitor APK)
              </option>
            </select>
            <p className="text-xs text-slate-600">{details.summary}</p>
          </div>

          {/* Direct WebUSB Cable Check */}
          <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50 space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <Smartphone className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                <span>Check Connected USB Cable</span>
              </div>
              <button
                type="button"
                onClick={handleDetectUsbDevice}
                className="min-h-[38px] px-3 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-xs font-medium text-slate-800 flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
              >
                <Usb className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{usbAvailable ? 'Detect Phone' : 'Check USB'}</span>
              </button>
            </div>
            {usbStatus && (
              <p className="text-xs text-slate-600 leading-relaxed" data-testid="usb-detect-status">
                {usbStatus}
              </p>
            )}
          </div>

          {/* Steps */}
          <ol className="space-y-2 text-xs sm:text-sm text-slate-700 list-decimal pl-5">
            {details.steps.map((step, index) => (
              <li key={index} className="leading-relaxed">
                {step}
              </li>
            ))}
          </ol>

          {/* Copyable Commands */}
          <div className="rounded-2xl border border-slate-200 bg-slate-900 text-slate-100 overflow-hidden">
            <div className="px-3.5 py-2.5 border-b border-slate-800 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300">
                <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
                <span>USB Terminal Commands</span>
              </span>
              <button
                type="button"
                onClick={handleCopyCommands}
                aria-label="Copy USB commands"
                className="min-h-[34px] px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Copy Commands</span>
                  </>
                )}
              </button>
            </div>
            <pre
              data-testid="usb-commands-preview"
              className="p-3.5 text-xs font-mono leading-relaxed overflow-x-auto text-slate-100"
            >
              {details.commands}
            </pre>
          </div>

          {/* One-Click Script Downloads */}
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => handleDownloadScript('win')}
              className="min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Windows (.bat)</span>
            </button>
            <button
              type="button"
              onClick={() => handleDownloadScript('unix')}
              className="min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Mac / Linux (.sh)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
