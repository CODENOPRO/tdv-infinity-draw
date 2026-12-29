// C:/Users/Admin/.gemini/antigravity/scratch/tv-overlay-pro/chart_adapter.js
(() => {
  'use strict';

  if (window.__TVP_OTA_ACTIVE__ && !window.__TVP_RUNNING_OTA__) return;
  if (window.__TVP_CORE__) return;

  const BRIDGE_CHANNEL = 'TVP_BRIDGE_V1';
  let reqSeq = 0;
  const pendingReqs = new Map();

  window.addEventListener('message', (event) => {
    if (event.source !== window) return;
    const msg = event.data;
    if (!msg || msg.__tvp !== BRIDGE_CHANNEL || msg.dir !== 'I2M' || !msg.id) return;
    const entry = pendingReqs.get(msg.id);
    if (!entry) return;
    pendingReqs.delete(msg.id);
    clearTimeout(entry.timer);
    if (msg.ok) entry.resolve(msg.data);
    else entry.reject(new Error(msg.error || 'Storage bridge error'));
  });

  function callBridge(op, payload = {}, timeoutMs = 2500) {
    return new Promise((resolve, reject) => {
      const id = 'req_' + (++reqSeq) + '_' + Date.now();
      const timer = setTimeout(() => {
        pendingReqs.delete(id);
        reject(new Error('Storage bridge timeout'));
      }, timeoutMs);
      pendingReqs.set(id, { resolve, reject, timer });
      window.postMessage({
        __tvp: BRIDGE_CHANNEL,
        dir: 'M2I',
        id,
        op,
        ...payload
      }, '*');
    });
  }

  const Updater = {
    async check(force = false) {
      return await callBridge('checkUpdate', { force: Boolean(force) }, 9500);
    },
    async setRepo(repoInput) {
      return await callBridge('setUpdateRepo', { repoInput: String(repoInput || '') }, 9500);
    },
    async dismiss(version) {
      return await callBridge('dismissUpdate', { version: String(version || '') }, 2500);
    },
    async applyOta() {
      return await callBridge('applyOta', {}, 25000);
    },
    async fetchReleaseBundle() {
      return await callBridge('fetchReleaseBundle', {}, 30000);
    },
    async reloadExtension() {
      return await callBridge('reloadExtension', {}, 2000);
    }
  };

  const Storage = {
    async get(key, fallback = null) {
      try {
        const val = await callBridge('get', { key });
        if (val !== null && val !== undefined) {
          try { localStorage.setItem(key, JSON.stringify(val)); } catch (_) {}
          return val;
        }
      } catch (_) {}
      try {
        const raw = localStorage.getItem(key);
        if (raw !== null) return JSON.parse(raw);
      } catch (_) {}
      return fallback;
    },

    async set(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch (_) {}
      try {
        await callBridge('set', { key, value });
        return true;
      } catch (_) {
        return false;
      }
    },

    async remove(key) {
      try { localStorage.removeItem(key); } catch (_) {}
      try {
        await callBridge('remove', { key });
        return true;
      } catch (_) {
        return false;
      }
    },

    async exportAll() {
      try {
        const data = await callBridge('exportAll');
        if (data && Object.keys(data).length > 0) return data;
      } catch (_) {}
      const out = {};
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith('tvp_')) {
            try { out[k] = JSON.parse(localStorage.getItem(k)); } catch (_) {}
          }
        }
      } catch (_) {}
      return out;
    },

    async importAll(entries) {
      if (!entries || typeof entries !== 'object') return 0;
      let count = 0;
      for (const [k, v] of Object.entries(entries)) {
        if (!k.startsWith('tvp_')) continue;
        count++;
        try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {}
      }
      try {
        await callBridge('importAll', { entries });
      } catch (_) {}
      return count;
    }
  };

  function parseIntervalSeconds(intervalStr, fallbackBars) {
    const raw = String(intervalStr || '').trim();
    if (raw) {
      if (/^\d+$/.test(raw)) return Math.max(1, Number(raw) * 60);
      const mLowerMin = /^(\d+)m$/.exec(raw);
      if (mLowerMin) return Math.max(60, Number(mLowerMin[1]) * 60);
      const s = raw.toUpperCase();
      const mSec = /^(\d+)S$/.exec(s);
      if (mSec) return Math.max(1, Number(mSec[1]));
      const mHour = /^(\d+)H$/.exec(s);
      if (mHour) return Number(mHour[1]) * 3600;
      if (s === 'D' || s === '1D') return 86400;
      const mDay = /^(\d+)D$/.exec(s);
      if (mDay) return Number(mDay[1]) * 86400;
      if (s === 'W' || s === '1W') return 604800;
      const mWeek = /^(\d+)W$/.exec(s);
      if (mWeek) return Number(mWeek[1]) * 604800;
      const mMonth = /^(\d+)M$/.exec(raw);
      if (raw === 'M' || mMonth) {
        return (mMonth ? Number(mMonth[1]) : 1) * 2592000;
      }
    }
    if (fallbackBars && fallbackBars.length >= 3) {
      const diffs = [];
      const start = Math.max(1, fallbackBars.length - 25);
      for (let i = start; i < fallbackBars.length; i++) {
        const d = fallbackBars[i].time - fallbackBars[i - 1].time;
        if (d > 0) diffs.push(d);
      }
      if (diffs.length) {
        diffs.sort((a, b) => a - b);
        return diffs[Math.floor(diffs.length * 0.3)] || 60;
      }
    }
    return 60;
  }

  function normalizeTimestampSec(t) {
    const n = Number(t);
    if (!Number.isFinite(n)) return null;
    return n > 1e11 ? Math.floor(n / 1000) : n;
  }

  class ChartAdapter {
    constructor() {
      this.widget = null;
      this.model = null;
      this.mainSeries = null;
      this.timeScale = null;
      this.priceScale = null;
      this.paneCanvas = null;
      this.paneParent = null;
      this.fvMode = 'number'; // 'number' | 'raw'
      this.fvVerifiedFor = null;

      this.symbol = '';
      this.fullSymbol = '';
      this.interval = '';
      this.tickSize = 0.01;
      this.decimals = 2;

      this.barCache = {
        symbol: '',
        interval: '',
        size: 0,
        firstIdx: null,
        lastIdx: null,
        tfSeconds: 60,
        list: [],
        byIdx: new Map(),
        version: 0
      };
    }

    refreshBinding() {
      try {
        const col = window._exposed_chartWidgetCollection;
        if (!col) return false;

        const widget = col.activeChartWidget?.value?.() || col.getAll?.()?.[0] || null;
        if (!widget) return false;
        if (typeof widget.hasModel === 'function' && !widget.hasModel()) return false;

        const model = widget.model?.() || widget._model?.m_model || null;
        if (!model) return false;

        const mainSeries = model.mainSeries?.() || model.m_mainSeries || null;
        const timeScale = model.timeScale?.() || model.m_timeScale || null;
        const priceScale = mainSeries?.priceScale?.() || mainSeries?.m_priceScale || null;
        if (!mainSeries || !timeScale || !priceScale) return false;

        this.widget = widget;
        this.model = model;
        this.mainSeries = mainSeries;
        this.timeScale = timeScale;
        this.priceScale = priceScale;

        this.updateSymbolMetadata();
        this.syncBarsCache();
        this.resolvePaneCanvas();
        return !!(this.paneCanvas && this.paneParent && this.symbol);
      } catch (_) {
        return false;
      }
    }

    updateSymbolMetadata() {
      const ms = this.mainSeries;
      if (!ms) return;
      const info = ms.symbolInfo?.() || null;
      const rawSym = info?.name || info?.ticker || ms.symbol?.() || '';
      const cleanSym = String(rawSym).trim().split(':').pop().toUpperCase();
      if (cleanSym) {
        this.symbol = cleanSym;
        this.fullSymbol = String(info?.full_name || info?.pro_name || rawSym).trim();
      }
      const interval = String(ms.interval?.() || '').trim();
      if (interval) this.interval = interval;

      if (info && Number(info.pricescale) > 0) {
        const ps = Number(info.pricescale);
        const mm = Number(info.minmov) || 1;
        this.tickSize = mm / ps;
        this.decimals = Math.max(0, Math.min(8, Math.round(Math.log10(ps))));
      }
    }

    getBarsPlotList() {
      const ms = this.mainSeries;
      if (!ms) return null;
      try {
        return ms.bars?.() || ms.data?.()?.bars?.() || ms.m_data?.bars?.() || null;
      } catch (_) {
        return null;
      }
    }

    syncBarsCache() {
      const bars = this.getBarsPlotList();
      if (!bars || typeof bars.size !== 'function') return false;
      const size = bars.size();
      if (!size || size <= 0) return false;

      const firstIdx = bars.firstIndex();
      const lastIdx = bars.lastIndex();
      const lastVal = bars.valueAt(lastIdx);
      if (!lastVal || lastVal.length < 5) return false;

      const c = this.barCache;
      const sameContext = c.symbol === this.symbol && c.interval === this.interval;

      // Fast path 1: Same bar count & index bounds — only update forming candle in O(1)
      if (sameContext && c.size === size && c.firstIdx === firstIdx && c.lastIdx === lastIdx && c.list.length > 0) {
        const lastBar = c.list[c.list.length - 1];
        const t = normalizeTimestampSec(lastVal[0]);
        const o = Number(lastVal[1]);
        const h = Number(lastVal[2]);
        const l = Number(lastVal[3]);
        const cl = Number(lastVal[4]);
        const v = Number(lastVal[5]) || 0;
        if (
          lastBar.time !== t ||
          lastBar.high !== h ||
          lastBar.low !== l ||
          lastBar.close !== cl ||
          lastBar.volume !== v
        ) {
          lastBar.time = t;
          lastBar.open = o;
          lastBar.high = h;
          lastBar.low = l;
          lastBar.close = cl;
          lastBar.volume = v;
          c.version++;
        }
        return true;
      }

      // Fast path 2: Exactly 1 new candle appended at the right edge
      if (sameContext && c.size + 1 === size && c.firstIdx === firstIdx && c.lastIdx + 1 === lastIdx && c.list.length > 0) {
        const prevVal = bars.valueAt(lastIdx - 1);
        if (prevVal && prevVal.length >= 5) {
          const prevBar = c.list[c.list.length - 1];
          prevBar.time = normalizeTimestampSec(prevVal[0]);
          prevBar.open = Number(prevVal[1]);
          prevBar.high = Number(prevVal[2]);
          prevBar.low = Number(prevVal[3]);
          prevBar.close = Number(prevVal[4]);
          prevBar.volume = Number(prevVal[5]) || 0;
        }
        const newEntry = {
          idx: lastIdx,
          time: normalizeTimestampSec(lastVal[0]),
          open: Number(lastVal[1]),
          high: Number(lastVal[2]),
          low: Number(lastVal[3]),
          close: Number(lastVal[4]),
          volume: Number(lastVal[5]) || 0
        };
        c.list.push(newEntry);
        c.byIdx.set(lastIdx, newEntry);
        c.size = size;
        c.lastIdx = lastIdx;
        c.version++;
        return true;
      }

      // Full rebuild on symbol/timeframe change or historical backfill
      const list = [];
      const byIdx = new Map();
      bars.each((idx, val) => {
        if (val && val.length >= 5) {
          const time = normalizeTimestampSec(val[0]);
          if (time !== null) {
            const entry = {
              idx,
              time,
              open: Number(val[1]),
              high: Number(val[2]),
              low: Number(val[3]),
              close: Number(val[4]),
              volume: Number(val[5]) || 0
            };
            list.push(entry);
            byIdx.set(idx, entry);
          }
        }
        return false;
      });

      if (!list.length) return false;

      c.symbol = this.symbol;
      c.interval = this.interval;
      c.size = size;
      c.firstIdx = list[0].idx;
      c.lastIdx = list[list.length - 1].idx;
      c.list = list;
      c.byIdx = byIdx;
      c.tfSeconds = parseIntervalSeconds(this.interval, list);
      c.version++;
      return true;
    }

    resolvePaneCanvas() {
      const psHeight = typeof this.priceScale?.height === 'function' ? Number(this.priceScale.height()) : -1;

      // Fast check if current paneCanvas is still valid and matches main priceScale height
      if (this.paneCanvas && this.paneCanvas.isConnected) {
        const r = this.paneCanvas.getBoundingClientRect();
        if (r.width > 120 && r.height > 60 && (psHeight <= 0 || Math.abs(r.height - psHeight) <= 3)) {
          this.paneParent = this.paneCanvas.parentElement;
          return this.paneCanvas;
        }
      }

      // Tier 1: Direct internal PaneWidget inspection on active ChartWidget
      try {
        const paneWidgets = this.widget?._paneWidgets;
        if (Array.isArray(paneWidgets)) {
          const targetPaneModel = this.model?.paneForSource?.(this.mainSeries);
          for (const pw of paneWidgets) {
            const pm = pw?._state || pw?.state?.();
            const hasMain = (targetPaneModel && pm === targetPaneModel) ||
              (typeof pm?.dataSources === 'function' && pm.dataSources().includes(this.mainSeries));
            if (hasMain) {
              const rootEl = pw._mainDiv || pw.getElement?.() || pw._canvasBinding?.canvas?.parentElement;
              if (rootEl && rootEl.querySelectorAll) {
                const cands = rootEl.querySelectorAll('canvas[data-qa-id="pane-top-canvas"], canvas[data-name="pane-canvas"], canvas');
                let chosen = null;
                for (const c of cands) {
                  if (c.classList.contains('tvp-overlay-canvas')) continue;
                  const rect = c.getBoundingClientRect();
                  if (rect.width > 120 && rect.height > 60) {
                    chosen = c;
                    if (c.getAttribute('data-qa-id') === 'pane-top-canvas') break;
                  }
                }
                if (chosen && chosen.parentElement) {
                  this.paneCanvas = chosen;
                  this.paneParent = chosen.parentElement;
                  return chosen;
                }
              }
            }
          }
        }
      } catch (_) {}

      // Tier 2: DOM geometry match against mainSeries.priceScale().height()
      const scope =
        document.querySelector('.chart-container.active') ||
        document.querySelector('.chart-container') ||
        document.querySelector('.layout__area--center') ||
        document;

      const canvases = scope.querySelectorAll('canvas[data-qa-id="pane-top-canvas"], canvas[data-name="pane-canvas"]');
      let best = null;
      let bestScore = Infinity;

      for (const c of canvases) {
        if (c.classList.contains('tvp-overlay-canvas')) continue;
        const rect = c.getBoundingClientRect();
        if (rect.width <= 140 || rect.height <= 60) continue; // Excludes 66px price axis & 26px time axis
        const heightDiff = psHeight > 0 ? Math.abs(rect.height - psHeight) : 0;
        const topBonus = c.getAttribute('data-qa-id') === 'pane-top-canvas' ? -0.25 : 0;
        const score = heightDiff * 10 + rect.top * 0.001 + topBonus;
        if (score < bestScore) {
          bestScore = score;
          best = c;
        }
      }

      if (best && best.parentElement) {
        this.paneCanvas = best;
        this.paneParent = best.parentElement;
        return best;
      }
      return null;
    }

    getFirstValueArg() {
      const ms = this.mainSeries;
      const ps = this.priceScale;
      if (!ms || !ps) return 1;

      let rawFv = null;
      try {
        rawFv = typeof ms.firstValue === 'function' ? ms.firstValue() : null;
      } catch (_) {}

      let numFv = null;
      if (typeof rawFv === 'number' && Number.isFinite(rawFv)) {
        numFv = rawFv;
      } else if (rawFv && typeof rawFv === 'object' && Number.isFinite(rawFv.value)) {
        numFv = rawFv.value;
      } else if (this.barCache.list.length > 0) {
        numFv = this.barCache.list[this.barCache.list.length - 1].close || 1;
      } else {
        numFv = 1;
      }

      if (this.fvVerifiedFor !== ps) {
        const testP = numFv > 0 ? numFv : 100;
        try {
          const yNum = ps.priceToCoordinate(testP, numFv);
          const backNum = Number.isFinite(yNum) ? ps.coordinateToPrice(yNum, numFv) : NaN;
          if (Number.isFinite(backNum) && Math.abs(backNum - testP) <= Math.max(1e-3, Math.abs(testP) * 1e-3)) {
            this.fvMode = 'number';
            this.fvVerifiedFor = ps;
            return numFv;
          }
        } catch (_) {}

        if (rawFv !== null && typeof rawFv === 'object') {
          try {
            const yRaw = ps.priceToCoordinate(testP, rawFv);
            const backRaw = Number.isFinite(yRaw) ? ps.coordinateToPrice(yRaw, rawFv) : NaN;
            if (Number.isFinite(backRaw) && Math.abs(backRaw - testP) <= Math.max(1e-3, Math.abs(testP) * 1e-3)) {
              this.fvMode = 'raw';
              this.fvVerifiedFor = ps;
              return rawFv;
            }
          } catch (_) {}
        }
      }

      return (this.fvMode === 'raw' && rawFv !== null) ? rawFv : numFv;
    }

    priceToY(price) {
      const ps = this.priceScale;
      if (!ps || !Number.isFinite(price)) return null;
      try {
        const fv = this.getFirstValueArg();
        const res = ps.priceToCoordinate(price, fv);
        const y = typeof res === 'number' ? res : res?.coordinate;
        return Number.isFinite(y) ? y : null;
      } catch (_) {
        return null;
      }
    }

    yToPrice(y) {
      const ps = this.priceScale;
      if (!ps || !Number.isFinite(y)) return null;
      try {
        const fv = this.getFirstValueArg();
        const p = ps.coordinateToPrice(y, fv);
        return Number.isFinite(p) ? p : null;
      } catch (_) {
        return null;
      }
    }

    getTimeScaleMetrics() {
      const ts = this.timeScale;
      const c = this.barCache;
      if (!ts || !c.list.length || c.lastIdx === null) return null;
      try {
        const lastIdx = c.lastIdx;
        const xLast = Number(ts.indexToCoordinate(lastIdx));
        if (!Number.isFinite(xLast)) return null;

        let spacing = Number(ts.barSpacing?.());
        if (c.list.length >= 2) {
          const prevIdx = c.list[c.list.length - 2].idx;
          const xPrev = Number(ts.indexToCoordinate(prevIdx));
          const step = (xLast - xPrev) / Math.max(1, lastIdx - prevIdx);
          if (Number.isFinite(step) && Math.abs(step) > 0.05) {
            spacing = step;
          }
        }
        if (!Number.isFinite(spacing) || Math.abs(spacing) < 0.05) spacing = 6;
        return { lastIdx, xLast, spacing };
      } catch (_) {
        return null;
      }
    }

    indexToX(logicalIdx) {
      const ts = this.timeScale;
      const m = this.getTimeScaleMetrics();
      if (!ts || !m || !Number.isFinite(logicalIdx)) return null;

      if (Number.isInteger(logicalIdx) && logicalIdx >= this.barCache.firstIdx && logicalIdx <= m.lastIdx) {
        try {
          const direct = Number(ts.indexToCoordinate(logicalIdx));
          if (Number.isFinite(direct)) return direct;
        } catch (_) {}
      }

      const floorIdx = Math.floor(logicalIdx);
      const frac = logicalIdx - floorIdx;
      if (frac !== 0 && floorIdx >= this.barCache.firstIdx && floorIdx <= m.lastIdx) {
        try {
          const base = Number(ts.indexToCoordinate(floorIdx));
          if (Number.isFinite(base)) return base + frac * m.spacing;
        } catch (_) {}
      }

      return m.xLast + (logicalIdx - m.lastIdx) * m.spacing;
    }

    xToFloatIndex(x) {
      const m = this.getTimeScaleMetrics();
      if (!m || !Number.isFinite(x)) return null;
      return m.lastIdx + (x - m.xLast) / m.spacing;
    }

    indexToTimestamp(logicalIdx, subBar = false) {
      const c = this.barCache;
      if (!c.list.length || !Number.isFinite(logicalIdx)) return null;

      const first = c.list[0];
      const last = c.list[c.list.length - 1];
      const idx = subBar ? logicalIdx : Math.round(logicalIdx);

      if (idx > last.idx) {
        return last.time + (idx - last.idx) * c.tfSeconds;
      }
      if (idx < first.idx) {
        return first.time + (idx - first.idx) * c.tfSeconds;
      }

      if (!subBar) {
        const exact = c.byIdx.get(idx);
        if (exact) return exact.time;
      }

      const floorIdx = Math.floor(idx);
      const ceilIdx = Math.ceil(idx);
      const b1 = c.byIdx.get(floorIdx);
      const b2 = c.byIdx.get(ceilIdx);
      if (b1 && b2) {
        if (floorIdx === ceilIdx) return b1.time;
        const frac = idx - floorIdx;
        const gap = b2.time - b1.time;
        if (gap > 0 && gap <= c.tfSeconds * 2) {
          return b1.time + frac * gap;
        }
        return b1.time + frac * c.tfSeconds;
      }
      if (b1) return b1.time + (idx - floorIdx) * c.tfSeconds;
      return last.time + (idx - last.idx) * c.tfSeconds;
    }

    timestampToIndex(timestamp, subBar = false) {
      const c = this.barCache;
      const list = c.list;
      if (!list.length || !Number.isFinite(timestamp)) return null;

      const first = list[0];
      const last = list[list.length - 1];

      if (timestamp > last.time) {
        const offset = (timestamp - last.time) / c.tfSeconds;
        return last.idx + (subBar ? offset : Math.round(offset * 1000) / 1000);
      }
      if (timestamp < first.time) {
        const offset = (first.time - timestamp) / c.tfSeconds;
        return first.idx - (subBar ? offset : Math.round(offset * 1000) / 1000);
      }

      // Binary search largest k where list[k].time <= timestamp
      let lo = 0;
      let hi = list.length - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (list[mid].time <= timestamp) lo = mid;
        else hi = mid - 1;
      }

      const cur = list[lo];
      if (cur.time === timestamp || lo === list.length - 1) {
        return cur.idx;
      }

      const next = list[lo + 1];
      const gap = next.time - cur.time;

      if (subBar && gap > 0 && gap <= c.tfSeconds * 2) {
        return cur.idx + (timestamp - cur.time) / gap;
      }

      // Standard candle-anchored geometry: if timestamp falls inside candle [cur.time, cur.time + tfSeconds), anchor to cur.idx
      if (gap <= c.tfSeconds * 1.5) {
        return cur.idx;
      }

      // Session/weekend break: snap to whichever boundary bar is closer in time
      return (timestamp - cur.time) <= (next.time - timestamp) ? cur.idx : next.idx;
    }

    timeToX(timestamp, subBar = false) {
      const idx = this.timestampToIndex(timestamp, subBar);
      return idx === null ? null : this.indexToX(idx);
    }

    xToTime(x, subBar = false) {
      const floatIdx = this.xToFloatIndex(x);
      return floatIdx === null ? null : this.indexToTimestamp(floatIdx, subBar);
    }

    pointToScreen(pt, subBar = false) {
      if (!pt || !Number.isFinite(pt.time) || !Number.isFinite(pt.price)) return null;
      const x = this.timeToX(pt.time, subBar || !!pt.subBar);
      const y = this.priceToY(pt.price);
      if (x === null || y === null) return null;
      return { x, y };
    }

    roundPrice(price) {
      if (!Number.isFinite(price)) return price;
      if (this.tickSize > 0) {
        const snapped = Math.round(price / this.tickSize) * this.tickSize;
        return Number(snapped.toFixed(this.decimals));
      }
      return Number(price.toFixed(this.decimals));
    }

    formatPrice(price) {
      if (!Number.isFinite(price)) return '—';
      return Number(price).toFixed(this.decimals);
    }

    screenToPoint(x, y, opts = {}) {
      const {
        magnetEnabled = false,
        magnetMode = 'strong',
        ctrlKey = false,
        subBar = false
      } = opts;

      const floatIdx = this.xToFloatIndex(x);
      const rawPrice = this.yToPrice(y);
      if (floatIdx === null || rawPrice === null) return null;

      const useMagnet = !subBar && (ctrlKey ? !magnetEnabled : magnetEnabled);
      const barIdx = subBar ? floatIdx : Math.round(floatIdx);
      const time = this.indexToTimestamp(barIdx, subBar);
      if (time === null) return null;

      if (useMagnet) {
        const bar = this.barCache.byIdx.get(barIdx);
        if (bar) {
          const candidates = [bar.high, bar.low, bar.open, bar.close];
          let bestPrice = candidates[0];
          let bestDist = Infinity;
          for (const cp of candidates) {
            const cy = this.priceToY(cp);
            if (cy !== null) {
              const d = Math.abs(cy - y);
              if (d < bestDist) {
                bestDist = d;
                bestPrice = cp;
              }
            }
          }
          const effectiveMode = ctrlKey && !magnetEnabled ? 'strong' : magnetMode;
          if (effectiveMode === 'strong' || bestDist <= 26) {
            return {
              time: bar.time,
              price: this.roundPrice(bestPrice),
              snapped: true,
              subBar: false
            };
          }
        }
      }

      return {
        time,
        price: this.roundPrice(rawPrice),
        snapped: false,
        subBar: !!subBar
      };
    }

    shiftPointByDelta(pt, deltaBars, deltaPrice) {
      const subBar = !!pt.subBar;
      const curIdx = this.timestampToIndex(pt.time, subBar);
      const nextTime = curIdx !== null
        ? this.indexToTimestamp(curIdx + deltaBars, subBar)
        : pt.time + deltaBars * this.barCache.tfSeconds;
      return {
        ...pt,
        time: nextTime ?? pt.time,
        price: this.roundPrice(pt.price + deltaPrice)
      };
    }

    getViewportSignature(width, height, dpr) {
      const m = this.getTimeScaleMetrics();
      if (!m) return '';
      const lastBar = this.barCache.list[this.barCache.list.length - 1];
      const refP = lastBar ? lastBar.close : 100;
      const y1 = this.priceToY(refP);
      const y2 = this.priceToY(refP * 1.01 + 1);
      return [
        this.symbol,
        this.interval,
        width,
        height,
        dpr,
        m.lastIdx,
        m.xLast.toFixed(2),
        m.spacing.toFixed(4),
        y1 !== null ? y1.toFixed(2) : 'n',
        y2 !== null ? y2.toFixed(2) : 'n',
        this.barCache.version
      ].join('|');
    }

    computeFRVP(t1, t2, numRows = 24) {
      const list = this.barCache.list;
      if (!list.length) return null;
      const minT = Math.min(t1, t2);
      const maxT = Math.max(t1, t2);
      const rowsCount = Math.max(8, Math.min(80, Math.round(numRows || 24)));

      let loPrice = Infinity;
      let hiPrice = -Infinity;
      const slice = [];

      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        if (b.time < minT || b.time > maxT) continue;
        slice.push(b);
        if (b.low < loPrice) loPrice = b.low;
        if (b.high > hiPrice) hiPrice = b.high;
      }

      if (!slice.length || !Number.isFinite(loPrice) || !Number.isFinite(hiPrice)) return null;
      if (hiPrice <= loPrice) hiPrice = loPrice + (this.tickSize || 0.01) * rowsCount;

      const step = (hiPrice - loPrice) / rowsCount;
      const bins = Array.from({ length: rowsCount }, (_, i) => ({
        low: loPrice + i * step,
        high: loPrice + (i + 1) * step,
        mid: loPrice + (i + 0.5) * step,
        upVol: 0,
        downVol: 0,
        totalVol: 0
      }));

      for (const b of slice) {
        const vol = b.volume > 0 ? b.volume : 1;
        const isUp = b.close >= b.open;
        const barSpan = Math.max(1e-9, b.high - b.low);
        const startBin = Math.max(0, Math.min(rowsCount - 1, Math.floor((b.low - loPrice) / step)));
        const endBin = Math.max(0, Math.min(rowsCount - 1, Math.floor((b.high - loPrice) / step)));

        if (startBin === endBin) {
          if (isUp) bins[startBin].upVol += vol;
          else bins[startBin].downVol += vol;
          bins[startBin].totalVol += vol;
        } else {
          for (let k = startBin; k <= endBin; k++) {
            const overlap = Math.max(0, Math.min(b.high, bins[k].high) - Math.max(b.low, bins[k].low));
            const share = vol * (overlap / barSpan);
            if (isUp) bins[k].upVol += share;
            else bins[k].downVol += share;
            bins[k].totalVol += share;
          }
        }
      }

      let maxBinVol = 0;
      let pocIdx = 0;
      let grandTotal = 0;
      for (let i = 0; i < rowsCount; i++) {
        grandTotal += bins[i].totalVol;
        if (bins[i].totalVol > maxBinVol) {
          maxBinVol = bins[i].totalVol;
          pocIdx = i;
        }
      }

      // Standard 70% Value Area expansion around POC
      const targetVA = grandTotal * 0.70;
      let accVA = bins[pocIdx].totalVol;
      let vaLowIdx = pocIdx;
      let vaHighIdx = pocIdx;

      while (accVA < targetVA && (vaLowIdx > 0 || vaHighIdx < rowsCount - 1)) {
        const nextDown = vaLowIdx > 0 ? bins[vaLowIdx - 1].totalVol : -1;
        const nextUp = vaHighIdx < rowsCount - 1 ? bins[vaHighIdx + 1].totalVol : -1;
        if (nextUp >= nextDown) {
          vaHighIdx++;
          accVA += bins[vaHighIdx].totalVol;
        } else {
          vaLowIdx--;
          accVA += bins[vaLowIdx].totalVol;
        }
      }

      return {
        minT,
        maxT,
        loPrice,
        hiPrice,
        maxBinVol: Math.max(1e-9, maxBinVol),
        pocPrice: bins[pocIdx].mid,
        valPrice: bins[vaLowIdx].low,
        vahPrice: bins[vaHighIdx].high,
        vaLowIdx,
        vaHighIdx,
        pocIdx,
        bins
      };
    }
  }

  window.__TVP_CORE__ = {
    Storage,
    Updater,
    ChartAdapter,
    parseIntervalSeconds
  };
})();
