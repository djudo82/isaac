import { XMLParser } from 'fast-xml-parser';

const FEEDS = [
  { key: 'usgs-earthquakes', name: 'USGS Earthquakes (M2.5+ past day)', url: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.atom' },
  { key: 'noaa-swpc-alerts', name: 'NOAA SWPC Alerts', url: 'https://services.swpc.noaa.gov/products/alerts.json' },
  { key: 'reliefweb-disasters', name: 'ReliefWeb Disasters', url: 'https://reliefweb.int/updates/rss.xml?search=disaster' }
];

function safeText(v) {
  if (v == null) return '';
  if (typeof v === 'string') return v;
  return JSON.stringify(v);
}

function stripHtml(input) {
  const s = safeText(input);
  // Remove tags, collapse whitespace, decode a few common entities.
  return s
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function excerpt(s, max = 220) {
  const t = stripHtml(s);
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1).trimEnd()}…`;
}

function pickAtom(entry) {
  const title = safeText(entry?.title?.['#text'] ?? entry?.title);
  const updated = safeText(entry?.updated ?? entry?.published ?? '');
  const link = entry?.link?.['@_href'] ?? entry?.link?.href ?? entry?.link?.[0]?.['@_href'] ?? '';
  const summaryRaw = safeText(entry?.summary?.['#text'] ?? entry?.summary ?? '');
  const summary = excerpt(summaryRaw);
  const details = stripHtml(summaryRaw);
  return { title, updated, link, summary, details };
}

function pickRss(item) {
  const summaryRaw = safeText(item?.description ?? item?.summary ?? '');
  return {
    title: safeText(item?.title),
    updated: safeText(item?.pubDate ?? item?.date ?? ''),
    link: safeText(item?.link),
    summary: excerpt(summaryRaw),
    details: stripHtml(summaryRaw)
  };
}

export async function GET({ fetch, url }) {
  const key = url.searchParams.get('feed');
  const feed = key ? FEEDS.find((f) => f.key === key) : null;

  // Special-case NOAA SWPC alerts JSON
  if (feed?.key === 'noaa-swpc-alerts') {
    const res = await fetch(feed.url);
    const data = await res.json();
    return new Response(
      JSON.stringify({
        ok: true,
        feed: { key: feed.key, name: feed.name },
        items: Array.isArray(data)
          ? data
              .slice(0, 50)
              .map((d) => {
                const raw = d?.message ?? d?.summary ?? '';
                return {
                  title: d?.product_id ?? d?.message_type ?? 'Alert',
                  updated: d?.issue_datetime ?? d?.time_tag ?? '',
                  link: '',
                  summary: excerpt(raw),
                  details: stripHtml(raw)
                };
              })
          : []
      }),
      { headers: { 'Content-Type': 'application/json' } }
    );
  }

  const feeds = feed ? [feed] : FEEDS;
  const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_', textNodeName: '#text' });

  const out = [];
  for (const f of feeds) {
    try {
      const res = await fetch(f.url);
      const text = await res.text();
      const xml = parser.parse(text);

      // Atom
      if (xml?.feed?.entry) {
        const entries = Array.isArray(xml.feed.entry) ? xml.feed.entry : [xml.feed.entry];
        out.push({
          feed: { key: f.key, name: f.name },
          items: entries.slice(0, 50).map(pickAtom)
        });
        continue;
      }

      // RSS
      const items = xml?.rss?.channel?.item;
      if (items) {
        const arr = Array.isArray(items) ? items : [items];
        out.push({
          feed: { key: f.key, name: f.name },
          items: arr.slice(0, 50).map(pickRss)
        });
        continue;
      }

      out.push({ feed: { key: f.key, name: f.name }, items: [] });
    } catch (e) {
      out.push({ feed: { key: f.key, name: f.name }, error: e?.message ?? String(e), items: [] });
    }
  }

  return new Response(JSON.stringify({ ok: true, feeds: out }), {
    headers: { 'Content-Type': 'application/json' }
  });
}

