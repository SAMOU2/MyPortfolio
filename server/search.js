/* ==========================================================================
   Recherche web réelle — DuckDuckGo (version HTML, sans JavaScript).
   Le navigateur de l'OS affiche les résultats dans sa propre fenêtre : une
   recherche n'ouvre donc plus d'onglet. Seul le clic sur un résultat ouvre la
   page réelle (un site ne peut pas être affiché dans un cadre).
   ========================================================================== */

const UA =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

const ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  '#39': "'",
  '#x27': "'",
  '#x2f': '/',
  '#x2F': '/'
};

/* balises et entités retirées : le texte doit être lisible tel quel */
export function cleanText(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (whole, name) => {
      const key = name.toLowerCase();
      if (ENTITIES[key]) return ENTITIES[key];
      if (key.startsWith('#x')) return String.fromCharCode(parseInt(key.slice(2), 16) || 32);
      if (key.startsWith('#')) return String.fromCharCode(Number(key.slice(1)) || 32);
      return whole;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

/* DuckDuckGo masque les liens derrière « /l/?uddg=… » */
function unwrapLink(href) {
  const raw = String(href || '').trim();
  if (!raw) return '';
  const abs = raw.startsWith('//') ? 'https:' + raw : raw;
  if (!/^https?:/i.test(abs)) return '';
  try {
    const url = new URL(abs);
    const ddg = /(^|\.)duckduckgo\.com$/i.test(url.hostname);
    if (ddg && url.pathname.startsWith('/l/')) {
      const target = url.searchParams.get('uddg');
      return target ? decodeURIComponent(target) : '';
    }
    if (ddg) return '';
    return url.href;
  } catch {
    return '';
  }
}

export function parseDuckDuckGo(html, limit = 12) {
  const blocks = String(html || '')
    .split(/<div[^>]*class="[^"]*result__body[^"]*"/i)
    .slice(1);
  const out = [];
  const seen = new Set();
  for (const block of blocks) {
    const anchor = block.match(/<a\b([^>]*class="[^"]*result__a[^"]*"[^>]*)>([\s\S]*?)<\/a>/i);
    if (!anchor) continue;
    const url = unwrapLink((anchor[1].match(/href="([^"]+)"/i) || [])[1]);
    if (!url || seen.has(url)) continue;
    const title = cleanText(anchor[2]);
    if (!title) continue;
    const snippet = block.match(/<a\b[^>]*class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/a>/i);
    seen.add(url);
    let host = '';
    try {
      host = new URL(url).hostname.replace(/^www\./, '');
    } catch {
      host = '';
    }
    out.push({ url, title, host, snippet: snippet ? cleanText(snippet[1]) : '' });
    if (out.length >= limit) break;
  }
  return out;
}

export async function searchWeb(query, { limit = 12, timeout = 8000 } = {}) {
  const q = String(query || '').trim();
  if (!q) return { ok: false, error: 'Requête vide.', results: [] };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch('https://html.duckduckgo.com/html/?q=' + encodeURIComponent(q), {
      signal: ctrl.signal,
      headers: {
        'user-agent': UA,
        accept: 'text/html,application/xhtml+xml',
        'accept-language': 'fr-FR,fr;q=0.9,en;q=0.8'
      }
    });
    const html = await res.text();
    const results = parseDuckDuckGo(html, limit);
    if (!results.length) {
      return { ok: false, error: 'Le moteur n’a renvoyé aucun résultat.', results: [] };
    }
    return { ok: true, results };
  } catch (err) {
    const aborted = err && (err.name === 'AbortError' || /abort/i.test(err.message || ''));
    return {
      ok: false,
      error: aborted ? 'Le moteur n’a pas répondu à temps.' : 'Moteur de recherche injoignable.',
      detail: err && err.message,
      results: []
    };
  } finally {
    clearTimeout(timer);
  }
}
