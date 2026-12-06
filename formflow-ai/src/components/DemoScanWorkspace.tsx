import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  Mic,
} from 'lucide-react';
import type { DemoFormField, LanguageCode } from '../types';
import {
  DEMO_FORM_TEMPLATES,
  getDemoQuickActionGuidance,
  getNextFieldIndex,
  type QuickActionKind,
} from '../utils/formLogic';
import { playChime, speakGuidance } from '../utils/speechEngine';

interface DemoScanWorkspaceProps {
  language: LanguageCode;
  voiceEnabled: boolean;
  onLogExplanation: (payload: {
    text: string;
    spokenSummary: string;
    copyValue?: string;
    source: 'demo';
  }) => void;
  onStartLiveAsk: (prompt: string) => void;
}

export function DemoScanWorkspace({
  language,
  voiceEnabled,
  onLogExplanation,
  onStartLiveAsk,
}: DemoScanWorkspaceProps) {
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    DEMO_FORM_TEMPLATES[0].id
  );
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [values, setValues] = useState<Record<string, string>>({});

  const template =
    DEMO_FORM_TEMPLATES.find((t) => t.id === selectedTemplateId) ??
    DEMO_FORM_TEMPLATES[0];
  const fields = template.fields;
  const activeField = fields[activeIndex] ?? fields[0];

  const filledCount = fields.filter((f) => Boolean(values[f.id]?.trim())).length;

  const triggerFieldVoice = (field: DemoFormField, idx: number) => {
    setActiveIndex(idx);
    playChime('pin');
    const loc = field.localized[language];
    const enFallback = field.localized['en-IN'].shortVoice;

    speakGuidance(loc.shortVoice, language, voiceEnabled, {
      englishFallbackText: enFallback,
    });

    onLogExplanation({
      text: `${field.label}: ${loc.detailedText}`,
      spokenSummary: loc.shortVoice,
      copyValue: loc.copyValue,
      source: 'demo',
    });
  };

  const handleSelectTemplate = (templateId: string) => {
    const nextTemplate =
      DEMO_FORM_TEMPLATES.find((t) => t.id === templateId) ??
      DEMO_FORM_TEMPLATES[0];
    setSelectedTemplateId(nextTemplate.id);
    setActiveIndex(0);
    playChime('activate');
    const firstField = nextTemplate.fields[0];
    if (firstField) {
      const loc = firstField.localized[language];
      speakGuidance(loc.shortVoice, language, voiceEnabled, {
        englishFallbackText: firstField.localized['en-IN'].shortVoice,
      });
      onLogExplanation({
        text: `${nextTemplate.name} (${nextTemplate.referenceMeta}) — ${firstField.label}: ${loc.detailedText}`,
        spokenSummary: loc.shortVoice,
        copyValue: loc.copyValue,
        source: 'demo',
      });
    }
  };

  const handleQuickAction = (kind: QuickActionKind) => {
    let targetIndex = activeIndex;
    if (kind === 'next') {
      targetIndex = getNextFieldIndex(activeIndex, fields.length);
      setActiveIndex(targetIndex);
    }

    const targetField = fields[targetIndex] ?? activeField;
    playChime(
      kind === 'problem' ? 'problem' : kind === 'check' ? 'complete' : 'activate'
    );

    const result = getDemoQuickActionGuidance(
      kind,
      language,
      targetField,
      filledCount,
      fields.length
    );
    const enResult = getDemoQuickActionGuidance(
      kind,
      'en-IN',
      targetField,
      filledCount,
      fields.length
    );

    if (kind === 'ask') {
      speakGuidance(result.spoken, language, voiceEnabled, {
        englishFallbackText: enResult.spoken,
      });
      onStartLiveAsk(
        `Help the user with the "${targetField.label}" field on ${template.name}.`
      );
    } else {
      speakGuidance(result.spoken, language, voiceEnabled, {
        englishFallbackText: enResult.spoken,
      });
    }

    onLogExplanation({
      text: result.detailed,
      spokenSummary: result.spoken,
      copyValue: result.copyValue,
      source: 'demo',
    });
  };

  return (
    <section
      aria-label="Demo Scan Interactive Form"
      className="w-full max-w-5xl mx-auto px-3 sm:px-6 pb-24 space-y-3"
    >
      {/* Demo Form Selector */}
      <div className="mt-3 bg-white rounded-2xl border border-slate-200 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <label
          htmlFor="demo-form-select"
          className="text-xs sm:text-sm font-medium text-slate-700 flex items-center gap-2 shrink-0"
        >
          <FileSpreadsheet className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
          <span>Select Form</span>
        </label>
        <select
          id="demo-form-select"
          data-testid="demo-form-select"
          aria-label="Select Demo Form"
          value={template.id}
          onChange={(e) => handleSelectTemplate(e.target.value)}
          className="w-full sm:w-auto min-h-[42px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-medium text-slate-900 focus:outline-none focus:border-blue-600 cursor-pointer"
        >
          {DEMO_FORM_TEMPLATES.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </div>

      {/* Quick-Action Chips Bar */}
      <div
        className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2"
        role="toolbar"
        aria-label="Demo Scan Voice Quick Actions"
      >
        <button
          type="button"
          onClick={() => handleQuickAction('ask')}
          className="min-h-[44px] px-3 sm:px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
        >
          <Mic className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Ask</span>
        </button>

        <button
          type="button"
          onClick={() => handleQuickAction('next')}
          className="min-h-[44px] px-3 sm:px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
        >
          <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Next Field Voice</span>
        </button>

        <button
          type="button"
          onClick={() => handleQuickAction('problem')}
          className="min-h-[44px] px-3 sm:px-4 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
        >
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Raise a Problem</span>
        </button>

        <button
          type="button"
          onClick={() => handleQuickAction('check')}
          className="min-h-[44px] px-3 sm:px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-200 text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" aria-hidden="true" />
          <span>Voice Check</span>
        </button>
      </div>

      {/* Scanned Paper Form Surface — STRICT VOICE-ONLY (no floating text boxes, tooltips, or captions) */}
      <div
        className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-8 space-y-6"
        data-testid="demo-form-sheet"
      >
        <div className="border-b border-slate-200 pb-4 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h1 className="font-display text-lg sm:text-xl font-bold text-slate-900">
              {template.name}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {template.referenceMeta}
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {filledCount}/{fields.length} completed
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {fields.map((field, idx) => {
            const isActive = idx === activeIndex;
            const val = values[field.id] || '';
            const isSpanFull =
              field.type === 'textarea' || field.type === 'select';

            return (
              <div
                key={field.id}
                className={`rounded-xl border p-3.5 transition-colors ${
                  isSpanFull ? 'md:col-span-2' : ''
                } ${
                  isActive
                    ? 'border-blue-600 bg-blue-50/40'
                    : 'border-slate-200 bg-slate-50/50 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <button
                    type="button"
                    onClick={() => triggerFieldVoice(field, idx)}
                    data-testid={`demo-field-btn-${field.id}`}
                    className="text-left text-xs sm:text-sm font-semibold text-slate-900 hover:text-blue-700 flex items-center gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 rounded"
                  >
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      0{idx + 1}.
                    </span>
                    <span>{field.label}</span>
                  </button>
                  <span className="text-[11px] text-slate-400 whitespace-nowrap">
                    {field.section}
                  </span>
                </div>

                {field.type === 'textarea' ? (
                  <textarea
                    rows={2}
                    aria-label={field.label}
                    value={val}
                    placeholder={field.placeholder}
                    onFocus={() => triggerFieldVoice(field, idx)}
                    onChange={(e) =>
                      setValues((prev) => ({
                        ...prev,
                        [field.id]: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
                  />
                ) : field.type === 'select' ? (
                  <select
                    aria-label={field.label}
                    value={val}
                    onFocus={() => triggerFieldVoice(field, idx)}
                    onChange={(e) => {
                      const chosen = e.target.value;
                      setValues((prev) => ({
                        ...prev,
                        [field.id]: chosen,
                      }));
                      triggerFieldVoice(field, idx);
                    }}
                    className="w-full min-h-[44px] rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:outline-none focus:border-blue-600 cursor-pointer"
                  >
                    <option value="">{field.placeholder}</option>
                    {(field.options ?? []).map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type={field.type}
                    aria-label={field.label}
                    value={val}
                    placeholder={field.placeholder}
                    onFocus={() => triggerFieldVoice(field, idx)}
                    onChange={(e) =>
                      setValues((prev) => ({
                        ...prev,
                        [field.id]: e.target.value,
                      }))
                    }
                    className="w-full min-h-[44px] rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
