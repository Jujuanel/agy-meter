/**
 * Browser-side composer footer widget and hover/pin detail card for Antigravity Desktop.
 * Exported as a self-contained script generator injected over loopback CDP.
 * Also exports pure HTML render helpers for unit testing.
 */

export const WIDGET_VERSION = '1.0.0';

export function buildOverlayBootstrapScript() {
  return `(() => {
  const ROOT_KEY = '__AGY_METER_RUNTIME__';
  const VERSION = ${JSON.stringify(WIDGET_VERSION)};
  const STYLE_ID = 'agy-meter-style-v1';
  const WIDGET_ATTR = 'data-agy-meter-widget';
  const POPOVER_ID = 'agy-meter-popover-v1';
  const WATCHDOG_MS = 4800;
  const RING_R = 7.5;
  const RING_CIRC = 2 * Math.PI * RING_R;

  if (window[ROOT_KEY] && window[ROOT_KEY].version === VERSION) {
    return window[ROOT_KEY].getState();
  }
  if (window[ROOT_KEY] && typeof window[ROOT_KEY].destroy === 'function') {
    try { window[ROOT_KEY].destroy(); } catch {}
  }

  const BOLT_SVG = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.2 1.8 3.6 9h4.2l-1 5.2L12.4 7H8.2l1-5.2Z"/></svg>';
  const CLOCK_SVG = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="6"/><path d="M8 4.8V8l2.2 1.4"/></svg>';

  const CSS = \`
    :root {
      --agm-popover-bg: #ffffff;
      --agm-track: #e8eaed;
      --agm-hover: rgba(31, 31, 31, 0.055);
      --agm-border: rgba(31, 31, 31, 0.09);
      --agm-fg: #1f1f1f;
      --agm-fg-2: #5f6368;
      --agm-fg-3: #80868b;
      --agm-sep: #dadce0;
      --agm-blue: #1a73e8;
      --agm-blue-bar: #4285f4;
      --agm-blue-tint: rgba(26, 115, 232, 0.09);
      --agm-green: #188038;
      --agm-green-bar: #34a853;
      --agm-green-tint: rgba(24, 128, 56, 0.09);
      --agm-amber: #c56200;
      --agm-amber-bar: #f9ab00;
      --agm-amber-tint: rgba(249, 171, 0, 0.14);
      --agm-red: #d93025;
      --agm-red-bar: #ea4335;
      --agm-red-tint: rgba(217, 48, 37, 0.09);
      --agm-neutral-fg: #444746;
      --agm-neutral-tint: rgba(60, 64, 67, 0.075);
      --agm-shadow: 0 12px 32px -4px rgba(60, 64, 67, 0.16), 0 2px 8px rgba(60, 64, 67, 0.07), 0 0 0 1px rgba(60, 64, 67, 0.08);
    }
    html.dark, body.dark, [data-theme="dark"], .dark {
      --agm-popover-bg: #242528;
      --agm-track: #333539;
      --agm-hover: rgba(255, 255, 255, 0.07);
      --agm-border: rgba(255, 255, 255, 0.09);
      --agm-fg: #e3e3e3;
      --agm-fg-2: #a8abb0;
      --agm-fg-3: #7a7e85;
      --agm-sep: #3c4043;
      --agm-blue: #8ab4f8;
      --agm-blue-bar: #8ab4f8;
      --agm-blue-tint: rgba(138, 180, 248, 0.13);
      --agm-green: #81c995;
      --agm-green-bar: #81c995;
      --agm-green-tint: rgba(129, 201, 149, 0.13);
      --agm-amber: #fdd663;
      --agm-amber-bar: #fdd663;
      --agm-amber-tint: rgba(253, 214, 99, 0.14);
      --agm-red: #f28b82;
      --agm-red-bar: #f28b82;
      --agm-red-tint: rgba(242, 139, 130, 0.14);
      --agm-neutral-fg: #c4c7c5;
      --agm-neutral-tint: rgba(232, 234, 237, 0.09);
      --agm-shadow: 0 18px 42px -6px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(255, 255, 255, 0.09);
    }
    .agm-trigger {
      appearance: none;
      border: 0;
      background: transparent;
      color: var(--agm-fg);
      font-family: ui-monospace, "SF Mono", Menlo, Monaco, Consolas, monospace;
      font-size: 11.5px;
      line-height: 1;
      padding: 3px 5px;
      margin-left: 4px;
      border-radius: 9px;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      cursor: pointer;
      font-variant-numeric: tabular-nums;
      flex-shrink: 0;
      vertical-align: middle;
    }
    .agm-trigger:hover,
    .agm-trigger[data-pinned="true"],
    .agm-trigger:focus-visible {
      background: var(--agm-hover);
      outline: none;
    }
    .agm-ctx {
      height: 22px;
      padding: 0 4px 0 2px;
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }
    .agm-ring {
      width: 15px;
      height: 15px;
      flex: 0 0 15px;
      display: block;
      transform: rotate(-90deg);
    }
    .agm-ring-track { fill: none; stroke: var(--agm-track); stroke-width: 2.4; }
    .agm-ring-fill { fill: none; stroke-width: 2.4; stroke-linecap: round; }
    .agm-trigger[data-live="true"] .agm-ring-fill { animation: agm-pulse 1.4s ease-in-out infinite; }
    @keyframes agm-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.3; } }
    .agm-pct { font-size: 12px; font-weight: 600; line-height: 1; }
    .agm-chips { display: inline-flex; align-items: center; gap: 5px; }
    .agm-chip {
      height: 22px;
      padding: 0 7px;
      border-radius: 6px;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      line-height: 1;
      white-space: nowrap;
    }
    .agm-chip svg { width: 11px; height: 11px; flex: 0 0 11px; display: block; opacity: 0.85; }
    .agm-chip-num { font-weight: 600; font-size: 11.5px; line-height: 1; }
    .agm-chip-tag { font-size: 10.5px; font-weight: 500; line-height: 1; opacity: 0.72; }
    .agm-chip[data-tone="green"] { background: var(--agm-green-tint); color: var(--agm-green); }
    .agm-chip[data-tone="blue"] { background: var(--agm-blue-tint); color: var(--agm-blue); }
    .agm-chip[data-tone="neutral"] { background: var(--agm-neutral-tint); color: var(--agm-neutral-fg); }
    .agm-chip[data-tone="amber"] { background: var(--agm-amber-tint); color: var(--agm-amber); }
    .agm-chip[data-tone="red"] { background: var(--agm-red-tint); color: var(--agm-red); }
    .agm-card {
      position: fixed;
      z-index: 2147483000;
      width: min(352px, calc(100vw - 20px));
      padding: 14px 16px;
      border-radius: 13px;
      background: var(--agm-popover-bg);
      color: var(--agm-fg);
      box-shadow: var(--agm-shadow);
      font-family: "Google Sans", -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", sans-serif;
      font-size: 12px;
      line-height: 1.4;
      font-variant-numeric: tabular-nums;
      opacity: 0;
      pointer-events: none;
      transform: translateY(6px) scale(0.985);
      transition: opacity 0.14s ease, transform 0.14s ease;
    }
    .agm-card[data-open="true"] {
      opacity: 1;
      pointer-events: auto;
      transform: translateY(0) scale(1);
    }
    .agm-sec { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 10px; }
    .agm-sec-title { font-size: 12.5px; font-weight: 600; color: var(--agm-fg); }
    .agm-sec-meta { font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 11.5px; color: var(--agm-fg-3); }
    .agm-div { height: 1px; background: var(--agm-border); margin: 12px 0; }
    .agm-kv { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
    .agm-lbl { color: var(--agm-fg-3); font-size: 12px; white-space: nowrap; }
    .agm-val { font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 12px; color: var(--agm-fg); display: inline-flex; align-items: baseline; gap: 6px; white-space: nowrap; }
    .agm-val strong { font-weight: 600; }
    .agm-dim { font-family: inherit; color: var(--agm-fg-2); font-size: 11.5px; }
    .agm-dot { color: var(--agm-sep); }
    .agm-bar-block { margin-top: 9px; display: flex; flex-direction: column; gap: 6px; }
    .agm-bar-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
    .agm-track { width: 100%; height: 6px; border-radius: 999px; background: var(--agm-track); overflow: hidden; display: flex; gap: 2px; }
    .agm-seg-think { height: 100%; background: var(--agm-blue-bar); border-radius: 999px 2px 2px 999px; }
    .agm-seg-body { height: 100%; background: var(--agm-green-bar); border-radius: 2px 999px 999px 2px; }
    .agm-seg-solo { border-radius: 999px; }
    .agm-legend { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 11.5px; }
    .agm-leg { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; }
    .agm-leg-dot { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; }
    .agm-leg-dot--think { background: var(--agm-blue-bar); }
    .agm-leg-dot--body { background: var(--agm-green-bar); }
    .agm-leg-name { color: var(--agm-fg-2); }
    .agm-leg-pct { font-family: ui-monospace, "SF Mono", Menlo, monospace; font-weight: 600; color: var(--agm-fg); }
    .agm-leg-tok { font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 11px; color: var(--agm-fg-3); }
    .agm-ctx-fill { height: 100%; border-radius: 999px; }
    .agm-ctx-fill[data-tone="blue"] { background: var(--agm-blue-bar); }
    .agm-ctx-fill[data-tone="amber"] { background: var(--agm-amber-bar); }
    .agm-ctx-fill[data-tone="red"] { background: var(--agm-red-bar); }
    .agm-ctx-fill[data-tone="neutral"] { background: var(--agm-fg-3); }
    .agm-ctx-num { font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 12px; font-weight: 600; }
    .agm-ctx-num[data-tone="blue"], .agm-ctx-num[data-tone="neutral"] { color: var(--agm-fg); }
    .agm-ctx-num[data-tone="amber"] { color: var(--agm-amber); }
    .agm-ctx-num[data-tone="red"] { color: var(--agm-red); }
    .agm-ctx-num-dim { font-weight: 400; color: var(--agm-fg-3); }
    .agm-foot { display: flex; align-items: center; justify-content: space-between; font-size: 11.5px; color: var(--agm-fg-3); }
    .agm-remain { font-family: ui-monospace, "SF Mono", Menlo, monospace; }
    .agm-cache { display: inline-flex; align-items: center; gap: 4px; padding: 1px 7px; border-radius: 5px; font-size: 11.5px; font-weight: 600; font-family: ui-monospace, "SF Mono", Menlo, monospace; }
    .agm-cache[data-tone="green"] { background: var(--agm-green-tint); color: var(--agm-green); }
    .agm-cache[data-tone="amber"] { background: var(--agm-amber-tint); color: var(--agm-amber); }
    .agm-cache[data-tone="red"] { background: var(--agm-red-tint); color: var(--agm-red); }
    .agm-cache[data-tone="neutral"] { background: var(--agm-neutral-tint); color: var(--agm-neutral-fg); }
    .agm-cache-lbl { font-family: inherit; font-weight: 500; }
  \`;

  let styleEl = document.getElementById(STYLE_ID);
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = STYLE_ID;
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = CSS;

  let popoverEl = document.getElementById(POPOVER_ID);
  if (!popoverEl) {
    popoverEl = document.createElement('div');
    popoverEl.id = POPOVER_ID;
    popoverEl.className = 'agm-card';
    popoverEl.setAttribute('role', 'tooltip');
    popoverEl.dataset.open = 'false';
    document.body.appendChild(popoverEl);
  }

  let latestByConv = new Map();
  let activeTrigger = null;
  let activeConvId = '';
  let pinned = false;
  let closeTimer = null;
  let lastHeartbeat = Date.now();
  const mounted = new Map(); // footerEl -> { btn, convId }

  function fmtTok(n) {
    if (n == null || !Number.isFinite(n)) return '—';
    const v = Math.max(0, n);
    if (v >= 1000000) {
      const m = v / 1000000;
      return (m >= 10 ? m.toFixed(1) : m.toFixed(2).replace(/\\.?0+$/, '')) + 'M';
    }
    if (v >= 100000) return Math.round(v / 1000) + 'k';
    if (v >= 1000) return Number((v / 1000).toFixed(1)) + 'k';
    return String(Math.round(v));
  }

  function fmtLimit(lim) {
    if (!lim) return '512k';
    if (lim >= 1000000) return Number((lim / 1000000).toFixed(1)) + 'M';
    return Math.round(lim / 1000) + 'k';
  }

  function fmtSec(v) {
    if (v == null || !Number.isFinite(v)) return '—';
    const x = Math.max(0, v);
    return x >= 100 ? Math.round(x) + 's' : x.toFixed(1) + 's';
  }

  function fmtDur(sec) {
    if (sec == null || !Number.isFinite(sec)) return '—';
    const s = Math.max(0, Math.floor(sec));
    if (s < 60) return s + 's';
    const m = Math.floor(s / 60);
    const rem = s % 60;
    if (m < 60) return rem ? m + 'm ' + rem + 's' : m + 'm';
    const h = Math.floor(m / 60);
    const rm = m % 60;
    return rm ? h + 'h ' + rm + 'm' : h + 'h';
  }

  function ringStroke(tone) {
    if (tone === 'red') return 'var(--agm-red-bar)';
    if (tone === 'amber') return 'var(--agm-amber-bar)';
    if (tone === 'blue') return 'var(--agm-blue-bar)';
    return 'var(--agm-fg-3)';
  }

  function ringText(tone) {
    if (tone === 'red') return 'var(--agm-red)';
    if (tone === 'amber') return 'var(--agm-amber)';
    if (tone === 'blue') return 'var(--agm-blue)';
    return 'var(--agm-fg-3)';
  }

  function detectDark() {
    if (document.documentElement.classList.contains('dark') || document.body.classList.contains('dark')) return true;
    const bg = getComputedStyle(document.body).backgroundColor || '';
    const m = bg.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)/);
    if (m) {
      const lum = (Number(m[1]) * 299 + Number(m[2]) * 587 + Number(m[3]) * 114) / 1000;
      return lum < 128;
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  function syncThemeClass() {
    popoverEl.classList.toggle('dark', detectDark());
  }

  function findMainFooters() {
    const nonMain = '[data-side-panel-composer], [data-testid="side-question-tab-content"], [data-testid="subagent-tab-composer"], [data-testid="voice-dock-composer"]';
    const out = [];
    for (const el of document.querySelectorAll('.agy-composer-footer > div:first-child')) {
      if (el.closest(nonMain)) continue;
      const view = el.closest('[data-testid="conversation-view"]');
      if (!view && !el.closest('[data-testid="agent-input-box"]')?.closest('[data-media-drop-scope]')) continue;
      if (typeof el.checkVisibility === 'function' && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const r = el.getBoundingClientRect();
      if (Math.min(r.bottom, innerHeight) <= Math.max(r.top, 0) || Math.min(r.right, innerWidth) <= Math.max(r.left, 0)) continue;
      const convEl = view?.closest('[data-cascade-id]') || view?.querySelector('[data-cascade-id]') || el.closest('[data-cascade-id]');
      const rawId = convEl?.getAttribute('data-cascade-id') || '';
      const convId = /^[0-9a-f-]{36}$/i.test(rawId) ? rawId : '';
      out.push({ footer: el, convId });
    }
    return out;
  }

  function renderButton(btn, data) {
    const nowMs = Date.now();
    if (!data || !data.hasData) {
      btn.style.display = 'none';
      return;
    }
    btn.style.display = 'inline-flex';
    const live = Boolean(data.liveWaiting && data.waitingStartMs);
    const waitSec = live ? Math.max(0, (nowMs - data.waitingStartMs) / 1000) : null;
    const idleSec = !live && data.lastCompletedAtMs ? Math.max(0, (nowMs - data.lastCompletedAtMs) / 1000) : null;

    const ctxPct = data.session.contextPct ?? 0;
    const ctxTone = data.tones.ctx;
    const offset = RING_CIRC * (1 - Math.min(100, Math.max(0, ctxPct)) / 100);
    btn.dataset.live = String(live);
    btn.dataset.pinned = String(pinned && activeTrigger === btn);

    const ttftTone = live
      ? (waitSec >= 30 ? 'red' : waitSec >= 15 ? 'amber' : 'blue')
      : data.tones.ttft;
    const ageTone = idleSec != null && idleSec >= 300 ? 'amber' : 'neutral';

    let chipsHtml = '';
    if (live) {
      chipsHtml = '<span class="agm-chip" data-tone="' + ttftTone + '"><span class="agm-chip-tag">等待首字</span><span class="agm-chip-num">' + waitSec.toFixed(1) + 's</span></span>';
    } else {
      if (data.latest.tps != null) {
        chipsHtml += '<span class="agm-chip" data-tone="' + data.tones.tps + '">' + BOLT_SVG + '<span class="agm-chip-num">' + data.latest.tps.toFixed(1) + '</span><span class="agm-chip-tag">tok/s</span></span>';
      }
      if (data.latest.ttftSec != null) {
        chipsHtml += '<span class="agm-chip" data-tone="' + ttftTone + '"><span class="agm-chip-tag">TTFT</span><span class="agm-chip-num">' + data.latest.ttftSec.toFixed(1) + 's</span></span>';
      }
      if (idleSec != null) {
        chipsHtml += '<span class="agm-chip" data-tone="' + ageTone + '">' + CLOCK_SVG + '<span class="agm-chip-num">' + fmtDur(idleSec) + '</span></span>';
      }
    }

    btn.innerHTML =
      '<span class="agm-ctx">' +
        '<svg class="agm-ring" viewBox="0 0 20 20" aria-hidden="true">' +
          '<circle class="agm-ring-track" cx="10" cy="10" r="7.5"/>' +
          '<circle class="agm-ring-fill" cx="10" cy="10" r="7.5" stroke="' + ringStroke(ctxTone) + '" stroke-dasharray="' + RING_CIRC.toFixed(2) + '" stroke-dashoffset="' + offset.toFixed(2) + '"/>' +
        '</svg>' +
        '<span class="agm-pct" style="color:' + ringText(ctxTone) + '">' + ctxPct + '%</span>' +
      '</span>' +
      '<span class="agm-chips">' + chipsHtml + '</span>';
  }

  function renderPopover(data) {
    if (!data || !data.hasData) return;
    const t = data.turn;
    const s = data.session;
    const hasThink = t.thinkPct > 0;
    const hasBody = t.bodyPct > 0;
    const splitHtml = hasThink && hasBody
      ? '<div class="agm-seg-think" style="width:' + t.thinkPct + '%"></div><div class="agm-seg-body" style="width:' + t.bodyPct + '%"></div>'
      : hasThink
        ? '<div class="agm-seg-think agm-seg-solo" style="width:100%"></div>'
        : '<div class="agm-seg-body agm-seg-solo" style="width:100%"></div>';

    const toolPart = t.toolSec > 0
      ? '<span class="agm-dot">·</span><span class="agm-dim">工具</span><strong>' + fmtSec(t.toolSec) + '</strong>'
      : '';
    const cacheText = s.cachePct == null ? '—' : s.cachePct.toFixed(1) + '%';

    popoverEl.innerHTML =
      '<div class="agm-sec"><span class="agm-sec-title">本轮</span><span class="agm-sec-meta">第 ' + t.index + ' 轮 · ' + t.steps + ' 步</span></div>' +
      '<div class="agm-kv"><span class="agm-lbl">耗时</span><span class="agm-val"><span class="agm-dim">模型</span><strong>' + fmtSec(t.modelSec) + '</strong>' + toolPart + '</span></div>' +
      '<div class="agm-bar-block">' +
        '<div class="agm-bar-head"><span class="agm-lbl">输出</span><span class="agm-val"><strong>' + fmtTok(t.outputTotal) + '</strong><span class="agm-dim">tok</span></span></div>' +
        '<div class="agm-track" aria-hidden="true">' + splitHtml + '</div>' +
        '<div class="agm-legend">' +
          '<span class="agm-leg"><span class="agm-leg-dot agm-leg-dot--think"></span><span class="agm-leg-name">思考</span><span class="agm-leg-pct">' + t.thinkPct + '%</span><span class="agm-leg-tok">' + fmtTok(t.thinkingTokens) + '</span></span>' +
          '<span class="agm-leg"><span class="agm-leg-dot agm-leg-dot--body"></span><span class="agm-leg-name">正文/工具</span><span class="agm-leg-pct">' + t.bodyPct + '%</span><span class="agm-leg-tok">' + fmtTok(t.bodyTokens) + '</span></span>' +
        '</div>' +
      '</div>' +
      '<div class="agm-div"></div>' +
      '<div class="agm-sec"><span class="agm-sec-title">会话</span><span class="agm-sec-meta">' + s.turns + ' 轮 · ' + s.steps + ' 步</span></div>' +
      '<div class="agm-bar-block" style="margin-top:0">' +
        '<div class="agm-bar-head"><span class="agm-lbl">上下文</span><span class="agm-ctx-num" data-tone="' + data.tones.ctx + '">' + fmtTok(s.contextUsed) + '<span class="agm-ctx-num-dim"> / ' + fmtLimit(s.contextLimit) + '</span> (' + s.contextPct + '%)</span></div>' +
        '<div class="agm-track" aria-hidden="true"><div class="agm-ctx-fill" data-tone="' + data.tones.ctx + '" style="width:' + s.contextPct + '%"></div></div>' +
        '<div class="agm-foot"><span class="agm-remain">剩余 ' + fmtTok(s.contextRemain) + '</span><span class="agm-cache" data-tone="' + data.tones.cache + '"><span class="agm-cache-lbl">缓存</span>' + cacheText + '</span></div>' +
      '</div>';
  }

  function positionPopover(btn) {
    const rect = btn.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;
    const popW = popoverEl.offsetWidth || Math.min(352, window.innerWidth - 20);
    const popH = popoverEl.offsetHeight || 220;
    const left = Math.max(10, Math.min(window.innerWidth - popW - 10, rect.left));
    const spaceAbove = rect.top - 10;
    const top = spaceAbove >= popH
      ? rect.top - popH - 10
      : Math.max(10, Math.min(window.innerHeight - popH - 10, rect.bottom + 10));
    popoverEl.style.left = Math.round(left) + 'px';
    popoverEl.style.top = Math.round(top) + 'px';
    popoverEl.style.bottom = 'auto';
  }

  function openCard(btn, convId) {
    clearTimeout(closeTimer);
    activeTrigger = btn;
    activeConvId = convId;
    const data = latestByConv.get(convId) || latestByConv.get('');
    if (!data || !data.hasData) return;
    syncThemeClass();
    renderPopover(data);
    popoverEl.dataset.open = 'true';
    positionPopover(btn);
    requestAnimationFrame(() => {
      if (popoverEl.dataset.open === 'true' && activeTrigger === btn) positionPopover(btn);
    });
  }

  function hideCard(force = false) {
    if (pinned && !force) return;
    popoverEl.dataset.open = 'false';
    if (force) {
      pinned = false;
      activeTrigger = null;
      refreshAllButtons();
    }
  }

  function scheduleHide() {
    if (pinned) return;
    clearTimeout(closeTimer);
    closeTimer = setTimeout(() => hideCard(false), 180);
  }

  popoverEl.addEventListener('pointerenter', () => clearTimeout(closeTimer));
  popoverEl.addEventListener('pointerleave', scheduleHide);

  const onDocClick = (e) => {
    if (!pinned) return;
    if (popoverEl.contains(e.target) || (activeTrigger && activeTrigger.contains(e.target))) return;
    hideCard(true);
  };
  const onDocKey = (e) => {
    if (e.key === 'Escape' && popoverEl.dataset.open === 'true') hideCard(true);
  };
  document.addEventListener('pointerdown', onDocClick, true);
  document.addEventListener('keydown', onDocKey, true);

  function ensureMounted() {
    const liveFooters = findMainFooters();
    const seen = new Set();
    for (const { footer, convId } of liveFooters) {
      seen.add(footer);
      let entry = mounted.get(footer);
      if (!entry || !entry.btn.isConnected) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'agm-trigger';
        btn.setAttribute(WIDGET_ATTR, '1');
        btn.style.display = 'none';
        btn.addEventListener('pointerenter', () => openCard(btn, mounted.get(footer)?.convId || ''));
        btn.addEventListener('pointerleave', scheduleHide);
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const currentId = mounted.get(footer)?.convId || '';
          if (pinned && activeTrigger === btn) {
            hideCard(true);
          } else {
            pinned = true;
            openCard(btn, currentId);
            refreshAllButtons();
          }
        });
        footer.appendChild(btn);
        entry = { btn, convId };
        mounted.set(footer, entry);
      } else {
        entry.convId = convId;
      }
    }
    for (const [footer, entry] of mounted.entries()) {
      if (!seen.has(footer)) {
        if (activeTrigger === entry.btn) hideCard(true);
        entry.btn.remove();
        mounted.delete(footer);
      }
    }
    return liveFooters.map((f) => f.convId).filter(Boolean);
  }

  function refreshAllButtons() {
    for (const [, entry] of mounted.entries()) {
      const data = latestByConv.get(entry.convId) || latestByConv.get('');
      renderButton(entry.btn, data);
    }
    if (popoverEl.dataset.open === 'true' && activeTrigger && activeTrigger.isConnected) {
      const data = latestByConv.get(activeConvId) || latestByConv.get('');
      if (data && data.hasData) {
        renderPopover(data);
        positionPopover(activeTrigger);
      }
    }
  }

  // Local 1s tick keeps elapsed duration / waiting timer smooth without backend spam.
  const tickTimer = setInterval(() => {
    if (Date.now() - lastHeartbeat > WATCHDOG_MS) {
      runtime.destroy();
      return;
    }
    ensureMounted();
    refreshAllButtons();
  }, 1000);

  const runtime = {
    version: VERSION,
    getState() {
      lastHeartbeat = Date.now();
      return { mounted: mounted.size, convIds: ensureMounted() };
    },
    update(payloadByConv) {
      lastHeartbeat = Date.now();
      const convIds = ensureMounted();
      latestByConv = new Map(Object.entries(payloadByConv || {}));
      refreshAllButtons();
      return { mounted: mounted.size, convIds };
    },
    destroy() {
      clearInterval(tickTimer);
      clearTimeout(closeTimer);
      document.removeEventListener('pointerdown', onDocClick, true);
      document.removeEventListener('keydown', onDocKey, true);
      for (const [, entry] of mounted.entries()) entry.btn.remove();
      mounted.clear();
      popoverEl.remove();
      styleEl.remove();
      delete window[ROOT_KEY];
    },
  };

  window[ROOT_KEY] = runtime;
  return runtime.getState();
})();`;
}
