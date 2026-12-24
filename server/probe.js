/* ==========================================================================
   Samou Megharba — sondes système réelles
   Tout est mesuré sur la machine qui héberge le serveur :
   commandes bash en liste blanche (aucune saisie utilisateur) + API Node.
   ========================================================================== */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import dns from 'node:dns';
import os from 'node:os';

/* Exécution sûre : commande + arguments séparés, jamais de shell interpolé */
function run(cmd, args = [], timeout = 2500) {
  return new Promise((resolve) => {
    execFile(
      cmd,
      args,
      { timeout, maxBuffer: 512 * 1024, encoding: 'utf8' },
      (err, stdout) => resolve({ out: String(stdout || '').trim(), error: err ? err.message : null })
    );
  });
}

function readText(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch {
    return '';
  }
}

/* machines sans /etc/os-release (Windows, macOS) : on décrit le vrai système */
function fallbackSystemName() {
  const platform = os.platform();
  if (platform === 'win32') {
    try {
      return os.version ? os.version() : 'Windows ' + os.release();
    } catch {
      return 'Windows ' + os.release();
    }
  }
  if (platform === 'darwin') {
    return 'macOS ' + (os.version ? os.version() : os.release());
  }
  return os.type() + ' ' + os.release();
}

export function distro() {
  const raw = readText('/etc/os-release');
  if (!raw) {
    const name = fallbackSystemName();
    return { name, id: os.platform(), version: os.release() };
  }
  const map = {};
  raw
    .split('\n')
    .forEach((line) => {
      const m = line.match(/^([A-Z_]+)=(.*)$/);
      if (m) map[m[1]] = m[2].replace(/^"|"$/g, '');
    });
  return {
    name: map.PRETTY_NAME || map.NAME || 'Linux',
    id: map.ID || '',
    version: map.VERSION_ID || ''
  };
}

export function kernel() {
  try {
    return os.release();
  } catch {
    return '—';
  }
}

export function uptimeSeconds() {
  const raw = readText('/proc/uptime').split(' ')[0];
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? Math.round(value) : Math.round(os.uptime());
}

export function memory() {
  const info = readText('/proc/meminfo');
  const pick = (key) => {
    const m = info.match(new RegExp('^' + key + ':\\s+(\\d+) kB', 'm'));
    return m ? Number(m[1]) * 1024 : 0;
  };
  const total = pick('MemTotal') || os.totalmem();
  const available = pick('MemAvailable') || os.freemem();
  const used = Math.max(0, total - available);
  return {
    total,
    used,
    free: available,
    percent: total ? Math.round((used / total) * 100) : 0
  };
}

/* /proc/stat : temps passé par la machine (en ticks). La charge moyenne d'un
   conteneur reste souvent à 0 même quand la machine travaille : on mesure donc
   l'écart entre deux relevés pour obtenir un vrai taux d'occupation. */
function readCpuTicks() {
  const line = readText('/proc/stat').split('\n')[0] || '';
  if (!line.startsWith('cpu ')) return null;
  const parts = line
    .trim()
    .split(/\s+/)
    .slice(1)
    .map(Number);
  if (parts.length < 4 || parts.some((n) => !Number.isFinite(n))) return null;
  const idle = parts[3] + (parts[4] || 0); // idle + attente d'entrées/sorties
  const total = parts.reduce((a, b) => a + b, 0);
  return { idle, total };
}

let lastTicks = readCpuTicks(); // référence prise au démarrage du serveur
let lastPercent = null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* écart entre deux relevés → pourcentage d'occupation (null si trop court) */
function occupancy(before, after) {
  if (!before || !after) return null;
  const dTotal = after.total - before.total;
  const dIdle = Math.max(0, after.idle - before.idle);
  if (dTotal < 4) return null;
  /* une décimale : un serveur au repos tourne autour de 1-3 %, pas de 0 figé */
  return Math.max(0, Math.min(100, Math.round((1 - dIdle / dTotal) * 1000) / 10));
}

