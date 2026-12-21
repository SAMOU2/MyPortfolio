/* ==========================================================================
   Informations réelles de la machine qui héberge le site.
   Les mesures sont produites côté serveur (bash + Express) puis lues ici.
   ========================================================================== */
import { getLang } from './i18n.js';
import { useCallback, useEffect, useRef, useState } from 'react';

const cache = { system: null, network: null, test: null };

/* Rythme réel des relevés système selon le mode d'énergie choisi.
   Le mode ne simule rien : il change la fréquence des appels à /api/system. */
export const POWER_MODES = [
  { id: 'eco', label: 'Efficacité', ms: 30000 },
  { id: 'balanced', label: 'Équilibré', ms: 6000 },
  { id: 'boost', label: 'Performance', ms: 2000 }
];

export function powerPollMs(mode) {
  const found = POWER_MODES.find((m) => m.id === mode);
  return found ? found.ms : POWER_MODES[1].ms;
}

export async function probeJson(url, timeout = 8000) {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeout) : null;
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller ? controller.signal : undefined
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data || data.ok === false) {
      throw new Error((data && data.error) || 'Service indisponible (HTTP ' + res.status + ').');
    }
    return data;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function useProbe(key, url, pollMs) {
  const [data, setData] = useState(cache[key]);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(!cache[key]);
  const alive = useRef(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const json = await probeJson(url);
      cache[key] = json;
      if (alive.current) {
        setData(json);
        setError(null);
      }
    } catch (err) {
      if (alive.current) setError(err.message);
    } finally {
      if (alive.current) setLoading(false);
    }
  }, [key, url]);

  useEffect(() => {
    alive.current = true;
    if (!cache[key]) load();
    else setLoading(false);
    let timer = null;
    if (pollMs) timer = setInterval(load, pollMs);
    return () => {
      alive.current = false;
      if (timer) clearInterval(timer);
    };
  }, [key, load, pollMs]);

  return { data, error, loading, reload: load };
}

/** Hôte, noyau, CPU, mémoire, disque, réseau principal (mesures serveur). */
export function useSystemInfo(pollMs = 0) {
  return useProbe('system', '/api/system', pollMs);
}

/** Interfaces, adresse, passerelle, DNS, Wi-Fi (mesures serveur). */
export function useNetworkInfo(pollMs = 0) {
  return useProbe('network', '/api/network', pollMs);
}

/** Test de connexions réel (DNS + poignée de main TCP vers des hôtes connus). */
export function useConnectionTest() {
  const [data, setData] = useState(cache.test);
  const [error, setError] = useState(null);
  const [testing, setTesting] = useState(false);

  const run = useCallback(async () => {
    setTesting(true);
    setError(null);
    try {
      const json = await probeJson('/api/network/test', 15000);
      cache.test = json;
      setData(json);
    } catch (err) {
      setError(err.message);
    } finally {
      setTesting(false);
    }
  }, []);

  return { data, error, testing, run };
}

export function bytes(value, digits = 1) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return '—';
  /* unités et séparateur décimal de la langue du bureau */
  const en = getLang() === 'en';
  const units = en ? ['B', 'KiB', 'MiB', 'GiB', 'TiB'] : ['o', 'Kio', 'Mio', 'Gio', 'Tio'];
  let i = 0;
  let v = n;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i += 1;
  }
  const rounded = v.toFixed(i === 0 ? 0 : digits);
  return (en ? rounded : rounded.replace('.', ',')) + ' ' + units[i];
}

export function duration(totalSeconds) {
  const s = Math.max(0, Math.round(Number(totalSeconds) || 0));
  const days = Math.floor(s / 86400);
  const hours = Math.floor((s % 86400) / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  if (days) return `${days} ${getLang() === 'en' ? 'd' : 'j'} ${hours} h`;
  if (hours) return `${hours} h ${String(minutes).padStart(2, '0')} min`;
  return `${minutes} min`;
}

export function clock(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}
