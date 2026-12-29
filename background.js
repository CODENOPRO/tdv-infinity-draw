// C:/Users/Admin/.gemini/antigravity/scratch/tv-overlay-pro/background.js
// MV3 Background Service Worker: GitHub update checker + 1-click Cloud OTA (chrome.userScripts) + Full Release Bundle downloader & auto-reloader.

'use strict';

const STATE_KEY = 'tvp_update_state_v1';
const OVERRIDE_REPO_KEY = 'tvp_update_repo_override_v1';
const OTA_BUNDLE_KEY = 'tvp_ota_bundle_v1';
const DEFAULT_GITHUB_REPO = 'CODENOPRO/tdv-infinity-draw';
const DEFAULT_GITHUB_BRANCH = 'main';
const ALARM_PERIOD_MS = 30 * 60 * 1000;

const KNOWN_RELEASE_FILES = [
  'ad_rules.json',
  'ad_shield.css',
  'ad_shield.js',
  'background.js',
  'chart_adapter.js',
  'icons/icon16.png',
  'icons/icon48.png',
  'icons/icon128.png',
  'qt_bootstrap.js',
  'qt_styles.css',
  'qt_vendor.js',
  'storage_bridge.js',
  'tv_qt_host.js',
  'update.bat',
  'update_config.json',
  'manifest.json'
];

