// C:/Users/Admin/.gemini/antigravity/scratch/tv-overlay-pro/background.js
// MV3 Background Service Worker: checks GitHub for newer manifest.json versions (bypassing TradingView CSP & CORS).

'use strict';

const STATE_KEY = 'tvp_update_state_v1';
const OVERRIDE_REPO_KEY = 'tvp_update_repo_override_v1';
const DEFAULT_GITHUB_REPO = 'CODENOPRO/tdv-infinity-draw';
const DEFAULT_GITHUB_BRANCH = 'main';
const ALARM_PERIOD_MS = 30 * 60 * 1000;

function parseRepoSpec(input, fallbackBranch = 'main', fallbackSubPath = '') {
  const raw = String(input || '').trim();
  if (!raw) return null;

  let owner = '';
  let repo = '';
  let branch = String(fallbackBranch || 'main').trim() || 'main';
  let subPath = String(fallbackSubPath || '').trim().replace(/^\/+|\/+$/g, '');

  // Match full GitHub URL: https://github.com/owner/repo[/tree/branch/optional/subpath]
  const urlMatch = /^https?:\/\/(?:www\.)?github\.com\/([^/\s]+)\/([^/\s#?]+)(?:\/tree\/([^/\s#?]+)(?:\/([^\s#?]*))?)?/i.exec(raw);
  if (urlMatch) {
    owner = urlMatch[1];
    repo = urlMatch[2].replace(/\.git$/i, '');
    if (urlMatch[3]) branch = urlMatch[3];
    if (urlMatch[4]) subPath = urlMatch[4].replace(/^\/+|\/+$/g, '');
  } else {
    // Match shorthand: owner/repo or owner/repo@branch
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

async function fetchRemoteJson(spec, relFile) {
  const prefix = spec.subPath ? `${spec.subPath}/` : '';
  const ts = Date.now();

  // 1. Direct raw.githubusercontent.com fetch with cache-buster
  const branchesToTry = spec.branch === 'main' ? ['main', 'master'] : [spec.branch];
  for (const br of branchesToTry) {
    const rawUrl = `https://raw.githubusercontent.com/${spec.owner}/${spec.repo}/${br}/${prefix}${relFile}?_=${ts}`;
    try {
      const res = await fetch(rawUrl, { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        return { json, resolvedBranch: br };
      }
    } catch (_) {}
  }

  // 2. Fallback to GitHub Contents REST API (handles CDN blocks)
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
          const json = JSON.parse(decodeBase64Utf8(payload.content));
          return { json, resolvedBranch: br };
        }
      }
    } catch (_) {}
  }
  return null;
}

async function checkGitHubUpdate({ force = false } = {}) {
  const localVersion = chrome.runtime.getManifest().version || '2.0.0';
  const bundled = await readBundledConfig();
  const stored = await chrome.storage.local.get([STATE_KEY, OVERRIDE_REPO_KEY, 'tvp_dismissed_update_ver']);

  const overrideRaw = typeof stored[OVERRIDE_REPO_KEY] === 'string' ? stored[OVERRIDE_REPO_KEY].trim() : '';
  const effectiveRepoStr = overrideRaw || String(bundled.githubRepo || '').trim() || DEFAULT_GITHUB_REPO;
  const spec = parseRepoSpec(effectiveRepoStr, bundled.branch || DEFAULT_GITHUB_BRANCH, bundled.subPath || '');

  if (!spec) {
    const unconfiguredState = {
      configured: false,
      localVersion,
      remoteVersion: null,
      hasUpdate: false,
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
      localVersion,
      remoteVersion: prev?.remoteVersion || null,
      hasUpdate: false,
      dismissedVersion: stored.tvp_dismissed_update_ver || '',
      repoUrl: `https://github.com/${spec.owner}/${spec.repo}`,
      zipUrl: `https://github.com/${spec.owner}/${spec.repo}/archive/refs/heads/${spec.branch}.zip`,
      changelog: [],
      checkedAt: Date.now(),
      error: 'Không đọc được manifest.json từ GitHub (kiểm tra tên repo public hoặc đã push code lên chưa).'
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

chrome.runtime.onInstalled.addListener(() => {
  checkGitHubUpdate({ force: true }).catch(() => {});
});

chrome.runtime.onStartup?.addListener(() => {
  checkGitHubUpdate({ force: false }).catch(() => {});
});

// Background periodic check while service worker is active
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

  return false;
});
