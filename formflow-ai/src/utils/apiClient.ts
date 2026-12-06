export async function parseApiJsonResponse<T>(res: Response): Promise<T> {
  const rawText = await res.text();
  const trimmed = rawText.trim();

  let parsed: (T & { error?: string }) | null = null;
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      parsed = JSON.parse(trimmed) as T & { error?: string };
    } catch {
      parsed = null;
    }
  }

  if (parsed !== null) {
    if (!res.ok) {
      throw new Error(parsed.error || `Request failed (${res.status}).`);
    }
    return parsed;
  }

  const lower = trimmed.toLowerCase();
  if (
    lower.includes('the page could not be found') ||
    lower.includes('the page cannot be found') ||
    res.status === 404
  ) {
    throw new Error(
      'FormFlow API endpoint was not found at this URL. If you opened a static or outdated preview link, open the live server URL or redeploy the full-stack app.'
    );
  }

  if (lower.startsWith('<!doctype') || lower.startsWith('<html')) {
    throw new Error(
      `Server returned an HTML page instead of JSON (HTTP ${res.status}). Please refresh or open the active app URL.`
    );
  }

  throw new Error(
    trimmed
      ? `Unexpected server response (HTTP ${res.status}): ${trimmed.slice(0, 120)}`
      : `Empty server response (HTTP ${res.status}).`
  );
}