export async function cpu() {
  const info = readText('/proc/cpuinfo');
  const model = (info.match(/^model name\s*:\s*(.+)$/m) || [])[1] || (os.cpus()[0] || {}).model || 'CPU';
  const threads = (info.match(/^processor\s*:/gm) || []).length || os.cpus().length || 1;
  const load = os.loadavg();

  /* 1) mesure réelle : occupation du processeur entre deux relevés */
  let ticks = readCpuTicks();
  let percent = occupancy(lastTicks, ticks);
  let source = 'proc';
  if (percent == null) {
    /* premier appel, ou deux mesures trop rapprochées : on refait un relevé
       après 80 ms — le pourcentage reste une vraie mesure, jamais un 0 figé */
    await sleep(80);
    const after = readCpuTicks();
    percent = occupancy(ticks, after) ?? occupancy(lastTicks, after);
    ticks = after || ticks;
  }
  if (percent == null) {
    percent = lastPercent;
    source = lastPercent == null ? 'charge' : 'proc';
  }
  lastPercent = percent;
  if (ticks) lastTicks = ticks;

  /* 2) repli (macOS, Windows, /proc absent) : charge moyenne ramenée en % */
  if (percent == null) {
    percent = Math.min(100, Math.round((load[0] / Math.max(1, threads)) * 100));
    source = 'charge';
  }

  return {
    model: model.replace(/\s+/g, ' ').trim(),
    cores: threads,
    load: load.map((n) => Math.round(n * 100) / 100),
    percent,
    source
  };
}

export async function disk() {
  /* df -P -k : sortie POSIX, tailles en Kio */
  let { out } = await run('df', ['-P', '-k', '/']);
  if (!out) ({ out } = await run('df', ['-Pk', '/']));
  const lines = out.split('\n').filter((l) => l.trim());
  const row = lines[lines.length - 1] || '';
  const parts = row.split(/\s+/);
  if (parts.length < 6) return { total: 0, used: 0, avail: 0, percent: 0, mount: '/' };
  const total = Number(parts[1]) * 1024;
  const used = Number(parts[2]) * 1024;
  const avail = Number(parts[3]) * 1024;
  const percent = Number(String(parts[4]).replace('%', '')) || 0;
  return { total, used, avail, percent, mount: parts[5] || '/', filesystem: parts[0] };
}

function netmaskToPrefix(mask) {
  if (mask == null) return null;
  if (typeof mask === 'number') return mask;
  const value = String(mask);
  if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(value)) return null;
  return value
    .split('.')
    .reduce((acc, part) => acc + ((Number(part) >>> 0).toString(2).match(/1/g) || []).length, 0);
}

/* IPv4 lisible depuis /proc/net/route (hex little-endian) */
function hexToIp(hex) {
  if (!/^[0-9A-Fa-f]{8}$/.test(hex)) return null;
  const n = parseInt(hex, 16);
  return [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >> 24) & 255].join('.');
}

export function gateway() {
  const lines = readText('/proc/net/route').split('\n').slice(1);
  for (const line of lines) {
    const cols = line.trim().split(/\s+/);
    if (cols.length > 2 && cols[1] === '00000000') {
      const ip = hexToIp(cols[2]);
      if (ip && ip !== '0.0.0.0') return { ip, iface: cols[0] };
    }
  }
  return null;
}

export function dnsServers() {
  return readText('/etc/resolv.conf')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.startsWith('nameserver '))
    .map((l) => l.split(/\s+/)[1])
    .filter(Boolean);
}

export async function interfaces() {
  const gw = gateway();
  const { out } = await run('ip', ['-j', 'addr']);
  let parsed = null;
  try {
    parsed = JSON.parse(out);
  } catch {
    parsed = null;
  }

  const list = [];
  if (Array.isArray(parsed)) {
    parsed.forEach((iface) => {
      const addr4 = (iface.addr_info || []).find((a) => a.family === 'inet');
      list.push({
        name: iface.ifname,
        up: String(iface.operstate || '').toUpperCase() === 'UP' || (iface.flags || []).includes('UP'),
        loopback: iface.ifname === 'lo',
        mac: iface.address || null,
        ip: addr4 ? addr4.local : null,
        prefix: addr4 ? addr4.prefixlen : null,
        mtu: iface.mtu || null
      });
    });
  } else {
    /* repli Node si la commande ip est indisponible */
    Object.entries(os.networkInterfaces()).forEach(([name, addrs]) => {
      const a4 = (addrs || []).find((a) => a.family === 'IPv4');
      list.push({
        name,
        up: Boolean(a4 && !a4.internal),
        loopback: name === 'lo' || Boolean(a4 && a4.internal),
        mac: (addrs || [])[0] ? (addrs || [])[0].mac : null,
        ip: a4 ? a4.address : null,
        prefix: a4 ? netmaskToPrefix(a4.netmask) : null,
        mtu: null
      });
    });
  }

  list.forEach((i) => {
    i.gateway = gw && gw.iface === i.name ? gw.ip : null;
  });

  const virtual = (name) => /warp|vpn|tun\d|tap\d|tailscale|zerotier|utun|docker|veth|br-|virbr|vmnet|hyper-v|loopback/i.test(name);
  const primary =
    list.find((i) => i.gateway && !i.loopback) ||
    list.find((i) => i.ip && !i.loopback && i.up && !virtual(i.name)) ||
    list.find((i) => i.ip && !i.loopback && !virtual(i.name)) ||
    list.find((i) => i.ip && !i.loopback) ||
    null;

  return { list, primary };
}

