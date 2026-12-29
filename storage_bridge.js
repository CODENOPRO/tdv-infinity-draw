// C:/Users/Admin/.gemini/antigravity/scratch/tv-overlay-pro/storage_bridge.js
(() => {
  'use strict';

  const CHANNEL = 'TVP_BRIDGE_V1';
  const KEY_PREFIX = 'tvp_';

  function reply(id, ok, data, error) {
    window.postMessage({
      __tvp: CHANNEL,
      dir: 'I2M',
      id,
      ok,
      data: data ?? null,
      error: error ? String(error) : null
    }, '*');
  }

  async function handleRequest(msg) {
    const { id, op, key, value, entries } = msg;
    try {
      if (!chrome?.storage?.local) {
        throw new Error('chrome.storage.local unavailable');
      }
      if (op === 'get') {
        const res = await chrome.storage.local.get(key);
        reply(id, true, Object.prototype.hasOwnProperty.call(res, key) ? res[key] : null);
        return;
      }
      if (op === 'getMany') {
        const keys = Array.isArray(key) ? key : [];
        const res = await chrome.storage.local.get(keys);
        reply(id, true, res);
        return;
      }
      if (op === 'set') {
        if (typeof key !== 'string' || !key.startsWith(KEY_PREFIX)) {
          throw new Error('Invalid storage key');
        }
        await chrome.storage.local.set({ [key]: value });
        reply(id, true, true);
        return;
      }
      if (op === 'remove') {
        if (typeof key !== 'string' || !key.startsWith(KEY_PREFIX)) {
          throw new Error('Invalid storage key');
        }
        await chrome.storage.local.remove(key);
        reply(id, true, true);
        return;
      }
      if (op === 'exportAll') {
        const all = await chrome.storage.local.get(null);
        const filtered = {};
        for (const [k, v] of Object.entries(all)) {
          if (k.startsWith(KEY_PREFIX)) filtered[k] = v;
        }
        reply(id, true, filtered);
        return;
      }
      if (op === 'importAll') {
        if (!entries || typeof entries !== 'object') {
          throw new Error('Invalid import payload');
        }
        const clean = {};
        for (const [k, v] of Object.entries(entries)) {
          if (k.startsWith(KEY_PREFIX)) clean[k] = v;
        }
        await chrome.storage.local.set(clean);
        reply(id, true, Object.keys(clean).length);
        return;
      }
      if (op === 'checkUpdate') {
        const resp = await chrome.runtime.sendMessage({ type: 'TVP_CHECK_UPDATE', force: Boolean(msg.force) });
        if (!resp || !resp.ok) throw new Error(resp?.error || 'Update check failed');
        reply(id, true, resp.data);
        return;
      }
      if (op === 'setUpdateRepo') {
        const resp = await chrome.runtime.sendMessage({ type: 'TVP_SET_UPDATE_REPO', repoInput: String(msg.repoInput || '') });
        if (!resp || !resp.ok) throw new Error(resp?.error || 'Save repo failed');
        reply(id, true, resp.data);
        return;
      }
      if (op === 'dismissUpdate') {
        const ver = String(msg.version || '').trim();
        await chrome.storage.local.set({ tvp_dismissed_update_ver: ver });
        reply(id, true, ver);
        return;
      }
      if (op === 'applyOta') {
        const resp = await chrome.runtime.sendMessage({ type: 'TVP_APPLY_OTA' });
        if (!resp || !resp.ok) throw new Error(resp?.error || 'OTA update failed');
        reply(id, true, resp.data);
        return;
      }
      if (op === 'fetchReleaseBundle') {
        const resp = await chrome.runtime.sendMessage({ type: 'TVP_FETCH_RELEASE_BUNDLE' });
        if (!resp || !resp.ok) throw new Error(resp?.error || 'Download release failed');
        reply(id, true, resp.data);
        return;
      }
      if (op === 'reloadExtension') {
        reply(id, true, true);
        setTimeout(() => {
          chrome.runtime.sendMessage({ type: 'TVP_RELOAD_EXTENSION' }).catch(() => {});
        }, 40);
        return;
      }
      throw new Error('Unknown storage op: ' + String(op));
    } catch (err) {
      reply(id, false, null, err?.message || err);
    }
  }

  window.addEventListener('message', (event) => {
    if (event.source !== window) return;
    const msg = event.data;
    if (!msg || msg.__tvp !== CHANNEL || msg.dir !== 'M2I' || !msg.id) return;
    handleRequest(msg);
  });
})();
