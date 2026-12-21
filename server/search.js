/* ==========================================================================
   Recherche web réelle — DuckDuckGo (versions sans JavaScript).
   Le navigateur de l'OS affiche les résultats dans sa propre fenêtre : une
   recherche n'ouvre donc plus d'onglet. Seul le clic sur un résultat ouvre la
   page réelle (un site ne peut pas être affiché dans un cadre).

   Deux points d'entrée sont essayés dans l'ordre : « lite » (le plus tolérant
   aux adresses de centres de données) puis « html ». Un dernier analyseur
   générique rattrape un éventuel changement de balisage.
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
  '#x2f': '/'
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

/* Bing renvoie « /ck/a?…&u=a1<base64url de l'URL réelle> » */
function decodeBingLink(raw) {
  if (!/bing\.com\/ck\//i.test(raw)) return '';
  try {
    const url = new URL(raw);
    const target = url.searchParams.get('u') || '';
    if (!target.startsWith('a1')) return '';
    const b64 = target.slice(2).replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    const decoded = Buffer.from(padded, 'base64').toString('utf8');
    return /^https?:\/\//i.test(decoded) ? decoded : '';
  } catch {
    return '';
  }
}

/* DuckDuckGo masque parfois les liens derrière « /l/?uddg=… » */
function unwrapLink(href) {
  /* les attributs HTML échappent les « & » : on les rétablit avant de lire */
  const raw = String(href || '').trim().replace(/&amp;/g, '&');
  const bing = decodeBingLink(raw);
  if (bing) return bing;
  /* redirection Bing illisible : on préfère ignorer le résultat que d'envoyer
     le visiteur sur une URL de suivi */
  if (/bing\.com\/ck\//i.test(raw)) return '';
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

/* Yahoo encapsule les liens : /RU=<url encodée>/RK=… */
function unwrapYahoo(href) {
  const raw = String(href || '');
  const m = raw.match(/[?&]RU=([^/&]+)/i) || raw.match(/\/RU=([^/]+)/i);
  if (m) {
    try {
      const target = decodeURIComponent(m[1]);
      if (/^https?:/i.test(target)) return target;
    } catch {
      /* lien illisible */
    }
  }
  return unwrapLink(raw);
}

const hostOf = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};

/* ------------------------------------------------------------------ lite */
/* <td><a rel="nofollow" href="…" class='result-link'>Titre</a></td>
   <td class='result-snippet'>Extrait…</td> */
export function parseDuckDuckGoLite(html, limit = 12) {
  const source = String(html || '');
  const links = [];
  const linkRe = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = linkRe.exec(source))) {
    if (!/result-link/i.test(m[1])) continue;
    const url = unwrapLink((m[1].match(/href=['"]([^'"]+)['"]/i) || [])[1]);
    const title = cleanText(m[2]);
    if (url && title) links.push({ url, title });
  }
  if (!links.length) return parseGenericLinks(source, limit);

  const snippets = [];
  const snipRe = /<(?:td|div|span)\b[^>]*class=['"][^'"]*result-snippet[^'"]*['"][^>]*>([\s\S]*?)<\/(?:td|div|span)>/gi;
  let s;
  while ((s = snipRe.exec(source))) snippets.push(cleanText(s[1]));

  const out = [];
  const seen = new Set();
  links.forEach((link, i) => {
    if (out.length >= limit || seen.has(link.url)) return;
    seen.add(link.url);
    out.push({ url: link.url, title: link.title, host: hostOf(link.url), snippet: snippets[i] || '' });
  });
  return out;
}

/* ------------------------------------------------------------------ html */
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
    out.push({ url, title, host: hostOf(url), snippet: snippet ? cleanText(snippet[1]).slice(0, 260) : '' });
    if (out.length >= limit) break;
  }
  return out.length ? out : parseGenericLinks(html, limit);
}