export async function wifi() {
  const { out: ssid } = await run('iwgetid', ['-r']);
  if (!ssid) return null;
  const { out: link } = await run('iw', ['dev']);
  return { ssid, link: link || null };
}


/* ---------------------------------------------- énergie, session, audio */

/* Batterie réelle : /sys/class/power_supply/BAT* */
export function battery() {
  const base = '/sys/class/power_supply';
  let names = [];
  try {
    names = fs.readdirSync(base);
  } catch {
    return null;
  }
  for (const name of names) {
    const dir = path.join(base, name);
    const type = readText(path.join(dir, 'type')).trim();
    if (type !== 'Battery') continue;
    const capacity = Number(readText(path.join(dir, 'capacity')).trim());
    const status = readText(path.join(dir, 'status')).trim() || null;
    return {
      name,
      percent: Number.isFinite(capacity) ? capacity : null,
      state: status,
      charging: status ? /charging/i.test(status) : null
    };
  }
  return null;
}

export function acPower() {
  const base = '/sys/class/power_supply';
  let names = [];
  try {
    names = fs.readdirSync(base);
  } catch {
    return null;
  }
  for (const name of names) {
    const dir = path.join(base, name);
    if (!/^(AC|ACAD|ADP|ACPI_AC)$/i.test(readText(path.join(dir, 'type')).trim())) continue;
    const online = readText(path.join(dir, 'online')).trim();
    return { name, online: online === '1' };
  }
  return null;
}

/* Profil d'alimentation réel (gouverneur CPU) — lecture seule côté site */
export function powerProfile() {
  const cpuDir = '/sys/devices/system/cpu/cpu0/cpufreq';
  const governor = readText(cpuDir + '/scaling_governor').trim() || null;
  const driver = readText(cpuDir + '/scaling_driver').trim() || null;
  let writable = false;
  try {
    fs.accessSync(cpuDir + '/scaling_governor', fs.constants.W_OK);
    writable = true;
  } catch {
    writable = false;
  }
  return { governor, driver, writable };
}

export async function bluetooth() {
  const { out } = await run('bluetoothctl', ['show']);
  if (!out) return { available: false, powered: null, name: null };
  return {
    available: true,
    powered: /Powered:\s+yes/i.test(out),
    name: (out.match(/Name:\s+(.+)/) || [])[1] || null
  };
}

export async function audioSink() {
  const { out } = await run('pactl', ['info']);
  if (!out) return null;
  const sink = (out.match(/Nom par défaut\s*:\s*([^\n]+)/) || out.match(/Default Sink\s*:\s*([^\n]+)/) || [])[1];
  return sink ? sink.trim() : null;
}

export async function processes(limit = 8) {
  const { out } = await run('ps', ['-eo', 'pid,pcpu,comm', '--sort=-pcpu'], 2500);
  const rows = out.split('\n').slice(1).filter(Boolean).slice(0, limit);
  return rows
    .map((line) => {
      const parts = line.trim().split(/\s+/);
      if (parts.length < 3) return null;
      return { pid: Number(parts[0]), cpu: Number(parts[1]), name: parts.slice(2).join(' ') };
    })
    .filter(Boolean);
}

export async function systemReport() {
  const [ifaces, space, bt, procs] = await Promise.all([interfaces(), disk(), bluetooth(), processes()]);
  const c = await cpu();
  const mem = memory();
  return {
    ok: true,
    real: true,
    source: 'bash',
    host: {
      hostname: os.hostname(),
      user: (() => {
        try {
          return os.userInfo().username;
        } catch {
          return process.env.USER || '—';
        }
      })(),
      distro: distro().name,
      distroId: distro().id,
      kernel: kernel(),
      arch: os.arch(),
      platform: os.platform(),
      node: process.version,
      shell: process.env.SHELL || '/bin/sh',
      uptime: uptimeSeconds(),
      bootTime: new Date(Date.now() - uptimeSeconds() * 1000).toISOString()
    },
    cpu: c,
    memory: mem,
    disk: space,
    network: {
      interface: ifaces.primary ? ifaces.primary.name : null,
      ip: ifaces.primary ? ifaces.primary.ip : null,
      prefix: ifaces.primary ? ifaces.primary.prefix : null,
      gateway: ifaces.primary ? ifaces.primary.gateway : null,
      dns: dnsServers(),
      interfaces: ifaces.list,
      wifi: null
    },
    power: {
      battery: battery(),
      ac: acPower(),
      profile: powerProfile()
    },
    bluetooth: bt,
    processes: procs,
    measuredAt: new Date().toISOString()
  };
}

