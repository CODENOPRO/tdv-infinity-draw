// C:/Users/Admin/.gemini/antigravity/scratch/tv-overlay-pro/qt_bootstrap.js
// Pre-vendor bootstrap: mounts <qt-html>/<qt-body>, routes QT popovers into <qt-body>, and provides unlimited Workspace storage.

(() => {
if (window.__TVP_OTA_ACTIVE__ && !window.__TVP_RUNNING_OTA__) return;

const Workspace = (() => {
  const PREFIX = 'tvp_ws_';
  const mem = new Map();
  const pendingWrites = new Map();
  let persistenceSink = null;

  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (k.startsWith(PREFIX)) {
        const logicalKey = k.slice(PREFIX.length);
        try { mem.set(logicalKey, JSON.parse(localStorage.getItem(k))); } catch (_) {}
      } else if (
        k.startsWith('drawings_') ||
        k.startsWith('drawing_templates_') ||
        k.startsWith('terminal_custom_colors_') ||
        k.startsWith('terminal_drawing_') ||
        k.startsWith('terminal_magnet_') ||
        k.startsWith('terminal_dock_')
      ) {
        if (!mem.has(k)) {
          try { mem.set(k, JSON.parse(localStorage.getItem(k))); } catch (_) {}
        }
      }
    }
  } catch (_) {}

  function cloneVal(v) {
    if (v === null || v === undefined || typeof v !== 'object') return v;
    try {
      return typeof structuredClone === 'function' ? structuredClone(v) : JSON.parse(JSON.stringify(v));
    } catch (_) {
      return v;
    }
  }

  return {
    prefix: '',
    _mem: mem,
    _bindSink(sinkFn) {
      persistenceSink = sinkFn;
      if (persistenceSink && pendingWrites.size > 0) {
        for (const [fullKey, val] of pendingWrites.entries()) {
          persistenceSink(fullKey, val);
        }
        pendingWrites.clear();
      }
    },
    _hydrateFromExtension(entries) {
      if (!entries || typeof entries !== 'object') return false;
      let changed = false;
      for (const [fullKey, val] of Object.entries(entries)) {
        if (!fullKey.startsWith(PREFIX)) continue;
        const logicalKey = fullKey.slice(PREFIX.length);
        mem.set(logicalKey, cloneVal(val));
        changed = true;
      }
      return changed;
    },
    read(key, fallback) {
      const k = this.prefix + key;
      if (mem.has(k)) return cloneVal(mem.get(k));
      if (this.prefix && mem.has(key)) return cloneVal(mem.get(key));
      try {
        const raw = localStorage.getItem(PREFIX + k) ?? localStorage.getItem(k);
        if (raw !== null) {
          const parsed = JSON.parse(raw);
          mem.set(k, cloneVal(parsed));
          return parsed;
        }
      } catch (_) {}
      return fallback;
    },
    write(key, value) {
      const k = this.prefix + key;
      const fullKey = PREFIX + k;
      mem.set(k, cloneVal(value));
      try {
        localStorage.setItem(fullKey, JSON.stringify(value));
      } catch (_) {
        // Ignore 5MB localStorage cap — chrome.storage.local (unlimitedStorage) is authoritative
      }
      if (persistenceSink) {
        persistenceSink(fullKey, value);
      } else {
        pendingWrites.set(fullKey, cloneVal(value));
      }
      return true;
    }
  };
})();
window.Workspace = Workspace;

