import test from 'node:test';
import assert from 'node:assert/strict';
import { parseApiJsonResponse } from './apiClient';

test('parseApiJsonResponse returns parsed JSON on 200 OK', async () => {
  const res = new Response(JSON.stringify({ ok: true, formTitle: 'KYC Form' }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
  const data = await parseApiJsonResponse<{ ok: boolean; formTitle: string }>(res);
  assert.equal(data.ok, true);
  assert.equal(data.formTitle, 'KYC Form');
});

test('parseApiJsonResponse surfaces server JSON error message on non-2xx', async () => {
  const res = new Response(JSON.stringify({ error: 'Quota limit reached.' }), {
    status: 500,
    headers: { 'Content-Type': 'application/json' },
  });
  await assert.rejects(() => parseApiJsonResponse(res), /Quota limit reached\./);
});

test('parseApiJsonResponse gives clear error when proxy returns "The page could not be found"', async () => {
  const res = new Response('The page could not be found', {
    status: 404,
    headers: { 'Content-Type': 'text/plain' },
  });
  await assert.rejects(
    () => parseApiJsonResponse(res),
    /FormFlow API endpoint was not found/
  );
});

test('parseApiJsonResponse gives clear error when proxy returns HTML instead of JSON', async () => {
  const res = new Response('<!doctype html><html><body>502 Bad Gateway</body></html>', {
    status: 502,
    headers: { 'Content-Type': 'text/html' },
  });
  await assert.rejects(
    () => parseApiJsonResponse(res),
    /Server returned an HTML page instead of JSON/
  );
});
