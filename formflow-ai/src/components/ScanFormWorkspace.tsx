import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  FileText,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import type {
  FormAnalysisResult,
  LanguageCode,
  PinMarker,
  PinMode,
} from '../types';
import { clampPinCoords, formatShortSpokenGuidance } from '../utils/formLogic';
import { parseApiJsonResponse } from '../utils/apiClient';
import { playChime, speakGuidance } from '../utils/speechEngine';

interface ScanFormWorkspaceProps {
  language: LanguageCode;
  voiceEnabled: boolean;
  onLogExplanation: (payload: {
    text: string;
    spokenSummary: string;
    copyValue?: string;
    source: 'scan' | 'pin' | 'problem';
  }) => void;
  onUpdateFormContext: (ctx: string) => void;
}

const SAMPLE_FORM_ASSET_URL =
  '/src/assets/images/sample_form_photo_1796136364632.jpg';

function fileToDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

function compressImageForAnalysis(
  dataUrl: string,
  mimeType: string,
  maxDimension = 1280
): Promise<{ base64: string; mime: string }> {
  if (mimeType === 'application/pdf' || !dataUrl.startsWith('data:image/')) {
    return Promise.resolve({ base64: dataUrl, mime: mimeType });
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ base64: dataUrl, mime: mimeType });
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      resolve({
        base64: canvas.toDataURL('image/jpeg', 0.85),
        mime: 'image/jpeg',
      });
    };
    img.onerror = () => resolve({ base64: dataUrl, mime: mimeType });
    img.src = dataUrl;
  });
}

