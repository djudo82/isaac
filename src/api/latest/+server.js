import { getRiskData } from '$lib/data/loader';

export async function GET({ params }) {
  const region = params.region || 'global';
  return new Response(JSON.stringify(await getRiskData(region)), {
    headers: { 'Content-Type': 'application/json' }
  });
}