(() => {
  'use strict';

  if (window.__QT_ROOT_HOST__) return;

  // Inject Inter & JetBrains Mono fonts for exact QT-Quan Tai Bay typography
  try {
    if (document.head && !document.getElementById('qt-overlay-fonts')) {
      const link = document.createElement('link');
      link.id = 'qt-overlay-fonts';
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap';
      document.head.appendChild(link);
    }
  } catch (_) {}

  const qtHtml = document.createElement('qt-html');
  qtHtml.className = 'qt-root';
  qtHtml.dataset.dockTheme = 'dark';
  qtHtml.dataset.uiTheme = 'dark';
  qtHtml.hidden = true; // Shown automatically as soon as chart widget attaches

  const qtBody = document.createElement('qt-body');
  qtBody.className = 'icon-labels-only';
  qtHtml.appendChild(qtBody);

  const toastContainer = document.createElement('div');
  toastContainer.id = 'toast-container';
  qtBody.appendChild(toastContainer);

  const mountTarget = document.fullscreenElement || document.body || document.documentElement;
  mountTarget.appendChild(qtHtml);

  function isQtFloatingNode(node) {
    if (!node || typeof node !== 'object' || node.nodeType !== 1) return false;
    if (node === qtHtml || qtHtml.contains(node)) return false;
    const id = node.id || '';
    if (id === 'drawing-settings' || id === 'settings-select-menu') return true;
    const cls = typeof node.className === 'string' ? ` ${node.className} ` : '';
    const hasCls = (c) => (node.classList && node.classList.contains(c)) || cls.includes(` ${c} `);
    if (
      hasCls('drawing-toolbar') ||
      hasCls('tv-style-popover') ||
      hasCls('tv-template-menu') ||
      hasCls('tv-template-save-modal') ||
      hasCls('magnet-menu') ||
      hasCls('chart-context-menu') ||
      hasCls('settings-confirm')
    ) {
      return true;
    }
    // TemplateMenu.resolveSolidBg() temporary --bg probe span
    if (node.tagName === 'SPAN' && node.style && node.style.color === 'var(--bg)') {
      return true;
    }
    return false;
  }

  // Synchronously route QT-Quan Tai Bay popovers/dialogs into <qt-body> so offsetWidth/getBoundingClientRect match scoped CSS immediately
  if (document.body) {
    const origAppendChild = document.body.appendChild;
    const origAppend = document.body.append;

    document.body.appendChild = function (node) {
      if (isQtFloatingNode(node)) {
        return qtBody.appendChild(node);
      }
      return origAppendChild.call(this, node);
    };

    if (typeof origAppend === 'function') {
      document.body.append = function (...nodes) {
        const rest = [];
        for (const n of nodes) {
          if (isQtFloatingNode(n)) qtBody.appendChild(n);
          else rest.push(n);
        }
        if (rest.length) return origAppend.apply(this, rest);
      };
    }
  }

  const VIET_DIACRITIC_RE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

  function showToast(message, type = 'info') {
    const strMsg = String(message);
    const translate = (typeof window.ui === 'function' && !VIET_DIACRITIC_RE.test(strMsg)) ? window.ui : (s => s);
    const isAlert = type === 'alert' || type === 'error';
    const el = document.createElement('div');
    el.className = `tv-toast ${type}`;
    el.setAttribute('role', isAlert ? 'alert' : 'status');
    const icon = document.createElement('span');
    icon.className = 'tv-toast-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = isAlert
      ? '<svg viewBox="0 0 24 24"><path d="M12 7v6m0 4h.01"/></svg>'
      : type === 'success'
      ? '<svg viewBox="0 0 24 24"><path d="m6 12 4 4 8-8"/></svg>'
      : '<svg viewBox="0 0 24 24"><path d="M12 11v6m0-10h.01"/></svg>';
    const copy = document.createElement('span');
    copy.className = 'tv-toast-copy';
    const text = document.createElement('span');
    text.className = 'tv-toast-message';
    text.textContent = translate(String(message));
    copy.appendChild(text);
    const dismiss = document.createElement('button');
    dismiss.type = 'button';
    dismiss.className = 'tv-toast-dismiss';
    dismiss.textContent = '×';
    dismiss.onclick = () => el.remove();
    el.append(icon, copy, dismiss);
    toastContainer.appendChild(el);
    setTimeout(() => el.remove(), 4200);
  }

  window.showToast = showToast;
  window.__QT_ROOT_HOST__ = { qtHtml, qtBody, toastContainer, showToast };
})();
})();