export function ScanFormWorkspace({
  language,
  voiceEnabled,
  onLogExplanation,
  onUpdateFormContext,
}: ScanFormWorkspaceProps) {
  const [formDataUrl, setFormDataUrl] = useState<string | null>(null);
  const [analysisPayload, setAnalysisPayload] = useState<{
    base64: string;
    mime: string;
  } | null>(null);
  const [formMimeType, setFormMimeType] = useState<string>('image/jpeg');
  const [formFileName, setFormFileName] = useState<string>('');
  const [isScanning, setIsScanning] = useState(false);
  const [pinMode, setPinMode] = useState<PinMode>('inspect');
  const [pins, setPins] = useState<PinMarker[]>([]);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const analyzeUploadedDocument = async (
    dataUrl: string,
    mimeType: string,
    displayName: string
  ) => {
    setErrorBanner(null);
    setPins([]);
    setFormDataUrl(dataUrl);
    setFormMimeType(mimeType);
    setFormFileName(displayName);
    setIsScanning(true);
    playChime('activate');

    const minAnimDelay = new Promise((r) => setTimeout(r, 1450));
    const prepared = await compressImageForAnalysis(dataUrl, mimeType);
    setAnalysisPayload(prepared);

    try {
      const [apiRes] = await Promise.all([
        fetch('/api/analyze-form', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: prepared.base64,
            mimeType: prepared.mime,
            language,
          }),
        }),
        minAnimDelay,
      ]);

      const json = await parseApiJsonResponse<
        FormAnalysisResult & {
          error?: string;
          englishFallbackSpoken?: string;
        }
      >(apiRes);

      const spoken = formatShortSpokenGuidance(
        json.summarySpoken || 'Form scanned. Tap any spot for voice help.'
      );
      speakGuidance(spoken, language, voiceEnabled, {
        englishFallbackText: json.englishFallbackSpoken,
      });

      onUpdateFormContext(
        `Scanned Form: ${json.formTitle || displayName}. ${json.summaryDetailed || ''}`
      );
      onLogExplanation({
        text: `${json.formTitle ? `${json.formTitle}: ` : ''}${json.summaryDetailed || spoken}`,
        spokenSummary: spoken,
        copyValue: json.suggestedCopyValue || undefined,
        source: 'scan',
      });
    } catch (err) {
      await minAnimDelay;
      const msg =
        err instanceof Error ? err.message : 'Unable to analyze this form.';
      setErrorBanner(msg);
      speakGuidance(
        'Form ready. Tap any spot for guidance.',
        language,
        voiceEnabled
      );
    } finally {
      setIsScanning(false);
    }
  };

  const handleFileSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const dataUrl = await fileToDataUrl(file);
      const mime =
        file.type ||
        (file.name.toLowerCase().endsWith('.pdf')
          ? 'application/pdf'
          : 'image/jpeg');
      await analyzeUploadedDocument(dataUrl, mime, file.name);
    } catch {
      setErrorBanner('Could not read the selected file.');
    }
  };

  const handleTrySamplePhoto = async () => {
    try {
      const res = await fetch(SAMPLE_FORM_ASSET_URL);
      const blob = await res.blob();
      const dataUrl = await fileToDataUrl(blob);
      await analyzeUploadedDocument(dataUrl, 'image/jpeg', 'Bank KYC Form');
    } catch {
      setErrorBanner('Could not load sample form image.');
    }
  };

  const handleOpenLiveCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      cameraInputRef.current?.click();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      // Fallback seamlessly to native camera file input (works on Android WebView & desktop)
      cameraInputRef.current?.click();
    }
  };

  const handleCaptureCameraFrame = async () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1080;
    canvas.height = video.videoHeight || 1440;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    stopCameraStream();
    await analyzeUploadedDocument(dataUrl, 'image/jpeg', 'Captured Form Photo');
  };

  const handleSelectPinMode = (nextMode: PinMode) => {
    setPinMode(nextMode);
    playChime(nextMode === 'problem' ? 'problem' : 'pin');

    if (nextMode === 'problem') {
      const prompts: Record<LanguageCode, { local: string; en: string }> = {
        'en-IN': {
          local: 'Select the spot on the form where you face a problem.',
          en: 'Select the spot on the form where you face a problem.',
        },
        'hi-IN': {
          local: 'फॉर्म में जहाँ दिक्कत आ रही है, वह जगह चुनें।',
          en: 'Select the spot on the form where you face a problem.',
        },
        'mr-IN': {
          local: 'फॉर्ममध्ये जिथे अडचण आहे, ती जागा निवडा.',
          en: 'Select the spot on the form where you face a problem.',
        },
        'ta-IN': {
          local: 'படிவத்தில் சிக்கல் உள்ள இடத்தைத் தேர்ந்தெடுக்கவும்.',
          en: 'Select the spot on the form where you face a problem.',
        },
      };
      speakGuidance(prompts[language].local, language, voiceEnabled, {
        englishFallbackText: prompts[language].en,
      });
    }
  };

  const handleSurfaceTap = async (
    e: React.MouseEvent<HTMLDivElement> | React.KeyboardEvent<HTMLDivElement>
  ) => {
    if (!formDataUrl || isScanning) return;

    let xPercent = 50;
    let yPercent = 50;

    if ('clientX' in e && surfaceRef.current) {
      const rect = surfaceRef.current.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const rawX = ((e.clientX - rect.left) / rect.width) * 100;
        const rawY = ((e.clientY - rect.top) / rect.height) * 100;
        const clamped = clampPinCoords(rawX, rawY);
        xPercent = clamped.xPercent;
        yPercent = clamped.yPercent;
      }
    }

    const activePinMode = pinMode;
    const pinId = `pin-${Date.now()}`;
    playChime(activePinMode === 'problem' ? 'problem' : 'pin');

    const pendingPin: PinMarker = {
      id: pinId,
      xPercent,
      yPercent,
      mode: activePinMode,
      spokenText: '',
      detailedText: '',
      loading: true,
    };

    setPins((prev) => [...prev.slice(-7), pendingPin]);
    setErrorBanner(null);

    try {
      const res = await fetch('/api/analyze-pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: analysisPayload?.base64 ?? formDataUrl,
          mimeType: analysisPayload?.mime ?? formMimeType,
          xPercent,
          yPercent,
          pinMode: activePinMode,
          language,
        }),
      });

      const json = await parseApiJsonResponse<{
        fieldLabel?: string;
        spokenText?: string;
        englishFallbackSpoken?: string;
        detailedText?: string;
        copyValue?: string;
        error?: string;
      }>(res);

      const shortSpoken = formatShortSpokenGuidance(
        json.spokenText || 'Write matching details from your official ID.'
      );

      setPins((prev) =>
        prev.map((p) =>
          p.id === pinId
            ? {
                ...p,
                loading: false,
                fieldLabel: json.fieldLabel,
                spokenText: shortSpoken,
                detailedText: json.detailedText || shortSpoken,
                copyValue: json.copyValue || undefined,
              }
            : p
        )
      );

      speakGuidance(shortSpoken, language, voiceEnabled, {
        englishFallbackText: json.englishFallbackSpoken,
      });

      onLogExplanation({
        text: `${json.fieldLabel ? `${json.fieldLabel}: ` : ''}${json.detailedText || shortSpoken}`,
        spokenSummary: shortSpoken,
        copyValue: json.copyValue || undefined,
        source: activePinMode === 'problem' ? 'problem' : 'pin',
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to analyze this spot.';
      setPins((prev) =>
        prev.map((p) => (p.id === pinId ? { ...p, loading: false } : p))
      );
      setErrorBanner(msg);
    }
  };

  const handleResetScan = () => {
    setFormDataUrl(null);
    setPins([]);
    setIsScanning(false);
    setPinMode('inspect');
    setErrorBanner(null);
  };

  return (
    <section
      aria-label="Scan and Tap Form Workspace"
      className="w-full max-w-5xl mx-auto px-3 sm:px-6 pb-24"
    >
      {/* Hidden native inputs for camera & file upload */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileSelected}
        className="hidden"
        aria-hidden="true"
      />
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/*,application/pdf,.pdf"
        onChange={handleFileSelected}
        className="hidden"
        aria-hidden="true"
      />

      {/* Camera Live Preview Modal */}
      {cameraOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/90 flex flex-col items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Capture Form Photo"
        >
          <div className="w-full max-w-lg bg-slate-900 rounded-3xl overflow-hidden border border-slate-700">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 text-white">
              <span className="font-display text-sm font-semibold">
                Capture Physical Form
              </span>
              <button
                type="button"
                onClick={stopCameraStream}
                aria-label="Close camera"
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-300 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="relative bg-black aspect-[3/4] w-full overflow-hidden">
              <video
                ref={videoRef}
                playsInline
                muted
                className="w-full h-full object-cover"
              />
            </div>
            {cameraError && (
              <p className="px-4 py-2 text-xs text-amber-300">{cameraError}</p>
            )}
            <div className="p-4 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleCaptureCameraFrame}
                className="w-full min-h-[48px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Camera className="w-5 h-5" />
                <span>Capture & Scan</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Upload / Scan Empty State */}
      {!formDataUrl ? (
        <div className="mt-4 bg-white rounded-3xl border border-slate-200 p-6 sm:p-10 text-center space-y-6">
          <div className="space-y-2 max-w-lg mx-auto">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight text-balance">
              Scan a form for instant voice guidance
            </h1>
            <p className="text-sm sm:text-base text-slate-600">
              Take a photo or upload an image or PDF. Then tap anywhere on your form to hear short, clear instructions in your language.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl mx-auto">
            <button
              type="button"
              onClick={handleOpenLiveCamera}
              className="min-h-[56px] px-5 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-medium text-sm sm:text-base flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
            >
              <Camera className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>Take Form Photo</span>
            </button>

            <button
              type="button"
              onClick={() => uploadInputRef.current?.click()}
              className="min-h-[56px] px-5 py-3.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm sm:text-base flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
            >
              <Upload className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>Upload Image or PDF</span>
            </button>
          </div>

          <div className="pt-2 border-t border-slate-100 max-w-xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              No paper form nearby? Test scanning with a real KYC photo.
            </span>
            <button
              type="button"
              onClick={handleTrySamplePhoto}
              data-testid="try-sample-photo-btn"
              className="min-h-[44px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-medium whitespace-nowrap transition-colors cursor-pointer"
            >
              Try Sample Photo
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          {/* Toolbar sits cleanly ABOVE the form image—never floating over the form */}
          <div className="bg-white rounded-2xl border border-slate-200 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs sm:text-sm font-medium text-slate-700 truncate max-w-[160px] sm:max-w-xs">
                {formFileName || 'Scanned Form'}
              </span>
              <span className="text-xs text-slate-400" aria-hidden="true">
                ·
              </span>
              <span className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap">
                {pins.length} {pins.length === 1 ? 'pin' : 'pins'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <label className="sr-only" htmlFor="tap-mode-select">
                Select tap action
              </label>
              <select
                id="tap-mode-select"
                data-testid="tap-mode-select"
                aria-label="Select tap action"
                value={pinMode}
                onChange={(e) => handleSelectPinMode(e.target.value as PinMode)}
                className={`min-h-[40px] px-3 rounded-xl text-xs sm:text-sm font-medium border focus:outline-none cursor-pointer ${
                  pinMode === 'problem'
                    ? 'bg-amber-50 border-amber-300 text-amber-900'
                    : 'bg-slate-100 border-slate-200 text-slate-800'
                }`}
              >
                <option value="inspect">Select: Guide Field</option>
                <option value="problem">Select: Solve Problem</option>
              </select>

              <button
                type="button"
                onClick={handleResetScan}
                aria-label="Upload or capture a new form"
                className="min-h-[40px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>New Scan</span>
              </button>
            </div>
          </div>

          {errorBanner && (
            <div
              role="alert"
              className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs sm:text-sm text-amber-900"
            >
              {errorBanner}
            </div>
          )}

          {/* Full-width Scanned Form Display — STRICT VOICE-ONLY (zero floating text boxes, tooltips, or captions) */}
          <div
            ref={surfaceRef}
            data-testid="scanned-form-surface"
            data-scanning={isScanning ? 'true' : 'false'}
            role="button"
            tabIndex={0}
            aria-label={
              pinMode === 'problem'
                ? 'Tap anywhere on the scanned form to select a problem spot for spoken solution'
                : 'Tap anywhere on the scanned form to drop a voice guidance pin'
            }
            onClick={handleSurfaceTap}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleSurfaceTap(e);
              }
            }}
            className="relative w-full rounded-2xl overflow-hidden bg-slate-200 border border-slate-300 shadow-sm cursor-crosshair select-none focus-visible:outline-2 focus-visible:outline-blue-600"
          >
            {formMimeType === 'application/pdf' ? (
              <div className="relative w-full min-h-[70vh] bg-white">
                <object
                  data={formDataUrl}
                  type="application/pdf"
                  className="w-full h-[75vh] pointer-events-none"
                  aria-label="Uploaded PDF Form"
                >
                  <div className="flex flex-col items-center justify-center h-[60vh] p-8 text-slate-600">
                    <FileText className="w-12 h-12 mb-2 text-slate-400" />
                    <span className="text-sm font-medium">{formFileName}</span>
                  </div>
                </object>
              </div>
            ) : (
              <img
                src={formDataUrl}
                alt="User uploaded form"
                referrerPolicy="no-referrer"
                draggable={false}
                className="w-full h-auto block object-contain"
              />
            )}

            {/* Animated Scan Beam Overlay while scanning */}
            {isScanning && (
              <div
                aria-hidden="true"
                data-testid="scan-beam-overlay"
                className="absolute inset-0 bg-slate-900/15 pointer-events-none overflow-hidden"
              >
                <div className="w-full h-14 bg-gradient-to-b from-transparent via-blue-500/45 to-blue-400/80 border-b-2 border-blue-300 animate-scan-beam" />
              </div>
            )}

            {/* Dropped Target Pins — Pure target circles ONLY (NO floating text boxes or captions!) */}
            {pins.map((pin, idx) => (
              <span
                key={pin.id}
                data-testid="form-target-pin"
                aria-label={
                  pin.fieldLabel
                    ? `Pin ${idx + 1}: ${pin.fieldLabel}`
                    : `Pin ${idx + 1}`
                }
                style={{
                  left: `${pin.xPercent}%`,
                  top: `${pin.yPercent}%`,
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none flex items-center justify-center rounded-full shadow-md transition-transform ${
                  pin.mode === 'problem'
                    ? 'w-8 h-8 bg-amber-600/90 ring-4 ring-amber-400/50 text-white'
                    : 'w-8 h-8 bg-blue-600/90 ring-4 ring-blue-400/45 text-white'
                } ${pin.loading ? 'animate-pulse scale-110' : ''}`}
              >
                <span className="font-mono text-xs font-bold tabular-nums">
                  {idx + 1}
                </span>
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
