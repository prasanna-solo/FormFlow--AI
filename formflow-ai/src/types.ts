export type LanguageCode = 'en-IN' | 'hi-IN' | 'mr-IN' | 'ta-IN';

export type AppMode = 'scan' | 'demo' | 'outside';

export type PinMode = 'inspect' | 'problem';

export interface LanguageOption {
  code: LanguageCode;
  label: string;
  nativeLabel: string;
  shortLabel: string;
  englishName: string;
}

export interface PinMarker {
  id: string;
  xPercent: number;
  yPercent: number;
  mode: PinMode;
  spokenText: string;
  detailedText: string;
  copyValue?: string;
  fieldLabel?: string;
  loading?: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  spokenSummary?: string;
  copyValue?: string;
  language: LanguageCode;
  timestamp: string;
  source?: 'pin' | 'problem' | 'demo' | 'chat' | 'scan';
  isError?: boolean;
}

export interface LocalizedFieldCopy {
  shortVoice: string;
  problemVoice: string;
  detailedText: string;
  copyValue: string;
}

export interface DemoFormField {
  id: string;
  index: number;
  label: string;
  placeholder: string;
  section: string;
  type: 'text' | 'date' | 'tel' | 'textarea' | 'select';
  required: boolean;
  options?: string[];
  localized: Record<LanguageCode, LocalizedFieldCopy>;
}

export interface DemoFormTemplate {
  id: string;
  name: string;
  formSubtitle: string;
  referenceMeta: string;
  fields: DemoFormField[];
}

export interface FormAnalysisResult {
  formTitle: string;
  summarySpoken: string;
  summaryDetailed: string;
  problemPromptSpoken: string;
  suggestedCopyValue?: string;
}
