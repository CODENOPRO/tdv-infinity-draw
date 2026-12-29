// C:/Users/Admin/.gemini/antigravity/scratch/tv-overlay-pro/tv_qt_host.js
// Connects QT-Quan Tai Bay's exact DrawingManager, Dock, DrawingEditor, DrawingSettings, ColorPicker & TemplateMenu to TradingView Web.

(() => {
  'use strict';

  if (window.__TVP_OTA_ACTIVE__ && !window.__TVP_RUNNING_OTA__) return;
  if (window.__TVP_QT_MOUNTED__) return;
  window.__TVP_QT_MOUNTED__ = true;

  const { Storage, Updater, ChartAdapter } = window.__TVP_CORE__;
  const { qtHtml, qtBody, toastContainer, showToast } = window.__QT_ROOT_HOST__;

  // Show post-auto-update confirmation toast right after automatic reload
  try {
    const updatedTo = sessionStorage.getItem('tvp_post_update_ver');
    if (updatedTo) {
      sessionStorage.removeItem('tvp_post_update_ver');
      setTimeout(() => {
        showToast(`Đã tự động cập nhật thành công lên v${updatedTo}!`, 'success');
      }, 650);
    }
  } catch (_) {}

  // Connect Workspace writes to unlimited chrome.storage.local
  const writeTimers = new Map();
  Workspace._bindSink((fullKey, value) => {
    if (writeTimers.has(fullKey)) clearTimeout(writeTimers.get(fullKey));
    writeTimers.set(fullKey, setTimeout(() => {
      writeTimers.delete(fullKey);
      Storage.set(fullKey, value);
    }, 80));
  });

  function tvIntervalToQtTimeframe(rawInterval) {
    const s = String(rawInterval || '').trim();
    if (!s) return '1m';
    if (/^\d+$/.test(s)) {
      const mins = Number(s);
      if (mins >= 60 && mins % 60 === 0 && mins <= 1440) return (mins / 60) + 'h';
      return mins + 'm';
    }
    const u = s.toUpperCase();
    if (u === 'D' || u === '1D') return 'D';
    if (u === 'W' || u === '1W') return 'W';
    if (u === 'M' || u === '1M') return '1M';
    const mSec = /^(\d+)S$/i.exec(s);
    if (mSec) return mSec[1] + 's';
    const mMonth = /^(\d+)M$/.exec(s);
    if (mMonth) return mMonth[1] + 'M';
    return s;
  }

  function cssColorToHex(raw) {
    const s = String(raw || '').trim();
    if (!s || s === 'transparent') return null;
    if (/^#[0-9a-f]{6}$/i.test(s)) return s.toLowerCase();
    if (/^#[0-9a-f]{8}$/i.test(s)) {
      const a = parseInt(s.slice(7, 9), 16) / 255;
      return a > 0.35 ? s.slice(0, 7).toLowerCase() : null;
    }
    if (/^#[0-9a-f]{3}$/i.test(s)) {
      return ('#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3]).toLowerCase();
    }
    const m = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+))?/.exec(s);
    if (m) {
      if (m[4] !== undefined && Number(m[4]) <= 0.35) return null;
      const toHex = (n) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, '0');
      return `#${toHex(m[1])}${toHex(m[2])}${toHex(m[3])}`;
    }
    return null;
  }

  function isHexDark(hexColor) {
    const m = /^#([0-9a-f]{6})$/i.exec(String(hexColor || '').trim());
    if (!m) return true;
    const lum = (
      0.2126 * parseInt(m[1].slice(0, 2), 16) +
      0.7152 * parseInt(m[1].slice(2, 4), 16) +
      0.0722 * parseInt(m[1].slice(4, 6), 16)
    ) / 255;
    return lum < 0.45;
  }

  function detectTradingViewDark() {
    const html = document.documentElement;
    if (html.classList.contains('theme-light')) return false;
    if (html.classList.contains('theme-dark')) return true;
    const hex = cssColorToHex(getComputedStyle(document.body || html).backgroundColor || '');
    return hex ? isHexDark(hex) : true;
  }

  // Read TradingView's ACTUAL chart pane canvas background color (handles Dark UI + Custom Cream/Light Chart Background!)
  function getActualChartBgHex(adapter) {
    const model = adapter?.model;
    if (model) {
      const candidates = [
        () => model.backgroundTopColor?.()?.value?.(),
        () => model.backgroundColor?.()?.value?.(),
        () => model.properties?.()?.childs?.()?.paneProperties?.childs?.()?.background?.value?.(),
        () => model.properties?.()?.paneProperties?.background?.value?.()
      ];
      for (const fn of candidates) {
        try {
          const hex = cssColorToHex(fn());
          if (hex) return hex;
        } catch (_) {}
      }
    }
    let el = adapter?.paneParent;
    let depth = 0;
    while (el && el !== document.body && el !== document.documentElement && depth++ < 8) {
      try {
        const hex = cssColorToHex(getComputedStyle(el).backgroundColor);
        if (hex) return hex;
      } catch (_) {}
      el = el.parentElement;
    }
    return detectTradingViewDark() ? '#131722' : '#ffffff';
  }

  // Apply exact QT-Quan Tai Bay dock/panel theme variables onto <qt-html>
  const THEME_KEY = 'terminal_dock_theme_v1';
  const DOCK_SCALE_KEY = 'terminal_dock_scale_v1';
  const DOCK_BOTTOM_KEY = 'terminal_dock_bottom_v1';
  const DEFAULT_DOCK_SCALE = 78; // 78% compact default so dock fits cleanly without crowding
  const DEFAULT_DOCK_BOTTOM = 3; // 3px sits inside TradingView's bottom footer strip below the Time Axis

  function clampDockScale(v) {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? Math.max(45, Math.min(125, Math.round(n))) : DEFAULT_DOCK_SCALE;
  }

  function clampDockBottom(v) {
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? Math.max(0, Math.min(160, Math.round(n))) : DEFAULT_DOCK_BOTTOM;
  }

  function applyDockLayout(scalePct, bottomPx, persist = false) {
    const s = clampDockScale(scalePct);
    const b = clampDockBottom(bottomPx);
    qtHtml.style.setProperty('--toolbar-scale', (s / 100).toFixed(2));
    qtHtml.style.setProperty('--dock-bottom', `${b}px`);
    if (persist) {
      Workspace.write(DOCK_SCALE_KEY, s);
      Workspace.write(DOCK_BOTTOM_KEY, b);
    }
    return { scale: s, bottom: b };
  }

  function applyQtTheme(themeId, persist = false) {
    const themes = window.TerminalThemes || [];
    const fallbackId = detectTradingViewDark() ? 'dark' : 'light';
    const preset = themes.find(t => t.id === themeId) || themes.find(t => t.id === fallbackId) || themes[0];
    if (!preset) return;
    if (persist) Workspace.write(THEME_KEY, preset.id);
    qtHtml.dataset.dockTheme = preset.mode;
    qtHtml.dataset.uiTheme = preset.id;
    qtHtml.style.setProperty('--dock-color-scheme', preset.mode);
    for (const [k, v] of Object.entries(preset.colors || {})) {
      qtHtml.style.setProperty('--' + k, v);
    }
  }

  const savedTheme = Workspace.read(THEME_KEY, null);
  applyQtTheme(savedTheme || (detectTradingViewDark() ? 'dark' : 'light'), false);
  applyDockLayout(
    Workspace.read(DOCK_SCALE_KEY, DEFAULT_DOCK_SCALE),
    Workspace.read(DOCK_BOTTOM_KEY, DEFAULT_DOCK_BOTTOM),
    false
  );

  // Sync shield CSS attribute on <html> when toggled
  function syncAdShieldHtmlAttr() {
    const st = window.__TVP_AD_SHIELD__?.getStatus?.();
    if (st) {
      if (st.adShieldEnabled) document.documentElement.removeAttribute('data-tvp-shield');
      else document.documentElement.setAttribute('data-tvp-shield', 'off');
    }
  }
  syncAdShieldHtmlAttr();
  window.__TVP_AD_SHIELD__?.subscribe?.(syncAdShieldHtmlAttr);

  // -------------------------------------------------------------------------
  // ChartEngine Shim implementing 100% of QT-Quan Tai Bay's ChartEngine API
  // -------------------------------------------------------------------------
  class TVChartEngineShim {
    constructor(adapter) {
      this.id = 'tv';
      this.adapter = adapter;
      this.symbol = '';
      this.currentTimeframe = '1m';
      this.chartType = 'candles';
      this.drawings = [];
      this.indicatorDrawings = [];
      this.drawingPreview = null;
      this.drawingsLocked = false;
      this.drawingsHidden = false;
      this.container = null;
      this._cachedRect = null;
      this._drawMetrics = null;
      this._drawingFrameActive = false;
      this._drawFrame = null;
      this._dirty = true;
      this._scrollOpt = true;
      this._crosshairSubs = new Set();

      this.overlayCanvas = document.createElement('canvas');
      this.overlayCanvas.className = 'tvp-overlay-canvas';
      this.overlayCanvas.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;z-index:3;user-select:none;';
      this.ctx = this.overlayCanvas.getContext('2d');

      const self = this;
      this.series = {
        priceToCoordinate(price) {
          return self.adapter.priceToY(price);
        },
        coordinateToPrice(y) {
          return self.adapter.yToPrice(y);
        }
      };

      const timeScaleApi = {
        logicalToCoordinate(logical) {
          const list = self.adapter.barCache.list;
          if (!list.length || !Number.isFinite(logical)) return null;
          const firstTv = list[0].idx;
          const lastTv = list[list.length - 1].idx;
          const lastZero = list.length - 1;
          let tvIdx;
          if (logical < 0) {
            tvIdx = firstTv + logical;
          } else if (logical > lastZero) {
            tvIdx = lastTv + (logical - lastZero);
          } else {
            const i0 = Math.floor(logical);
            const frac = logical - i0;
            const b0 = list[i0];
            const b1 = list[Math.min(lastZero, i0 + 1)];
            tvIdx = b0 ? (b0.idx + frac * ((b1 ? b1.idx - b0.idx : 1) || 1)) : (firstTv + logical);
          }
          return self.adapter.indexToX(tvIdx);
        },
        coordinateToLogical(x) {
          const list = self.adapter.barCache.list;
          if (!list.length || !Number.isFinite(x)) return null;
          const tvFloat = self.adapter.xToFloatIndex(x);
          if (tvFloat === null || !Number.isFinite(tvFloat)) return null;
          const firstTv = list[0].idx;
          const lastZero = list.length - 1;
          const lastTv = list[lastZero].idx;
          if (tvFloat <= firstTv) return tvFloat - firstTv;
          if (tvFloat >= lastTv) return lastZero + (tvFloat - lastTv);

          // Exact binary search on list[k].idx — immune to sparse/gapped TimeScale indices from multi-symbol or projection indicators!
          let lo = 0, hi = lastZero;
          while (lo < hi) {
            const mid = (lo + hi + 1) >> 1;
            if (list[mid].idx <= tvFloat) lo = mid;
            else hi = mid - 1;
          }
          if (lo >= lastZero) return lastZero;
          const idx0 = list[lo].idx;
          const idx1 = list[lo + 1].idx;
          const span = idx1 - idx0;
          return span > 0 ? lo + (tvFloat - idx0) / span : lo;
        },
        timeToCoordinate(time) {
          return self.adapter.timeToX(time);
        },
        getVisibleLogicalRange() {
          const w = self.plotRight || 854;
          const from = this.coordinateToLogical(0);
          const to = this.coordinateToLogical(w);
          if (from === null || to === null) return null;
          return { from, to };
        },
        options() {
          return { barSpacing: self.adapter.getTimeScaleMetrics()?.spacing || 8 };
        }
      };

      const rightPriceScaleApi = {
        // Truthy near-zero so `(priceScale('right').width() || 65)` in drawing_tools.js evaluates to ~0
        // because paneParent on TradingView Web already excludes the 66px price axis column!
        width() {
          return 0.0001;
        }
      };

      this.chart = {
        timeScale() {
          return timeScaleApi;
        },
        priceScale() {
          return rightPriceScaleApi;
        },
        options() {
          return { handleScroll: { pressedMouseMove: self._scrollOpt } };
        },
        applyOptions(opts) {
          if (opts?.handleScroll && typeof opts.handleScroll.pressedMouseMove === 'boolean') {
            self._scrollOpt = opts.handleScroll.pressedMouseMove;
          }
        },
        clearCrosshairPosition() {},
        setCrosshairPosition() {},
        subscribeCrosshairMove(fn) {
          if (typeof fn === 'function') self._crosshairSubs.add(fn);
        }
      };
    }

    get bars() {
      return this.adapter.barCache.list;
    }

    get tfSeconds() {
      return this.adapter.barCache.tfSeconds || 60;
    }

    get metadata() {
      const tick = this.adapter.tickSize || 0.01;
      return {
        tickSize: tick,
        minmov: Math.round(tick * (10 ** this.adapter.decimals)) || 1,
        pricescale: 10 ** (this.adapter.decimals || 2)
      };
    }

    get config() {
      return { bg: getActualChartBgHex(this.adapter) };
    }

    get appearance() {
      return { bg: getActualChartBgHex(this.adapter) };
    }

    get plotRight() {
      return this._cssW || this.container?.clientWidth || 854;
    }

    get plotBottom() {
      return this._cssH || this.container?.clientHeight || 742;
    }

    get plotHeight() {
      return this.plotBottom + 26;
    }

    coordinateToPrice(y) {
      if (y < 0 || y > this.plotBottom) return null;
      return this.series.coordinateToPrice(y);
    }

    coordinateToTime(x) {
      return DrawingModel.timeAt(this, this.chart.timeScale().coordinateToLogical(x));
    }

    priceToCoordinate(price) {
      return this.series.priceToCoordinate(price);
    }

    timeToCoordinate(time) {
      return this.chart.timeScale().timeToCoordinate(time);
    }

    // TradingView-grade 2D multi-bar OHLC magnet (exact sparse-index lookup, full wick/body candle touch, zero mid-air ghosts)
    snapToBar(time, price, mode = 'weak', pixel = null) {
      if (!this.bars?.length) {
        this.adapter.refreshBinding();
      }
      const bars = this.bars;
      if (!bars?.length || !Number.isFinite(price)) return { time, price, snapped: false };
      const ts = this.chart?.timeScale?.();
      const y = (pixel && Number.isFinite(pixel.y)) ? pixel.y : this.series.priceToCoordinate(price);
      const x = (pixel && Number.isFinite(pixel.x))
        ? pixel.x
        : (Number.isFinite(time) ? ts?.logicalToCoordinate?.(DrawingModel.logicalIndex(this, time)) : null);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return { time, price, snapped: false };

      const plotW = this.plotRight || 854;
      const plotH = this.plotBottom || 742;
      const barSpacing = Math.max(0.5, Number(ts?.options?.()?.barSpacing) || 8);
      const rawLogical = ts?.coordinateToLogical?.(x);
      const lastIdx = bars.length - 1;
      const firstX = this.adapter.indexToX(bars[0].idx);
      const lastX = this.adapter.indexToX(bars[lastIdx].idx);

      // 52px radius gives strong, unmistakable TradingView magnetic pull near candle wicks/OHLC + full body touch, while releasing cleanly in empty space
      const WEAK_RADIUS = pixel ? 52 : 20;
      const STRONG_MAX_DX = Math.max(36, barSpacing * 1.75);
      const maxEdgePx = mode === 'weak' ? WEAK_RADIUS : STRONG_MAX_DX;

      // Never snap across empty future whitespace (e.g. Quarter Sequence projection boxes) or unloaded left history
      if (Number.isFinite(lastX) && x > lastX + maxEdgePx) {
        return { time, price, snapped: false };
      }
      if (Number.isFinite(firstX) && x < firstX - maxEdgePx) {
        return { time, price, snapped: false };
      }

      let centerIdx;
      if (Number.isFinite(rawLogical)) {
        centerIdx = Math.max(0, Math.min(lastIdx, Math.round(rawLogical)));
      } else if (Number.isFinite(time)) {
        let lo = 0, hi = lastIdx;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (bars[mid].time < time) lo = mid + 1;
          else hi = mid;
        }
        centerIdx = lo;
      } else {
        return { time, price, snapped: false };
      }

      const maxHorizPx = mode === 'weak' ? WEAK_RADIUS : STRONG_MAX_DX;
      const touchHalfW = Math.max(14, barSpacing * 0.85);
      const searchSpan = Math.min(80, Math.ceil(maxHorizPx / barSpacing) + 3);
      const startIdx = Math.max(0, centerIdx - searchSpan);
      const endIdx = Math.min(lastIdx, centerIdx + searchSpan);

      let bestBar = null;
      let bestPrice = price;
      let bestScore = Infinity;
      let bestX = null;
      let bestY = null;

      for (let i = startIdx; i <= endIdx; i++) {
        const b = bars[i];
        if (!b || !Number.isFinite(b.time) || !Number.isFinite(b.high) || !Number.isFinite(b.low)) continue;
        const bx = this.adapter.indexToX(b.idx);
        if (!Number.isFinite(bx)) continue;
        // Candidate candle must be on-screen and within horizontal snap reach (prevents snapping across empty session/data gaps!)
        if (bx < -WEAK_RADIUS || bx > plotW + WEAK_RADIUS) continue;
        const dx = Math.abs(bx - x);
        if (dx > maxHorizPx) continue;
        if (mode !== 'weak' && i !== centerIdx && dx > Math.max(10, barSpacing * 0.65)) continue;

        const yHi = this.series.priceToCoordinate(b.high);
        const yLo = this.series.priceToCoordinate(b.low);
        const minBarY = (Number.isFinite(yHi) && Number.isFinite(yLo)) ? Math.min(yHi, yLo) : null;
        const maxBarY = (Number.isFinite(yHi) && Number.isFinite(yLo)) ? Math.max(yHi, yLo) : null;
        // Direct candle touch: cursor is horizontally on this candle and vertically within its [High..Low] +/- WEAK_RADIUS
        // Eliminates dead zones along 200-500px tall impulse wicks/bodies while still releasing cleanly in empty space!
        const touchingCandle = minBarY !== null && dx <= touchHalfW && y >= minBarY - WEAK_RADIUS && y <= maxBarY + WEAK_RADIUS;

        const ohlc = [b.high, b.low, b.open, b.close];
        for (let k = 0; k < 4; k++) {
          const cand = ohlc[k];
          if (!Number.isFinite(cand)) continue;
          const cy = k === 0 ? yHi : (k === 1 ? yLo : this.series.priceToCoordinate(cand));
          if (!Number.isFinite(cy)) continue;
          if (mode === 'weak' && !touchingCandle && (cy < -WEAK_RADIUS || cy > plotH + WEAK_RADIUS)) continue;
          const dy = Math.abs(cy - y);
          if (mode === 'weak') {
            const dist2d = Math.hypot(dx, dy);
            if (dist2d <= WEAK_RADIUS || touchingCandle) {
              // Strongly prefer points directly within WEAK_RADIUS; if touching middle of a giant candle, snap to nearest OHLC of that candle
              const score = (dist2d <= WEAK_RADIUS ? dist2d : WEAK_RADIUS + dy * 0.85) + dx * 0.12;
              if (score < bestScore) {
                bestScore = score;
                bestBar = b;
                bestPrice = cand;
                bestX = bx;
                bestY = cy;
              }
            }
          } else {
            const score = dy + dx * 0.35;
            if (score < bestScore) {
              bestScore = score;
              bestBar = b;
              bestPrice = cand;
              bestX = bx;
              bestY = cy;
            }
          }
        }
      }

      if (!bestBar || !Number.isFinite(bestX) || !Number.isFinite(bestY)) {
        return { time, price, snapped: false };
      }
      return { time: bestBar.time, price: bestPrice, snapped: true, x: bestX, y: bestY };
    }

    snapToOHLC(time, price) {
      return this.snapToBar(time, price, 'strong').price;
    }

    renderDrawings() {
      this._dirty = true;
      this.paintNow();
    }

    paintNow() {
      const cssW = this._cssW;
      const cssH = this._cssH;
      if (!cssW || !cssH || !this.ctx) return;

      const dpr = window.devicePixelRatio || 1;
      const ctx = this.ctx;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);
      ctx.beginPath();
      ctx.rect(0, 0, cssW, cssH);
      ctx.clip();

      this._drawMetrics = { axisW: 0, width: cssW, plotBottom: cssH };
      this._drawingFrameActive = true;
      this._drawFrame = {
        x: new Map(),
        y: new Map(),
        logicals: new Map(),
        normalized: new WeakMap(),
        visTimeBounds: undefined
      };

      try {
        if (!this.drawingsHidden && this.bars && this.bars.length > 0) {
          if (Array.isArray(this.drawings) && this.drawings.length) {
            const preview = this.drawingPreview;
            for (let i = 0; i < this.drawings.length; i++) {
              const raw = this.drawings[i];
              const item = (preview && raw.id && preview.id === raw.id) ? preview : raw;
              DrawingModel.draw(ctx, this, item, 'all');
            }
          }
          if (this._hoverGhost) {
            ctx.save();
            ctx.globalAlpha = 0.55;
            DrawingModel.draw(ctx, this, this._hoverGhost, 'all');
            ctx.restore();
          }
          if (this._magnetSnap && Number.isFinite(this._magnetSnap.time) && Number.isFinite(this._magnetSnap.price)) {
            const ms = this._magnetSnap;
            // Dynamically re-project (time, price) -> (x, y) on every frame so zoom/pan NEVER leaves a frozen anchor in mid-air!
            const livePt = DrawingModel.point(this, { time: ms.time, price: ms.price });
            if (
              livePt &&
              Number.isFinite(livePt.x) &&
              Number.isFinite(livePt.y) &&
              livePt.x >= -4 &&
              livePt.x <= cssW + 4 &&
              livePt.y >= -4 &&
              livePt.y <= cssH + 4
            ) {
              const dark = isHexDark(getActualChartBgHex(this.adapter));
              const hairW = Math.max(1, Math.floor(dpr)) / dpr;
              const sx = (Math.floor(livePt.x * dpr + 1e-5) + 0.5) / dpr;
              const sy = (Math.floor(livePt.y * dpr + 1e-5) + 0.5) / dpr;

              ctx.save();
              // Crisp 1-physical-pixel snapped magnet crosshair guides
              ctx.lineWidth = hairW;
              ctx.strokeStyle = dark ? 'rgba(82, 140, 255, 0.48)' : 'rgba(41, 98, 255, 0.44)';
              ctx.setLineDash([4, 4]);
              ctx.beginPath();
              ctx.moveTo(0, sy);
              ctx.lineTo(cssW, sy);
              ctx.moveTo(sx, 0);
              ctx.lineTo(sx, cssH);
              ctx.stroke();

              // Subtle pull tether when cursor is offset from snapped OHLC point
              if (Number.isFinite(ms.rawX) && Number.isFinite(ms.rawY) && Math.hypot(sx - ms.rawX, sy - ms.rawY) > 5) {
                ctx.strokeStyle = dark ? 'rgba(82, 140, 255, 0.35)' : 'rgba(41, 98, 255, 0.32)';
                ctx.setLineDash([2, 2]);
                ctx.beginPath();
                ctx.moveTo(ms.rawX, ms.rawY);
                ctx.lineTo(sx, sy);
                ctx.stroke();
              }

              // TradingView-style magnet anchor ring locked on the exact OHLC wick/body point
              ctx.setLineDash([]);
              ctx.beginPath();
              ctx.arc(sx, sy, 5, 0, Math.PI * 2);
              ctx.strokeStyle = dark ? 'rgba(19, 23, 34, 0.9)' : 'rgba(255, 255, 255, 0.95)';
              ctx.lineWidth = 2.4 / dpr * Math.max(1, Math.round(dpr));
              ctx.stroke();

              ctx.beginPath();
              ctx.arc(sx, sy, 4.5, 0, Math.PI * 2);
              ctx.strokeStyle = '#2962ff';
              ctx.lineWidth = Math.max(1, Math.round(1.5 * dpr)) / dpr;
              ctx.stroke();

              ctx.beginPath();
              ctx.arc(sx, sy, 1.6, 0, Math.PI * 2);
              ctx.fillStyle = '#2962ff';
              ctx.fill();
              ctx.restore();
            }
          }
          window.drawingMgr?.editor?.renderHandles(this, ctx);
        }
      } finally {
        this._drawingFrameActive = false;
        this._drawFrame = null;
        this._drawMetrics = null;
        ctx.restore();
      }
      this._dirty = false;
    }
  }

  // -------------------------------------------------------------------------
  // Build QT-Quan Tai Bay Bottom Magnifying Dock & Drawing Context Menu
  // -------------------------------------------------------------------------
  const adapter = new ChartAdapter();
  const chartShim = new TVChartEngineShim(adapter);
  window.charts = [chartShim];
  window.currentActiveChart = chartShim;

  function buildQtDock(drawing) {
    const edge = document.createElement('div');
    edge.className = 'edge-drawing-dock';

    const pinKey = 'terminal_dock_pinned_left-sidebar';
    const pin = document.createElement('button');
    pin.type = 'button';
    pin.className = 'dock-pin';
    pin.setAttribute('aria-label', ui('Keep drawing tools open'));
    pin.setAttribute('aria-controls', 'left-sidebar');
    pin.setAttribute('aria-pressed', String(Workspace.read(pinKey, true) !== false));
    pin.addEventListener('click', () => {
      const pinned = pin.getAttribute('aria-pressed') === 'true';
      pin.setAttribute('aria-pressed', String(!pinned));
      Workspace.write(pinKey, !pinned);
    });
    pin.addEventListener('pointerenter', (ev) => {
      if (ev.pointerType !== 'touch') edge.setAttribute('data-dock-hover', '');
    });
    edge.addEventListener('pointerleave', () => edge.removeAttribute('data-dock-hover'));
    edge.addEventListener('pointercancel', () => edge.removeAttribute('data-dock-hover'));

    const rail = document.createElement('aside');
    rail.id = 'left-sidebar';
    rail.setAttribute('role', 'toolbar');
    rail.setAttribute('aria-label', ui('Drawing toolbar'));

    const toolSpecs = [
      ['crosshair', 'crosshair', 'Crosshair (+)'],
      ['line', 'trend', 'Trend Line (Alt + T)'],
      ['ray', 'ray', 'Ray'],
      ['hray', 'hray', 'Horizontal Ray (Alt + J)'],
      ['hline', 'horizontal', 'Horizontal Line (Alt + H)'],
      ['vline', 'vertical', 'Vertical Line'],
      ['curve', 'curve', 'Curve'],
      ['box', 'rectangle', 'Rectangle (Alt + B)'],
      'sep',
      ['text', 'text', 'Text (Alt + N)'],
      ['fib', 'fib', 'Fib Retracement (Alt + F)'],
      ['position', 'forecast', 'Long Position (Alt + P)'],
      ['short_position', 'forecast_short', 'Short Position'],
      ['volume_profile', 'volume_profile', 'Volume Profile (Alt + V)'],
      ['brush', 'brush', 'Brush'],
      ['measure', 'ruler', 'Measure (Shift + Click)'],
      'sep',
      ['magnet', 'magnet', 'Magnet (Right-click: Weak / Strong)'],
      ['lock', 'lock', 'Lock all drawings'],
      ['eye', 'eye', 'Hide all drawings'],
      ['trash', 'trash', 'Remove drawings']
    ];

    for (const entry of toolSpecs) {
      if (entry === 'sep') {
        const div = document.createElement('div');
        div.className = 'tool-separator';
        rail.appendChild(div);
        continue;
      }
      const [toolId, iconName, label] = entry;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tool-btn' + (toolId === 'crosshair' ? ' active' : '');
      btn.dataset.tool = toolId;
      btn.setAttribute('aria-label', ui(label));
      btn.innerHTML = window.TerminalIcons.svg(iconName);
      btn.addEventListener('click', () => {
        const next = (toolId === drawing.activeTool && !['crosshair', 'magnet', 'lock', 'eye', 'trash'].includes(toolId))
          ? 'crosshair'
          : toolId;
        drawing.setTool(next);
      });

      if (toolId === 'magnet') {
        const group = document.createElement('div');
        group.className = 'magnet-tool-group';
        group.appendChild(btn);
        rail.appendChild(group);

        const menu = document.createElement('div');
        menu.className = 'magnet-menu';
        menu.hidden = true;
        menu.setAttribute('role', 'menu');
        const closeMenu = () => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
        const showMenu = () => {
          menu.hidden = !menu.hidden;
          btn.setAttribute('aria-expanded', String(!menu.hidden));
          if (!menu.hidden) {
            const r = group.getBoundingClientRect();
            menu.style.left = Math.max(8, Math.min(window.innerWidth - (menu.offsetWidth || 150) - 8, r.left)) + 'px';
            menu.style.top = Math.max(8, r.top - (menu.offsetHeight || 110) - 10) + 'px';
          }
        };
        btn.setAttribute('aria-haspopup', 'menu');
        btn.setAttribute('aria-expanded', 'false');
        btn.oncontextmenu = (e) => { e.preventDefault(); e.stopPropagation(); showMenu(); };
        for (const [mode, mLabel] of [['weak', 'Weak magnet'], ['strong', 'Strong magnet'], ['off', 'Off']]) {
          const opt = document.createElement('button');
          opt.type = 'button';
          opt.textContent = ui(mLabel);
          opt.setAttribute('role', 'menuitem');
          opt.onclick = () => {
            drawing.setMagnet(mode !== 'off', mode === 'off' ? drawing.magnetMode : mode);
            closeMenu();
          };
          menu.appendChild(opt);
        }
        qtBody.appendChild(menu);
        document.addEventListener('pointerdown', (e) => {
          if (!menu.hidden && !group.contains(e.target) && !menu.contains(e.target)) closeMenu();
        }, true);
      } else {
        rail.appendChild(btn);
      }
    }

    // Extra QT Hub Button (Ad-Shield, Anti-Idle, Light/Dark Dock Theme, Backup Export/Import, GitHub Update)
    const sepExtra = document.createElement('div');
    sepExtra.className = 'tool-separator';
    rail.appendChild(sepExtra);

    const hubBtn = document.createElement('button');
    hubBtn.type = 'button';
    hubBtn.className = 'tool-btn qt-hub-btn';
    hubBtn.setAttribute('aria-label', 'Overlay Settings · Update · Ad Shield · Backup');
    hubBtn.innerHTML = window.TerminalIcons.svg('settings') + '<span class="qt-update-dot" hidden aria-hidden="true"></span>';
    rail.appendChild(hubBtn);
    const updateDotEl = hubBtn.querySelector('.qt-update-dot');

    let latestUpdateState = {
      configured: true,
      localVersion: window.__TVP_OTA_VERSION__ || '2.0.5',
      remoteVersion: null,
      hasUpdate: false,
      canSilentOta: false,
      dismissedVersion: '',
      owner: 'CODENOPRO',
      repo: 'tdv-infinity-draw',
      branch: 'main',
      repoUrl: 'https://github.com/CODENOPRO/tdv-infinity-draw',
      zipUrl: 'https://github.com/CODENOPRO/tdv-infinity-draw/archive/refs/heads/main.zip',
      changelog: [],
      error: null
    };
    let notifiedVersionThisSession = '';
    let updateInProgress = false;

    // Persist FileSystemDirectoryHandle in IndexedDB so folder permission is remembered permanently after first click
    const FS_DB_NAME = 'tvp_ext_updater_db_v1';
    const FS_STORE = 'handles';
    const FS_KEY = 'ext_dir_handle';

    function openUpdaterIdb() {
      return new Promise((resolve, reject) => {
        if (typeof indexedDB === 'undefined') return reject(new Error('IndexedDB unavailable'));
        const req = indexedDB.open(FS_DB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(FS_STORE)) db.createObjectStore(FS_STORE);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }

    async function loadSavedDirHandle() {
      try {
        const db = await openUpdaterIdb();
        return await new Promise((resolve) => {
          const tx = db.transaction(FS_STORE, 'readonly');
          const req = tx.objectStore(FS_STORE).get(FS_KEY);
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => resolve(null);
        });
      } catch (_) {
        return null;
      }
    }

    async function saveDirHandle(handle) {
      try {
        const db = await openUpdaterIdb();
        await new Promise((resolve) => {
          const tx = db.transaction(FS_STORE, 'readwrite');
          tx.objectStore(FS_STORE).put(handle, FS_KEY);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        });
      } catch (_) {}
    }

    async function verifyQtManifestDir(dirHandle) {
      try {
        const fh = await dirHandle.getFileHandle('manifest.json', { create: false });
        const file = await fh.getFile();
        const parsed = JSON.parse(await file.text());
        if (parsed && parsed.manifest_version === 3) return dirHandle;
      } catch (_) {}
      // Check one nested subfolder level in case user selected outer extracted ZIP wrapper folder
      try {
        for await (const [, entry] of dirHandle.entries()) {
          if (entry.kind === 'directory') {
            try {
              const fh = await entry.getFileHandle('manifest.json', { create: false });
              const parsed = JSON.parse(await (await fh.getFile()).text());
              if (parsed && parsed.manifest_version === 3) return entry;
            } catch (_) {}
          }
        }
      } catch (_) {}
      return null;
    }

    function base64ToUint8Array(b64) {
      const bin = atob(b64);
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }

    async function writeFileToDirHandle(rootDir, relPath, bytes) {
      const parts = String(relPath).split('/').filter(Boolean);
      let curDir = rootDir;
      for (let i = 0; i < parts.length - 1; i++) {
        curDir = await curDir.getDirectoryHandle(parts[i], { create: true });
      }
      const fh = await curDir.getFileHandle(parts[parts.length - 1], { create: true });
      const writable = await fh.createWritable();
      await writable.write(bytes);
      await writable.close();
    }

    async function performOneClickUpdate(statusBtn = null) {
      if (updateInProgress) return;
      updateInProgress = true;
      const origLabel = statusBtn ? statusBtn.textContent : '';
      const setStatus = (txt) => {
        if (statusBtn) {
          statusBtn.disabled = true;
          statusBtn.textContent = txt;
        }
      };

      try {
        // Path A: Zero-prompt instant Cloud OTA when chrome.userScripts is unlocked
        if (latestUpdateState.canSilentOta && Updater?.applyOta) {
          setStatus('Đang tự cập nhật…');
          showToast('Đang tải và áp dụng bản cập nhật mới…', 'info');
          const res = await Updater.applyOta();
          try { sessionStorage.setItem('tvp_post_update_ver', res.version); } catch (_) {}
          window.location.reload();
          return;
        }

        // Path B: Direct In-Browser Folder Write + Automatic Extension Reload (zero update.bat, zero edge://extensions!)
        if (typeof window.showDirectoryPicker === 'function' && Updater?.fetchReleaseBundle) {
          let targetDir = null;
          const saved = await loadSavedDirHandle();
          if (saved) {
            try {
              let perm = await saved.queryPermission({ mode: 'readwrite' });
              if (perm !== 'granted') perm = await saved.requestPermission({ mode: 'readwrite' });
              if (perm === 'granted') {
                targetDir = await verifyQtManifestDir(saved);
              }
            } catch (_) {}
          }

          if (!targetDir) {
            showToast('Chọn thư mục QT Overlay (chỉ cần chọn 1 lần đầu duy nhất)…', 'info');
            const picked = await window.showDirectoryPicker({ id: 'qt_overlay_ext_dir', mode: 'readwrite' });
            targetDir = await verifyQtManifestDir(picked);
            if (!targetDir) {
              throw new Error('Thư mục vừa chọn không chứa manifest.json của QT Overlay! Hãy chọn đúng thư mục cài extension.');
            }
            await saveDirHandle(targetDir);
          }

          setStatus('Đang tải code mới…');
          const bundle = await Updater.fetchReleaseBundle();
          if (!bundle?.files?.length) throw new Error('Không nhận được danh sách file cập nhật từ GitHub.');

          setStatus('Đang ghi bản mới…');
          const nonManifest = bundle.files.filter(f => f.path !== 'manifest.json');
          const manifestEntry = bundle.files.find(f => f.path === 'manifest.json');
          for (const item of nonManifest) {
            await writeFileToDirHandle(targetDir, item.path, base64ToUint8Array(item.b64));
          }
          if (manifestEntry) {
            await writeFileToDirHandle(targetDir, 'manifest.json', base64ToUint8Array(manifestEntry.b64));
          }

          setStatus('Đang khởi động lại…');
          try { sessionStorage.setItem('tvp_post_update_ver', bundle.version); } catch (_) {}
          setTimeout(() => { window.location.reload(); }, 750);
          await Updater.reloadExtension().catch(() => {});
          return;
        }

        // Fallback if browser lacks showDirectoryPicker
        if (latestUpdateState.zipUrl) window.open(latestUpdateState.zipUrl, '_blank', 'noopener');
      } catch (err) {
        if (err && (err.name === 'AbortError' || /aborted|user gesture/i.test(String(err.message || '')))) {
          // User cancelled picker
        } else {
          showToast(String(err?.message || 'Cập nhật tự động không thành công.'), 'alert');
        }
      } finally {
        updateInProgress = false;
        if (statusBtn) {
          statusBtn.disabled = false;
          statusBtn.textContent = origLabel;
        }
      }
    }

    // Build QT-native Update Dialog (#qt-update-modal) — 1-click automatic update on screen
    const updateModal = document.createElement('div');
    updateModal.id = 'qt-update-modal';
    updateModal.className = 'modal drawing-settings';
    updateModal.setAttribute('role', 'dialog');
    updateModal.setAttribute('aria-modal', 'true');
    updateModal.innerHTML = `
      <div class="modal-content drawing-dialog qt-update-dialog">
        <div class="modal-header">
          <div class="drawing-title-wrap"><span>QT Overlay · Cập nhật tự động</span></div>
          <button type="button" class="modal-close" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
        </div>
        <div class="modal-body qt-update-body">
          <div class="qt-upd-status-card" id="qt-upd-status-card"></div>
          <div class="qt-upd-changelog-wrap" id="qt-upd-changelog-wrap" hidden>
            <div class="qt-upd-section-title">Nội dung bản cập nhật</div>
            <ul class="qt-upd-changelog" id="qt-upd-changelog"></ul>
          </div>
          <div class="qt-upd-guide" id="qt-upd-guide">
            <div class="qt-upd-section-title">Cập nhật tự động ngay trên màn hình (giữ 100% hình vẽ)</div>
            <ol class="qt-upd-steps" id="qt-upd-steps-list">
              <li>Bấm <strong>Cập nhật tự động ngay</strong> — extension tự tải bản mới từ GitHub, tự nạp lại extension và tự làm mới trang (không cần mở file <code>update.bat</code> hay vào <code>edge://extensions</code>).</li>
            </ol>
          </div>
        </div>
        <div class="modal-footer qt-upd-footer">
          <button type="button" id="qt-upd-check-btn" class="btn-secondary">Kiểm tra ngay</button>
          <button type="button" id="qt-upd-dismiss-btn" class="btn-secondary" hidden>Bỏ qua</button>
          <a id="qt-upd-github-link" class="btn-secondary qt-upd-link-btn" target="_blank" rel="noopener noreferrer">GitHub</a>
          <button type="button" id="qt-upd-auto-btn" class="btn-primary" hidden>Cập nhật tự động ngay</button>
          <button type="button" id="qt-upd-close-btn" class="btn-primary">Đóng</button>
        </div>
      </div>
    `;
    qtBody.appendChild(updateModal);

    const closeUpdateModal = () => {
      updateModal.classList.remove('show');
    };
    updateModal.querySelector('.modal-close').onclick = closeUpdateModal;
    updateModal.querySelector('#qt-upd-close-btn').onclick = closeUpdateModal;
    updateModal.querySelector('#qt-upd-auto-btn').onclick = (ev) => {
      performOneClickUpdate(ev.currentTarget);
    };
    updateModal.addEventListener('pointerdown', (ev) => {
      if (ev.target === updateModal) closeUpdateModal();
    });

    const renderUpdateModal = () => {
      const s = latestUpdateState;
      const card = updateModal.querySelector('#qt-upd-status-card');
      const clWrap = updateModal.querySelector('#qt-upd-changelog-wrap');
      const clList = updateModal.querySelector('#qt-upd-changelog');
      const stepsList = updateModal.querySelector('#qt-upd-steps-list');
      const dismissBtn = updateModal.querySelector('#qt-upd-dismiss-btn');
      const ghLink = updateModal.querySelector('#qt-upd-github-link');
      const autoBtn = updateModal.querySelector('#qt-upd-auto-btn');
      const closeBtn = updateModal.querySelector('#qt-upd-close-btn');

      if (s.error) {
        card.className = 'qt-upd-status-card warn';
        card.innerHTML = `<div class="qt-upd-ver-line">Phiên bản hiện tại: <strong>v${s.localVersion}</strong></div><div class="qt-upd-sub">${s.error}</div>`;
      } else if (s.hasUpdate) {
        card.className = 'qt-upd-status-card has-update';
        card.innerHTML = `<div class="qt-upd-badge-pill">CÓ BẢN CẬP NHẬT MỚI</div><div class="qt-upd-ver-line">Hiện tại <strong>v${s.localVersion}</strong> → Mới nhất <strong>v${s.remoteVersion}</strong></div><div class="qt-upd-sub">Bấm nút <strong>Cập nhật tự động ngay</strong> bên dưới để nâng cấp trực tiếp.</div>`;
      } else {
        card.className = 'qt-upd-status-card up-to-date';
        card.innerHTML = `<div class="qt-upd-ver-line">Đang ở bản mới nhất: <strong>v${s.localVersion}</strong></div><div class="qt-upd-sub">Đồng bộ tự động với <code>${s.owner || 'CODENOPRO'}/${s.repo || 'tdv-infinity-draw'}</code>.</div>`;
      }

      if (stepsList) {
        stepsList.innerHTML = s.canSilentOta
          ? '<li>Chế độ <strong>Cloud OTA</strong> đang bật: bấm <strong>Cập nhật tự động ngay</strong> là tự nâng cấp và tải lại trong 1 giây (0 hộp thoại).</li>'
          : '<li>Bấm <strong>Cập nhật tự động ngay</strong>: lần đầu tiên chọn thư mục cài extension 1 lần duy nhất, các lần sau chỉ cần 1 cú bấm là tự ghi bản mới, tự Reload extension và tự F5 trang! (Mẹo: bật thêm <em>Allow User Scripts</em> trong Details của extension để cập nhật ngầm 0 hộp thoại).</li>';
      }

      if (s.hasUpdate && Array.isArray(s.changelog) && s.changelog.length) {
        clList.replaceChildren();
        for (const item of s.changelog) {
          const li = document.createElement('li');
          li.textContent = String(item);
          clList.appendChild(li);
        }
        clWrap.hidden = false;
      } else {
        clWrap.hidden = true;
      }

      ghLink.hidden = !s.repoUrl;
      if (s.repoUrl) ghLink.href = s.repoUrl;

      autoBtn.hidden = !s.hasUpdate;
      dismissBtn.hidden = !s.hasUpdate;
      closeBtn.className = s.hasUpdate ? 'btn-secondary' : 'btn-primary';
    };

    const openUpdateModal = () => {
      renderUpdateModal();
      updateModal.classList.add('show');
    };

    const showUpdateBannerToast = (state) => {
      if (!toastContainer) {
        showToast(`Đã có bản cập nhật mới v${state.remoteVersion}!`, 'info');
        return;
      }
      const existing = toastContainer.querySelector('.qt-update-toast');
      if (existing) existing.remove();

      const el = document.createElement('div');
      el.className = 'tv-toast info qt-update-toast';
      el.setAttribute('role', 'status');
      el.innerHTML = `
        <span class="tv-toast-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 16V6m0 0-4 4m4-4 4 4M5 19h14"/></svg></span>
        <span class="tv-toast-copy">
          <span class="tv-toast-message">Có bản mới <strong>v${state.remoteVersion}</strong>${state.changelog?.[0] ? ' · ' + String(state.changelog[0]).slice(0, 56) : ''}</span>
        </span>
        <button type="button" class="qt-toast-action-btn">Cập nhật ngay</button>
        <button type="button" class="tv-toast-dismiss" aria-label="Close">×</button>
      `;
      const actBtn = el.querySelector('.qt-toast-action-btn');
      actBtn.onclick = () => {
        performOneClickUpdate(actBtn);
      };
      el.querySelector('.tv-toast-dismiss').onclick = () => el.remove();
      toastContainer.appendChild(el);
      setTimeout(() => { if (el.isConnected && !updateInProgress) el.remove(); }, 35000);
    };

    const applyUpdateState = (nextState, { silent = false } = {}) => {
      if (!nextState || typeof nextState !== 'object') return;
      latestUpdateState = { ...latestUpdateState, ...nextState };
      const hasUpd = Boolean(latestUpdateState.hasUpdate);
      updateDotEl.hidden = !hasUpd;
      hubBtn.classList.toggle('has-update', hasUpd);
      hubBtn.setAttribute(
        'aria-label',
        hasUpd
          ? `Có bản cập nhật mới v${latestUpdateState.remoteVersion}! Bấm để xem`
          : 'Overlay Settings · Update · Ad Shield · Backup'
      );
      if (updateModal.classList.contains('show')) {
        renderUpdateModal();
      }
      if (
        !silent &&
        hasUpd &&
        latestUpdateState.remoteVersion &&
        latestUpdateState.remoteVersion !== latestUpdateState.dismissedVersion &&
        latestUpdateState.remoteVersion !== notifiedVersionThisSession
      ) {
        notifiedVersionThisSession = latestUpdateState.remoteVersion;
        showUpdateBannerToast(latestUpdateState);
      }
    };

    updateModal.querySelector('#qt-upd-check-btn').onclick = async () => {
      const btn = updateModal.querySelector('#qt-upd-check-btn');
      btn.disabled = true;
      btn.textContent = 'Đang kiểm tra…';
      try {
        const res = await Updater.check(true);
        applyUpdateState(res, { silent: true });
        if (res?.hasUpdate) showToast(`Phát hiện bản mới v${res.remoteVersion}!`, 'success');
        else if (res?.error) showToast(res.error, 'alert');
        else showToast(`Đang ở phiên bản mới nhất (v${res?.localVersion || latestUpdateState.localVersion}).`, 'success');
      } catch (_) {
        showToast('Không thể kiểm tra cập nhật lúc này.', 'alert');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Kiểm tra ngay';
      }
    };

    updateModal.querySelector('#qt-upd-dismiss-btn').onclick = async () => {
      if (latestUpdateState.remoteVersion) {
        await Updater.dismiss(latestUpdateState.remoteVersion).catch(() => {});
        latestUpdateState.dismissedVersion = latestUpdateState.remoteVersion;
      }
      closeUpdateModal();
    };

    // Initial non-blocking background update check + 30-min periodic poll
    if (Updater?.check) {
      setTimeout(() => {
        Updater.check(false).then(st => applyUpdateState(st, { silent: false })).catch(() => {});
      }, 1500);
      setInterval(() => {
        Updater.check(false).then(st => applyUpdateState(st, { silent: false })).catch(() => {});
      }, 30 * 60 * 1000);
    }

    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.json,application/json';
    fileInput.hidden = true;
    qtBody.appendChild(fileInput);

    const hubMenu = document.createElement('div');
    hubMenu.className = 'chart-context-menu qt-hub-menu';
    hubMenu.hidden = true;
    hubMenu.setAttribute('role', 'menu');
    qtBody.appendChild(hubMenu);

    const positionHubMenu = () => {
      if (hubMenu.hidden) return;
      const r = hubBtn.getBoundingClientRect();
      const mw = hubMenu.offsetWidth || 268;
      const mh = hubMenu.offsetHeight || 310;
      hubMenu.style.left = Math.max(8, Math.min(window.innerWidth - mw - 8, r.right - mw)) + 'px';
      hubMenu.style.top = Math.max(8, Math.min(window.innerHeight - mh - 8, r.top - mh - 12)) + 'px';
    };

    const closeHub = () => { hubMenu.hidden = true; hubBtn.classList.remove('active'); };
    const renderHub = () => {
      hubMenu.replaceChildren();
      const shield = window.__TVP_AD_SHIELD__;
      const st = shield?.getStatus?.() || { adShieldEnabled: true, antiIdleEnabled: true, blockedCount: 0 };
      const addRow = (text, shortcut, onClick, extraCls = '') => {
        const b = document.createElement('button');
        b.type = 'button';
        if (extraCls) b.className = extraCls;
        b.setAttribute('role', 'menuitem');
        const lbl = document.createElement('span');
        lbl.className = 'tv-ctx-label';
        lbl.textContent = text;
        b.appendChild(lbl);
        if (shortcut) {
          const k = document.createElement('kbd');
          k.className = 'tv-ctx-key';
          k.textContent = shortcut;
          b.appendChild(k);
        }
        b.onclick = (ev) => { ev.stopPropagation(); onClick(); };
        hubMenu.appendChild(b);
      };
      const addSliderRow = (labelText, min, max, initialVal, unit, defaultVal, onChange) => {
        const wrap = document.createElement('div');
        wrap.className = 'qt-hub-slider-row';
        wrap.title = 'Nháy đúp để khôi phục mặc định';
        const head = document.createElement('div');
        head.className = 'qt-hub-slider-head';
        const lbl = document.createElement('span');
        lbl.className = 'qt-hub-slider-lbl';
        lbl.textContent = labelText;
        const out = document.createElement('output');
        out.className = 'qt-hub-slider-val';
        out.textContent = `${initialVal}${unit}`;
        head.append(lbl, out);

        const input = document.createElement('input');
        input.type = 'range';
        input.className = 'qt-hub-range';
        input.min = String(min);
        input.max = String(max);
        input.step = '1';
        input.value = String(initialVal);
        const syncPct = (v) => {
          const pct = Math.max(0, Math.min(100, ((v - min) / Math.max(1, max - min)) * 100));
          input.style.setProperty('--hub-range-pct', `${pct}%`);
        };
        syncPct(initialVal);

        input.addEventListener('pointerdown', (ev) => ev.stopPropagation());
        input.addEventListener('click', (ev) => ev.stopPropagation());
        input.addEventListener('input', () => {
          const v = Number(input.value);
          out.textContent = `${v}${unit}`;
          syncPct(v);
          onChange(v, false);
        });
        input.addEventListener('change', () => {
          const v = Number(input.value);
          onChange(v, true);
          positionHubMenu();
        });
        wrap.addEventListener('dblclick', (ev) => {
          ev.stopPropagation();
          input.value = String(defaultVal);
          out.textContent = `${defaultVal}${unit}`;
          syncPct(defaultVal);
          onChange(defaultVal, true);
          positionHubMenu();
        });

        wrap.append(head, input);
        hubMenu.appendChild(wrap);
      };
      const addDiv = () => {
        const d = document.createElement('div');
        d.className = 'chart-context-divider';
        hubMenu.appendChild(d);
      };

      addRow(`${chartShim.symbol || 'TV'} · ${(chartShim.drawings || []).length} drawings`, `v${latestUpdateState.localVersion}`, () => closeHub());
      if (latestUpdateState.hasUpdate) {
        addRow(
          `⬆ Có bản cập nhật mới v${latestUpdateState.remoteVersion}`,
          'UPDATE',
          () => { closeHub(); openUpdateModal(); },
          'qt-hub-update-row'
        );
      } else {
        addRow(
          'Kiểm tra cập nhật…',
          'OK',
          () => { closeHub(); openUpdateModal(); }
        );
      }
      addDiv();

      let curScale = clampDockScale(Workspace.read(DOCK_SCALE_KEY, DEFAULT_DOCK_SCALE));
      let curBottom = clampDockBottom(Workspace.read(DOCK_BOTTOM_KEY, DEFAULT_DOCK_BOTTOM));

      addSliderRow('Kích thước thanh công cụ', 45, 125, curScale, '%', DEFAULT_DOCK_SCALE, (val, commit) => {
        curScale = val;
        applyDockLayout(curScale, curBottom, commit);
        invalidate();
      });
      addSliderRow('Vị trí cao / thấp (tránh trục giờ)', 0, 140, curBottom, 'px', DEFAULT_DOCK_BOTTOM, (val, commit) => {
        curBottom = val;
        applyDockLayout(curScale, curBottom, commit);
        invalidate();
      });
      const isPinned = pin.getAttribute('aria-pressed') === 'true';
      addRow('Tự ẩn khi rời chuột', isPinned ? 'OFF' : 'ON', () => {
        const nextPinned = !isPinned;
        pin.setAttribute('aria-pressed', String(nextPinned));
        Workspace.write(pinKey, nextPinned);
        renderHub();
      });

      addDiv();
      addRow('Ad & Upgrade Shield', `${st.adShieldEnabled ? 'ON' : 'OFF'} (${st.blockedCount})`, () => {
        shield?.setAdShield(!st.adShieldEnabled);
        renderHub();
      });
      addRow('Anti-Idle Keepalive', st.antiIdleEnabled ? 'ON' : 'OFF', () => {
        shield?.setAntiIdle(!st.antiIdleEnabled);
        renderHub();
      });
      addRow('Dock & Settings Theme', qtHtml.dataset.dockTheme === 'light' ? 'Light' : 'Dark', () => {
        const next = qtHtml.dataset.dockTheme === 'light' ? 'dark' : 'light';
        applyQtTheme(next, true);
        renderHub();
      });
      addDiv();
      addRow('Export drawings backup (.json)', '', async () => {
        closeHub();
        const data = await Storage.exportAll();
        for (const [k, v] of Workspace._mem.entries()) {
          data['tvp_ws_' + k] = v;
        }
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `qt-tv-overlay-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        showToast('Exported drawings backup.', 'success');
      });
      addRow('Import drawings backup (.json)…', '', () => {
        closeHub();
        fileInput.click();
      });
    };

    hubBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!hubMenu.hidden) { closeHub(); return; }
      renderHub();
      hubMenu.hidden = false;
      hubBtn.classList.add('active');
      positionHubMenu();
    });

    fileInput.addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      e.target.value = '';
      if (!f) return;
      try {
        const parsed = JSON.parse(await f.text());
        const count = await Storage.importAll(parsed);
        Workspace._hydrateFromExtension(parsed);
        if (chartShim.symbol) drawing.loadDrawings(chartShim);
        showToast(`Restored backup (${count} entries).`, 'success');
      } catch (_) {
        showToast('Invalid JSON backup file.', 'alert');
      }
    });

    document.addEventListener('pointerdown', (e) => {
      if (!hubMenu.hidden && !hubMenu.contains(e.target) && !hubBtn.contains(e.target)) closeHub();
    }, true);

    edge.append(pin, rail);
    qtBody.appendChild(edge);
    drawing.updateMagnetButtons();

    // Exact macOS proximity dock magnification from QT-Quan Tai Bay/frontend/js/app.js
    const dockMotion = matchMedia('(hover: hover) and (min-width: 920px)');
    let frame = 0, pointerPosition = 0, geometry = null;
    const invalidate = () => { geometry = null; };
    new ResizeObserver(invalidate).observe(rail);
    new MutationObserver(invalidate).observe(rail, { childList: true, subtree: true });
    window.addEventListener('resize', invalidate);

    function resetDockMotion() {
      cancelAnimationFrame(frame);
      frame = 0;
      for (const tool of rail.querySelectorAll('.tool-btn')) {
        tool.style.removeProperty('transform');
        tool.style.removeProperty('--dock-item-transform');
      }
      rail.style.removeProperty('--dock-grow-scale');
      rail.style.removeProperty('--dock-grow-shift');
    }

    function toolOffset(tool) {
      let pos = 0;
      for (let node = tool; node && node !== rail;) {
        pos += node.offsetLeft;
        node = node.offsetParent;
        if (node) pos += node.clientLeft - node.scrollLeft;
      }
      return pos;
    }

    function drawDock() {
      frame = 0;
      if (!dockMotion.matches || document.hidden || qtBody.classList.contains('reduce-motion')) return;
      const bounds = rail.getBoundingClientRect();
      const rawExtent = rail.offsetWidth;
      const dockScale = rawExtent > 0 ? (bounds.width / rawExtent) : 1;
      if (!geometry) {
        const tools = [...rail.querySelectorAll('.tool-btn')].filter(t => t.offsetWidth).map(tool => ({
          tool,
          size: tool.offsetWidth,
          center: toolOffset(tool) + tool.offsetWidth / 2
        }));
        geometry = { tools, extent: rawExtent + 2 };
      }
      const pointer = (pointerPosition - bounds.left) / (dockScale || 1);
      let expansion = 0;
      const tools = geometry.tools.map(tool => {
        const proximity = Math.max(0, 1 - Math.abs(pointer - tool.center) / 95);
        const scale = 1 + 0.55 * proximity;
        const growth = tool.size * (scale - 1);
        const displacement = expansion + growth / 2;
        expansion += growth;
        return { ...tool, scale, displacement, lift: -(scale - 1) * 12 };
      });
      if (!tools.length) return;
      const rightIndex = tools.findIndex(({ center }) => center >= pointer);
      const right = tools[rightIndex];
      const left = tools[rightIndex - 1];
      let anchor = (right || tools[tools.length - 1]).displacement;
      if (left && right) {
        const fraction = (pointer - left.center) / (right.center - left.center);
        anchor = left.displacement + fraction * (right.displacement - left.displacement);
      }
      rail.style.setProperty('--dock-grow-scale', (1 + expansion / geometry.extent).toFixed(4));
      rail.style.setProperty('--dock-grow-shift', (expansion / 2 - anchor).toFixed(2) + 'px');
      for (const { tool, scale, displacement, lift } of tools) {
        const shift = displacement - anchor;
        const transform = `translate(${shift}px, ${lift}px) scale(${scale.toFixed(4)})`;
        if (tool.style.transform !== transform) tool.style.transform = transform;
        tool.style.setProperty('--dock-item-transform', transform);
      }
    }

    rail.addEventListener('pointerenter', invalidate);
    rail.addEventListener('pointermove', (ev) => {
      if (!dockMotion.matches || ev.pointerType === 'touch' || qtBody.classList.contains('reduce-motion')) return;
      pointerPosition = ev.clientX;
      if (!frame) frame = requestAnimationFrame(drawDock);
    });
    rail.addEventListener('pointerleave', resetDockMotion);
    dockMotion.addEventListener('change', resetDockMotion);
  }

  // -------------------------------------------------------------------------
  // Right-click Drawing Context Menu + Clipboard Copy/Paste (from ChartContextMenu)
  // -------------------------------------------------------------------------
  let drawingClipboard = null;

  function pasteDrawingToChart(chart, source, targetPoint) {
    if (!chart || !source) return null;
    const copy = structuredClone(source);
    copy.id = crypto.randomUUID ? crypto.randomUUID() : ('draw_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7));
    copy.locked = false;
    copy.hidden = false;
    delete copy.isTemp;
    const anchor = copy.p1 || copy.points?.[0];
    if (targetPoint && anchor) {
      const dPrice = targetPoint.price - anchor.price;
      const fromIdx = DrawingModel.logicalIndex(chart, anchor.time);
      const toIdx = DrawingModel.logicalIndex(chart, targetPoint.time);
      const canShift = Number.isFinite(fromIdx) && Number.isFinite(toIdx) && chart.bars?.length;
      const barDelta = canShift ? Math.round(toIdx - fromIdx) : 0;
      const timeDelta = targetPoint.time - anchor.time;
      const shiftPt = (pt, cont = false) => {
        if (!pt) return pt;
        const idx = canShift ? DrawingModel.logicalIndex(chart, pt.time) : null;
        const nextT = (canShift && Number.isFinite(idx)) ? DrawingModel.timeAt(chart, idx + barDelta, cont) : (pt.time + timeDelta);
        return { time: nextT ?? (pt.time + timeDelta), price: pt.price + dPrice };
      };
      if (copy.p1) copy.p1 = shiftPt(copy.p1);
      if (copy.p2) copy.p2 = shiftPt(copy.p2);
      if (copy.p3) copy.p3 = shiftPt(copy.p3);
      if (Array.isArray(copy.points)) {
        copy.points = copy.points.map(p => shiftPt(p, true));
        if (copy.points[0]) copy.p1 = { ...copy.points[0] };
      }
    } else if (anchor && chart.bars?.length) {
      const shift2 = (pt, cont = false) => {
        if (!pt) return pt;
        const idx = DrawingModel.logicalIndex(chart, pt.time);
        return { ...pt, time: Number.isFinite(idx) ? DrawingModel.timeAt(chart, idx + 2, cont) : pt.time };
      };
      if (copy.p1) copy.p1 = shift2(copy.p1);
      if (copy.p2) copy.p2 = shift2(copy.p2);
      if (copy.p3) copy.p3 = shift2(copy.p3);
      if (Array.isArray(copy.points)) {
        copy.points = copy.points.map(p => shift2(p, true));
        if (copy.points[0]) copy.p1 = { ...copy.points[0] };
      }
    }
    return DrawingModel.normalize(copy);
  }

  function installDrawingContextMenu(drawing) {
    const ctxMenu = document.createElement('div');
    ctxMenu.className = 'chart-context-menu';
    ctxMenu.hidden = true;
    ctxMenu.setAttribute('role', 'menu');
    qtBody.appendChild(ctxMenu);

    let activeSub = null;
    const closeSub = () => { if (activeSub) { activeSub.remove(); activeSub = null; } };
    const closeAll = () => { closeSub(); ctxMenu.hidden = true; };

    document.addEventListener('pointerdown', (e) => {
      if (!ctxMenu.hidden && !ctxMenu.contains(e.target) && (!activeSub || !activeSub.contains(e.target))) {
        closeAll();
      }
    }, true);

    drawing.editor.onCopy = (d) => {
      drawingClipboard = structuredClone(d);
      showToast('Copied drawing (Ctrl+V to paste).');
    };

    return {
      closeAll,
      openForHit(chart, hit, clientX, clientY) {
        closeAll();
        ctxMenu.replaceChildren();
        const target = hit.drawing;
        drawing.editor.select(chart, target);

        const addItem = (label, shortcut, disabled, fn) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.setAttribute('role', 'menuitem');
          b.disabled = !!disabled;
          const s = document.createElement('span');
          s.className = 'tv-ctx-label';
          s.textContent = ui(label);
          b.appendChild(s);
          if (shortcut) {
            const k = document.createElement('kbd');
            k.className = 'tv-ctx-key';
            k.textContent = shortcut;
            b.appendChild(k);
          }
          b.onmouseenter = closeSub;
          b.onclick = () => { closeAll(); fn(); };
          ctxMenu.appendChild(b);
        };

        const addSub = (label, buildFn) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.setAttribute('role', 'menuitem');
          b.setAttribute('aria-haspopup', 'menu');
          const s = document.createElement('span');
          s.className = 'tv-ctx-label';
          s.textContent = ui(label);
          const arr = document.createElement('span');
          arr.className = 'tv-ctx-arrow';
          arr.textContent = '›';
          b.append(s, arr);
          const show = () => {
            closeSub();
            const sub = document.createElement('div');
            sub.className = 'chart-context-menu chart-context-submenu';
            sub.setAttribute('role', 'menu');
            buildFn(sub, closeAll);
            qtBody.appendChild(sub);
            const pr = ctxMenu.getBoundingClientRect();
            const br = b.getBoundingClientRect();
            let left = pr.right + 6;
            if (left + (sub.offsetWidth || 180) > window.innerWidth - 8) {
              left = Math.max(8, pr.left - (sub.offsetWidth || 180) - 6);
            }
            sub.style.left = left + 'px';
            sub.style.top = Math.max(8, Math.min(window.innerHeight - (sub.offsetHeight || 140) - 8, br.top)) + 'px';
            activeSub = sub;
          };
          b.onmouseenter = show;
          b.onclick = (e) => { e.stopPropagation(); show(); };
          ctxMenu.appendChild(b);
        };

        const addDiv = () => {
          const d = document.createElement('div');
          d.className = 'chart-context-divider';
          ctxMenu.appendChild(d);
        };

        const triggerTb = (act) => () => {
          drawing.editor.select(chart, target);
          drawing.editor.toolbar.querySelector(`[data-action="${act}"]`)?.click();
        };

        addItem('Settings…', '', false, () => drawing.editor.open());
        if (typeof TemplateMenu !== 'undefined' && drawing.editor.settings?.templateMenuOptions) {
          addSub('Template', (sub, done) => {
            sub.classList.add('tv-template-menu');
            const opts = drawing.editor.settings.templateMenuOptions(target, true);
            TemplateMenu.buildMenuItems(sub, { ...opts, onDone: done });
          });
        }
        if (['box', 'line', 'ray', 'hline', 'hray', 'vline', 'text'].includes(target.type)) {
          addItem('Text…', '', false, () => drawing.editor.open('text'));
        }
        addDiv();
        addSub('Visual order', (sub, done) => {
          for (const [lbl, act] of [['Bring to front', 'front'], ['Send to back', 'back']]) {
            const b = document.createElement('button');
            b.type = 'button';
            b.setAttribute('role', 'menuitem');
            const sp = document.createElement('span');
            sp.className = 'tv-ctx-label';
            sp.textContent = ui(lbl);
            b.appendChild(sp);
            b.onclick = () => { triggerTb(act)(); done(); };
            sub.appendChild(b);
          }
        });
        addDiv();
        addItem('Clone', '', false, triggerTb('duplicate'));
        addItem('Copy', 'Ctrl + C', false, () => { drawingClipboard = structuredClone(target); });
        addDiv();
        addItem(target.locked ? 'Unlock' : 'Lock', '', false, triggerTb('lock'));
        addItem('Hide', '', false, () => {
          drawing.editor.commit({ ...target, hidden: true }, { rememberStyle: false });
          drawing.editor.clear();
        });
        addItem('Remove', 'Delete', !!target.locked || drawing.drawingsLocked, triggerTb('delete'));

        ctxMenu.hidden = false;
        const mw = ctxMenu.offsetWidth || 200;
        const mh = ctxMenu.offsetHeight || 260;
        ctxMenu.style.left = Math.max(8, Math.min(window.innerWidth - mw - 8, clientX)) + 'px';
        ctxMenu.style.top = Math.max(8, Math.min(window.innerHeight - mh - 8, clientY)) + 'px';
      }
    };
  }

  // -------------------------------------------------------------------------
  // Initialize DrawingManager, Hotkeys, Pane Guards & Render Loop
  // -------------------------------------------------------------------------
  const drawing = new DrawingManager();
  window.drawingMgr = drawing;
  buildQtDock(drawing);
  const ctxMenuCtrl = installDrawingContextMenu(drawing);

  // Hydrate unlimited chrome.storage.local entries asynchronously
  Storage.exportAll().then((entries) => {
    if (Workspace._hydrateFromExtension(entries)) {
      const savedT = Workspace.read(THEME_KEY, null);
      if (savedT) applyQtTheme(savedT, false);
      applyDockLayout(
        Workspace.read(DOCK_SCALE_KEY, DEFAULT_DOCK_SCALE),
        Workspace.read(DOCK_BOTTOM_KEY, DEFAULT_DOCK_BOTTOM),
        false
      );
      const savedMag = Workspace.read('terminal_magnet_v1', null);
      if (savedMag && typeof savedMag === 'object') {
        drawing.magnetEnabled = Boolean(savedMag.enabled);
        drawing.magnetMode = savedMag.mode === 'strong' && savedMag.explicit ? 'strong' : 'weak';
      }
      drawing.updateMagnetButtons();
      if (chartShim.symbol) drawing.loadDrawings(chartShim);
    }
  }).catch(() => {});

  // Reparent <qt-html> on Fullscreen toggle so Dock, Toolbar, Settings & Popovers all stay visible in Fullscreen
  document.addEventListener('fullscreenchange', () => {
    const hostParent = document.fullscreenElement || document.body;
    if (hostParent && qtHtml.parentElement !== hostParent) {
      hostParent.appendChild(qtHtml);
    }
  });

  // Exact QT-Quan Tai Bay keyboard shortcuts (Alt+H, Alt+J, Alt+T, Alt+B, Alt+F, Alt+N, Alt+P, Alt+V, Ctrl+C, Ctrl+V)
  window.addEventListener('keydown', (event) => {
    if (!chartShim.symbol || qtHtml.hidden) return;
    const t = event.target;
    if (t instanceof Element && t.closest('input, textarea, select, [contenteditable]')) return;

    const key = event.key.toLowerCase();
    if (event.altKey && !event.ctrlKey && !event.metaKey) {
      if (key === 'h') {
        event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation();
        drawing.dropHorizontalAtCursor(chartShim);
        return;
      }
      if (key === 'j') {
        event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation();
        drawing.dropHorizontalRayAtCursor(chartShim);
        return;
      }
      const toolMap = { t: 'line', b: 'box', f: 'fib', n: 'text', p: 'position', v: 'volume_profile' };
      if (toolMap[key]) {
        event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation();
        drawing.setTool(drawing.activeTool === toolMap[key] ? 'crosshair' : toolMap[key]);
        return;
      }
    }

    if ((event.ctrlKey || event.metaKey) && !event.altKey) {
      if (key === 'c' && drawing.editor?.drawing) {
        drawingClipboard = structuredClone(drawing.editor.drawing);
        return;
      }
      if (key === 'v' && drawingClipboard && !drawing.drawingsLocked) {
        const hp = drawing.hoverPointer;
        let targetPt = null;
        if (hp && hp.chart === chartShim && Number.isFinite(hp.clientX) && Number.isFinite(hp.clientY)) {
          targetPt = drawing.resolvePoint(chartShim, hp.clientX, hp.clientY, {});
        }
        const pasted = pasteDrawingToChart(chartShim, drawingClipboard, targetPt);
        if (pasted) {
          event.preventDefault();
          event.stopPropagation();
          chartShim.drawings.push(pasted);
          drawing.saveDrawings(chartShim);
          drawing.editor.select(chartShim, pasted);
          chartShim.renderDrawings();
        }
      }
    }
  }, true);

  const TWO_POINT_TOOLS = new Set(['line', 'ray', 'box', 'fib', 'volume_profile', 'curve']);
  let lastPanePointerEvent = null;
  let lastQuickSyncAt = 0;

  function ensureFreshAdapterSync() {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (!adapter.barCache.list.length || now - lastQuickSyncAt > 28) {
      lastQuickSyncAt = now;
      adapter.refreshBinding();
    }
  }

  function clearLiveMagnetOverlay() {
    if (chartShim._magnetSnap || chartShim._hoverGhost) {
      chartShim._magnetSnap = null;
      chartShim._hoverGhost = null;
      chartShim.renderDrawings();
    }
  }

  function updateLiveMagnetOverlay(ev, skipRender = false) {
    if (!ev || !chartShim.container || chartShim.drawingsHidden) {
      if (!skipRender) clearLiveMagnetOverlay();
      else { chartShim._magnetSnap = null; chartShim._hoverGhost = null; }
      return;
    }
    const tool = drawing.activeTool || 'crosshair';
    const draggingEndpoint = Boolean(
      drawing.editor?.drag &&
      drawing.editor.drag.chart === chartShim &&
      drawing.editor.drag.handle &&
      drawing.editor.drag.handle !== 'body'
    );
    const measuring = Boolean(
      drawing.measureSession &&
      drawing.measureSession.chart === chartShim &&
      (drawing.measureSession.phase === 'dragging' || drawing.measureSession.phase === 'aiming')
    );
    const shiftMeasureReady = tool === 'crosshair' && Boolean(ev.shiftKey) && !drawing.drawingState && !drawing.editor?.drag;
    const creatingTool = !drawing.drawingsLocked && tool !== 'crosshair' && tool !== 'brush';

    if (!creatingTool && !draggingEndpoint && !measuring && !shiftMeasureReady) {
      if (!skipRender) clearLiveMagnetOverlay();
      else { chartShim._magnetSnap = null; chartShim._hoverGhost = null; }
      return;
    }

    if (!skipRender) ensureFreshAdapterSync();

    // Use the exact same container rect origin as DrawingManager.resolvePoint & snapPoint (0.00px discrepancy)
    const rect = chartShim.container.getBoundingClientRect();
    const rawX = ev.clientX - rect.left;
    const rawY = ev.clientY - rect.top;
    if (rawX < 0 || rawY < 0 || rawX >= chartShim.plotRight || rawY >= chartShim.plotBottom) {
      if (!skipRender) clearLiveMagnetOverlay();
      else { chartShim._magnetSnap = null; chartShim._hoverGhost = null; }
      return;
    }

    const rawTime = chartShim.coordinateToTime(rawX);
    const rawPrice = chartShim.coordinateToPrice(rawY);
    if (!Number.isFinite(rawPrice)) {
      if (!skipRender) clearLiveMagnetOverlay();
      else { chartShim._magnetSnap = null; chartShim._hoverGhost = null; }
      return;
    }

    const tempToggle = Boolean(ev.ctrlKey || ev.metaKey);
    const magnetActive = drawing.magnetEnabled !== tempToggle;
    let nextSnap = null;
    if (magnetActive) {
      const mode = tempToggle ? 'strong' : drawing.magnetMode;
      const res = chartShim.snapToBar(rawTime, rawPrice, mode, { x: rawX, y: rawY });
      if (res.snapped && Number.isFinite(res.x) && Number.isFinite(res.y)) {
        nextSnap = { x: res.x, y: res.y, rawX, rawY, time: res.time, price: res.price };
      }
    }

    let nextGhost = null;
    if (!drawing.drawingState && !drawing.drawingsLocked && (tool === 'hline' || tool === 'hray' || tool === 'vline')) {
      const pt = nextSnap
        ? { time: nextSnap.time, price: nextSnap.price }
        : (rawTime !== null ? { time: rawTime, price: rawPrice } : null);
      if (pt) {
        nextGhost = {
          ...DrawingModel.defaults(tool),
          id: '_hover_ghost',
          isTemp: true,
          type: tool,
          p1: pt
        };
      }
    }

    const prevS = chartShim._magnetSnap;
    const prevG = chartShim._hoverGhost;
    const snapChanged = Boolean(prevS) !== Boolean(nextSnap) ||
      (prevS && nextSnap && (prevS.time !== nextSnap.time || prevS.price !== nextSnap.price || Math.abs(prevS.rawX - nextSnap.rawX) > 0.5 || Math.abs(prevS.rawY - nextSnap.rawY) > 0.5));
    const ghostChanged = Boolean(prevG) !== Boolean(nextGhost) ||
      (prevG && nextGhost && (prevG.type !== nextGhost.type || prevG.p1.time !== nextGhost.p1.time || prevG.p1.price !== nextGhost.p1.price));

    if (snapChanged || ghostChanged) {
      chartShim._magnetSnap = nextSnap;
      chartShim._hoverGhost = nextGhost;
      if (!skipRender) chartShim.renderDrawings();
    }
  }

  // Refresh live magnet indicator immediately when tool, magnet mode, or Ctrl/Shift modifier changes
  const origSetTool = drawing.setTool.bind(drawing);
  drawing.setTool = (tool) => {
    const res = origSetTool(tool);
    if (!tool || tool === 'crosshair' || tool === 'brush') clearLiveMagnetOverlay();
    else if (lastPanePointerEvent) updateLiveMagnetOverlay(lastPanePointerEvent);
    return res;
  };
  const origSetMagnet = drawing.setMagnet.bind(drawing);
  drawing.setMagnet = (enabled, mode) => {
    const res = origSetMagnet(enabled, mode);
    if (lastPanePointerEvent) updateLiveMagnetOverlay(lastPanePointerEvent);
    return res;
  };
  const origCancelActive = drawing.cancelActiveDrawing.bind(drawing);
  drawing.cancelActiveDrawing = () => {
    const res = origCancelActive();
    clearLiveMagnetOverlay();
    return res;
  };
  for (const evType of ['keydown', 'keyup']) {
    window.addEventListener(evType, (ev) => {
      if ((ev.key === 'Control' || ev.key === 'Meta' || ev.key === 'Shift') && lastPanePointerEvent) {
        updateLiveMagnetOverlay({
          clientX: lastPanePointerEvent.clientX,
          clientY: lastPanePointerEvent.clientY,
          ctrlKey: ev.ctrlKey,
          metaKey: ev.metaKey,
          shiftKey: ev.shiftKey
        });
      }
    }, true);
  }

  function isInteractiveUiElement(target) {
    if (!target || typeof target.closest !== 'function') return false;
    if (qtHtml.contains(target)) return true;
    return Boolean(
      target.closest(
        '.tv-inline-text-editor, button, input, textarea, select, a, [role="button"], [role="dialog"], [role="menu"], [role="listbox"], [contenteditable="true"], [data-name="legend-delete-action"], [data-name="legend-show-hide-action"], [data-name="legend-settings-action"]'
      )
    );
  }

  function handleChartPointerMove(e) {
    lastPanePointerEvent = {
      clientX: e.clientX,
      clientY: e.clientY,
      ctrlKey: e.ctrlKey,
      metaKey: e.metaKey,
      shiftKey: e.shiftKey
    };
    drawing.hoverPointer = {
      chart: chartShim,
      clientX: e.clientX,
      clientY: e.clientY,
      ctrlKey: e.ctrlKey,
      metaKey: e.metaKey
    };
    updateLiveMagnetOverlay(e);
    if (drawing.drawingState && drawing.drawingState.chart === chartShim && !drawing.drawingsLocked) {
      drawing.lastPointer = {
        chart: chartShim,
        clientX: e.clientX,
        clientY: e.clientY,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey
      };
      drawing.updatePreview(chartShim, e.clientX, e.clientY, e);
    }
  }

  // Global capture fallback: keeps magnet & preview 100% responsive even when cursor passes over transparent
  // sibling layers inside TradingView's pane (e.g. wide legend wrapper, watermark layer, or Pine overlay containers)
  window.addEventListener('pointermove', (e) => {
    const paneParent = chartShim.container;
    if (!paneParent) return;
    if (paneParent.contains(e.target)) return; // Handled directly by paneParent listener
    const rect = paneParent.getBoundingClientRect();
    const insidePane = e.clientX >= rect.left && e.clientX < rect.right && e.clientY >= rect.top && e.clientY < rect.bottom;
    if (!insidePane || isInteractiveUiElement(e.target)) {
      if (lastPanePointerEvent || chartShim._magnetSnap || chartShim._hoverGhost) {
        lastPanePointerEvent = null;
        clearLiveMagnetOverlay();
      }
      return;
    }
    handleChartPointerMove(e);
  }, true);

  let activePanePointController = null;
  window.addEventListener('pointerdown', (e) => {
    const paneParent = chartShim.container;
    if (!paneParent || paneParent.contains(e.target) || !activePanePointController) return;
    if (e.button !== 0 || drawing.drawingsLocked || isInteractiveUiElement(e.target)) return;
    const tool = drawing.activeTool;
    if (!tool || tool === 'crosshair' || tool === 'brush' || tool === 'measure') return;
    const rect = paneParent.getBoundingClientRect();
    if (e.clientX >= rect.left && e.clientX < rect.right && e.clientY >= rect.top && e.clientY < rect.bottom) {
      activePanePointController.onDown(e);
    }
  }, true);

  window.addEventListener('pointerup', (e) => {
    const paneParent = chartShim.container;
    if (!paneParent || paneParent.contains(e.target) || !activePanePointController) return;
    if (activePanePointController.hasPending()) {
      activePanePointController.onUp(e);
    }
  }, true);

  const boundContainers = new WeakSet();
  function bindPaneContainerIfNeeded(paneParent) {
    if (!paneParent || boundContainers.has(paneParent)) return;
    boundContainers.add(paneParent);

    let pendingPointDown = null;
    let suppressNextNativeClick = false;

    const dispatchSynthClick = (clientX, clientY, srcEv) => {
      const synth = new MouseEvent('click', {
        bubbles: false,
        cancelable: true,
        clientX,
        clientY,
        ctrlKey: Boolean(srcEv.ctrlKey),
        metaKey: Boolean(srcEv.metaKey),
        shiftKey: Boolean(srcEv.shiftKey)
      });
      synth._qtSynthClick = true;
      paneParent.dispatchEvent(synth);
    };

    const onDown = (e) => {
      if (e.button !== 0 || drawing.drawingsLocked) return;
      if (isInteractiveUiElement(e.target)) return;
      const tool = drawing.activeTool;
      if (tool === 'crosshair' || tool === 'brush' || tool === 'measure') return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      suppressNextNativeClick = true;
      ensureFreshAdapterSync();

      let startedStep1 = false;
      if (TWO_POINT_TOOLS.has(tool) && !drawing.drawingState) {
        dispatchSynthClick(e.clientX, e.clientY, e);
        startedStep1 = Boolean(drawing.drawingState);
      }

      pendingPointDown = {
        clientX: e.clientX,
        clientY: e.clientY,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
        shiftKey: e.shiftKey,
        startedStep1
      };
    };

    const onUp = (e) => {
      if (!pendingPointDown || e.button !== 0) return;
      const down = pendingPointDown;
      pendingPointDown = null;
      const tool = drawing.activeTool;
      if (tool === 'crosshair' || tool === 'brush' || tool === 'measure') {
        setTimeout(() => { suppressNextNativeClick = false; }, 0);
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();

      const dist = Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY);
      if (down.startedStep1) {
        // Support both 2-click (click -> move -> click) AND press-drag-release (press wick 1 -> drag to wick 2 -> release)!
        if (dist > 10 && tool !== 'curve') {
          dispatchSynthClick(e.clientX, e.clientY, {
            ctrlKey: e.ctrlKey || down.ctrlKey,
            metaKey: e.metaKey || down.metaKey,
            shiftKey: e.shiftKey || down.shiftKey
          });
        }
      } else {
        const cx = dist <= 6 ? down.clientX : e.clientX;
        const cy = dist <= 6 ? down.clientY : e.clientY;
        dispatchSynthClick(cx, cy, {
          ctrlKey: e.ctrlKey || down.ctrlKey,
          metaKey: e.metaKey || down.metaKey,
          shiftKey: e.shiftKey || down.shiftKey
        });
      }

      if (!drawing.activeTool || drawing.activeTool === 'crosshair') {
        clearLiveMagnetOverlay();
      } else {
        updateLiveMagnetOverlay(e);
      }
      setTimeout(() => { suppressNextNativeClick = false; }, 0);
    };

    activePanePointController = {
      onDown,
      onUp,
      hasPending: () => Boolean(pendingPointDown)
    };

    paneParent.addEventListener('pointermove', (e) => {
      handleChartPointerMove(e);
    }, true);

    // Non-capture pointerleave so moving between child canvases inside paneParent NEVER clears magnet erroneously!
    paneParent.addEventListener('pointerleave', (e) => {
      if (e.target === paneParent) {
        lastPanePointerEvent = null;
        clearLiveMagnetOverlay();
      }
    }, false);

    paneParent.addEventListener('pointerdown', onDown, true);
    paneParent.addEventListener('pointerup', onUp, true);

    paneParent.addEventListener('click', (e) => {
      if (e._qtSynthClick) return;
      const tool = drawing.activeTool;
      if (suppressNextNativeClick || (tool !== 'crosshair' && tool !== 'brush' && tool !== 'measure')) {
        suppressNextNativeClick = false;
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
      }
    }, true);

    // Bind QT-Quan Tai Bay's exact DrawingManager (Editor, Magnet, Brush, Measure, Click/Preview)
    drawing.bindChart(chartShim);

    // Right-click on paneParent: cancel active drawing, or open QT Context Menu if clicking an overlay drawing;
    // otherwise pass straight through to TradingView's native context menu!
    paneParent.addEventListener('contextmenu', (e) => {
      if (e.target instanceof Element && e.target.closest('input, textarea, select, button')) return;
      if (drawing.measureSession || drawing.drawingState || (drawing.activeTool && drawing.activeTool !== 'crosshair')) {
        e.preventDefault();
        e.stopPropagation();
        drawing.cancelActiveDrawing();
        return;
      }
      const rect = paneParent.getBoundingClientRect();
      const hit = drawing.editor.find(chartShim, e.clientX - rect.left, e.clientY - rect.top);
      if (hit) {
        e.preventDefault();
        e.stopPropagation();
        ctxMenuCtrl.openForHit(chartShim, hit, e.clientX, e.clientY);
      }
    }, true);
  }

  // High-efficiency VSync render loop (0% CPU when viewport & drawings are stationary)
  let lastPaintSig = '';
  function tick() {
    try {
      const ready = adapter.refreshBinding();
      if (!ready) {
        requestAnimationFrame(tick);
        return;
      }

      if (qtHtml.hidden) {
        qtHtml.hidden = false;
      }

      const paneParent = adapter.paneParent;
      const paneCanvas = adapter.paneCanvas;
      if (paneParent && paneCanvas) {
        if (chartShim.container !== paneParent) {
          chartShim.container = paneParent;
          bindPaneContainerIfNeeded(paneParent);
          lastPaintSig = '';
        }
        if (chartShim.overlayCanvas.parentElement !== paneParent) {
          paneParent.appendChild(chartShim.overlayCanvas);
          lastPaintSig = '';
        }

        const rect = paneCanvas.getBoundingClientRect();
        const parentRect = paneParent.getBoundingClientRect();
        const offL = Math.round(rect.left - parentRect.left);
        const offT = Math.round(rect.top - parentRect.top);
        if (chartShim.overlayCanvas.style.left !== offL + 'px') chartShim.overlayCanvas.style.left = offL + 'px';
        if (chartShim.overlayCanvas.style.top !== offT + 'px') chartShim.overlayCanvas.style.top = offT + 'px';

        chartShim._cachedRect = rect;
        const cssW = Math.round(rect.width);
        const cssH = Math.round(rect.height);
        if (cssW > 0 && cssH > 0) {
          chartShim._cssW = cssW;
          chartShim._cssH = cssH;
          const dpr = window.devicePixelRatio || 1;
          const physW = Math.round(cssW * dpr);
          const physH = Math.round(cssH * dpr);
          if (chartShim.overlayCanvas.width !== physW || chartShim.overlayCanvas.height !== physH) {
            chartShim.overlayCanvas.width = physW;
            chartShim.overlayCanvas.height = physH;
            chartShim.overlayCanvas.style.width = cssW + 'px';
            chartShim.overlayCanvas.style.height = cssH + 'px';
            chartShim._dirty = true;
          }

          const nextTf = tvIntervalToQtTimeframe(adapter.interval);
          if (nextTf !== chartShim.currentTimeframe) {
            chartShim.currentTimeframe = nextTf;
            chartShim._magnetSnap = null;
            chartShim._hoverGhost = null;
            chartShim._dirty = true;
          }

          if (adapter.symbol && adapter.symbol !== chartShim.symbol) {
            drawing.editor?.closeInline?.(false);
            drawing.editor?.clear?.();
            drawing.drawingState = null;
            chartShim._magnetSnap = null;
            chartShim._hoverGhost = null;
            chartShim.symbol = adapter.symbol;
            drawing.loadDrawings(chartShim);
            chartShim._dirty = true;
          }

          const vpSig = adapter.getViewportSignature(cssW, cssH, dpr);
          if (chartShim._dirty || vpSig !== lastPaintSig) {
            const vpChanged = vpSig !== lastPaintSig;
            lastPaintSig = vpSig;
            if (vpChanged && lastPanePointerEvent) {
              updateLiveMagnetOverlay(lastPanePointerEvent, true);
              if (drawing.drawingState && drawing.drawingState.chart === chartShim && !drawing.drawingsLocked) {
                drawing.updatePreview(chartShim, lastPanePointerEvent.clientX, lastPanePointerEvent.clientY, lastPanePointerEvent);
              }
            }
            chartShim.paintNow();
          }
        }
      }
    } catch (_) {}
    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
})();
