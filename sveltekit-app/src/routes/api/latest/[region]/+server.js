// Backwards-compat route; prefer /api/isaac/api/latest/:region via proxy.
export async function GET({ params, fetch }) {
  const res = await fetch(`/api/isaac/api/latest/${encodeURIComponent(params.region)}`);
  const text = await res.text();
  return new Response(text, {
    status: res.status,
    headers: { 'Content-Type': res.headers.get('content-type') ?? 'application/json' }
  });
}