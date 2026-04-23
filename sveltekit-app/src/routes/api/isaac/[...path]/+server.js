import { env } from '$env/dynamic/private';

function base() {
  const v = env.ISAAC_API_BASE || 'http://127.0.0.1:3000';
  return String(v).trim();
}

export async function GET({ params, url, fetch }) {
  const path = params.path ?? '';
  const b = base();
  const baseUrl = b.startsWith('http://') || b.startsWith('https://') ? b : 'http://127.0.0.1:3000';
  const target = new URL(path, baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`);
  url.searchParams.forEach((v, k) => target.searchParams.set(k, v));
  const headers = {};
  const updateToken = env.ISAAC_UPDATE_TOKEN || 'change-me-local-token';
  if (path.startsWith('api/admin/')) {
    headers['x-api-token'] = updateToken;
  }

  const res = await fetch(target, { method: 'GET', headers });
  const text = await res.text();
  return new Response(text, {
    status: res.status,
    headers: {
      'Content-Type': res.headers.get('content-type') ?? 'application/json'
    }
  });
}

export async function POST({ params, request, fetch }) {
  const path = params.path ?? '';
  const b = base();
  const baseUrl = b.startsWith('http://') || b.startsWith('https://') ? b : 'http://127.0.0.1:3000';
  const targetUrl = new URL(path, baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`);
  const headers = { 'Content-Type': 'application/json' };
  const updateToken = env.ISAAC_UPDATE_TOKEN || 'change-me-local-token';
  if (
    path.startsWith('api/update/') ||
    path.endsWith('/learning-mode') ||
    path.endsWith('/safety-switch') ||
    path.endsWith('/watchlist')
  ) {
    headers['x-api-token'] = updateToken;
  }

  let body = null;
  try {
    body = await request.json();
  } catch {
    body = null;
  }

  const res = await fetch(targetUrl, {
    method: 'POST',
    headers,
    body: body ? JSON.stringify(body) : null
  });

  const text = await res.text();
  return new Response(text, {
    status: res.status,
    headers: {
      'Content-Type': res.headers.get('content-type') ?? 'application/json'
    }
  });
}