/* ------------------------------------------------------------------ bing */
export function parseBing(html, limit = 12) {
  const blocks = String(html || '').split(/<li\s+class="b_algo"/i).slice(1);
  const out = [];
  const seen = new Set();
  for (const block of blocks) {
    const link = block.match(/<h2[^>]*>\s*<a\b([^>]*)>([\s\S]*?)<\/a>/i);
    if (!link) continue;
    const url = unwrapLink((link[1].match(/href="([^"]+)"/i) || [])[1]);
    const title = cleanText(link[2]);
    if (!url || !title || seen.has(url)) continue;
    const snip =
      block.match(/<p[^>]*class="[^"]*b_lineclamp[^"]*"[^>]*>([\s\S]*?)<\/p>/i) ||
      block.match(/<p[^>]*>([\s\S]*?)<\/p>/i);
    seen.add(url);
    out.push({ url, title, host: hostOf(url), snippet: snip ? cleanText(snip[1]).slice(0, 260) : '' });
    if (out.length >= limit) break;
  }
  return out.length ? out : parseGenericLinks(html, limit);
}

/* ------------------------------------------------------------- bing (RSS) */
/* https://www.bing.com/search?format=rss&q=… renvoie un flux XML propre,
   beaucoup moins filtré que la page HTML depuis un centre de données. */
export function parseRss(xml, limit = 12) {
  const items = String(xml || '').split(/<item[\s>]/i).slice(1);
  const pick = (block, tag) => {
    const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i'));
    return m ? m[1] : '';
  };
  const strip = (v) =>
    String(v || '')
      .replace(/^<!\[CDATA\[/, '')
      .replace(/\]\]>$/, '')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&');
  const out = [];
  const seen = new Set();
  for (const block of items) {
    const url = unwrapLink(strip(pick(block, 'link')).trim());
    const title = cleanText(strip(pick(block, 'title')));
    if (!url || !title || seen.has(url)) continue;
    const snippet = cleanText(strip(pick(block, 'description'))).slice(0, 260);
    seen.add(url);
    out.push({ url, title, host: hostOf(url), snippet });
    if (out.length >= limit) break;
  }
  return out;
}

/* ----------------------------------------------------------------- yahoo */
export function parseYahoo(html, limit = 12) {
  const blocks = String(html || '').split(/<div\s+class="[^"]*\balgo\b[^"]*"/i).slice(1);
  const out = [];
  const seen = new Set();
  for (const block of blocks) {
    const link = block.match(/<h3[^>]*>\s*<a\b([^>]*)>([\s\S]*?)<\/a>/i) ||
      block.match(/<a\b([^>]*class="[^"]*d-ib[^"]*"[^>]*)>([\s\S]*?)<\/a>/i);
    if (!link) continue;
    const url = unwrapYahoo((link[1].match(/href="([^"]+)"/i) || [])[1]);
    const title = cleanText(link[2]);
    if (!url || !title || seen.has(url)) continue;
    const snip = block.match(/<div[^>]*class="[^"]*compText[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
    seen.add(url);
    out.push({ url, title, host: hostOf(url), snippet: snip ? cleanText(snip[1]).slice(0, 260) : '' });
    if (out.length >= limit) break;
  }
  return out.length ? out : parseGenericLinks(html, limit);
}

/* dernier recours : tous les liens externes lisibles de la page de résultats */
export function parseGenericLinks(html, limit = 12) {
  const source = String(html || '');
  const out = [];
  const seen = new Set();
  const re = /<a\b([^>]*href=['"]([^'"]+)['"][^>]*)>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(source)) && out.length < limit) {
    const url = unwrapLink(m[2]);
    const title = cleanText(m[3]);
    if (!url || !title || title.length < 12 || seen.has(url)) continue;
    if (/duckduckgo\.com\/(settings|about|privacy|feedback|params|y\.js)/i.test(url)) continue;
    seen.add(url);
    out.push({ url, title, host: hostOf(url), snippet: '' });
  }
  return out;
}

/* --------------------------------------------------------------- requête */
/* du plus tolérant au moins tolérant : les centres de données se font souvent
   refuser par les moteurs, on essaie donc plusieurs points d'entrée */
const FORM = { 'content-type': 'application/x-www-form-urlencoded' };
const ENGINES = [
  {
    /* POST : la version POST est bien moins filtrée que le GET depuis une IP
       de centre de données (le GET répond 202 « anomaly ») */
    name: 'DuckDuckGo',
    method: 'POST',
    url: () => 'https://html.duckduckgo.com/html/',
    headers: FORM,
    body: (q) => 'q=' + encodeURIComponent(q) + '&kl=fr-fr',
    parse: parseDuckDuckGo
  },
  {
    name: 'Bing RSS',
    url: (q) => 'https://www.bing.com/search?format=rss&q=' + encodeURIComponent(q),
    parse: parseRss
  },
  {
    name: 'DuckDuckGo Lite',
    method: 'POST',
    url: () => 'https://lite.duckduckgo.com/lite/',
    headers: FORM,
    body: (q) => 'q=' + encodeURIComponent(q) + '&kl=fr-fr',
    parse: parseDuckDuckGoLite
  },
  {
    name: 'Yahoo',
    url: (q) => 'https://fr.search.yahoo.com/search?p=' + encodeURIComponent(q),
    parse: parseYahoo
  },
  {
    name: 'Bing',
    url: (q) => 'https://www.bing.com/search?q=' + encodeURIComponent(q),
    parse: parseBing
  }
];

async function fetchEngine(engine, query, limit, timeout) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(engine.url(query), {
      signal: ctrl.signal,
      method: engine.method || 'GET',
      headers: {
        'user-agent': UA,
        accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'accept-language': 'fr-FR,fr;q=0.9,en;q=0.8',
        ...(engine.headers || {})
      },
      ...(engine.body ? { body: engine.body(query) } : {})
    });
    const html = await res.text();
    const results = engine.parse(html, limit);
    return { ok: res.ok && results.length > 0, status: res.status, results };
  } catch (err) {
    return { ok: false, status: 0, results: [], error: err && err.message };
  } finally {
    clearTimeout(timer);
  }
}

export async function searchWeb(query, { limit = 12, timeout = 8000, budget = 25000 } = {}) {
  const q = String(query || '').trim();
  if (!q) return { ok: false, error: 'Requête vide.', results: [] };
  const startedAt = Date.now();
  const tried = [];
  for (const engine of ENGINES) {
    if (Date.now() - startedAt > budget) {
      tried.push(`${engine.name} (non essayé)`);
      continue;
    }
    const triedResult = await fetchEngine(engine, q, limit, timeout);
    if (triedResult.ok) {
      return { ok: true, source: engine.name, results: triedResult.results };
    }
    tried.push(`${engine.name} (${triedResult.status || 'injoignable'})`);
  }
  return {
    ok: false,
    /* texte stable : il est traduit côté interface */
    error: 'Le moteur n’a renvoyé de résultat.',
    detail: `Moteurs essayés : ${tried.join(' · ')}`,
    results: []
  };
}
