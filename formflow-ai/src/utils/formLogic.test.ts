import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampPinCoords,
  DEMO_FORM_FIELDS,
  DEMO_FORM_TEMPLATES,
  formatShortSpokenGuidance,
  getDemoQuickActionGuidance,
  getNextFieldIndex,
  selectBestVoice,
  SUPPORTED_LANGUAGES,
} from './formLogic';

test('supports required Indian languages hi-IN, mr-IN, ta-IN, and en-IN', () => {
  const codes = SUPPORTED_LANGUAGES.map((l) => l.code);
  assert.deepEqual(codes, ['en-IN', 'hi-IN', 'mr-IN', 'ta-IN']);
});

test('selectBestVoice picks exact regional voice when available', () => {
  const voices = [
    { name: 'Google US English', lang: 'en-US' },
    { name: 'Google हिन्दी', lang: 'hi-IN' },
    { name: 'Google मराठी', lang: 'mr-IN' },
  ];
  const result = selectBestVoice(voices, 'mr-IN');
  assert.equal(result.voice?.name, 'Google मराठी');
  assert.equal(result.usedFallbackEnglish, false);
});

test('selectBestVoice automatically falls back to English when regional voice is missing', () => {
  const voices = [
    { name: 'Daniel', lang: 'en-GB' },
    { name: 'Rishi', lang: 'en-IN' },
  ];
  const result = selectBestVoice(voices, 'ta-IN');
  assert.equal(result.voice?.lang, 'en-IN');
  assert.equal(result.usedFallbackEnglish, true);
});

test('selectBestVoice falls back to any English voice when en-IN is missing', () => {
  const voices = [
    { name: 'French', lang: 'fr-FR' },
    { name: 'Samantha', lang: 'en-US' },
  ];
  const result = selectBestVoice(voices, 'hi-IN');
  assert.equal(result.voice?.lang, 'en-US');
  assert.equal(result.usedFallbackEnglish, true);
});

test('clampPinCoords bounds coordinates cleanly inside form image', () => {
  assert.deepEqual(clampPinCoords(-5, 105), { xPercent: 3, yPercent: 97 });
  assert.deepEqual(clampPinCoords(42.34, 67.89), { xPercent: 42.3, yPercent: 67.9 });
});

test('formatShortSpokenGuidance keeps spoken responses concise', () => {
  const longText =
    'Write your complete legal full name in block capital letters matching your Aadhaar and PAN card without any prefixes.';
  const short = formatShortSpokenGuidance(longText, 10);
  assert.equal(short.split(' ').length, 10);
});

test('getNextFieldIndex wraps around cleanly', () => {
  assert.equal(getNextFieldIndex(0, 7), 1);
  assert.equal(getNextFieldIndex(6, 7), 0);
  assert.equal(getNextFieldIndex(-1, 7), 0);
});

test('DEMO_FORM_TEMPLATES include selectable forms with form-aligned details and select options', () => {
  assert.ok(DEMO_FORM_TEMPLATES.length >= 2);
  const indus = DEMO_FORM_TEMPLATES[0];
  assert.equal(indus.referenceMeta, 'Application No: 100234567 · Date: 26/10/2023');

  const selectFields = indus.fields.filter((f) => f.type === 'select');
  assert.ok(selectFields.length >= 2);
  for (const f of selectFields) {
    assert.ok(Array.isArray(f.options) && f.options.length >= 2);
  }

  for (const lang of ['en-IN', 'hi-IN', 'mr-IN', 'ta-IN'] as const) {
    const field = DEMO_FORM_FIELDS[0];
    assert.ok(field.localized[lang].shortVoice.length > 5);
    assert.ok(field.localized[lang].problemVoice.length > 5);
    const check = getDemoQuickActionGuidance('check', lang, field, 3, DEMO_FORM_FIELDS.length);
    assert.ok(check.spoken.length > 5);
    assert.ok(check.detailed.length > 10);
  }
});
