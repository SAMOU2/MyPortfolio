/* ==========================================================================
   Informations réelles du visiteur (côté navigateur)
   Rien n'est deviné : chaque valeur vient d'une API du navigateur
   (userAgentData, navigator, screen, Intl, performance).
   ========================================================================== */

const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';

const pick = (re) => {
  const m = ua.match(re);
  return m ? m[1].replace(/_/g, '.') : '';
};

function browserInfo() {
  if (/Edg\/([\d.]+)/.test(ua)) return { name: 'Edge', version: pick(/Edg\/([\d.]+)/) };
  if (/OPR\/([\d.]+)/.test(ua)) return { name: 'Opera', version: pick(/OPR\/([\d.]+)/) };
  if (/Firefox\/([\d.]+)/.test(ua)) return { name: 'Firefox', version: pick(/Firefox\/([\d.]+)/) };
  if (/Chrome\/([\d.]+)/.test(ua)) return { name: 'Chrome', version: pick(/Chrome\/([\d.]+)/) };
  if (/Safari\/([\d.]+)/.test(ua)) return { name: 'Safari', version: pick(/Version\/([\d.]+)/) || pick(/Safari\/([\d.]+)/) };
  if (/jsdom/i.test(ua)) return { name: 'Navigateur', version: '' };
  return { name: 'Navigateur', version: '' };
}

function osFromUA() {
  if (/Windows NT/.test(ua)) return { name: 'Windows', version: '' };
  if (/Android[ /]([\d.]+)/.test(ua)) return { name: 'Android', version: pick(/Android[ /]([\d.]+)/) };
  if (/(iPhone|iPad|iPod)/.test(ua)) return { name: 'iOS', version: pick(/OS ([\d_]+)/) };
  if (/Mac OS X/.test(ua)) return { name: 'macOS', version: '' };
  if (/CrOS/.test(ua)) return { name: 'ChromeOS', version: '' };
  if (/Linux/.test(ua)) return { name: 'Linux', version: '' };
  return { name: 'Système inconnu', version: '' };
}

function windowsName(platformVersion) {
  const major = parseInt(String(platformVersion || '').split('.')[0], 10);
  if (Number.isNaN(major)) return 'Windows';
  if (major >= 13) return 'Windows 11';
  if (major >= 1) return 'Windows 10';
  return 'Windows';
}

/* Lecture asynchrone : les versions précises ne sont exposées que sur demande. */
export async function clientReport() {
  let high = null;
  try {
    if (navigator.userAgentData && navigator.userAgentData.getHighEntropyValues) {
      high = await navigator.userAgentData.getHighEntropyValues([
        'platformVersion',
        'architecture',
        'bitness',
        'model',
        'uaFullVersion'
      ]);
    }
  } catch {
    high = null;
  }

  const nav = navigator;
  const base = osFromUA();
  const platform = (nav.userAgentData && nav.userAgentData.platform) || nav.platform || '';

  let os = base.name;
  let osVersion = base.version;

  if (os === 'Windows') {
    os = windowsName(high && high.platformVersion);
    osVersion = high && high.platformVersion ? 'NT ' + high.platformVersion : '';
    if (osVersion === 'NT ') osVersion = '';
  } else if (os === 'macOS' && high && high.platformVersion) {
    osVersion = high.platformVersion.split('.').slice(0, 2).join('.');
  } else if (os === 'Linux' && high && high.platformVersion) {
    osVersion = '';
  }

  let arch = '';
  if (high && high.architecture) {
    arch = high.architecture + (high.bitness === '64' ? '64' : '');
    if (arch === 'x8664') arch = 'x64';
  } else if (/Win64|x64|WOW64/.test(ua)) {
    arch = 'x64';
  } else if (/Mac/.test(ua) && !/Intel/.test(ua)) {
    arch = 'arm64';
  } else if (/aarch64|arm64/.test(ua)) {
    arch = 'arm64';
  } else if (/i686|i386/.test(ua)) {
    arch = 'x86';
  }

  const browser = browserInfo();
  if (high && high.uaFullVersion && browser.name === 'Chrome') browser.version = high.uaFullVersion;

  const touch = (nav.maxTouchPoints || 0) > 0;
  const mobile = /Mobi|Android|iPhone|iPad|iPod/.test(ua);
  const type = mobile ? (touch ? 'Mobile / tablette' : 'Mobile') : touch ? 'Ordinateur tactile' : 'Ordinateur de bureau';

  const screenInfo =
    typeof screen !== 'undefined'
      ? {
          width: screen.width,
          height: screen.height,
          availWidth: screen.availWidth,
          availHeight: screen.availHeight,
          dpr: window.devicePixelRatio || 1
        }
      : null;

  let timezone = '';
  let time = '';
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    time = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  } catch {
    timezone = '';
  }

  const connection = nav.connection || nav.mozConnection || nav.webkitConnection || null;

  return {
    os,
    osVersion,
    arch,
    platform,
    browser: browser.name,
    browserVersion: browser.version,
    screen: screenInfo,
    languages: navigator.languages && navigator.languages.length ? [...navigator.languages] : [navigator.language].filter(Boolean),
    timezone,
    time,
    cores: nav.hardwareConcurrency || null,
    memoryGB: nav.deviceMemory || null,
    touch,
    type,
    online: typeof nav.onLine === 'boolean' ? nav.onLine : null,
    connection: connection
      ? {
          type: connection.effectiveType || '',
          downlink: connection.downlink,
          rtt: connection.rtt
        }
      : null,
    userAgent: ua
  };
}

let cache = null;

/* Une seule lecture pour toute la session (les valeurs ne changent pas). */
export function getClient() {
  if (!cache) cache = clientReport();
  return cache;
}