export async function networkReport() {
  const [ifaces, space] = await Promise.all([interfaces(), disk()]);
  const [wifiInfo, { out: hosts }] = await Promise.all([wifi(), run('cat', ['/etc/hostname'])]);
  return {
    ok: true,
    real: true,
    source: 'bash',
    hostname: os.hostname(),
    kernel: kernel(),
    distro: distro().name,
    uptime: uptimeSeconds(),
    interfaces: ifaces.list,
    primary: ifaces.primary,
    gateway: ifaces.primary ? ifaces.primary.gateway : null,
    dns: dnsServers(),
    wifi: wifiInfo,
    disk: space,
    hostFile: hosts || os.hostname(),
    measuredAt: new Date().toISOString()
  };
}

/* ------------------------------------------------ test de connexions réel */

/* Cibles vérifiées côté serveur : résolution DNS puis poignée de main TCP */
export const TARGETS = [
  { host: 'github.com', port: 443, label: 'Dépôts & code source', icon: 'github', url: 'https://github.com/samou2' },
  { host: 'www.linkedin.com', port: 443, label: 'Profil professionnel', icon: 'linkedin', url: 'https://www.linkedin.com/' },
  { host: 'samoumegharba.vercel.app', port: 443, label: 'Portfolio & projets', icon: 'globe', url: 'https://samoumegharba.vercel.app/' },
  { host: 'www.credly.com', port: 443, label: 'Badges & certifications', icon: 'shield', url: 'https://www.credly.com/users/megharba-samou' },
  { host: 'registry.npmjs.org', port: 443, label: 'Registre npm', icon: 'box', url: 'https://www.npmjs.com/' }
];

function tcpConnect(host, port, timeout = 3000) {
  return new Promise((resolve) => {
    const started = process.hrtime.bigint();
    const socket = net.connect({ host, port });
    let settled = false;
    const finish = (ok, detail) => {
      if (settled) return;
      settled = true;
      const ms = Number(process.hrtime.bigint() - started) / 1e6;
      socket.destroy();
      resolve({ ok, ms: Math.round(ms * 10) / 10, detail: detail || null });
    };
    socket.setTimeout(timeout);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false, 'délai dépassé'));
    socket.once('error', (err) => finish(false, err.code || err.message));
  });
}

function dnsLookup(host) {
  return new Promise((resolve) => {
    const started = process.hrtime.bigint();
    dns.lookup(host, (err, address) => {
      const ms = Number(process.hrtime.bigint() - started) / 1e6;
      resolve({
        ok: !err,
        address: address || null,
        ms: Math.round(ms * 10) / 10,
        detail: err ? err.code || err.message : null
      });
    });
  });
}

let lastTest = { at: 0, payload: null };

export async function connectivityTest() {
  /* petit cache : évite de marteler les cibles si on clique plusieurs fois */
  if (lastTest.payload && Date.now() - lastTest.at < 3000) return lastTest.payload;

  const started = Date.now();
  const results = await Promise.all(
    TARGETS.map(async (target) => {
      const resolved = await dnsLookup(target.host);
      const connect = resolved.ok ? await tcpConnect(resolved.address || target.host, target.port) : { ok: false, ms: null, detail: resolved.detail };
      return {
        ...target,
        ip: resolved.address,
        dnsMs: resolved.ms,
        ms: connect.ok ? connect.ms : null,
        ok: Boolean(connect.ok),
        error: connect.ok ? null : connect.detail || resolved.detail || 'injoignable'
      };
    })
  );

  const reachable = results.filter((r) => r.ok);
  const payload = {
    ok: true,
    real: true,
    source: 'bash',
    testedAt: new Date().toISOString(),
    durationMs: Date.now() - started,
    reachable: reachable.length,
    total: results.length,
    averageMs: reachable.length
      ? Math.round((reachable.reduce((sum, r) => sum + r.ms, 0) / reachable.length) * 10) / 10
      : null,
    results
  };
  lastTest = { at: Date.now(), payload };
  return payload;
}
