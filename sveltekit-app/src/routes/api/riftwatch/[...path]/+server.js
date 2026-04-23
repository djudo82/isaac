import { json } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';

function base() {
  const v = env.RIFTWATCH_XL_API_BASE || 'http://127.0.0.1:8001';
  return String(v).trim();
}

function normalizeBaseUrl(b) {
  return b.startsWith('http://') || b.startsWith('https://') ? b : 'http://127.0.0.1:8001';
}

function unreachablePayload(baseUrl, targetHref, err) {
  const cause = err?.cause?.message ?? err?.cause ?? err?.message ?? String(err);
  return {
    ok: false,
    error: 'riftwatch_unreachable',
    message: 'RiftWatch XL API is not reachable from the SvelteKit dev server.',
    hint:
      'Start the RiftWatch XL HTTP service (default http://127.0.0.1:8001) or set RIFTWATCH_XL_API_BASE in sveltekit-app/.env to its URL. ISAAC on port 3000 does not include RiftWatch.',
    baseUrl,
    target: targetHref,
    cause: typeof cause === 'string' ? cause : String(cause)
  };
}

export async function GET({ params, url, fetch }) {
  const path = params.path ?? '';
  const b = base();
  const baseUrl = normalizeBaseUrl(b);
  const target = new URL(path, baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`);
  url.searchParams.forEach((v, k) => target.searchParams.set(k, v));

  try {
    const res = await fetch(target, { method: 'GET' });
    const text = await res.text();
    return new Response(text, {
      status: res.status,
      headers: {
        'Content-Type': res.headers.get('content-type') ?? 'application/json'
      }
    });
  } catch (err) {
    return json(unreachablePayload(baseUrl, target.href, err), { status: 503 });
  }
}

export async function POST({ params, request, fetch }) {
  const path = params.path ?? '';
  const b = base();
  const baseUrl = normalizeBaseUrl(b);
  const targetUrl = new URL(path, baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`);

  let body = null;
  try {
    body = await request.json();
  } catch {
    body = null;
  }

  try {
    const res = await fetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : null
    });

    const text = await res.text();
    return new Response(text, {
      status: res.status,
      headers: {
        'Content-Type': res.headers.get('content-type') ?? 'application/json'
      }
    });
  } catch (err) {
    return json(unreachablePayload(baseUrl, targetUrl.href, err), { status: 503 });
  }
}