function parseRepoSpec(input, fallbackBranch = DEFAULT_GITHUB_BRANCH, fallbackSubPath = '') {
  const raw = String(input || '').trim();
  if (!raw) return null;

  let owner = '';
  let repo = '';
  let branch = String(fallbackBranch || DEFAULT_GITHUB_BRANCH).trim() || DEFAULT_GITHUB_BRANCH;
  let subPath = String(fallbackSubPath || '').trim().replace(/^\/+|\/+$/g, '');

  const urlMatch = /^https?:\/\/(?:www\.)?github\.com\/([^/\s]+)\/([^/\s#?]+)(?:\/tree\/([^/\s#?]+)(?:\/([^\s#?]*))?)?/i.exec(raw);
  if (urlMatch) {
    owner = urlMatch[1];
    repo = urlMatch[2].replace(/\.git$/i, '');
    if (urlMatch[3]) branch = urlMatch[3];
    if (urlMatch[4]) subPath = urlMatch[4].replace(/^\/+|\/+$/g, '');
  } else {
    const [pathPart, branchPart] = raw.split('@');
    if (branchPart && branchPart.trim()) branch = branchPart.trim();
    const segs = pathPart.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
    if (segs.length >= 2) {
      owner = segs[0];
      repo = segs[1].replace(/\.git$/i, '');
      if (segs.length > 2 && !subPath) {
        subPath = segs.slice(2).join('/');
      }
    }
  }

  if (!owner || !repo) return null;
  if (!/^[A-Za-z0-9_.-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(repo)) return null;
  return { owner, repo, branch, subPath };
}

function compareSemver(a, b) {
  const pa = String(a || '0').trim().replace(/^v/i, '').split(/[.-]/).map(x => (/^\d+$/.test(x) ? Number(x) : 0));
  const pb = String(b || '0').trim().replace(/^v/i, '').split(/[.-]/).map(x => (/^\d+$/.test(x) ? Number(x) : 0));
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const va = pa[i] || 0;
    const vb = pb[i] || 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

async function canUseUserScripts() {
  try {
    if (!chrome.userScripts || typeof chrome.userScripts.getScripts !== 'function') return false;
    await chrome.userScripts.getScripts();
    return true;
  } catch (_) {
    return false;
  }
}

async function readBundledConfig() {
  try {
    const url = chrome.runtime.getURL('update_config.json');
    const res = await fetch(url, { cache: 'no-store' });
    if (res.ok) return await res.json();
  } catch (_) {}
  return { githubRepo: DEFAULT_GITHUB_REPO, branch: DEFAULT_GITHUB_BRANCH, subPath: '', checkIntervalMinutes: 30, changelog: [] };
}

function decodeBase64Utf8(b64) {
  const clean = String(b64 || '').replace(/\s+/g, '');
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder('utf-8').decode(bytes);
}

function arrayBufferToBase64(buf) {
  const bytes = new Uint8Array(buf);
  const chunk = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

let cachedHeadCommit = { key: '', sha: '', branch: '', ts: 0 };

async function resolveFreshCommitRef(spec) {
  const branchesToTry = spec.branch === 'main' ? ['main', 'master'] : [spec.branch];
  const cacheKey = `${spec.owner}/${spec.repo}@${spec.branch}`;
  if (cachedHeadCommit.key === cacheKey && cachedHeadCommit.sha && Date.now() - cachedHeadCommit.ts < 15000) {
    return { ref: cachedHeadCommit.sha, branch: cachedHeadCommit.branch };
  }
  for (const br of branchesToTry) {
    try {
      const res = await fetch(`https://api.github.com/repos/${spec.owner}/${spec.repo}/commits/${encodeURIComponent(br)}?_=${Date.now()}`, {
        cache: 'no-store',
        headers: { Accept: 'application/vnd.github.v3+json' }
      });
      if (res.ok) {
        const data = await res.json();
        if (data && typeof data.sha === 'string' && data.sha.length >= 7) {
          cachedHeadCommit = { key: cacheKey, sha: data.sha, branch: br, ts: Date.now() };
          return { ref: data.sha, branch: br };
        }
      }
    } catch (_) {}
  }
  return null;
}

async function fetchRemoteBytes(spec, relFile) {
  const prefix = spec.subPath ? `${spec.subPath}/` : '';
  const ts = Date.now();
  const branchesToTry = spec.branch === 'main' ? ['main', 'master'] : [spec.branch];

  // Resolve exact HEAD commit SHA first so raw.githubusercontent.com bypasses Fastly's 5-min branch CDN cache!
  const freshCommit = await resolveFreshCommitRef(spec);
  if (freshCommit) {
    const shaUrl = `https://raw.githubusercontent.com/${spec.owner}/${spec.repo}/${freshCommit.ref}/${prefix}${relFile}`;
    try {
      const res = await fetch(shaUrl, { cache: 'no-store' });
      if (res.ok) {
        const buf = await res.arrayBuffer();
        return { buf, resolvedBranch: freshCommit.branch };
      }
    } catch (_) {}
  }

  for (const br of branchesToTry) {
    const rawUrl = `https://raw.githubusercontent.com/${spec.owner}/${spec.repo}/${br}/${prefix}${relFile}?_=${ts}`;
    try {
      const res = await fetch(rawUrl, { cache: 'no-store' });
      if (res.ok) {
        const buf = await res.arrayBuffer();
        return { buf, resolvedBranch: br };
      }
    } catch (_) {}
  }

  for (const br of branchesToTry) {
    const apiUrl = `https://api.github.com/repos/${spec.owner}/${spec.repo}/contents/${prefix}${relFile}?ref=${encodeURIComponent(br)}&_=${ts}`;
    try {
      const res = await fetch(apiUrl, {
        cache: 'no-store',
        headers: { Accept: 'application/vnd.github.v3+json' }
      });
      if (res.ok) {
        const payload = await res.json();
        if (payload && payload.content) {
          const clean = String(payload.content).replace(/\s+/g, '');
          const bin = atob(clean);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          return { buf: bytes.buffer, resolvedBranch: br };
        }
      }
    } catch (_) {}
  }
  return null;
}

async function fetchRemoteText(spec, relFile) {
  const res = await fetchRemoteBytes(spec, relFile);
  if (!res) return null;
  return {
    text: new TextDecoder('utf-8').decode(new Uint8Array(res.buf)),
    resolvedBranch: res.resolvedBranch
  };
}

async function fetchRemoteJson(spec, relFile) {
  const res = await fetchRemoteText(spec, relFile);
  if (!res) return null;
  try {
    return { json: JSON.parse(res.text), resolvedBranch: res.resolvedBranch };
  } catch (_) {
    return null;
  }
}

async function resolveEffectiveSpec() {
  const bundled = await readBundledConfig();
  const stored = await chrome.storage.local.get([OVERRIDE_REPO_KEY]);
  const overrideRaw = typeof stored[OVERRIDE_REPO_KEY] === 'string' ? stored[OVERRIDE_REPO_KEY].trim() : '';
  const effectiveRepoStr = overrideRaw || String(bundled.githubRepo || '').trim() || DEFAULT_GITHUB_REPO;
  const spec = parseRepoSpec(effectiveRepoStr, bundled.branch || DEFAULT_GITHUB_BRANCH, bundled.subPath || '');
  return { bundled, effectiveRepoStr, spec };
}

async function registerOtaUserScripts(bundle) {
  if (!(await canUseUserScripts())) return false;
  try {
    await chrome.userScripts.unregister({ ids: ['tvp_ota_start', 'tvp_ota_idle'] }).catch(() => {});
  } catch (_) {}

  try {
    chrome.userScripts.configureWorld?.({ messaging: false });
  } catch (_) {}

  const cssJson = JSON.stringify(`${bundle.adShieldCss || ''}\n${bundle.qtStylesCss || ''}`);
  const verJson = JSON.stringify(String(bundle.version));

  const startCode = `
    (() => {
      window.__TVP_OTA_ACTIVE__ = ${verJson};
      window.__TVP_OTA_VERSION__ = ${verJson};
      const mountCss = () => {
        const root = document.head || document.documentElement;
        if (!root || document.getElementById('tvp-ota-styles')) return;
        const st = document.createElement('style');
        st.id = 'tvp-ota-styles';
        st.textContent = ${cssJson};
        root.appendChild(st);
      };
      mountCss();
      document.addEventListener('DOMContentLoaded', () => {
        const st = document.getElementById('tvp-ota-styles');
        if (st && document.head) document.head.appendChild(st);
        else mountCss();
      }, { once: true });
      window.__TVP_RUNNING_OTA__ = true;
      try {
        ${bundle.adShieldJs || ''}
      } finally {
        window.__TVP_RUNNING_OTA__ = false;
      }
    })();
  `;

  const idleCode = `
    (() => {
      window.__TVP_OTA_ACTIVE__ = ${verJson};
      window.__TVP_OTA_VERSION__ = ${verJson};
      const st = document.getElementById('tvp-ota-styles');
      if (st && document.head) document.head.appendChild(st);
      window.__TVP_RUNNING_OTA__ = true;
      try {
        ${bundle.qtBootstrapJs || ''}
        ;
        ${bundle.qtVendorJs || ''}
        ;
        ${bundle.chartAdapterJs || ''}
        ;
        ${bundle.tvQtHostJs || ''}
      } finally {
        window.__TVP_RUNNING_OTA__ = false;
      }
    })();
  `;

  await chrome.userScripts.register([
    {
      id: 'tvp_ota_start',
      matches: ['*://*.tradingview.com/*'],
      runAt: 'document_start',
      world: 'MAIN',
      js: [{ code: startCode }]
    },
    {
      id: 'tvp_ota_idle',
      matches: ['*://*.tradingview.com/*'],
      runAt: 'document_idle',
      world: 'MAIN',
      js: [{ code: idleCode }]
    }
  ]);
  return true;
}

async function syncOtaOnBoot() {
  const diskVer = chrome.runtime.getManifest().version || '2.0.0';
  const stored = await chrome.storage.local.get([OTA_BUNDLE_KEY]);
  const ota = stored[OTA_BUNDLE_KEY];
  if (!ota || !ota.version) return;

  if (compareSemver(diskVer, ota.version) >= 0) {
    await chrome.storage.local.remove(OTA_BUNDLE_KEY);
    if (await canUseUserScripts()) {
      await chrome.userScripts.unregister({ ids: ['tvp_ota_start', 'tvp_ota_idle'] }).catch(() => {});
    }
    return;
  }
  await registerOtaUserScripts(ota).catch(() => {});
}

async function getActiveVersion() {
  const diskVer = chrome.runtime.getManifest().version || '2.0.0';
  const userScriptsOk = await canUseUserScripts();
  if (!userScriptsOk) return { localVersion: diskVer, canSilentOta: false };
  const stored = await chrome.storage.local.get([OTA_BUNDLE_KEY]);
  const ota = stored[OTA_BUNDLE_KEY];
  if (ota?.version && compareSemver(ota.version, diskVer) > 0) {
    return { localVersion: ota.version, canSilentOta: true };
  }
  return { localVersion: diskVer, canSilentOta: true };
}

async function checkGitHubUpdate({ force = false } = {}) {
  const { localVersion, canSilentOta } = await getActiveVersion();
  const { bundled, effectiveRepoStr, spec } = await resolveEffectiveSpec();
  const stored = await chrome.storage.local.get([STATE_KEY, 'tvp_dismissed_update_ver']);

  if (!spec) {
    const unconfiguredState = {
      configured: false,
      localVersion,
      remoteVersion: null,
      hasUpdate: false,
      canSilentOta,
      dismissedVersion: stored.tvp_dismissed_update_ver || '',
      repoInput: effectiveRepoStr,
      bundledRepo: String(bundled.githubRepo || '').trim(),
      repoUrl: '',
      zipUrl: '',
      changelog: [],
      checkedAt: Date.now(),
      error: null
    };
    await chrome.storage.local.set({ [STATE_KEY]: unconfiguredState });
    return unconfiguredState;
  }

  const intervalMs = Math.max(5, Number(bundled.checkIntervalMinutes) || 30) * 60 * 1000;
  const prev = stored[STATE_KEY];
  if (
    !force &&
    prev &&
    prev.configured &&
    prev.repoSlug === `${spec.owner}/${spec.repo}@${spec.branch}/${spec.subPath}` &&
    prev.localVersion === localVersion &&
    prev.checkedAt &&
    (Date.now() - prev.checkedAt) < intervalMs
  ) {
    return {
      ...prev,
      localVersion,
      canSilentOta,
      dismissedVersion: stored.tvp_dismissed_update_ver || ''
    };
  }

  const manifestResult = await fetchRemoteJson(spec, 'manifest.json');
  if (!manifestResult || !manifestResult.json || !manifestResult.json.version) {
    const errState = {
      configured: true,
      repoSlug: `${spec.owner}/${spec.repo}@${spec.branch}/${spec.subPath}`,
      repoInput: effectiveRepoStr,
      bundledRepo: String(bundled.githubRepo || '').trim(),
      owner: spec.owner,
      repo: spec.repo,
      branch: spec.branch,
      localVersion,
      remoteVersion: prev?.remoteVersion || null,
      hasUpdate: false,
      canSilentOta,
      dismissedVersion: stored.tvp_dismissed_update_ver || '',
      repoUrl: `https://github.com/${spec.owner}/${spec.repo}`,
      zipUrl: `https://github.com/${spec.owner}/${spec.repo}/archive/refs/heads/${spec.branch}.zip`,
      changelog: [],
      checkedAt: Date.now(),
      error: 'Không đọc được manifest.json từ GitHub (hãy đảm bảo repo CODENOPRO/tdv-infinity-draw đã chuyển sang Public).'
    };
    await chrome.storage.local.set({ [STATE_KEY]: errState });
    return errState;
  }

  const resolvedBranch = manifestResult.resolvedBranch || spec.branch;
  const remoteVersion = String(manifestResult.json.version).trim();
  const hasUpdate = compareSemver(remoteVersion, localVersion) > 0;

  let changelog = [];
  let customZipUrl = '';
  let customReleaseUrl = '';
  const cfgResult = await fetchRemoteJson({ ...spec, branch: resolvedBranch }, 'update_config.json');
  if (cfgResult && cfgResult.json) {
    if (Array.isArray(cfgResult.json.changelog)) changelog = cfgResult.json.changelog.map(String);
    if (typeof cfgResult.json.downloadZipUrl === 'string') customZipUrl = cfgResult.json.downloadZipUrl.trim();
    if (typeof cfgResult.json.releasePageUrl === 'string') customReleaseUrl = cfgResult.json.releasePageUrl.trim();
  }

  const nextState = {
    configured: true,
    repoSlug: `${spec.owner}/${spec.repo}@${resolvedBranch}/${spec.subPath}`,
    repoInput: effectiveRepoStr,
    bundledRepo: String(bundled.githubRepo || '').trim(),
    owner: spec.owner,
    repo: spec.repo,
    branch: resolvedBranch,
    subPath: spec.subPath,
    localVersion,
    remoteVersion,
    hasUpdate,
    canSilentOta,
    dismissedVersion: stored.tvp_dismissed_update_ver || '',
    repoUrl: customReleaseUrl || `https://github.com/${spec.owner}/${spec.repo}`,
    zipUrl: customZipUrl || `https://github.com/${spec.owner}/${spec.repo}/archive/refs/heads/${resolvedBranch}.zip`,
    changelog,
    checkedAt: Date.now(),
    error: null
  };

  await chrome.storage.local.set({ [STATE_KEY]: nextState });
  return nextState;
}

async function applyCloudOtaUpdate() {
  if (!(await canUseUserScripts())) {
    throw new Error('USER_SCRIPTS_UNAVAILABLE');
  }
  const { spec } = await resolveEffectiveSpec();
  if (!spec) throw new Error('Chưa cấu hình GitHub Repo.');

  const manifestRes = await fetchRemoteJson(spec, 'manifest.json');
  if (!manifestRes?.json?.version) throw new Error('Không tải được manifest.json từ GitHub.');
  const br = manifestRes.resolvedBranch || spec.branch;
  const targetSpec = { ...spec, branch: br };
  const version = String(manifestRes.json.version).trim();

  const [adShieldCss, qtStylesCss, adShieldJs, qtBootstrapJs, qtVendorJs, chartAdapterJs, tvQtHostJs] = await Promise.all([
    fetchRemoteText(targetSpec, 'ad_shield.css'),
    fetchRemoteText(targetSpec, 'qt_styles.css'),
    fetchRemoteText(targetSpec, 'ad_shield.js'),
    fetchRemoteText(targetSpec, 'qt_bootstrap.js'),
    fetchRemoteText(targetSpec, 'qt_vendor.js'),
    fetchRemoteText(targetSpec, 'chart_adapter.js'),
    fetchRemoteText(targetSpec, 'tv_qt_host.js')
  ]);

  if (!qtBootstrapJs?.text || !qtVendorJs?.text || !chartAdapterJs?.text || !tvQtHostJs?.text) {
    throw new Error('Tải gói mã nguồn từ GitHub chưa đầy đủ, vui lòng thử lại.');
  }

  const bundle = {
    version,
    updatedAt: Date.now(),
    adShieldCss: adShieldCss?.text || '',
    qtStylesCss: qtStylesCss?.text || '',
    adShieldJs: adShieldJs?.text || '',
    qtBootstrapJs: qtBootstrapJs.text,
    qtVendorJs: qtVendorJs.text,
    chartAdapterJs: chartAdapterJs.text,
    tvQtHostJs: tvQtHostJs.text
  };

  await registerOtaUserScripts(bundle);
  await chrome.storage.local.set({ [OTA_BUNDLE_KEY]: bundle });
  await checkGitHubUpdate({ force: true });
  return { version, mode: 'ota' };
}

async function fetchReleaseBundleFromGitHub() {
  const { spec } = await resolveEffectiveSpec();
  if (!spec) throw new Error('Chưa cấu hình GitHub Repo.');

  const manifestRes = await fetchRemoteJson(spec, 'manifest.json');
  if (!manifestRes?.json?.version) {
    throw new Error('Không đọc được manifest.json từ GitHub (hãy chuyển repo sang Public).');
  }
  const resolvedBranch = manifestRes.resolvedBranch || spec.branch;
  const targetSpec = { ...spec, branch: resolvedBranch };
  const remoteVersion = String(manifestRes.json.version).trim();

  // Discover full file list dynamically via GitHub Git Trees API, falling back to KNOWN_RELEASE_FILES
  let fileList = null;
  try {
    const treeUrl = `https://api.github.com/repos/${spec.owner}/${spec.repo}/git/trees/${encodeURIComponent(resolvedBranch)}?recursive=1&_=${Date.now()}`;
    const res = await fetch(treeUrl, { cache: 'no-store', headers: { Accept: 'application/vnd.github.v3+json' } });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.tree)) {
        const prefix = spec.subPath ? `${spec.subPath}/` : '';
        const discovered = [];
        for (const entry of data.tree) {
          if (entry.type !== 'blob' || !entry.path) continue;
          let rel = entry.path;
          if (prefix) {
            if (!rel.startsWith(prefix)) continue;
            rel = rel.slice(prefix.length);
          }
          if (!rel || rel.startsWith('.git') || rel.startsWith('_metadata/')) continue;
          discovered.push(rel);
        }
        if (discovered.includes('manifest.json')) fileList = discovered;
      }
    }
  } catch (_) {}

  if (!fileList || !fileList.length) {
    fileList = [...KNOWN_RELEASE_FILES];
  }

  const outFiles = [];
  const batchSize = 5;
  for (let i = 0; i < fileList.length; i += batchSize) {
    const slice = fileList.slice(i, i + batchSize);
    const fetched = await Promise.all(slice.map(async (relPath) => {
      const r = await fetchRemoteBytes(targetSpec, relPath);
      if (!r) {
        if (relPath === 'manifest.json' || relPath === 'tv_qt_host.js' || relPath === 'qt_vendor.js') {
          throw new Error(`Không tải được file ${relPath} từ GitHub.`);
        }
        return null;
      }
      return { path: relPath, b64: arrayBufferToBase64(r.buf) };
    }));
    for (const item of fetched) {
      if (item) outFiles.push(item);
    }
  }

  return { version: remoteVersion, files: outFiles };
}

chrome.runtime.onInstalled.addListener(() => {
  syncOtaOnBoot().finally(() => {
    checkGitHubUpdate({ force: true }).catch(() => {});
  });
});

chrome.runtime.onStartup?.addListener(() => {
  syncOtaOnBoot().finally(() => {
    checkGitHubUpdate({ force: false }).catch(() => {});
  });
});

setInterval(() => {
  checkGitHubUpdate({ force: false }).catch(() => {});
}, ALARM_PERIOD_MS);

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || typeof message !== 'object') return false;

  if (message.type === 'TVP_CHECK_UPDATE') {
    checkGitHubUpdate({ force: Boolean(message.force) })
      .then(data => sendResponse({ ok: true, data }))
      .catch(err => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  if (message.type === 'TVP_SET_UPDATE_REPO') {
    const val = String(message.repoInput || '').trim();
    chrome.storage.local.set({ [OVERRIDE_REPO_KEY]: val })
      .then(() => checkGitHubUpdate({ force: true }))
      .then(data => sendResponse({ ok: true, data }))
      .catch(err => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  if (message.type === 'TVP_APPLY_OTA') {
    applyCloudOtaUpdate()
      .then(data => sendResponse({ ok: true, data }))
      .catch(err => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  if (message.type === 'TVP_FETCH_RELEASE_BUNDLE') {
    fetchReleaseBundleFromGitHub()
      .then(data => sendResponse({ ok: true, data }))
      .catch(err => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  if (message.type === 'TVP_RELOAD_EXTENSION') {
    sendResponse({ ok: true, data: true });
    setTimeout(() => {
      try { chrome.runtime.reload(); } catch (_) {}
    }, 60);
    return false;
  }

  return false;
});
