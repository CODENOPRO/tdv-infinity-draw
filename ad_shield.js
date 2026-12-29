// C:/Users/Admin/.gemini/antigravity/scratch/tv-overlay-pro/ad_shield.js
(() => {
  'use strict';

  if (window.__TVP_OTA_ACTIVE__ && !window.__TVP_RUNNING_OTA__) return;
  if (window.__TVP_AD_SHIELD__) return;

  const SAFE_DIALOG_TOKENS = [
    'indicator-properties',
    'series-properties',
    'chart-settings',
    'symbol-search',
    'compare-symbols',
    'alerts-create',
    'alerts-edit',
    'alerts-list',
    'save-load',
    'rename-dialog',
    'object-tree',
    'data-window',
    'pine',
    'hotkey',
    'screenshot',
    'share',
    'publish',
    'goto-date',
    'timeframe',
    'order',
    'broker',
    'paper-trading',
    'login',
    'sign-in',
    'signin',
    'two-factor',
    'confirm',
    'replay',
    'template'
  ];

  const EXPLICIT_UPSELL_TOKENS = [
    'gopro',
    'upgrade-dialog',
    'pricing-dialog',
    'trial-offer',
    'trial-dialog',
    'paywall-dialog',
    'advertising-dialog',
    'promo-dialog',
    'special-offer-dialog'
  ];

  const UPSELL_CTA_RE = /^(upgrade now|upgrade plan|upgrade|nâng cấp ngay|nâng cấp gói|nâng cấp|try free|try 30 days free|dùng thử miễn phí|view plans|explore plans|see plans|xem các gói|get essential|get plus|get premium|claim offer|unlock now|mở khóa ngay)$/i;

  const UPSELL_COPY_RE = /(look first|then leap|exceeded your plan's time limit|plan's time limit for making calculations|upgrade to run heavier logic|vượt quá giới hạn thời gian|nâng cấp để chạy|maximum number of drawings|30 drawings|giới hạn số lượng bản vẽ|ad-free trading|không quảng cáo|more indicators per chart|nhiều chỉ báo hơn|special offer|black friday|cyber monday|exclusive discount)/i;

  const DISCONNECT_CTA_RE = /^(reconnect|kết nối lại|continue|tiếp tục)$/i;
  const DISCONNECT_COPY_RE = /(connection lost|session disconnected|are you still there|mất kết nối|phiên kết nối đã tạm dừng)/i;

  const state = {
    adShieldEnabled: true,
    antiIdleEnabled: true,
    blockedCount: 0,
    styleEl: null,
    handledWeak: new WeakSet(),
    scanScheduled: false,
    idleTimer: null,
    listeners: new Set()
  };

  try {
    const raw = localStorage.getItem('tvp_shield_prefs_v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (typeof parsed.adShieldEnabled === 'boolean') state.adShieldEnabled = parsed.adShieldEnabled;
      if (typeof parsed.antiIdleEnabled === 'boolean') state.antiIdleEnabled = parsed.antiIdleEnabled;
    }
  } catch (_) {}

  function persistPrefs() {
    try {
      localStorage.setItem('tvp_shield_prefs_v1', JSON.stringify({
        adShieldEnabled: state.adShieldEnabled,
        antiIdleEnabled: state.antiIdleEnabled
      }));
    } catch (_) {}
    for (const fn of state.listeners) {
      try { fn(getStatus()); } catch (_) {}
    }
  }

  function injectAdCss() {
    if (state.styleEl && state.styleEl.isConnected) {
      state.styleEl.disabled = !state.adShieldEnabled;
      return;
    }
    const root = document.head || document.documentElement;
    if (!root) return;
    const style = document.createElement('style');
    style.id = 'tvp-ad-shield-style';
    style.textContent = `
      [id^="div-gpt-ad"],
      [id*="google_ads_iframe"],
      [data-name="advertising"],
      [data-name="gopro-dialog"],
      [data-dialog-name*="gopro"],
      [data-role="toast-container"] [data-name*="gopro"],
      .tv-ad-widget,
      .chart-ad,
      div[class*="adUnit-"],
      div[class*="adBox-"],
      div[class*="adWrapper-"],
      div[class*="goproPopup-"],
      div[class*="promoBanner-"],
      iframe[src*="doubleclick.net"],
      iframe[src*="googlesyndication.com"] {
        display: none !important;
        visibility: hidden !important;
        opacity: 0 !important;
        pointer-events: none !important;
        width: 0 !important;
        height: 0 !important;
        overflow: hidden !important;
      }
    `;
    style.disabled = !state.adShieldEnabled;
    root.appendChild(style);
    state.styleEl = style;
  }

  function isSafeUserDialog(el) {
    const attrs = [
      el.getAttribute('data-name') || '',
      el.getAttribute('data-dialog-name') || '',
      el.getAttribute('aria-label') || '',
      el.id || ''
    ].join(' ').toLowerCase();

    for (const tok of SAFE_DIALOG_TOKENS) {
      if (attrs.includes(tok)) return true;
    }

    // Legitimate TradingView menus, listboxes, and configuration/search/editor dialogs are never upsell modals.
    if (attrs.includes('menu') || el.getAttribute('role') === 'menu' || el.getAttribute('role') === 'listbox') {
      return true;
    }
    if (el.querySelector('[role="menu"], [role="menuitem"], [data-role="menuitem"], [role="listbox"], input[type="text"], input[type="number"], input[type="search"], input[type="password"], textarea, [contenteditable="true"], [role="textbox"], [role="spinbutton"]')) {
      return true;
    }
    return false;
  }

  function findCloseButton(container) {
    const selectors = [
      'button[data-name="close"]',
      'button[data-qa-id="close"]',
      'button[aria-label="Close"]',
      'button[aria-label="Đóng"]',
      'button[title="Close"]',
      'button[title="Đóng"]',
      '[data-role="button"][aria-label="Close"]',
      'button[class*="closeButton"]',
      'button[class*="close-button"]',
      'button[class*="close-"]'
    ];
    for (const sel of selectors) {
      const btn = container.querySelector(sel);
      if (btn) return btn;
    }

    // Fallback: topmost-rightmost small icon-only button inside modal card (immune to CSS module class obfuscation & full-screen backdrop wrappers)
    const buttons = container.querySelectorAll('button, [role="button"]');
    const candidates = [];
    for (const btn of buttons) {
      const aria = ((btn.getAttribute('aria-label') || '') + ' ' + (btn.getAttribute('title') || '')).toLowerCase();
      if (/prev|next|pause|play|back|slide/i.test(aria)) continue;
      const text = (btn.textContent || '').trim();
      if (text && text !== '×' && text !== '✕' && text !== 'x' && text !== 'X') continue;
      const bRect = btn.getBoundingClientRect();
      if (bRect.width > 0 && bRect.width <= 54 && bRect.height > 0 && bRect.height <= 54) {
        candidates.push({ btn, top: bRect.top, right: bRect.right });
      }
      // Headless / zero-layout fallback: icon button containing an SVG without carousel labels
      else if (bRect.width === 0 && bRect.height === 0 && (text === '×' || text === '✕' || btn.querySelector('svg'))) {
        candidates.push({ btn, top: 0, right: 0 });
      }
    }
    if (candidates.length) {
      candidates.sort((a, b) => (Math.abs(a.top - b.top) > 28 ? a.top - b.top : b.right - a.right));
      return candidates[0].btn;
    }
    return null;
  }

  function incrementBlocked() {
    state.blockedCount += 1;
    for (const fn of state.listeners) {
      try { fn(getStatus()); } catch (_) {}
    }
  }

  function dismissModalSafely(dialogEl) {
    if (state.handledWeak.has(dialogEl)) return;
    state.handledWeak.add(dialogEl);

    // Hide immediately before paint so user sees zero flicker.
    dialogEl.style.setProperty('opacity', '0', 'important');
    dialogEl.style.setProperty('pointer-events', 'none', 'important');

    const closeBtn = findCloseButton(dialogEl);
    if (closeBtn) {
      try {
        closeBtn.click();
        incrementBlocked();
        return;
      } catch (_) {}
    }

    // Dispatch Escape key to OverlapManager so backdrop unmounts cleanly.
    try {
      const esc = new KeyboardEvent('keydown', {
        key: 'Escape',
        code: 'Escape',
        keyCode: 27,
        which: 27,
        bubbles: true,
        cancelable: true
      });
      dialogEl.dispatchEvent(esc);
      document.dispatchEvent(esc);
    } catch (_) {}

    // If modal still lingers after 60ms without native close button, clean its OverlapManager portal wrapper.
    setTimeout(() => {
      if (!dialogEl.isConnected) {
        incrementBlocked();
        return;
      }
      const btnRetry = findCloseButton(dialogEl);
      if (btnRetry) {
        try { btnRetry.click(); incrementBlocked(); return; } catch (_) {}
      }
      const overlapRoot = document.getElementById('overlap-manager-root');
      if (overlapRoot && overlapRoot.contains(dialogEl)) {
        let portalChild = dialogEl;
        while (portalChild.parentElement && portalChild.parentElement !== overlapRoot) {
          portalChild = portalChild.parentElement;
        }
        if (portalChild.parentElement === overlapRoot) {
          portalChild.remove();
          incrementBlocked();
        }
      }
    }, 60);
  }

  function inspectDialogCandidate(el) {
    if (!el || state.handledWeak.has(el)) return;
    if (el.closest('qt-html, #tvp-ui-host')) return;
    if (isSafeUserDialog(el)) return;

    const attrStr = [
      el.getAttribute('data-name') || '',
      el.getAttribute('data-dialog-name') || '',
      el.className || ''
    ].join(' ').toLowerCase();

    for (const tok of EXPLICIT_UPSELL_TOKENS) {
      if (attrStr.includes(tok)) {
        dismissModalSafely(el);
        return;
      }
    }

    const text = (el.textContent || '').trim();
    if (!text || text.length > 3500) return;

    // Auto-reconnect idle popup if Anti-Idle is active
    if (state.antiIdleEnabled && DISCONNECT_COPY_RE.test(text)) {
      const buttons = el.querySelectorAll('button, [role="button"]');
      for (const btn of buttons) {
        const label = (btn.textContent || '').trim();
        if (DISCONNECT_CTA_RE.test(label)) {
          state.handledWeak.add(el);
          try { btn.click(); } catch (_) {}
          return;
        }
      }
    }

    if (!state.adShieldEnabled) return;

    let hasUpsellCta = false;
    const actionEls = el.querySelectorAll('button, a[href]');
    for (const act of actionEls) {
      const label = (act.textContent || '').replace(/\s+/g, ' ').trim();
      const href = (act.getAttribute('href') || '').toLowerCase();
      if (UPSELL_CTA_RE.test(label) || href.includes('/gopro') || href.includes('/pricing')) {
        hasUpsellCta = true;
        break;
      }
    }

    if (!hasUpsellCta) return;

    if (UPSELL_COPY_RE.test(text)) {
      dismissModalSafely(el);
    }
  }

  function sweepAdToasts() {
    if (!state.adShieldEnabled) return;
    const toastRoots = document.querySelectorAll(
      '[data-role="toast-container"], .tv-toasts, [class*="toast-positioning"], [class*="toasts-"]'
    );
    for (const root of toastRoots) {
      const cards = root.querySelectorAll(':scope > div, [data-role="toast"], article, section');
      for (const card of cards) {
        if (state.handledWeak.has(card)) continue;
        const hasAdSlot = !!card.querySelector(
          '[id^="div-gpt-ad"], iframe[src*="doubleclick"], iframe[src*="googlesyndication"], a[href*="/gopro"], a[href*="/pricing"]'
        );
        const text = (card.textContent || '').replace(/\s+/g, ' ').trim();
        const isUpsellToast = text.length < 700 && UPSELL_COPY_RE.test(text) && /upgrade|nâng cấp|free trial|dùng thử/i.test(text);
        if (hasAdSlot || isUpsellToast) {
          state.handledWeak.add(card);
          card.style.setProperty('display', 'none', 'important');
          const closeBtn = findCloseButton(card);
          if (closeBtn) {
            try { closeBtn.click(); } catch (_) {}
          } else {
            card.remove();
          }
          incrementBlocked();
        }
      }
    }
  }

  function runSweep() {
    state.scanScheduled = false;
    injectAdCss();
    if (!document.body) return;

    if (state.adShieldEnabled || state.antiIdleEnabled) {
      const overlap = document.getElementById('overlap-manager-root');
      const scope = overlap || document.body;
      const seen = new Set();
      const candidates = [];
      if (overlap) {
        for (const portal of overlap.children) {
          seen.add(portal);
          candidates.push(portal);
        }
      }
      const dialogs = scope.querySelectorAll(
        '[role="dialog"], [data-role="dialog"], [data-name*="dialog"], [data-dialog-name], div[class*="dialog-"], div[class*="modal-"], div[class*="popup-"]'
      );
      for (const dlg of dialogs) {
        if (!seen.has(dlg)) {
          seen.add(dlg);
          candidates.push(dlg);
        }
      }
      for (const dlg of candidates) {
        inspectDialogCandidate(dlg);
      }
    }
    sweepAdToasts();
  }

  function scheduleSweep() {
    if (state.scanScheduled) return;
    state.scanScheduled = true;
    queueMicrotask(runSweep);
  }

  function startObserver() {
    injectAdCss();
    const target = document.documentElement;
    if (!target) return;
    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.addedNodes && m.addedNodes.length > 0) {
          scheduleSweep();
          return;
        }
      }
    });
    observer.observe(target, { childList: true, subtree: true });
    scheduleSweep();
  }

  function pulseAntiIdle() {
    if (!state.antiIdleEnabled || document.hidden === undefined) return;
    try {
      const x = 140 + Math.floor(Math.random() * 12);
      const y = 120 + Math.floor(Math.random() * 12);
      document.dispatchEvent(new MouseEvent('mousemove', {
        bubbles: true,
        cancelable: false,
        clientX: x,
        clientY: y
      }));
      window.dispatchEvent(new Event('focus'));
    } catch (_) {}
    scheduleSweep();
  }

  function startAntiIdleTimer() {
    if (state.idleTimer) clearInterval(state.idleTimer);
    state.idleTimer = setInterval(pulseAntiIdle, 210000);
  }

  function getStatus() {
    return {
      adShieldEnabled: state.adShieldEnabled,
      antiIdleEnabled: state.antiIdleEnabled,
      blockedCount: state.blockedCount
    };
  }

  window.__TVP_AD_SHIELD__ = {
    getStatus,
    setAdShield(enabled) {
      state.adShieldEnabled = !!enabled;
      injectAdCss();
      if (state.adShieldEnabled) scheduleSweep();
      persistPrefs();
    },
    setAntiIdle(enabled) {
      state.antiIdleEnabled = !!enabled;
      persistPrefs();
    },
    subscribe(fn) {
      state.listeners.add(fn);
      return () => state.listeners.delete(fn);
    },
    sweepNow: scheduleSweep
  };

  if (document.documentElement) {
    startObserver();
  } else {
    document.addEventListener('DOMContentLoaded', startObserver, { once: true });
  }
  startAntiIdleTimer();
})();
