// fal.ai queue REST client: plain fetch, no dependency. FAL_KEY comes from the environment ONLY and is sent ONLY in the
// Authorization header; it is never written to a file, a log line or an error message (redact() scrubs every message).
// Docs: POST https://queue.fal.run/<endpoint> -> { request_id, status_url, response_url }; poll status_url until
// COMPLETED; GET response_url for the result.
import crypto from 'node:crypto';
import { redact } from './common.mjs';

const QUEUE = 'https://queue.fal.run';

function key() {
  const k = process.env.FAL_KEY;
  if (!k) throw new Error('FAL_KEY is not set in the environment');
  return k;
}

async function call(url, init = {}) {
  let res;
  try {
    res = await fetch(url, { ...init, headers: { ...(init.headers ?? {}), Authorization: `Key ${key()}` } });
  } catch (e) {
    throw new Error(redact(`network error calling ${url}: ${e && e.message}`));
  }
  return res;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Submit, poll, fetch result. Returns { requestId, result, submittedAt, completedAt }.
 *  `onSubmitted(requestId)` fires as soon as the request id exists (so it can be ledgered before the wait). */
export async function falRun(endpoint, input, { timeoutMs = 240_000, pollMs = 1000, onSubmitted } = {}) {
  const submittedAt = new Date().toISOString();
  const sub = await call(`${QUEUE}/${endpoint}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) });
  const subText = await sub.text();
  if (!sub.ok) throw Object.assign(new Error(redact(`submit ${endpoint} -> HTTP ${sub.status}: ${subText.slice(0, 400)}`)), { phase: 'submit', status: sub.status });
  let j;
  try {
    j = JSON.parse(subText);
  } catch {
    throw Object.assign(new Error(redact(`submit ${endpoint}: non-JSON response ${subText.slice(0, 200)}`)), { phase: 'submit' });
  }
  const requestId = j.request_id;
  if (!requestId) throw Object.assign(new Error(redact(`submit ${endpoint}: no request_id in ${subText.slice(0, 200)}`)), { phase: 'submit' });
  if (onSubmitted) await onSubmitted(requestId);
  const statusUrl = j.status_url ?? `${QUEUE}/${endpoint}/requests/${requestId}/status`;
  const responseUrl = j.response_url ?? `${QUEUE}/${endpoint}/requests/${requestId}`;
  const t0 = Date.now();
  for (;;) {
    if (Date.now() - t0 > timeoutMs) throw Object.assign(new Error(`timeout after ${timeoutMs} ms waiting for ${requestId}`), { phase: 'timeout', requestId });
    const st = await call(statusUrl);
    const stText = await st.text();
    if (!st.ok && st.status !== 202) throw Object.assign(new Error(redact(`status ${requestId} -> HTTP ${st.status}: ${stText.slice(0, 300)}`)), { phase: 'status', requestId });
    let sj = {};
    try {
      sj = JSON.parse(stText);
    } catch {
      /* keep polling */
    }
    if (sj.status === 'COMPLETED') break;
    await sleep(pollMs);
  }
  const rs = await call(responseUrl);
  const rsText = await rs.text();
  if (!rs.ok) throw Object.assign(new Error(redact(`result ${requestId} -> HTTP ${rs.status}: ${rsText.slice(0, 400)}`)), { phase: 'result', requestId, status: rs.status });
  let result;
  try {
    result = JSON.parse(rsText);
  } catch {
    throw Object.assign(new Error(redact(`result ${requestId}: non-JSON ${rsText.slice(0, 200)}`)), { phase: 'result', requestId });
  }
  return { requestId, result, submittedAt, completedAt: new Date().toISOString(), responseHeaders: Object.fromEntries([...rs.headers.entries()].filter(([k]) => /billable|cost|price|request-id|x-fal/i.test(k))) };
}

/** Download a result file (no auth header: the media URL is public). Returns { buf, sha256, contentType }. */
export async function download(url) {
  let res;
  try {
    res = await fetch(url);
  } catch (e) {
    throw new Error(redact(`download error: ${e && e.message}`));
  }
  if (!res.ok) throw new Error(`download HTTP ${res.status} for ${url.replace(/\?.*$/, '')}`);
  const buf = Buffer.from(await res.arrayBuffer());
  return { buf, sha256: crypto.createHash('sha256').update(buf).digest('hex'), contentType: res.headers.get('content-type') ?? '' };
}

/** Pull the first audio URL out of a result of any of our endpoints. */
export function audioUrlOf(result) {
  const a = result?.audio;
  if (Array.isArray(a)) return a[0]?.url ?? a[0]?.audio?.url ?? null;
  if (a && typeof a === 'object') return a.url ?? null;
  if (Array.isArray(result?.audios)) return result.audios[0]?.url ?? null;
  return null;
}

/** All audio URLs (Mirelo returns an array). */
export function audioUrlsOf(result) {
  const a = result?.audio;
  if (Array.isArray(a)) return a.map((x) => x?.url).filter(Boolean);
  if (a && typeof a === 'object' && a.url) return [a.url];
  return [];
}

/** Fetch the result of a request that was already submitted (recovery after a lock or a crash). One status read, then the result.
 *  Returns { status, result, responseHeaders } or throws with the HTTP status; it never submits anything. */
export async function falResult(endpoint, requestId) {
  // status / result URLs of the queue use only the first TWO path segments of the endpoint (owner/app), not the sub-path
  const app = endpoint.split('/').slice(0, 2).join('/');
  const st = await call(`${QUEUE}/${app}/requests/${requestId}/status`);
  const stText = await st.text();
  let status = null;
  try {
    status = JSON.parse(stText).status ?? null;
  } catch {
    /* not json */
  }
  if (!st.ok && st.status !== 202) throw Object.assign(new Error(redact(`status ${requestId} -> HTTP ${st.status}: ${stText.slice(0, 300)}`)), { phase: 'status', status: st.status });
  if (status !== 'COMPLETED') return { status, result: null, responseHeaders: {} };
  const rs = await call(`${QUEUE}/${app}/requests/${requestId}`);
  const rsText = await rs.text();
  if (!rs.ok) throw Object.assign(new Error(redact(`result ${requestId} -> HTTP ${rs.status}: ${rsText.slice(0, 300)}`)), { phase: 'result', status: rs.status });
  return { status, result: JSON.parse(rsText), responseHeaders: Object.fromEntries([...rs.headers.entries()].filter(([k]) => /billable|cost|price|request-id|x-fal/i.test(k))) };
}

/** Upload a local file to fal storage (the transcription gate, Tim 2026-10-12: fal-ai/wizper refuses a data URL) and return its public url.
 *  Two steps: initiate (an upload url + the file url), then PUT the bytes. The key travels only in the Authorization header. */
export async function falUpload(buf, contentType, fileName) {
  const init = await fetch('https://rest.alpha.fal.ai/storage/upload/initiate?storage_type=fal-cdn-v3', {
    method: 'POST',
    headers: { Authorization: `Key ${key()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ content_type: contentType, file_name: fileName }),
  });
  if (!init.ok) throw new Error(`upload initiate HTTP ${init.status}`);
  const { upload_url: uploadUrl, file_url: fileUrl } = await init.json();
  const put = await fetch(uploadUrl, { method: 'PUT', headers: { 'Content-Type': contentType }, body: buf });
  if (!put.ok) throw new Error(`upload PUT HTTP ${put.status}`);
  return fileUrl;
}
