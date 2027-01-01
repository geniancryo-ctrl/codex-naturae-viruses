// Unified Interactive Museum Engine for Codex Naturae (all 5 volumes)
import { LIBRARY_META, VOLUMES } from './data/catalog.js';
import { mountSpecimen3D } from './viewer3d.js?v=13';
import { getSpecimenSplatConfig } from './presets3d.js?v=10';
import { createMuseumSound } from './sound.js?v=1';

const STORAGE_LANG_KEY = 'codex_lang';
const STORAGE_COL_PREFIX = 'codex_collection_';
const STORAGE_LAYOUT_PREFIX = 'codex_layout_';

function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getBrandMarkSVG() {
  return `<svg class="brand-mark" viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <path d="M18 9C14 6.5 8.5 6.8 4.5 9.2V27.5C8.5 25.1 14 25.1 18 28C22 25.1 27.5 25.1 31.5 27.5V9.2C27.5 6.8 22 6.5 18 9Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M18 9V28" stroke="currentColor" stroke-width="1.3"/>
    <circle cx="18" cy="17.5" r="2.1" fill="currentColor" opacity="0.8"/>
    <path d="M12.5 14C10.5 13.5 9 13.6 7.5 14.3M12.5 19C10.5 18.5 9 18.6 7.5 19.3M23.5 14C25.5 13.5 27 13.6 28.5 14.3M23.5 19C25.5 18.5 27 18.6 28.5 19.3" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" opacity="0.55"/>
  </svg>`;
}

function getSunburstSVG() {
  const rays = [];
  const total = 72;
  for (let i = 0; i < total; i++) {
    const deg = (i * 360) / total;
    const rad = (deg * Math.PI) / 180;
    const r0 = i % 6 === 0 ? 52 : 66;
    const r1 = i % 6 === 0 ? 194 : (i % 2 === 0 ? 182 : 168);
    const x1 = (210 + Math.cos(rad) * r0).toFixed(1);
    const y1 = (210 + Math.sin(rad) * r0).toFixed(1);
    const x2 = (210 + Math.cos(rad) * r1).toFixed(1);
    const y2 = (210 + Math.sin(rad) * r1).toFixed(1);
    const op = i % 6 === 0 ? '0.68' : '0.32';
    const sw = i % 6 === 0 ? '1.1' : '0.7';
    rays.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="currentColor" stroke-width="${sw}" opacity="${op}"/>`);
  }
  return `<svg class="hero-sunburst" viewBox="0 0 420 420" fill="none" aria-hidden="true">
    ${rays.join('')}
    <circle cx="210" cy="210" r="196" stroke="currentColor" stroke-width="0.9" opacity="0.5"/>
    <circle cx="210" cy="210" r="144" stroke="currentColor" stroke-width="0.6" stroke-dasharray="3 5" opacity="0.35"/>
    <polygon points="210,4 216,14 210,24 204,14" fill="currentColor" opacity="0.68"/>
    <polygon points="210,396 216,406 210,416 204,406" fill="currentColor" opacity="0.68"/>
    <polygon points="4,210 14,204 24,210 14,216" fill="currentColor" opacity="0.68"/>
    <polygon points="396,210 406,204 416,210 406,216" fill="currentColor" opacity="0.68"/>
  </svg>`;
}

function getNautilusSpiralSVG() {
  // Delicate champagne-brass logarithmic spiral & chamber septa arcs for Volume VII Hero backdrop
  const pts = [];
  const septa = [];
  for (let i = 0; i <= 140; i++) {
    const t = i / 140;
    const ang = t * 3.1 * Math.PI * 2;
    const r = 8 * Math.exp(0.185 * ang);
    if (r > 192) break;
    const x = 210 + r * Math.cos(ang);
    const y = 210 + r * Math.sin(ang);
    pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
    if (i > 12 && i % 7 === 0) {
      const rIn = r * 0.62;
      const x0 = 210 + rIn * Math.cos(ang - 0.14);
      const y0 = 210 + rIn * Math.sin(ang - 0.14);
      septa.push(`<path d="M${x0.toFixed(1)},${y0.toFixed(1)} Q${(210 + r * 0.84 * Math.cos(ang + 0.08)).toFixed(1)},${(210 + r * 0.84 * Math.sin(ang + 0.08)).toFixed(1)} ${x.toFixed(1)},${y.toFixed(1)}" stroke="currentColor" stroke-width="0.8" opacity="0.34"/>`);
    }
  }
  return `<svg class="hero-sunburst hero-nautilus-spiral" viewBox="0 0 420 420" fill="none" aria-hidden="true">
    <circle cx="210" cy="210" r="196" stroke="currentColor" stroke-width="0.85" opacity="0.36"/>
    <circle cx="210" cy="210" r="154" stroke="currentColor" stroke-width="0.6" stroke-dasharray="3 5" opacity="0.28"/>
    <path d="${pts.join(' ')}" stroke="currentColor" stroke-width="1.15" opacity="0.52"/>
    ${septa.join('')}
  </svg>`;
}

export function initBookApp(config, specimens) {
  const byId = Object.fromEntries(specimens.map((s) => [s.id, s]));
  const hero = specimens.find((s) => s.isHero) || specimens[0];
  const currentVol = VOLUMES.find((v) => v.id === config.id);
  const supports3D = config.id !== 'early-life';
  const isTrilobites = config.id === 'trilobites';
  const isCephalopods = config.id === 'cephalopods';
  const isJellyfish = config.id === 'jellyfish';
  const isBlenderVol = isTrilobites || isCephalopods;
  const splitModal3D = config.id === 'viruses' || config.id === 'bacteria' || config.id === 'minerals' || isBlenderVol || isJellyfish;
  const hasHiFi3D = (id) => ((isBlenderVol || isJellyfish) ? true : !!getSpecimenSplatConfig(config.id, id));
  const sound = createMuseumSound(config.id);
  window.addEventListener('beforeunload', () => sound.dispose());
  let activeViewer3D = null;
  let viewerMountToken = 0;
  let lastLabCount = null;
  let toastTimer = 0;
  const allHaveSplat = splitModal3D && !isBlenderVol && !isJellyfish && specimens.every((s) => !!getSpecimenSplatConfig(config.id, s.id));
  const splatBadgeHtml = (id) => (
    !isBlenderVol && !isJellyfish && !allHaveSplat && getSpecimenSplatConfig(config.id, id)
      ? '<span class="splat-demo-pill">✦ 3DGS</span>'
      : ''
  );

  // Build canonical default layout for centerpiece drag-to-swap
  function buildDefaultLayout() {
    if (config.layout === 'plate') {
      const o = config.plateOrder;
      return {
        centerId: hero.id,
        slots: [...o.topRow, ...o.midLeft, ...o.midRight, ...o.bottomRow],
      };
    }
    if (config.layout === 'wall') {
      const others = specimens.filter((s) => !s.isHero);
      let slots;
      if (config.id === 'exoplanets') {
        const rest = others.filter((s) => !s.isBenchmark).map((s) => s.id);
        slots = [
          ...rest.slice(0, 10),
          rest[10], 'e01',
          'e02', rest[11],
          rest[12], rest[13],
          rest[14], rest[15],
          ...rest.slice(16),
        ];
      } else {
        slots = others.map((s) => s.id);
      }
      return { centerId: hero.id, slots };
    }
    if (config.layout === 'pelagic' || config.layout === 'aquarium') {
      return { centerId: null, slots: [] };
    }
    // Constellation (early-life): center medallion starts empty
    const slotPosMap = Object.fromEntries(specimens.map((s) => [s.id, { ...(s.pos || { x: 800, y: 520, s: 1, r: 0 }) }]));
    return { centerId: null, slotPosMap };
  }

  const defaultLayout = buildDefaultLayout();

  function loadSavedLayout() {
    if (config.layout === 'pelagic' || config.layout === 'aquarium') return null;
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_LAYOUT_PREFIX + config.id) || 'null');
      if (!raw) return null;
      if (config.layout === 'constellation') {
        if (raw.centerId && !byId[raw.centerId]) return null;
        if (!raw.slotPosMap || typeof raw.slotPosMap !== 'object') return null;
        return raw;
      }
      if (!byId[raw.centerId] || !Array.isArray(raw.slots)) return null;
      if (raw.slots.length !== defaultLayout.slots.length) return null;
      if (!raw.slots.every((id) => byId[id])) return null;
      const uniq = new Set([raw.centerId, ...raw.slots]);
      if (uniq.size !== specimens.length) return null;
      return raw;
    } catch {
      return null;
    }
  }

  const savedLayout = loadSavedLayout();
  const parseHashOpen = () => {
    const m = location.hash.match(/^#open=([a-zA-Z0-9_-]+)$/);
    return m && byId[m[1]] ? m[1] : null;
  };
  const initialOpenId = parseHashOpen();

  // State
  const state = {
    lang: localStorage.getItem(STORAGE_LANG_KEY) || 'zh',
    activeTab: 'atlas',
    filter: 'all',
    showLabels: config.layout === 'plate',
    collected: new Set(JSON.parse(localStorage.getItem(STORAGE_COL_PREFIX + config.id) || '[]')),
    compareIds: [...(config.scaleConfig.defaultCompareIds || [])],
    scaleMode: (config.id === 'exoplanets' || config.id === 'viruses' || config.id === 'bacteria' || config.id === 'early-life' || isBlenderVol || isJellyfish) ? 'log' : 'linear',
    modalId: initialOpenId,
    modalViewMode: (splitModal3D && initialOpenId && hasHiFi3D(initialOpenId)) ? '3d' : '2d',
    triloAnatomy: false,
    triloVentral: false,
    triloLightMode: 'museum',
    cephSoftBody: true,
    cephCutaway: false,
    cephLightMode: 'gallery',
    jellyAnatomy: false,
    jellyLightMode: 'abyssal',
    aquariumPaused: false,
    aquariumUv: false,
    viewerAutoSpin: true,
    savedViewerPose: null,
    activePreset: null,
    stageExpanded: false,
    loupeEnabled: false,
    speaking: false,
    aboutOpen: false,
    layoutCenterId: savedLayout ? savedLayout.centerId : defaultLayout.centerId,
    layoutSlots: (config.layout === 'constellation' || config.layout === 'pelagic' || config.layout === 'aquarium') ? [] : (savedLayout ? [...savedLayout.slots] : [...defaultLayout.slots]),
    slotPosMap: config.layout === 'constellation'
      ? (savedLayout ? JSON.parse(JSON.stringify(savedLayout.slotPosMap)) : JSON.parse(JSON.stringify(defaultLayout.slotPosMap)))
      : null,
    lastSwappedIds: new Set(),
    searchOpen: false,
    immersiveOpen: false,
    immersiveIdx: 0,
    immersiveTimer: null,
    quiz: { current: null, options: [], answered: null, streak: 0, total: 0, correct: 0 },
    zoom: 1,
    panX: 0,
    panY: 0,
    baseFit: 1,
  };

  const t = (zh, en) => (state.lang === 'zh' ? zh : en);
  const sName = (s) => (state.lang === 'zh' ? s.nameZh : s.nameEn);
  const saveCollection = () => {
    localStorage.setItem(STORAGE_COL_PREFIX + config.id, JSON.stringify([...state.collected]));
  };
  const showToast = (msg) => {
    let el = document.getElementById('museumToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'museumToast';
      el.className = 'museum-toast';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  };
  const speakIconHtml = (active) => active
    ? '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="3.5" y="3.5" width="9" height="9" rx="1.6" fill="currentColor"/></svg>'
    : '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M11 5L6 9H3v6h3l5 4V5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
  const stopSpeech = () => {
    try { window.speechSynthesis?.cancel(); } catch {}
    state.speaking = false;
    const btn = document.getElementById('speakMonoBtn');
    if (btn) {
      btn.classList.remove('active');
      btn.innerHTML = `${speakIconHtml(false)}<span>${esc(t('听简介', 'Listen'))}</span>`;
    }
  };
  const toggleSpeech = (spec) => {
    if (!spec || !('speechSynthesis' in window)) {
      showToast(t('当前浏览器不支持语音导览', 'Speech narration is unavailable in this browser'));
      return;
    }
    if (state.speaking) {
      stopSpeech();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const firstFact = (state.lang === 'zh' ? spec.factsZh : spec.factsEn)?.[0] || '';
      const text = `${sName(spec)}。${t(spec.summaryZh, spec.summaryEn)} ${firstFact}`;
      const u = new SpeechSynthesisUtterance(text);
      u.lang = state.lang === 'zh' ? 'zh-CN' : 'en-US';
      u.rate = state.lang === 'zh' ? 1.02 : 0.96;
      u.onend = () => stopSpeech();
      u.onerror = () => stopSpeech();
      state.speaking = true;
      const btn = document.getElementById('speakMonoBtn');
      if (btn) {
        btn.classList.add('active');
        btn.innerHTML = `${speakIconHtml(true)}<span>${esc(t('停止朗读', 'Stop'))}</span>`;
      }
      window.speechSynthesis.speak(u);
    } catch {
      stopSpeech();
    }
  };
  const closeModal = () => {
    stopSpeech();
    state.savedViewerPose = null;
    state.stageExpanded = false;
    state.activePreset = null;
    state.triloAnatomy = false;
    state.triloVentral = false;
    state.triloLightMode = 'museum';
    state.cephSoftBody = true;
    state.cephCutaway = false;
    state.cephLightMode = 'gallery';
    state.jellyAnatomy = false;
    state.jellyLightMode = 'abyssal';
    state.modalId = null;
    if (location.hash.startsWith('#open=')) {
      history.replaceState(null, '', location.pathname + location.search);
    }
    render();
  };
  const saveLayout = () => {
    if (config.layout === 'constellation') {
      localStorage.setItem(STORAGE_LAYOUT_PREFIX + config.id, JSON.stringify({
        centerId: state.layoutCenterId,
        slotPosMap: state.slotPosMap,
      }));
    } else {
      localStorage.setItem(STORAGE_LAYOUT_PREFIX + config.id, JSON.stringify({
        centerId: state.layoutCenterId,
        slots: state.layoutSlots,
      }));
    }
  };
  const isCustomLayout = () => {
    if (config.layout === 'pelagic' || config.layout === 'aquarium') return false;
    if (config.layout === 'constellation') return state.layoutCenterId !== null;
    if (state.layoutCenterId !== defaultLayout.centerId) return true;
    return state.layoutSlots.some((id, i) => id !== defaultLayout.slots[i]);
  };
  const resetCenterLayout = () => {
    localStorage.removeItem(STORAGE_LAYOUT_PREFIX + config.id);
    state.layoutCenterId = defaultLayout.centerId;
    if (config.layout === 'constellation') {
      state.slotPosMap = JSON.parse(JSON.stringify(defaultLayout.slotPosMap));
    } else {
      state.layoutSlots = [...defaultLayout.slots];
    }
    state.lastSwappedIds = new Set();
    render();
  };
  const swapWithCenter = (targetId) => {
    if (!targetId || !byId[targetId]) return;
    if (config.layout === 'constellation') {
      if (targetId === state.layoutCenterId) return;
      const oldCenter = state.layoutCenterId;
      const targetPos = state.slotPosMap[targetId];
      if (!targetPos) return;
      if (oldCenter === null) {
        state.layoutCenterId = targetId;
        state.lastSwappedIds = new Set([targetId]);
      } else {
        state.slotPosMap[oldCenter] = { ...targetPos };
        delete state.slotPosMap[targetId];
        state.layoutCenterId = targetId;
        state.lastSwappedIds = new Set([targetId, oldCenter]);
      }
      sound.playAction('swap');
      saveLayout();
      render();
      setTimeout(() => { state.lastSwappedIds.clear(); }, 520);
      return;
    }
    const idx = state.layoutSlots.indexOf(targetId);
    if (idx < 0 || targetId === state.layoutCenterId) return;
    const oldCenter = state.layoutCenterId;
    state.layoutCenterId = targetId;
    state.layoutSlots[idx] = oldCenter;
    state.lastSwappedIds = new Set([targetId, oldCenter]);
    sound.playAction('swap');
    saveLayout();
    render();
    setTimeout(() => { state.lastSwappedIds.clear(); }, 520);
  };

  document.body.dataset.theme = config.id;
  document.body.dataset.layout = config.layout;

  // Build root skeleton
  const root = document.getElementById('app');
  if (!root) return;

  function renderNav() {
    const switcherItems = VOLUMES.map((v) => `
      <a class="switcher-item ${v.id === config.id ? 'current' : ''}" href="${v.href}">
        <span class="switcher-swatch" style="background:${v.themeBg};color:${v.themeAccent};">${v.roman}</span>
        <span class="switcher-info">
          <span class="switcher-title">${esc(t(v.titleZh, v.titleEn))} <em>${esc(v.titleEn)}</em></span>
          <span class="switcher-sub">${v.count} ${esc(t(v.unitZh, v.unitEn))} · ${esc(v.scaleRange)}</span>
        </span>
      </a>
    `).join('');

    const tabBtns = config.tabs.map((tab) => `
      <button class="nav-tab ${state.activeTab === tab.id ? 'active' : ''}" data-tab="${tab.id}" type="button">
        ${esc(t(tab.labelZh, tab.labelEn))}
      </button>
    `).join('');

    return `
      <header class="site-nav" id="siteNav">
        <div class="nav-left">
          <a href="index.html" class="brand-link" title="${esc(t('返回万物息书总览厅', 'Back to Library Portal'))}">
            ${getBrandMarkSVG()}
            <span class="brand-text">
              <span class="brand-zh">${esc(t(config.titleZh, config.titleEn))}</span>
              <span class="brand-en">${esc(config.titleEn)}</span>
            </span>
          </a>
          <div class="switcher-wrap">
            <button class="switcher-btn" id="switcherBtn" type="button" aria-expanded="false" aria-haspopup="menu">
              <span>${esc(t('切换', 'Books'))}</span>
              <svg width="11" height="11" viewBox="0 0 12 12" fill="none"><path d="M3 4.5L6 7.5L9 4.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </button>
            <div class="switcher-menu" id="switcherMenu" role="menu">
              ${switcherItems}
              <div class="switcher-divider"></div>
              <a class="switcher-item" href="index.html">
                <span class="switcher-swatch" style="background:#141a22;color:#d4b982;">✦</span>
                <span class="switcher-info">
                  <span class="switcher-title">${esc(t(LIBRARY_META.titleZh, LIBRARY_META.titleEn))}</span>
                  <span class="switcher-sub">${esc(t('独立静态图鉴', 'Standalone atlas'))}</span>
                </span>
              </a>
            </div>
          </div>
        </div>

        <nav class="nav-tabs" aria-label="Primary Views">${tabBtns}</nav>

        <div class="nav-right">
          <button class="icon-btn" id="soundToggleBtn" type="button" title="${esc(t('切换博物馆环境音效（默认静音）', 'Toggle ambient museum sound (muted by default)'))}" aria-label="Toggle sound" aria-pressed="${sound.isEnabled()}">
            ${sound.isEnabled()
              ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M11 5L6 9H3v6h3l5 4V5Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'
              : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M11 5L6 9H3v6h3l5 4V5Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M22 9l-6 6M16 9l6 6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>'}
          </button>
          <button class="icon-btn" id="openSearchBtn" type="button" title="${esc(t('搜索 (/)' , 'Search (/)'))}" aria-label="Search">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="1.8"/><path d="M20 20L16.2 16.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
          </button>
          <button class="icon-btn" id="langToggleBtn" type="button" title="中文 / English">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.6"/><path d="M3 12h18M12 3c2.5 2.7 4 5.8 4 9s-1.5 6.3-4 9c-2.5-2.7-4-5.8-4-9s1.5-6.3 4-9Z" stroke="currentColor" stroke-width="1.5"/></svg>
            <span>${state.lang === 'zh' ? '中' : 'EN'}</span>
          </button>
          <button class="immersive-cta" id="immersiveBtn" type="button">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><rect x="3" y="6" width="18" height="12" rx="3" stroke="currentColor" stroke-width="1.8"/><circle cx="9.5" cy="12" r="1.8" stroke="currentColor" stroke-width="1.6"/><circle cx="14.5" cy="12" r="1.8" stroke="currentColor" stroke-width="1.6"/></svg>
            <span class="cta-label">${esc(t(currentVol.immersiveLabelZh, currentVol.immersiveLabelEn))}</span>
          </button>
        </div>
      </header>
    `;
  }

  function matchesFilter(spec) {
    if (state.filter === 'all') return true;
    const key = config.filterKey;
    const val = spec[key];
    return Array.isArray(val) ? val.includes(state.filter) : val === state.filter;
  }

  // Paradigm 1: 8×4 Plate (Viruses & Minerals — Reference Image 2)
  function renderPlateView() {
    const slots = state.layoutSlots;
    const centerSpec = byId[state.layoutCenterId] || hero;
    const badge3D = supports3D ? `<span class="badge-3d-subtle">${esc(t(
      isBlenderVol ? '✦ 全卷 Blender 3D' : (allHaveSplat ? '✦ 全卷 3DGS 实景' : (splitModal3D ? '3D 互动' : '3D 可旋转')),
      isBlenderVol ? '✦ Full Blender 3D' : (allHaveSplat ? '✦ Full 3DGS' : (splitModal3D ? '3D Lab' : '3D Orbit'))
    ))}</span>` : '';
    const resetBtn = isCustomLayout()
      ? `<button class="btn-soft" id="resetCenterBtn" type="button">${esc(t('复位中心', 'Reset Center'))}</button>`
      : '';

    const shortOrigin = (s) => `${t(s.eraZh, s.eraEn)} · ${t((s.localityZh || '').split('·')[0].trim(), (s.localityEn || '').split(',')[0].trim())}`;
    const shortCephMeta = (s) => `${t((s.cladeZh || '').split('·')[0].trim(), (s.cladeEn || '').split('·')[0].trim())} · ${esc(s.ageDisplay)}`;

    const makeCell = (id) => {
      const s = byId[id];
      if (!s) return '';
      const dim = !matchesFilter(s) ? 'dimmed' : '';
      const pop = state.lastSwappedIds.has(s.id) ? 'swap-pop' : '';
      const dot = state.collected.has(s.id) ? '<span class="collected-dot"></span>' : '';
      const catTag = isTrilobites && s.catalogNo
        ? `<span class="trilo-cat-tag">${esc(s.catalogNo)}</span>`
        : (isCephalopods && s.catalogNo ? `<span class="ceph-cat-tag">${esc(s.catalogNo)}</span>` : '');
      const originTag = isTrilobites
        ? `<span class="trilo-origin-tag">${esc(shortOrigin(s))}</span>`
        : (isCephalopods ? `<span class="ceph-era-tag">${esc(shortCephMeta(s))}</span>` : '');
      return `
        <button class="plate-cell ${dim} ${pop}" type="button" data-open-id="${s.id}" data-swap-role="slot" aria-label="${esc(sName(s))}">
          ${dot}${catTag}${splatBadgeHtml(s.id)}
          <span class="drop-target-badge">${esc(t('拖放至此交换', 'Drop to swap'))}</span>
          <span class="plate-thumb-wrap">
            <img src="${s.image}" alt="${esc(sName(s))}" loading="eager" draggable="false" />
          </span>
          <span class="plate-name-zh">${esc(sName(s))}</span>
          <span class="plate-latin">${esc(s.latin)}</span>
          ${originTag}
        </button>
      `;
    };

    const heroDim = !matchesFilter(centerSpec) ? 'dimmed' : '';
    const heroPop = state.lastSwappedIds.has(centerSpec.id) ? 'swap-pop' : '';
    const filterChips = config.filters.map((f) => `
      <button class="filter-chip ${state.filter === f.id ? 'active' : ''}" type="button" data-filter="${f.id}">
        ${esc(t(f.labelZh, f.labelEn))}
      </button>
    `).join('');

    return `
      <div class="plate-subheader">
        <div class="plate-meta">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M8 1L9.5 6.5L15 8L9.5 9.5L8 15L6.5 9.5L1 8L6.5 6.5L8 1Z" stroke="currentColor" stroke-width="1.2"/></svg>
          <span>${esc(t(config.countLabelZh, config.countLabelEn))}</span>
          ${badge3D}
          <span class="swap-hint-subtle">${esc(t('拖拽至中心可替换', 'Drag to center to swap'))}</span>
        </div>
        <div class="plate-ornament-title">
          <span class="ornament-line"></span>
          <span>${esc(t(config.plateHeadingZh, config.plateHeadingEn))}</span>
          <span class="ornament-line"></span>
        </div>
        <div class="plate-controls-right">
          ${resetBtn}
          <button class="icon-btn" id="fullscreenBtn" type="button">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>
            <span>${esc(t('放大浏览', 'Fullscreen'))}</span>
          </button>
        </div>
      </div>

      <div class="filter-ribbon">${filterChips}</div>

      <div class="plate-stage">
        <div class="plate-grid">
          ${slots.slice(0, 8).map(makeCell).join('')}
          ${makeCell(slots[8])}${makeCell(slots[9])}
          <button class="plate-hero-cell ${heroDim} ${heroPop}" type="button" data-open-id="${centerSpec.id}" data-swap-role="center" data-drop-zone="center" aria-label="${esc(sName(centerSpec))}">
            ${isTrilobites && centerSpec.catalogNo ? `<span class="trilo-cat-tag" style="top:12px;left:14px;font-size:10.5px;">${esc(centerSpec.catalogNo)}</span>` : ''}
            ${isCephalopods && centerSpec.catalogNo ? `<span class="ceph-cat-tag" style="top:12px;left:14px;font-size:10.5px;">${esc(centerSpec.catalogNo)}</span>` : ''}
            ${splatBadgeHtml(centerSpec.id)}
            <span class="drop-target-badge">${esc(t('松开设为中心标本', 'Drop to set center'))}</span>
            ${isCephalopods ? getNautilusSpiralSVG() : getSunburstSVG()}
            <span class="hero-img-stage">
              <img src="${centerSpec.image}" alt="${esc(sName(centerSpec))}" loading="eager" draggable="false" />
            </span>
            <span class="hero-caption">
              <span class="hero-name-zh" style="display:block;">${esc(sName(centerSpec))}</span>
              <span class="hero-latin" style="display:block;">${esc(centerSpec.latin)}</span>
              ${isTrilobites ? `<span class="trilo-origin-tag" style="margin-top:4px;font-size:11px;">${esc(shortOrigin(centerSpec))}</span>` : ''}
              ${isCephalopods ? `<span class="ceph-era-tag" style="margin-top:4px;font-size:11px;">${esc(shortCephMeta(centerSpec))}</span>` : ''}
            </span>
          </button>
          ${makeCell(slots[12])}${makeCell(slots[13])}
          ${makeCell(slots[10])}${makeCell(slots[11])}
          ${makeCell(slots[14])}${makeCell(slots[15])}
          ${slots.slice(16, 24).map(makeCell).join('')}
        </div>
      </div>
    `;
  }

  // Paradigm 2: 10×4 Panoramic Wall (Bacteria & Exoplanets — Reference Image 1)
  function renderWallView() {
    const slots = state.layoutSlots;
    const centerSpec = byId[state.layoutCenterId] || hero;
    const badge3D = supports3D ? `<span class="badge-3d-subtle">${esc(t(allHaveSplat ? '✦ 全卷 3DGS 实景' : (splitModal3D ? '3D 互动' : '3D 可旋转'), allHaveSplat ? '✦ Full 3DGS' : (splitModal3D ? '3D Lab' : '3D Orbit')))}</span>` : '';
    const resetBtn = isCustomLayout()
      ? `<button class="btn-soft" id="resetCenterBtn" type="button">${esc(t('复位中心', 'Reset Center'))}</button>`
      : '';

    const makeCell = (id) => {
      const s = byId[id];
      if (!s) return '';
      const dim = !matchesFilter(s) ? 'dimmed' : '';
      const pop = state.lastSwappedIds.has(s.id) ? 'swap-pop' : '';
      const benchCls = s.isBenchmark ? 'is-benchmark' : '';
      const benchBadge = s.isBenchmark
        ? `<span class="benchmark-tag">${s.benchmarkSymbol} ${esc(t('基准', 'REF'))}</span>`
        : '';
      const dot = state.collected.has(s.id) ? '<span class="collected-dot"></span>' : '';
      return `
        <button class="wall-cell ${dim} ${pop} ${benchCls}" type="button" data-open-id="${s.id}" data-swap-role="slot" aria-label="${esc(sName(s))}">
          ${dot}${benchBadge}${splatBadgeHtml(s.id)}
          <span class="drop-target-badge">${esc(t('拖放至此交换', 'Drop to swap'))}</span>
          <img src="${s.image}" alt="${esc(sName(s))}" loading="eager" draggable="false" />
          <span class="wall-label">${esc(sName(s))}</span>
        </button>
      `;
    };

    const filterChips = config.filters.map((f) => `
      <button class="filter-chip ${state.filter === f.id ? 'active' : ''}" type="button" data-filter="${f.id}">
        ${esc(t(f.labelZh, f.labelEn))}
      </button>
    `).join('');

    const heroDim = !matchesFilter(centerSpec) ? 'dimmed' : '';
    const heroPop = state.lastSwappedIds.has(centerSpec.id) ? 'swap-pop' : '';
    const heroBenchBadge = centerSpec.isBenchmark
      ? `<span class="benchmark-tag" style="top:14px;right:18px;font-size:11px;padding:2px 8px;">${centerSpec.benchmarkSymbol} ${esc(t('基准', 'REF'))}</span>`
      : '';

    return `
      <div class="plate-subheader" style="padding-bottom:4px;">
        <div class="plate-meta">
          <button class="btn-soft ${state.showLabels ? 'active' : ''}" id="toggleLabelsBtn" type="button">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12Z" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="2.6" stroke="currentColor" stroke-width="1.6"/></svg>
            <span>${esc(t('名字', 'Labels'))}</span>
          </button>
          <span style="opacity:0.75;">${esc(t(config.countLabelZh, config.countLabelEn))}</span>
          ${badge3D}
          <span class="swap-hint-subtle">${esc(t('拖拽至中心可替换', 'Drag to center to swap'))}</span>
        </div>
        <div class="plate-ornament-title">
          <span class="ornament-line"></span>
          <span>${esc(t(config.plateHeadingZh, config.plateHeadingEn))}</span>
          <span class="ornament-line"></span>
        </div>
        <div class="plate-controls-right">
          ${resetBtn}
          <button class="icon-btn" id="fullscreenBtn" type="button">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>
            <span>${esc(t('放大浏览', 'Fullscreen'))}</span>
          </button>
        </div>
      </div>

      <div class="filter-ribbon">${filterChips}</div>

      <div class="wall-stage ${state.showLabels ? 'show-labels' : ''}" id="wallStage">
        <div class="wall-grid">
          ${slots.slice(0, 10).map(makeCell).join('')}
          ${makeCell(slots[10])}${makeCell(slots[11])}
          <button class="wall-hero-cell ${heroDim} ${heroPop} ${centerSpec.isBenchmark ? 'is-benchmark' : ''}" type="button" data-open-id="${centerSpec.id}" data-swap-role="center" data-drop-zone="center" aria-label="${esc(sName(centerSpec))}">
            ${splatBadgeHtml(centerSpec.id)}
            <span class="drop-target-badge">${esc(t('松开设为中心标本', 'Drop to set center'))}</span>
            ${heroBenchBadge}
            <span class="hero-ambient-ring"></span>
            <img src="${centerSpec.image}" alt="${esc(sName(centerSpec))}" loading="eager" draggable="false" />
            <span class="wall-hero-caption">
              <span class="hero-name-zh" style="display:block;">${esc(sName(centerSpec))}</span>
              <span class="hero-latin" style="display:block;">${esc(centerSpec.latin)}</span>
            </span>
          </button>
          ${makeCell(slots[12])}${makeCell(slots[13])}
          ${makeCell(slots[14])}${makeCell(slots[15])}
          ${makeCell(slots[16])}${makeCell(slots[17])}
          ${slots.slice(18, 28).map(makeCell).join('')}
        </div>
      </div>
    `;
  }

  // Paradigm 3: Parchment Circular Constellation (Early Life — Reference Image 3)
  function renderConstellationView() {
    const fc = state.layoutCenterId ? byId[state.layoutCenterId] : null;
    const items = specimens
      .filter((s) => s.id !== state.layoutCenterId)
      .map((s) => {
        const dim = !matchesFilter(s) ? 'dimmed' : '';
        const pop = state.lastSwappedIds.has(s.id) ? 'swap-pop' : '';
        const p = (state.slotPosMap && state.slotPosMap[s.id]) || s.pos || { x: 800, y: 520, s: 1, r: 0 };
        return `
          <button class="constellation-item ${dim} ${pop}" type="button" data-open-id="${s.id}" data-swap-role="slot"
            style="left:${p.x}px; top:${p.y}px; --s:${p.s}; --r:${p.r}deg;"
            aria-label="${esc(sName(s))}">
            <span class="drop-target-badge">${esc(t('交换', 'Swap'))}</span>
            <img src="${s.image}" alt="${esc(sName(s))}" loading="eager" draggable="false" />
            <span class="constellation-label">${esc(sName(s))}</span>
          </button>
        `;
      }).join('');

    const epochChips = config.filters.map((f) => `
      <button class="parchment-pill ${state.filter === f.id ? 'active' : ''}" type="button" data-filter="${f.id}">
        ${esc(t(f.labelZh, f.labelEn))}
      </button>
    `).join('');

    const resetBtn = isCustomLayout()
      ? `<button class="parchment-pill" id="resetCenterBtn" type="button">${esc(t('复位中心', 'Reset Center'))}</button>`
      : '';

    const featuredHtml = fc ? `
      <button class="constellation-featured ${state.lastSwappedIds.has(fc.id) ? 'swap-pop' : ''}" type="button" data-open-id="${fc.id}" data-swap-role="center" aria-label="${esc(sName(fc))}">
        <img src="${fc.image}" alt="${esc(sName(fc))}" loading="eager" draggable="false" />
        <span class="constellation-featured-name">${esc(sName(fc))}</span>
        <span class="constellation-featured-latin">${esc(fc.latin)}</span>
      </button>
    ` : '';

    return `
      <div class="constellation-viewport ${state.showLabels ? 'show-labels' : ''}" id="constellationViewport">
        <div class="constellation-world" id="constellationWorld">
          <svg class="constellation-ring-svg" viewBox="0 0 1600 1040" fill="none" aria-hidden="true">
            <ellipse cx="800" cy="520" rx="260" ry="155" stroke="#8a7248" stroke-width="0.9" stroke-dasharray="4 6"/>
            <ellipse cx="800" cy="520" rx="465" ry="290" stroke="#8a7248" stroke-width="0.65" opacity="0.5"/>
            <ellipse cx="800" cy="520" rx="645" ry="410" stroke="#8a7248" stroke-width="0.55" opacity="0.35"/>
          </svg>
          <div class="constellation-medallion ${fc ? 'has-featured' : ''}" data-drop-zone="center">
            <span class="drop-target-badge">${esc(t('松开置入中心铭牌', 'Drop to feature'))}</span>
            <div class="medallion-kicker">P A L A E O Z O I C A</div>
            <div class="medallion-title">${esc(t('渊息古书', 'PALAEOZOICA'))}</div>
            <div class="medallion-sub">Cambrium · Ordovicium · Silurium</div>
            <div class="medallion-rule"></div>
            ${featuredHtml}
          </div>
          ${items}
        </div>
      </div>

      <div class="floating-bottom-bar">
        <div class="bar-left">
          <button class="parchment-pill ${state.showLabels ? 'active' : ''}" id="toggleLabelsBtn" type="button">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12Z" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="2.6" stroke="currentColor" stroke-width="1.6"/></svg>
            <span>${esc(t('名字', 'Labels'))}</span>
          </button>
          ${epochChips}
          ${resetBtn}
        </div>
        <div class="bar-center-hint">${esc(t('拖古生物至中心可替换 · 点看图鉴 · 滚轮缩放 · 拖空白漫游', 'Drag fossil to center to swap · Click to inspect · Scroll zoom · Drag canvas to pan'))}</div>
        <div class="bar-right">
          <button class="parchment-pill" id="zoomOutBtn" type="button" aria-label="Zoom out">−</button>
          <span class="zoom-readout" id="zoomReadout">${Math.round(state.zoom * 100)}%</span>
          <button class="parchment-pill" id="zoomInBtn" type="button" aria-label="Zoom in">+</button>
          <button class="parchment-pill" id="zoomFitBtn" type="button" title="${esc(t('适配窗口', 'Fit'))}">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>
          </button>
          <button class="parchment-pill" id="openAboutBtn" type="button" title="${esc(t('关于与素材来源', 'About & Sources'))}">${esc(t('来源', 'Info'))}</button>
        </div>
      </div>
    `;
  }

  // Paradigm 4: Sunlit Pelagic Open-Sea Proportional Mural (Vol. VII Cephalopods)
  function renderPelagicView() {
    const items = specimens.map((s) => {
      const dim = !matchesFilter(s) ? 'dimmed' : '';
      const p = s.pelagicPos || { x: 860, y: 500, w: 150, r: 0, dur: 9, delay: 0 };
      return `
        <button class="pelagic-item ${dim}" type="button" data-open-id="${s.id}" data-clade="${esc(s.clade || '')}"
          style="left:${p.x}px; top:${p.y}px; width:${p.w}px; --r:${p.r}deg; --dur:${p.dur}s; --delay:${p.delay}s;"
          aria-label="${esc(sName(s))} (${esc(s.scaleDisplay || '')})">
          <img src="${s.image}" alt="${esc(sName(s))}" loading="eager" draggable="false" />
          <span class="pelagic-label">
            <span class="pelagic-label-name">${esc(sName(s))}</span>
            ${s.scaleDisplay ? `<span class="pelagic-size-pill">${esc(s.scaleDisplay)}</span>` : ''}
          </span>
        </button>
      `;
    }).join('');

    const filterChips = config.filters.map((f) => `
      <button class="pelagic-pill ${state.filter === f.id ? 'active' : ''}" type="button" data-filter="${f.id}">
        ${esc(t(f.labelZh, f.labelEn))}
      </button>
    `).join('');

    return `
      <div class="pelagic-viewport ${state.showLabels ? 'show-labels' : ''}" id="constellationViewport">
        <div class="pelagic-rays" aria-hidden="true"></div>
        <div class="pelagic-world" id="constellationWorld">
          <svg class="pelagic-depth-svg" viewBox="0 0 1720 980" fill="none" aria-hidden="true">
            <path d="M 0 190 Q 430 140 860 190 T 1720 185" stroke="#0d6e7c" stroke-width="0.9" stroke-dasharray="6 10" opacity="0.34"/>
            <path d="M 0 470 Q 430 420 860 475 T 1720 465" stroke="#0d6e7c" stroke-width="0.8" stroke-dasharray="5 12" opacity="0.26"/>
            <path d="M 0 760 Q 430 715 860 765 T 1720 755" stroke="#0d6e7c" stroke-width="0.8" stroke-dasharray="5 12" opacity="0.24"/>
          </svg>
          <div class="pelagic-crest">
            <div class="pelagic-crest-kicker">C E P H A L O P O D A · 6 cm — 13 m</div>
            <div class="pelagic-crest-title">${esc(t('螺息沧书', 'CEPHALOPODA'))}</div>
            <div class="pelagic-crest-sub">${esc(t('34 种古今头足动物 · 海域实际比例群游画卷', '34 Ancient & Living Cephalopods · Proportional Open-Sea Mural'))}</div>
          </div>
          ${items}
        </div>
      </div>

      <div class="floating-bottom-bar pelagic-bottom-bar">
        <div class="bar-left">
          <button class="pelagic-pill ${state.showLabels ? 'active' : ''}" id="toggleLabelsBtn" type="button">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12Z" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="2.6" stroke="currentColor" stroke-width="1.6"/></svg>
            <span>${esc(t('名字', 'Labels'))}</span>
          </button>
          ${filterChips}
        </div>
        <div class="bar-center-hint">${esc(t('滚轮缩放 · 拖空白漫游海域 · 点击查看 3D 游泳与精绘原图', 'Scroll to zoom · Drag sea to pan · Click for 3D swim & fine plate'))}</div>
        <div class="bar-right">
          <button class="pelagic-pill" id="zoomOutBtn" type="button" aria-label="Zoom out">−</button>
          <span class="zoom-readout" id="zoomReadout">${Math.round(state.zoom * 100)}%</span>
          <button class="pelagic-pill" id="zoomInBtn" type="button" aria-label="Zoom in">+</button>
          <button class="pelagic-pill" id="zoomFitBtn" type="button" title="${esc(t('适配窗口', 'Fit'))}">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>
          </button>
          <button class="pelagic-pill" id="openAboutBtn" type="button" title="${esc(t('关于与素材来源', 'About & Sources'))}">${esc(t('来源', 'Info'))}</button>
        </div>
      </div>
    `;
  }

  // Paradigm 5: Luxury Real Aquarium (Vol. VIII — 莹息母书 · MEDUSOZOA)
  function getJellyfishBaseWidth(scaleVal, depth) {
    const logVal = Math.log10(Math.max(1.0, Number(scaleVal) || 20));
    const norm = Math.max(0, Math.min(1, (logVal - 0.35) / (2.35 - 0.35)));
    const base = 68 + Math.pow(norm, 1.05) * 160; // ~68px (2.5 cm) -> ~152px (25 cm) -> ~224px (200 cm)
    const dMult = depth === 'bg' ? 0.78 : (depth === 'mid' ? 0.94 : 1.06);
    return Math.round(base * dMult);
  }

  function renderAquariumSeabedSVG() {
    return `
      <div class="aquarium-seabed" aria-hidden="true">
        <svg viewBox="0 0 1600 320" preserveAspectRatio="none" fill="none">
          <defs>
            <linearGradient id="sbFar" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#072245" stop-opacity="0.72"/>
              <stop offset="100%" stop-color="#020c1c" stop-opacity="0.96"/>
            </linearGradient>
            <linearGradient id="sbMid" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#051731" stop-opacity="0.92"/>
              <stop offset="100%" stop-color="#010712" stop-opacity="1"/>
            </linearGradient>
            <linearGradient id="sbSand" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#0c3252" stop-opacity="0.48"/>
              <stop offset="40%" stop-color="#041326" stop-opacity="0.94"/>
              <stop offset="100%" stop-color="#01060f" stop-opacity="1"/>
            </linearGradient>
            <radialGradient id="sbGlowL" cx="0.2" cy="0.88" r="0.3">
              <stop offset="0%" stop-color="#22c8d8" stop-opacity="0.18"/>
              <stop offset="100%" stop-color="#22c8d8" stop-opacity="0"/>
            </radialGradient>
            <radialGradient id="sbGlowR" cx="0.82" cy="0.86" r="0.28">
              <stop offset="0%" stop-color="#e4b86a" stop-opacity="0.12"/>
              <stop offset="100%" stop-color="#e4b86a" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <!-- Soft underwater seabed light pools -->
          <rect width="1600" height="320" fill="url(#sbGlowL)"/>
          <rect width="1600" height="320" fill="url(#sbGlowR)"/>
          <!-- Distant twilight volcanic canyon ridge -->
          <path d="M0 198 Q120 150 245 182 T510 176 Q660 220 820 195 T1120 162 Q1290 140 1435 178 T1600 160 L1600 320 L0 320 Z" fill="url(#sbFar)"/>
          <!-- Swaying deep-water kelp silhouettes -->
          <g fill="none" stroke-linecap="round">
            <g class="kelp-frond" opacity="0.58">
              <path d="M92 310 C82 252 108 216 94 148 C84 102 102 68 96 34" stroke="#0b3a54" stroke-width="5"/>
              <path d="M92 225 C64 210 56 196 42 184 M96 182 C122 164 134 148 144 132 M94 132 C68 118 62 96 54 78" stroke="#104c68" stroke-width="3.2"/>
            </g>
            <g class="kelp-frond kf-2" opacity="0.52">
              <path d="M158 312 C170 250 148 205 162 152 C172 114 156 80 166 52" stroke="#0b3650" stroke-width="4.2"/>
              <path d="M158 240 C186 226 198 210 206 196 M162 182 C136 168 128 150 120 132" stroke="#145a78" stroke-width="2.6"/>
            </g>
            <g class="kelp-frond kf-3" opacity="0.56">
              <path d="M1445 314 C1432 248 1456 202 1442 138 C1432 96 1448 64 1440 28" stroke="#0c3c58" stroke-width="5"/>
              <path d="M1442 228 C1412 212 1400 198 1388 184 M1446 172 C1474 158 1486 142 1496 122 M1440 122 C1416 106 1408 88 1402 68" stroke="#166080" stroke-width="3"/>
            </g>
            <g class="kelp-frond kf-2" opacity="0.46">
              <path d="M1516 312 C1528 260 1506 218 1520 166 C1528 134 1516 104 1522 76" stroke="#092f48" stroke-width="4"/>
            </g>
          </g>
          <!-- Branching gorgonian sea fans & coral accents -->
          <g stroke-linecap="round" fill="none" opacity="0.62">
            <path d="M292 276 L290 228 M290 246 L268 220 M290 238 L314 212 M268 220 L254 198 M268 220 L278 196 M314 212 L308 186 M314 212 L334 196" stroke="#1c6486" stroke-width="2.4"/>
            <path d="M1262 280 L1264 224 M1264 248 L1238 222 M1264 238 L1292 214 M1238 222 L1224 198 M1292 214 L1308 190 M1264 224 L1266 192" stroke="#1d6d88" stroke-width="2.4"/>
            <path d="M746 284 L744 252 M744 264 L728 244 M744 260 L762 242" stroke="#1c5474" stroke-width="2"/>
          </g>
          <!-- Mid-ground basalt rock formations -->
          <path d="M0 246 Q95 212 195 232 Q310 258 430 242 Q550 224 670 252 Q810 278 960 248 Q1090 222 1215 240 Q1345 258 1465 224 Q1540 206 1600 228 L1600 320 L0 320 Z" fill="url(#sbMid)"/>
          <!-- Soft bioluminescent coral polyps & gold sand sparkles -->
          <g fill="#42e0f5" opacity="0.52">
            <circle cx="254" cy="198" r="2.2"/><circle cx="278" cy="196" r="1.8"/><circle cx="308" cy="186" r="2.0"/><circle cx="334" cy="196" r="1.7"/>
            <circle cx="1224" cy="198" r="2.2"/><circle cx="1266" cy="192" r="2.0"/><circle cx="1308" cy="190" r="1.8"/>
          </g>
          <g fill="#e4c384" opacity="0.34">
            <circle cx="468" cy="276" r="1.8"/><circle cx="512" cy="284" r="1.4"/><circle cx="942" cy="274" r="1.8"/><circle cx="1010" cy="282" r="1.5"/>
          </g>
          <!-- Foreground sandy ripple bed -->
          <path d="M0 276 Q260 256 540 278 T1080 274 T1600 272 L1600 320 L0 320 Z" fill="url(#sbSand)"/>
          <path d="M120 292 Q320 282 540 292 M780 290 Q980 280 1200 290" stroke="rgba(128,224,248,0.14)" stroke-width="1.2"/>
        </svg>
      </div>
    `;
  }

  function renderAquariumView() {
    const primaryItems = specimens.map((s, idx) => {
      const aq = s.aquarium || { laneX: 10 + (idx * 13) % 82, startY: 15 + (idx * 19) % 72, depth: 'mid', speed: 15, pulseHz: 0.58, swayAmp: 16, tilt: 0 };
      const dim = !matchesFilter(s) ? 'dimmed' : '';
      const baseW = getJellyfishBaseWidth(s.scaleValue, aq.depth);
      const pulseDur = (1.0 / Math.max(0.32, aq.pulseHz || 0.55)).toFixed(2);
      const pulseDelay = (-((idx * 0.43) % 2.4)).toFixed(2);
      return `
        <button class="aquarium-jelly depth-${aq.depth} ${dim}" type="button"
          data-open-id="${s.id}" data-primary="1" data-scale-w="${baseW}"
          data-lane-x="${aq.laneX}" data-start-y="${aq.startY}" data-speed="${aq.speed}"
          data-pulse-hz="${aq.pulseHz}" data-sway-amp="${aq.swayAmp}" data-tilt="${aq.tilt}"
          style="width:${baseW}px; --pulse-dur:${pulseDur}s; --pulse-delay:${pulseDelay}s;"
          aria-label="${esc(sName(s))} (${esc(s.scaleDisplay || '')})">
          <img src="${s.image}" alt="${esc(sName(s))}" loading="eager" draggable="false" />
          <span class="aquarium-label">
            <span class="aquarium-label-name">${esc(sName(s))}</span>
            ${s.scaleDisplay ? `<span class="aquarium-size-pill">${esc(s.scaleDisplay)}</span>` : ''}
          </span>
        </button>
      `;
    });

    const companions = (config.aquariumCompanions || []).map((c, idx) => {
      const s = byId[c.speciesId];
      if (!s) return '';
      const dim = !matchesFilter(s) ? 'dimmed' : '';
      const baseW = getJellyfishBaseWidth(s.scaleValue, c.depth);
      const pulseDur = (1.0 / Math.max(0.32, c.pulseHz || 0.55)).toFixed(2);
      const pulseDelay = (-((idx * 0.67 + 0.3) % 2.6)).toFixed(2);
      return `
        <button class="aquarium-jelly depth-${c.depth} ${dim}" type="button"
          data-open-id="${s.id}" data-companion="1" data-scale-w="${baseW}"
          data-lane-x="${c.laneX}" data-start-y="${c.startY}" data-speed="${c.speed}"
          data-pulse-hz="${c.pulseHz}" data-sway-amp="${c.swayAmp}" data-tilt="${c.tilt}"
          style="width:${baseW}px; --pulse-dur:${pulseDur}s; --pulse-delay:${pulseDelay}s;"
          aria-label="${esc(sName(s))} (${esc(s.scaleDisplay || '')})">
          <img src="${s.image}" alt="${esc(sName(s))}" loading="eager" draggable="false" />
          <span class="aquarium-label">
            <span class="aquarium-label-name">${esc(sName(s))}</span>
            ${s.scaleDisplay ? `<span class="aquarium-size-pill">${esc(s.scaleDisplay)}</span>` : ''}
          </span>
        </button>
      `;
    });

    const filterChips = config.filters.map((f) => `
      <button class="aquarium-pill ${state.filter === f.id ? 'active' : ''}" type="button" data-filter="${f.id}">
        ${esc(t(f.labelZh, f.labelEn))}
      </button>
    `).join('');

    return `
      <div class="aquarium-viewport ${state.showLabels ? 'show-labels' : ''} ${state.aquariumUv ? 'uv-mode' : ''} ${state.aquariumPaused ? 'is-paused' : ''}" id="aquariumViewport">
        <div class="aquarium-caustics" aria-hidden="true"></div>
        ${renderAquariumSeabedSVG()}
        <canvas id="aquariumAmbientCanvas" aria-hidden="true"></canvas>
        <div class="aquarium-crest">
          <div class="aquarium-crest-kicker">M E D U S O Z O A · 2.5 cm — 200 cm</div>
          <div class="aquarium-crest-title">${esc(t('莹息母书 · 世界水母水族箱', 'MEDUSOZOA AQUARIUM'))}</div>
          <div class="aquarium-crest-sub">${esc(t('20 种世界知名水母（32 枚群游）· 真实伞径比例实时上浮', '20 Iconic World Jellyfish (32 Live Schooling) · Scale-Proportional Ascent'))}</div>
        </div>
        <div class="aquarium-stage" id="aquariumStage">
          ${companions.join('')}${primaryItems.join('')}
        </div>
      </div>

      <div class="floating-bottom-bar aquarium-bottom-bar">
        <div class="bar-left">
          <button class="aquarium-pill ${state.showLabels ? 'active' : ''}" id="toggleLabelsBtn" type="button">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12Z" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="2.6" stroke="currentColor" stroke-width="1.6"/></svg>
            <span>${esc(t('名字', 'Labels'))}</span>
          </button>
          ${filterChips}
        </div>
        <div class="bar-center-hint">${esc(t('点击水波激起气泡 · 悬停定格单枚水母 · 点击进入 3D 荧光水族舱', 'Click water for ripples · Hover to hold · Click for 3D bioluminescent view'))}</div>
        <div class="bar-right">
          <button class="aquarium-pill ${state.aquariumPaused ? 'active' : ''}" id="pauseAquariumBtn" type="button">${esc(state.aquariumPaused ? t('继续游动', 'Resume') : t('定格观察', 'Pause'))}</button>
          <button class="aquarium-pill ${state.aquariumUv ? 'active' : ''}" id="toggleUvBtn" type="button">${esc(t('紫外荧光', 'UV Glow'))}</button>
          <button class="aquarium-pill" id="openAboutBtn" type="button" title="${esc(t('关于与素材来源', 'About & Sources'))}">${esc(t('来源', 'Info'))}</button>
        </div>
      </div>
    `;
  }

  function renderJellyfishDepthStudio(tc) {
    const bandsHtml = tc.zones.map((z) => {
      const list = specimens.filter((s) => s.depthZone === z.id).sort((a, b) => a.depthMidM - b.depthMidM);
      const cards = list.map((s) => `
        <button class="mini-card" type="button" data-open-id="${s.id}" style="background:rgba(4,16,36,0.78);border-color:rgba(128,224,248,0.22);">
          <span class="mini-card-img"><img src="${s.image}" alt="${esc(sName(s))}" loading="lazy"/></span>
          <span class="mini-card-title">${esc(sName(s))}</span>
          <span class="mini-card-meta">${esc(s.scaleDisplay)} · ~${s.depthMidM} m</span>
        </button>
      `).join('');
      return `
        <section class="depth-band" style="background:${z.bg};">
          <div class="taxonomy-group-head">
            <div>
              <h2 class="taxonomy-group-title" style="color:${z.color};">${esc(t(z.labelZh, z.labelEn))} <span style="opacity:0.55;font-size:15px;">(${list.length})</span></h2>
              <span class="taxonomy-group-note">${esc(t(z.noteZh, z.noteEn))}</span>
            </div>
          </div>
          <div class="taxonomy-specimen-row">${cards}</div>
        </section>
      `;
    }).join('');

    return `
      <div class="depth-studio-wrap">
        <div class="studio-header">
          <h1 class="studio-title">${esc(t(tc.titleZh, tc.titleEn))}</h1>
          <p class="studio-subtitle">${esc(t(tc.subtitleZh, tc.subtitleEn))}</p>
        </div>
        <div class="depth-ruler" aria-hidden="true"></div>
        ${bandsHtml}
      </div>
    `;
  }

  // Secondary View: Taxonomy / Spectrum Scatter / Timeline
  function renderTaxonomyView() {
    const tc = config.taxonomyConfig;
    if (tc.mode === 'scatter') {
      return renderExoplanetScatter(tc);
    }
    if (tc.mode === 'timeline') {
      return renderPaleoTimeline(tc);
    }
    if (tc.mode === 'worldmap') {
      return renderTrilobiteWorldMap(tc);
    }
    if (tc.mode === 'suture_tree') {
      return renderCephalopodSutureStudio(tc);
    }
    if (tc.mode === 'depth_zones') {
      return renderJellyfishDepthStudio(tc);
    }
    const groupsHtml = tc.groups.map((g) => {
      const list = specimens.filter((s) => s[tc.groupKey] === g.id);
      if (!list.length) return '';
      const cards = list.map((s) => `
        <button class="mini-card" type="button" data-open-id="${s.id}">
          <span class="mini-card-img"><img src="${s.image}" alt="${esc(sName(s))}" loading="lazy"/></span>
          <span class="mini-card-title">${esc(sName(s))}</span>
          <span class="mini-card-meta">${esc(s.scaleDisplay || s.formula || s.morphologyZh || '')}</span>
        </button>
      `).join('');
      return `
        <section class="taxonomy-section">
          <div class="taxonomy-group-head">
            <h2 class="taxonomy-group-title">${esc(t(g.labelZh, g.labelEn))} <span style="opacity:0.45;font-size:15px;">(${list.length})</span></h2>
            <span class="taxonomy-group-note">${esc(t(g.noteZh, g.noteEn))}</span>
          </div>
          <div class="taxonomy-specimen-row">${cards}</div>
        </section>
      `;
    }).join('');

    return `
      <div class="studio-wrap">
        <div class="studio-header">
          <h1 class="studio-title">${esc(t(tc.titleZh, tc.titleEn))}</h1>
          <p class="studio-subtitle">${esc(t(tc.subtitleZh, tc.subtitleEn))}</p>
        </div>
        ${groupsHtml}
      </div>
    `;
  }

  function renderExoplanetScatter(tc) {
    const W = 960;
    const H = 500;
    const padL = 74;
    const padR = 38;
    const padT = 36;
    const padB = 62;
    const pw = W - padL - padR;
    const ph = H - padT - padB;

    const minLogT = Math.log10(40);
    const maxLogT = Math.log10(4600);
    const minLogR = Math.log10(0.28);
    const maxLogR = Math.log10(26);

    const xOf = (T) => padL + ((Math.log10(Math.max(40, Math.min(4600, T))) - minLogT) / (maxLogT - minLogT)) * pw;
    const yOf = (R) => padT + ph - ((Math.log10(Math.max(0.28, Math.min(26, R))) - minLogR) / (maxLogR - minLogR)) * ph;

    const xTicks = [50, 100, 200, 255, 500, 1000, 2000, 4000];
    const yTicks = [0.5, 1, 2, 4, 10, 20];

    const hzX0 = xOf(185);
    const hzX1 = xOf(310);

    const nodes = specimens.map((s) => {
      const cx = xOf(s.tempK);
      const cy = yOf(s.radiusRe);
      const r = s.isBenchmark ? 11 : (s.isHero ? 10 : 7.5);
      const label = s.isBenchmark ? `${s.benchmarkSymbol} ${t(s.nameZh.split('（')[0], s.nameEn.split(' (')[0])}` : t(s.nameZh.split('（')[0], s.nameEn.split(' (')[0]);
      const shortLbl = label.length > 12 ? label.slice(0, 12) : label;
      const stroke = s.isBenchmark ? '#d4b982' : 'rgba(255,255,255,0.65)';
      return `
        <g class="scatter-node" data-open-id="${s.id}" transform="translate(${cx.toFixed(1)},${cy.toFixed(1)})">
          ${s.isBenchmark ? `<circle r="17" fill="none" stroke="#d4b982" stroke-width="1.2" stroke-dasharray="3 3" opacity="0.85"/>` : ''}
          <circle r="${r}" fill="${s.accent}" stroke="${stroke}" stroke-width="${s.isBenchmark ? 2 : 1.2}"/>
          <text y="${s.id === 'e01' ? -16 : (s.id === 'e02' ? 22 : -11)}" text-anchor="middle" font-size="11" fill="${s.isBenchmark ? '#d4b982' : '#d8d4c8'}" font-family="var(--font-sans)">${esc(shortLbl)}</text>
        </g>
      `;
    }).join('');

    return `
      <div class="studio-wrap">
        <div class="studio-header">
          <h1 class="studio-title">${esc(t(tc.titleZh, tc.titleEn))}</h1>
          <p class="studio-subtitle">${esc(t(tc.subtitleZh, tc.subtitleEn))}</p>
        </div>
        <div class="scatter-box">
          <svg class="scatter-svg" viewBox="0 0 ${W} ${H}">
            <rect x="${hzX0.toFixed(1)}" y="${padT}" width="${(hzX1 - hzX0).toFixed(1)}" height="${ph}" fill="rgba(121,180,217,0.09)"/>
            <text x="${((hzX0 + hzX1) / 2).toFixed(1)}" y="${padT + 18}" text-anchor="middle" font-size="11" fill="rgba(121,180,217,0.85)">${esc(t('温带宜居带区间', 'Temperate Zone'))}</text>

            ${xTicks.map((tv) => {
              const x = xOf(tv).toFixed(1);
              return `<line x1="${x}" y1="${padT}" x2="${x}" y2="${padT + ph}" stroke="rgba(255,255,255,0.07)"/>
                      <text x="${x}" y="${padT + ph + 22}" text-anchor="middle" font-size="11" fill="rgba(240,236,225,0.58)" font-family="var(--font-mono)">${tv} K</text>`;
            }).join('')}
            ${yTicks.map((rv) => {
              const y = yOf(rv).toFixed(1);
              return `<line x1="${padL}" y1="${y}" x2="${padL + pw}" y2="${y}" stroke="rgba(255,255,255,0.07)"/>
                      <text x="${padL - 12}" y="${Number(y) + 4}" text-anchor="end" font-size="11" fill="rgba(240,236,225,0.58)" font-family="var(--font-mono)">${rv} R⊕</text>`;
            }).join('')}

            <line x1="${padL}" y1="${padT + ph}" x2="${padL + pw}" y2="${padT + ph}" stroke="rgba(240,236,225,0.28)"/>
            <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + ph}" stroke="rgba(240,236,225,0.28)"/>

            <text x="${padL + pw / 2}" y="${H - 12}" text-anchor="middle" font-size="12" fill="rgba(240,236,225,0.72)">${esc(t('平衡温度 (对数刻度, K)', 'Equilibrium Temperature (Log Scale, K)'))}</text>
            <text transform="translate(20, ${padT + ph / 2}) rotate(-90)" text-anchor="middle" font-size="12" fill="rgba(240,236,225,0.72)">${esc(t('行星半径 (地球半径 R⊕)', 'Radius (Earth Radii R⊕)'))}</text>
            ${nodes}
          </svg>
        </div>
      </div>
    `;
  }

  function renderPaleoTimeline(tc) {
    const bands = tc.epochs.map((ep) => {
      const list = specimens.filter((s) => s.epoch === ep.id).sort((a, b) => b.ageMa - a.ageMa);
      return `
        <section class="strata-band">
          <div class="taxonomy-group-head">
            <div>
              <div class="strata-badge">${esc(ep.range)}</div>
              <h2 class="taxonomy-group-title" style="margin-top:4px;">${esc(t(ep.labelZh, ep.labelEn))} (${list.length})</h2>
            </div>
            <span class="taxonomy-group-note">${esc(t(ep.noteZh, ep.noteEn))}</span>
          </div>
          <div class="taxonomy-specimen-row">
            ${list.map((s) => `
              <button class="mini-card" type="button" data-open-id="${s.id}">
                <span class="mini-card-img"><img src="${s.image}" alt="${esc(sName(s))}" loading="lazy"/></span>
                <span class="mini-card-title">${esc(sName(s))}</span>
                <span class="mini-card-meta">~${s.ageMa} Ma · ${esc(s.scaleDisplay)}</span>
              </button>
            `).join('')}
          </div>
        </section>
      `;
    }).join('');

    return `
      <div class="studio-wrap">
        <div class="studio-header">
          <h1 class="studio-title">${esc(t(tc.titleZh, tc.titleEn))}</h1>
          <p class="studio-subtitle">${esc(t(tc.subtitleZh, tc.subtitleEn))}</p>
        </div>
        <div class="timeline-strata">${bands}</div>
      </div>
    `;
  }

  function renderTrilobiteWorldMap(tc) {
    const W = 1000;
    const H = 500;
    const lonX = (lon) => ((lon + 180) / 360) * W;
    const latY = (lat) => ((90 - lat) / 180) * H;
    const eraMap = Object.fromEntries(tc.eras.map((e) => [e.id, e]));

    // Refined simplified equirectangular landmass silhouettes (zero external geojson deps)
    const landPaths = [
      // North America
      'M 86 92 L 145 78 L 218 76 L 265 102 L 292 126 L 312 146 L 284 166 L 258 186 L 236 202 L 216 218 L 204 236 L 194 252 L 178 242 L 154 220 L 138 190 L 122 162 L 96 144 L 78 124 Z',
      // Greenland
      'M 340 42 L 408 38 L 424 72 L 388 98 L 352 88 L 336 62 Z',
      // South America
      'M 244 258 L 294 252 L 348 286 L 372 320 L 356 356 L 332 396 L 312 438 L 296 446 L 282 406 L 270 364 L 250 326 L 234 294 Z',
      // Europe (incl. Scandinavia)
      'M 468 134 L 478 96 L 512 68 L 548 64 L 568 88 L 598 92 L 606 124 L 578 138 L 546 148 L 518 156 L 494 162 L 472 152 Z',
      // UK
      'M 468 118 L 484 114 L 486 132 L 470 134 Z',
      // Africa
      'M 456 178 L 516 172 L 562 186 L 604 218 L 622 252 L 604 296 L 584 342 L 558 378 L 528 384 L 508 338 L 486 286 L 456 266 L 444 228 L 446 196 Z',
      // Madagascar
      'M 622 318 L 636 312 L 638 352 L 624 356 Z',
      // Eurasia / Asia
      'M 578 138 L 606 124 L 598 92 L 624 72 L 692 64 L 786 68 L 878 86 L 912 108 L 882 142 L 856 168 L 832 198 L 796 226 L 764 252 L 732 232 L 702 256 L 672 224 L 642 214 L 604 218 L 562 186 L 578 164 Z',
      // Japan
      'M 862 146 L 878 134 L 886 154 L 872 168 Z',
      // SE Asia / Indonesia arc
      'M 784 266 L 814 274 L 842 282 L 812 288 L 782 280 Z',
      // Australia
      'M 822 318 L 892 308 L 932 338 L 926 378 L 892 396 L 842 386 L 814 358 Z',
      // New Zealand
      'M 952 406 L 966 396 L 962 422 L 946 426 Z',
    ];

    // Gentle manual screen-space offsets for tightly clustered classic beds so all 25 pins & labels sit cleanly
    const pinOffsets = {
      hero: [-52, -26],
      t18: [-66, 16],
      t19: [-14, 44],
      t21: [36, -24],
      t22: [30, 26],
      t03: [-38, -18],
      t05: [-32, 24],
      t11: [-10, 34],
      t12: [36, -36],
      t14: [48, -8],
      t20: [12, 24],
      t24: [-36, 4],
      t04: [10, -40],
      t10: [52, -26],
      t15: [-46, -16],
      t13: [-12, -16],
      t16: [34, 18],
      t01: [-28, 16],
      t07: [24, -14],
      t17: [6, 30],
    };

    const gratLines = [];
    for (let lon = -150; lon <= 150; lon += 30) {
      gratLines.push(`<line x1="${lonX(lon).toFixed(1)}" y1="0" x2="${lonX(lon).toFixed(1)}" y2="${H}" stroke="rgba(214,175,118,0.08)" stroke-width="0.7"/>`);
    }
    for (let lat = -60; lat <= 60; lat += 30) {
      const dash = lat === 0 ? 'stroke-dasharray="4 4" stroke="rgba(214,175,118,0.22)"' : 'stroke="rgba(214,175,118,0.08)"';
      gratLines.push(`<line x1="0" y1="${latY(lat).toFixed(1)}" x2="${W}" y2="${latY(lat).toFixed(1)}" ${dash} stroke-width="0.7"/>`);
    }

    const pinsHtml = specimens.map((s) => {
      const [lon, lat] = s.coords || [0, 0];
      const ax = lonX(lon);
      const ay = latY(lat);
      const [ox, oy] = pinOffsets[s.id] || [0, 0];
      const px = Math.max(24, Math.min(W - 24, ax + ox));
      const py = Math.max(24, Math.min(H - 24, ay + oy));
      const col = eraMap[s.era]?.color || '#d6a45e';
      const leader = (ox || oy)
        ? `<line x1="${ax.toFixed(1)}" y1="${ay.toFixed(1)}" x2="${px.toFixed(1)}" y2="${py.toFixed(1)}" stroke="${col}" stroke-width="0.9" stroke-dasharray="2 2" opacity="0.65"/>
           <circle cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="2" fill="${col}" opacity="0.7"/>`
        : '';
      const shortZhMap = {
        hero: '瓦利塞罗虫', t01: '莱德利基虫', t02: '奇异虫', t03: '小油栉虫', t04: '球接子',
        t05: '埃尔拉西亚', t06: '布尔吉斯虫', t07: '新蝙蝠虫', t08: '宽肋虫', t09: '君王等称虫',
        t10: '科氏栉虫', t11: '隐石虫', t12: '三节虫', t13: '圆尾虫', t14: '角尾虫',
        t15: '达德利虫', t16: '槽肋虫', t17: '王冠虫', t18: '双尾虫', t19: '遮阳眼虫',
        t20: '蛙眼虫', t21: '马蹄虫', t22: '剑吻虫', t23: '副隐盾虫', t24: '双裂尾虫',
      };
      const shortNm = state.lang === 'zh' ? (shortZhMap[s.id] || s.nameZh) : s.nameEn.split(' ')[0];
      return `
        <g class="map-pin" data-open-id="${s.id}" role="button" tabindex="0" aria-label="${esc(sName(s))}">
          ${leader}
          <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="10.5" fill="${col}" opacity="0.18"/>
          <circle class="pin-core" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${s.isHero ? 6.5 : 5.2}" fill="${col}" stroke="#14110c" stroke-width="1.5"/>
          <text x="${px.toFixed(1)}" y="${(py - 10).toFixed(1)}" text-anchor="middle" font-size="9.5" fill="#f3ebdc" font-family="var(--font-sans)">${esc(shortNm)}</text>
        </g>
      `;
    }).join('');

    const legendHtml = tc.eras.map((e) => `
      <span class="map-legend-item">
        <span class="map-legend-swatch" style="background:${e.color};"></span>
        <span>${esc(t(e.labelZh, e.labelEn))} <em style="opacity:0.6;font-style:normal;">(${e.range})</em></span>
      </span>
    `).join('');

    const bandsHtml = tc.eras.map((ep) => {
      const list = specimens.filter((s) => s.era === ep.id).sort((a, b) => b.ageMa - a.ageMa);
      return `
        <section class="strata-band">
          <div class="taxonomy-group-head">
            <div>
              <div class="strata-badge" style="color:${ep.color};border-color:${ep.color}55;">${esc(ep.range)}</div>
              <h2 class="taxonomy-group-title" style="margin-top:4px;">${esc(t(ep.labelZh, ep.labelEn))} (${list.length})</h2>
            </div>
            <span class="taxonomy-group-note">${esc([...new Set(list.map((s) => t(s.localityZh.split('·')[0].trim(), s.localityEn.split(',')[0].trim())))].join(' · '))}</span>
          </div>
          <div class="taxonomy-specimen-row">
            ${list.map((s) => `
              <button class="mini-card" type="button" data-open-id="${s.id}">
                <span class="mini-card-img"><img src="${s.image}" alt="${esc(sName(s))}" loading="lazy"/></span>
                <span class="mini-card-title">${esc(sName(s))}</span>
                <span class="mini-card-meta">${esc(s.catalogNo)} · ${esc(s.ageDisplay)} · ${esc(s.scaleDisplay)}</span>
              </button>
            `).join('')}
          </div>
        </section>
      `;
    }).join('');

    return `
      <div class="studio-wrap">
        <div class="studio-header">
          <h1 class="studio-title">${esc(t(tc.titleZh, tc.titleEn))}</h1>
          <p class="studio-subtitle">${esc(t(tc.subtitleZh, tc.subtitleEn))}</p>
        </div>
        <div class="worldmap-stage">
          <svg class="worldmap-svg" viewBox="0 0 ${W} ${H}" aria-label="${esc(t('全球三叶虫化石产区图', 'Global Trilobite Locality Map'))}">
            <rect width="${W}" height="${H}" fill="#14120e" rx="10"/>
            ${gratLines.join('')}
            ${landPaths.map((d) => `<path d="${d}" fill="rgba(214,175,118,0.13)" stroke="rgba(214,175,118,0.34)" stroke-width="1"/>`).join('')}
            <text x="${lonX(-5.1) - 18}" y="${latY(30.9) + 78}" text-anchor="middle" font-size="9" fill="rgba(214,164,94,0.68)" font-family="var(--font-mono)">MOROCCO ×5</text>
            ${pinsHtml}
          </svg>
          <div class="map-legend">${legendHtml}</div>
        </div>
        <div class="worldmap-region-grid">${bandsHtml}</div>
      </div>
    `;
  }

  function renderCephalopodSutureStudio(tc) {
    const wavePaths = {
      nautiloid: 'M 4 28 Q 50 48 96 28 Q 142 8 188 28 Q 230 46 256 28',
      goniatitic: 'M 4 30 L 34 10 L 62 46 L 92 10 L 122 46 L 152 10 L 182 46 L 212 10 L 240 42 L 256 28',
      ceratitic: 'M 4 28 Q 22 6 40 28 L 46 42 L 50 35 L 54 44 L 58 35 L 62 43 L 66 35 L 70 42 L 76 28 Q 94 6 112 28 L 118 42 L 122 35 L 126 44 L 130 35 L 134 43 L 138 35 L 142 42 L 148 28 Q 166 6 184 28 L 190 42 L 194 35 L 198 44 L 202 35 L 206 43 L 210 35 L 214 42 L 220 28 Q 238 8 256 28',
      ammonitic: 'M 4 28 C 12 22 14 8 20 14 C 24 4 30 6 32 16 C 36 10 42 18 40 28 C 44 38 48 48 54 40 C 58 50 64 50 66 38 C 72 46 76 36 74 28 C 80 18 82 6 90 12 C 94 2 102 6 104 18 C 110 10 116 20 112 30 C 118 40 122 50 128 40 C 134 50 140 46 142 36 C 148 44 152 34 150 26 C 156 16 160 6 166 14 C 172 4 178 8 180 18 C 186 10 192 22 188 30 C 194 40 198 50 206 40 C 212 50 218 44 220 34 C 226 42 232 32 230 24 C 236 12 246 12 256 28',
    };
    const cardsHtml = tc.sutures.map((st) => `
      <article class="suture-card">
        <div class="suture-card-head">
          <span class="suture-card-title" style="color:${st.color};">${esc(t(st.labelZh, st.labelEn))}</span>
          <span class="suture-card-era">${esc(t(st.eraZh, st.eraEn))}</span>
        </div>
        <div class="suture-wave-box">
          <svg class="suture-wave-svg" viewBox="0 0 260 56" fill="none" aria-hidden="true">
            <line x1="0" y1="28" x2="260" y2="28" stroke="rgba(16,38,54,0.14)" stroke-width="0.9" stroke-dasharray="3 3"/>
            <path d="${wavePaths[st.id] || wavePaths.nautiloid}" stroke="${st.color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </div>
        <p class="suture-card-note">${esc(t(st.noteZh, st.noteEn))}</p>
      </article>
    `).join('');

    const bandsHtml = tc.eras.map((ep) => {
      const list = specimens.filter((s) => s.era === ep.id).sort((a, b) => b.ageMa - a.ageMa);
      return `
        <section class="strata-band">
          <div class="taxonomy-group-head">
            <div>
              <div class="strata-badge" style="color:${ep.color};border-color:${ep.color}55;">${esc(ep.range)}</div>
              <h2 class="taxonomy-group-title" style="margin-top:4px;">${esc(t(ep.labelZh, ep.labelEn))} (${list.length})</h2>
            </div>
            <span class="taxonomy-group-note">${esc(t('点击标本开启 Blender 3D 与半剖气室', 'Click any specimen for Blender 3D & cutaway'))}</span>
          </div>
          <div class="taxonomy-specimen-row">
            ${list.map((s) => `
              <button class="mini-card" type="button" data-open-id="${s.id}">
                <span class="mini-card-img"><img src="${s.image}" alt="${esc(sName(s))}" loading="lazy"/></span>
                <span class="mini-card-title">${esc(sName(s))}</span>
                <span class="mini-card-meta">${esc(s.catalogNo)} · ${esc(s.ageDisplay)} · ${esc(s.scaleDisplay)}</span>
              </button>
            `).join('')}
          </div>
        </section>
      `;
    }).join('');

    return `
      <div class="studio-wrap">
        <div class="studio-header">
          <h1 class="studio-title">${esc(t(tc.titleZh, tc.titleEn))}</h1>
          <p class="studio-subtitle">${esc(t(tc.subtitleZh, tc.subtitleEn))}</p>
        </div>
        <div class="suture-studio-grid">${cardsHtml}</div>
        <div class="worldmap-region-grid">${bandsHtml}</div>
      </div>
    `;
  }

  // Secondary View: Scale & Property Comparison Studio
  function renderCompareView() {
    const sc = config.scaleConfig;
    const isMohs = sc.mode === 'mohs';

    const selectedSpecs = state.compareIds.map((id) => byId[id]).filter(Boolean);
    const anchors = sc.anchors || [];
    const options = specimens.map((s) => `
      <option value="${s.id}">${esc(sName(s))}${s.isBenchmark ? ` (${s.benchmarkSymbol})` : ''}</option>
    `).join('');

    if (isMohs) {
      const rows = [
        ...selectedSpecs.map((s) => ({
          id: s.id,
          label: sName(s),
          sub: `${s.formula} · ${s.systemZh}`,
          val: s.mohs,
          display: `Mohs ${s.mohsDisplay}`,
          sg: `SG ${s.sgDisplay}`,
          img: s.image,
          removable: true,
        })),
        ...anchors.map((a) => ({
          id: a.id,
          label: t(a.nameZh, a.nameEn),
          sub: t(a.descZh, a.descEn),
          val: a.scaleValue,
          display: `Mohs ${a.scaleValue}`,
          sg: '—',
          img: null,
          removable: false,
        })),
      ].sort((a, b) => a.val - b.val);

      return `
        <div class="studio-wrap">
          <div class="studio-header">
            <h1 class="studio-title">${esc(t('摩氏硬度与相对密度天平', 'Mohs Hardness & Density Comparator'))}</h1>
            <p class="studio-subtitle">${esc(t('添加任意矿物对比其摩氏相对硬度（1–10 级）与比重 (SG)，辅助识别“外柔内重”或“外锋内软”的反差奇观。', 'Compare Mohs hardness (1–10) and specific gravity (SG) side by side alongside fingernail and steel references.'))}</p>
          </div>
          <div class="compare-toolbar">
            <div class="compare-picker">
              <select class="compare-select" id="compareAddSelect">${options}</select>
              <button class="btn-primary" id="compareAddBtn" type="button">+ ${esc(t('加入对比', 'Add'))}</button>
            </div>
            <span style="font-size:12px;color:var(--ink-muted);">${selectedSpecs.length} / 6 ${esc(t('件矿物', 'specimens'))}</span>
          </div>
          <div class="compare-stage">
            <div class="mohs-list">
              ${rows.map((r) => `
                <div class="mohs-row">
                  <div style="display:flex;align-items:center;gap:10px;">
                    ${r.img ? `<img src="${r.img}" alt="" style="width:44px;height:44px;object-fit:contain;flex-shrink:0;"/>` : `<span style="width:44px;height:44px;border-radius:10px;border:1px dashed var(--accent);display:grid;place-items:center;color:var(--accent);font-size:12px;flex-shrink:0;">REF</span>`}
                    <div style="min-width:0;">
                      <div style="font-family:var(--font-serif);font-size:15px;">${esc(r.label)}</div>
                      <div style="font-size:11px;color:var(--ink-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(r.sub)}</div>
                    </div>
                  </div>
                  <div>
                    <div class="mohs-bar-track"><div class="mohs-bar-fill" style="width:${(r.val / 10) * 100}%"></div></div>
                    <div style="display:flex;justify-content:space-between;font-family:var(--font-mono);font-size:10.5px;color:var(--ink-dim);margin-top:4px;"><span>1</span><span>5</span><span>10</span></div>
                  </div>
                  <div style="display:flex;align-items:center;justify-content:flex-end;gap:10px;">
                    <div style="text-align:right;font-family:var(--font-mono);font-size:12px;">
                      <div style="color:var(--accent);">${esc(r.display)}</div>
                      <div style="color:var(--ink-muted);font-size:11px;">${esc(r.sg)}</div>
                    </div>
                    ${r.removable ? `<button class="compare-remove" style="position:static;" data-remove-compare="${r.id}" type="button">×</button>` : ''}
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      `;
    }

    // Proportional Visual Scale Lineup (Viruses, Bacteria, Exoplanets, Early Life)
    const pinnedSet = new Set(sc.pinnedIds || []);
    const allItems = [
      ...selectedSpecs.map((s) => ({
        id: s.id,
        name: sName(s),
        img: s.image,
        val: s.scaleValue,
        display: s.scaleDisplay || `${s.scaleValue} ${sc.unit}`,
        sub: config.id === 'exoplanets'
          ? `${s.tempK} K · ${t(s.distanceLy, s.distanceEn)}`
          : (s.ageDisplay || s.morphologyZh || ''),
        pinned: pinnedSet.has(s.id),
        isAnchor: false,
      })),
      ...anchors.map((a) => ({
        id: a.id,
        name: t(a.nameZh, a.nameEn),
        img: null,
        val: a.scaleValue,
        display: `${a.scaleValue} ${a.unit}`,
        sub: t(a.descZh, a.descEn),
        pinned: true,
        isAnchor: true,
      })),
    ];

    const vals = allItems.map((i) => i.val);
    const maxV = Math.max(...vals, 1);
    const minV = Math.min(...vals, 0.01);

    const sizePx = (v) => {
      if (state.scaleMode === 'linear') {
        return Math.max(12, (v / maxV) * 176);
      }
      const lMin = Math.log10(minV * 0.65);
      const lMax = Math.log10(maxV * 1.15);
      return 38 + ((Math.log10(v) - lMin) / Math.max(0.1, lMax - lMin)) * 138;
    };

    const lineupHtml = allItems.map((item) => {
      const px = Math.round(sizePx(item.val));
      return `
        <div class="compare-slot">
          ${!item.pinned ? `<button class="compare-remove" data-remove-compare="${item.id}" type="button" aria-label="Remove">×</button>` : ''}
          <div class="compare-visual" style="width:${px}px;height:${px}px;">
            ${item.isAnchor
              ? `<div class="compare-anchor-disc" style="width:${px}px;height:${px}px;">${esc(item.val)}</div>`
              : `<img src="${item.img}" alt="${esc(item.name)}" data-open-id="${item.id}" style="cursor:pointer;"/>`}
          </div>
        </div>
      `;
    }).join('');

    const metaHtml = allItems.map((item) => `
      <div class="compare-meta">
        <strong>${item.pinned && config.id === 'exoplanets' ? (item.id === 'e01' ? '⊕ ' : '♂ ') : ''}${esc(item.name)}</strong>
        <span>${esc(item.display)}</span>
        <small>${esc(item.sub)}</small>
      </div>
    `).join('');

    return `
      <div class="studio-wrap">
        <div class="studio-header">
          <h1 class="studio-title">${esc(t(sc.labelZh, sc.labelEn))}</h1>
          <p class="studio-subtitle">${esc(
            config.id === 'exoplanets'
              ? t('地球（⊕ 1.00 R⊕）与火星（♂ 0.53 R⊕）已自动锁定为双基准尺。可在“对数”与“线性真实比例”之间自由切换！', 'Earth (⊕ 1.00 R⊕) and Mars (♂ 0.53 R⊕) are pinned automatically. Switch freely between logarithmic and true linear proportional scale!')
              : t('同台陈列至多 5 枚典藏标本与内置参考基准尺，支持在对数刻度与真实线性比例间切换。', 'Place up to five specimens side-by-side against scientific scale anchors in logarithmic or linear proportion.')
          )}</p>
        </div>

        <div class="compare-toolbar">
          <div class="compare-picker">
            <select class="compare-select" id="compareAddSelect">${options}</select>
            <button class="btn-primary" id="compareAddBtn" type="button">+ ${esc(t('加入对比', 'Add'))}</button>
          </div>
          <div class="compare-picker">
            <button class="btn-soft ${state.scaleMode === 'log' ? 'active' : ''}" data-scale-mode="log" type="button">${esc(t('对数清晰视角', 'Log Scale'))}</button>
            <button class="btn-soft ${state.scaleMode === 'linear' ? 'active' : ''}" data-scale-mode="linear" type="button">${esc(t('真实线性比例', 'True Linear'))}</button>
          </div>
        </div>

        <div class="compare-stage">
          <div class="compare-lineup">${lineupHtml}</div>
          <div class="compare-meta-row">${metaHtml}</div>
        </div>
      </div>
    `;
  }

  // Secondary View: Identification Quiz
  function ensureQuizQuestion() {
    if (state.quiz.current) return;
    const pool = specimens.filter((s) => !s.isBenchmark || specimens.length < 10);
    const target = pool[Math.floor(Math.random() * pool.length)];
    const distractors = specimens
      .filter((s) => s.id !== target.id)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);
    state.quiz.current = target;
    state.quiz.options = [target, ...distractors].sort(() => Math.random() - 0.5);
    state.quiz.answered = null;
  }

  function renderQuizView() {
    ensureQuizQuestion();
    const q = state.quiz;
    const target = q.current;
    const acc = q.total ? Math.round((q.correct / q.total) * 100) : 0;

    return `
      <div class="studio-wrap">
        <div class="studio-header">
          <h1 class="studio-title">${esc(t('博物鉴识练习', 'Specimen Identification Quiz'))}</h1>
          <p class="studio-subtitle">${esc(t('依据图像形态与科学特征线索辨认典藏标本，积累属于你的自然史直觉。', 'Identify specimens from plate silhouettes and concise scientific clues.'))}</p>
        </div>
        <div class="quiz-card">
          <div class="quiz-stats">
            <span>${esc(t('连对', 'Streak'))}: <strong>${q.streak}</strong></span>
            <span>${esc(t('答对', 'Score'))}: <strong>${q.correct}/${q.total}</strong></span>
            <span>${esc(t('正确率', 'Accuracy'))}: <strong>${acc}%</strong></span>
          </div>
          <div class="quiz-stage-img">
            <img src="${target.image}" alt="Mystery specimen" />
          </div>
          <p class="quiz-hint">“${esc(t(target.hintZh, target.hintEn))}”</p>
          <div class="quiz-options">
            ${q.options.map((opt) => {
              let cls = 'quiz-opt';
              if (q.answered) {
                if (opt.id === target.id) cls += ' correct';
                else if (opt.id === q.answered) cls += ' wrong';
              }
              return `<button class="${cls}" type="button" data-quiz-pick="${opt.id}" ${q.answered ? 'disabled' : ''}>
                ${esc(sName(opt))}
              </button>`;
            }).join('')}
          </div>
          ${q.answered ? `
            <div style="margin-top:22px;display:flex;justify-content:center;gap:12px;">
              <button class="btn-soft" type="button" data-open-id="${target.id}">${esc(t('查看完整图鉴', 'Open Monograph'))}</button>
              <button class="btn-primary" type="button" id="quizNextBtn">${esc(t('下一题 →', 'Next →'))}</button>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }

  // Secondary View: My Collection
  function renderCollectionView() {
    const items = [...state.collected].map((id) => byId[id]).filter(Boolean);
    const pct = Math.round((items.length / specimens.length) * 100);
    const r = 34;
    const circ = 2 * Math.PI * r;
    const offset = circ * (1 - pct / 100);

    return `
      <div class="studio-wrap">
        <div class="studio-header">
          <h1 class="studio-title">${esc(t('我的博物典藏', 'My Curated Collection'))}</h1>
          <p class="studio-subtitle">${esc(t('在任意标本图鉴卡中点击“收入典藏”，即可于本机浏览器永久保存你的私人陈列柜。', 'Bookmark any specimen monograph to curate your persistent local gallery cabinet.'))}</p>
        </div>

        <div class="collection-hero">
          <svg width="86" height="86" viewBox="0 0 86 86">
            <circle cx="43" cy="43" r="${r}" fill="none" stroke="rgba(128,128,128,0.22)" stroke-width="5"/>
            <circle cx="43" cy="43" r="${r}" fill="none" stroke="var(--accent)" stroke-width="5"
              stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"
              stroke-linecap="round" transform="rotate(-90 43 43)"/>
            <text x="43" y="48" text-anchor="middle" font-family="var(--font-mono)" font-size="15" fill="var(--ink)">${pct}%</text>
          </svg>
          <div style="flex:1;min-width:180px;">
            <div style="font-family:var(--font-serif);font-size:24px;">${items.length} / ${specimens.length} ${esc(t('枚已收录', 'Collected'))}</div>
            <div style="font-size:13px;color:var(--ink-muted);margin-top:4px;">${esc(t(currentVol.titleZh, currentVol.titleEn))} · ${esc(currentVol.titleEn)}</div>
          </div>
          <div class="collection-actions">
            <button class="btn-soft" id="exportColBtn" type="button">${esc(t('导出 JSON', 'Export JSON'))}</button>
            <button class="btn-soft" id="importColBtn" type="button">${esc(t('导入 JSON', 'Import JSON'))}</button>
            <input type="file" id="importColInput" accept=".json,application/json" hidden />
          </div>
        </div>

        ${items.length ? `
          <div class="taxonomy-specimen-row">
            ${items.map((s) => `
              <button class="mini-card" type="button" data-open-id="${s.id}">
                <span class="mini-card-img"><img src="${s.image}" alt="${esc(sName(s))}"/></span>
                <span class="mini-card-title">${esc(sName(s))}</span>
                <span class="mini-card-meta">${esc(s.latin)}</span>
              </button>
            `).join('')}
          </div>
        ` : `
          <div style="text-align:center;padding:56px 20px;color:var(--ink-muted);">
            <p style="font-family:var(--font-serif);font-size:18px;">${esc(t('典藏柜尚空，去图谱中挑选令你心动的标本吧。', 'Your cabinet awaits its first specimen.'))}</p>
            <button class="btn-primary" style="margin-top:16px;" data-tab="atlas" type="button">${esc(t('返回图谱', 'Explore Atlas'))}</button>
          </div>
        `}
      </div>
    `;
  }

  // Domain-specific spec rows for Monograph Modal
  function getSpecRows(s) {
    if (config.id === 'viruses') {
      return [
        [t('巴尔的摩分类', 'Baltimore Group'), `${s.baltimore}`],
        [t('基因组', 'Genome'), s.genome],
        [t('典型尺寸', 'Dimensions'), s.scaleDisplay],
        [t('包膜特征', 'Envelope'), t(s.envelopeZh, s.envelopeEn)],
        [t('宿主范围', 'Host'), t(s.hostZh, s.hostEn)],
        [t('形态结构', 'Morphology'), t(s.morphologyZh, s.morphologyEn)],
        [t('发现历程', 'Discovered'), s.discovered],
      ];
    }
    if (config.id === 'bacteria') {
      return [
        [t('所属门类', 'Phylum'), t(s.phylumZh, s.phylumEn)],
        [t('革兰氏反应', 'Gram Status'), s.gram],
        [t('细胞尺度', 'Dimensions'), s.scaleDisplay],
        [t('形态特征', 'Morphology'), t(s.morphologyZh, s.morphologyEn)],
        [t('代谢方式', 'Metabolism'), t(s.metabolismZh, s.metabolismEn)],
        [t('生态生境', 'Habitat'), t(s.habitatZh, s.habitatEn)],
      ];
    }
    if (config.id === 'minerals') {
      return [
        [t('化学式', 'Formula'), s.formula],
        [t('晶系分类', 'Crystal System'), `${t(s.systemZh, s.system)}`],
        [t('摩氏硬度', 'Mohs Hardness'), s.mohsDisplay],
        [t('相对密度', 'Specific Gravity'), s.sgDisplay],
        [t('光泽', 'Luster'), t(s.lusterZh, s.lusterEn)],
        [t('传奇产地', 'Classic Locality'), t(s.localityZh, s.localityEn)],
      ];
    }
    if (config.id === 'exoplanets') {
      return [
        [t('行星类别', 'Classification'), t(s.categoryZh, s.categoryEn)],
        [t('行星半径', 'Radius'), s.scaleDisplay],
        [t('行星质量', 'Mass'), s.massDisplay],
        [t('平衡温度', 'Eq. Temperature'), s.tempDisplay],
        [t('公转周期', 'Orbital Period'), s.periodDays],
        [t('距离地球', 'Distance'), t(s.distanceLy, s.distanceEn)],
        [t('母星光谱', 'Host Star'), s.starType],
      ];
    }
    if (config.id === 'trilobites') {
      return [
        [t('馆藏编号', 'Catalog No.'), s.catalogNo],
        [t('所属目级', 'Order'), t(s.orderZh, s.orderEn)],
        [t('地质纪元', 'Epoch'), `${t(s.eraZh, s.eraEn)} (${s.ageDisplay})`],
        [t('胸节数量', 'Thorax Segs'), `${s.segments}`],
        [t('视觉眼型', 'Eye Type'), t(s.eyeTypeZh, s.eyeTypeEn)],
        [t('体长尺度', 'Body Length'), s.scaleDisplay],
        [t('经典产地', 'Locality'), `${t(s.localityZh, s.localityEn)}`],
        [t('产层岩组', 'Formation'), t(s.formationZh, s.formationEn)],
      ];
    }
    if (config.id === 'cephalopods') {
      return [
        [t('馆藏编号', 'Catalog No.'), s.catalogNo],
        [t('分类群', 'Clade'), t(s.cladeZh, s.cladeEn)],
        [t('地质年代', 'Age / Epoch'), `${t(s.eraZh, s.eraEn)} (${s.ageDisplay})`],
        [t('缝合线/内壳', 'Suture / Inner'), t(s.sutureZh, s.sutureEn)],
        [t('壳型构造', 'Shell Form'), t(s.shellFormZh, s.shellFormEn)],
        [t('尺寸尺度', 'Dimensions'), s.scaleDisplay],
        [t('经典产地/海域', 'Locality / Ocean'), t(s.localityZh, s.localityEn)],
        [t('内部剖面', 'Cutaway Feature'), t(s.internalLabelZh, s.internalLabelEn)],
      ];
    }
    if (config.id === 'jellyfish') {
      return [
        [t('馆藏编号', 'Catalog No.'), s.catalogNo],
        [t('分类目群', 'Taxonomy'), t(s.cladeZh, s.cladeEn)],
        [t('栖息水层', 'Depth Zone'), t(s.depthZh, s.depthEn)],
        [t('典型伞径', 'Bell Diameter'), s.scaleDisplay],
        [t('荧光特征', 'Luminescence'), t(s.biolumZh, s.biolumEn)],
        [t('毒性与刺丝', 'Sting / Defense'), t(s.stingZh, s.stingEn)],
        [t('分布海域', 'Distribution'), t(s.habitatZh, s.habitatEn)],
        [t('标志特征', 'Signature Trait'), t(s.featureZh, s.featureEn)],
      ];
    }
    return [
      [t('地质纪元', 'Epoch'), t(s.epochZh, s.epochEn)],
      [t('距今年代', 'Age'), s.ageDisplay],
      [t('分类门类', 'Phylum'), t(s.phylumZh, s.phylumEn)],
      [t('体长估算', 'Length'), s.scaleDisplay],
      [t('化石产地', 'Formation'), t(s.formationZh, s.formationEn)],
      [t('生态食性', 'Ecology'), t(s.dietZh, s.dietEn)],
    ];
  }

  function getGaugeHTML(s) {
    if (config.id === 'minerals') {
      const pct = (s.mohs / 10) * 100;
      return `
        <div class="mono-gauge">
          <div class="gauge-label"><span>${esc(t('摩氏硬度标尺', 'Mohs Scale'))}</span><span>${esc(s.mohsDisplay)} / 10</span></div>
          <div class="gauge-track"><div class="gauge-marker" style="left:${pct.toFixed(1)}%"></div></div>
        </div>
      `;
    }
    if (config.id === 'exoplanets') {
      const tPct = ((Math.log10(Math.max(40, s.tempK)) - Math.log10(40)) / (Math.log10(4600) - Math.log10(40))) * 100;
      return `
        <div class="mono-gauge">
          <div class="gauge-label"><span>${esc(t('热力学温度定位 (40 K — 4,600 K)', 'Temperature Index'))}</span><span>${s.tempK} K</span></div>
          <div class="gauge-track" style="background:linear-gradient(90deg,#5b8ab8,#79b4d9,#d4b982,#d66e4a);"><div class="gauge-marker" style="left:${Math.min(100, Math.max(0, tPct)).toFixed(1)}%"></div></div>
        </div>
      `;
    }
    if (config.id === 'early-life') {
      // 540 Ma (left) -> 415 Ma (right)
      const pct = ((540 - s.ageMa) / (540 - 415)) * 100;
      return `
        <div class="mono-gauge">
          <div class="gauge-label"><span>539 Ma (${esc(t('寒武', 'Cam'))}) → 419 Ma (${esc(t('志留', 'Sil'))})</span><span>~${s.ageMa} Ma</span></div>
          <div class="gauge-track"><div class="gauge-marker" style="left:${Math.min(100, Math.max(0, pct)).toFixed(1)}%"></div></div>
        </div>
      `;
    }
    if (config.id === 'trilobites') {
      // 521 Ma (Cambrian) -> 252 Ma (Permian)
      const pct = ((521 - s.ageMa) / (521 - 252)) * 100;
      return `
        <div class="mono-gauge">
          <div class="gauge-label"><span>521 Ma (${esc(t('寒武纪', 'Cambrian'))}) → 252 Ma (${esc(t('二叠纪', 'Permian'))})</span><span>${esc(s.ageDisplay)}</span></div>
          <div class="gauge-track" style="background:linear-gradient(90deg,#c48a47,#6ba8c9,#78b896,#d9954c,#b87664);"><div class="gauge-marker" style="left:${Math.min(98, Math.max(2, pct)).toFixed(1)}%"></div></div>
        </div>
      `;
    }
    if (config.id === 'cephalopods') {
      // 485 Ma (Ordovician) -> 0 Ma (Recent)
      const pct = ((485 - s.ageMa) / 485) * 100;
      return `
        <div class="mono-gauge">
          <div class="gauge-label"><span>485 Ma (${esc(t('奥陶纪', 'Ordovician'))}) → ${esc(t('现生海洋', 'Recent'))}</span><span>${esc(s.ageDisplay)}</span></div>
          <div class="gauge-track" style="background:linear-gradient(90deg,#a8743a,#b87630,#c25d36,#0d6e7c,#2b5876);"><div class="gauge-marker" style="left:${Math.min(98, Math.max(2, pct)).toFixed(1)}%"></div></div>
        </div>
      `;
    }
    if (config.id === 'jellyfish') {
      // 0 m (surface) -> 4,000 m (midnight abyss) log scale
      const pct = (Math.log10(Math.max(1, s.depthMidM || 10)) / Math.log10(4000)) * 100;
      return `
        <div class="mono-gauge">
          <div class="gauge-label"><span>0 m (${esc(t('透光表层', 'Sunlit'))}) → 4,000 m+ (${esc(t('午夜深渊', 'Abyss'))})</span><span>~${s.depthMidM || 10} m</span></div>
          <div class="gauge-track" style="background:linear-gradient(90deg,#42dcff,#2478cc,#483aa8,#190e44);"><div class="gauge-marker" style="left:${Math.min(98, Math.max(2, pct)).toFixed(1)}%"></div></div>
        </div>
      `;
    }
    const sc = config.scaleConfig;
    const pct = ((Math.log10(Math.max(0.01, s.scaleValue)) - sc.minLog) / (sc.maxLog - sc.minLog)) * 100;
    return `
      <div class="mono-gauge">
        <div class="gauge-label"><span>${esc(t('本卷对数尺度定位', 'Log Scale Position'))}</span><span>${esc(s.scaleDisplay)}</span></div>
        <div class="gauge-track"><div class="gauge-marker" style="left:${Math.min(98, Math.max(2, pct)).toFixed(1)}%"></div></div>
      </div>
    `;
  }

  function renderModals() {
    const s = state.modalId ? byId[state.modalId] : null;
    const isCol = s ? state.collected.has(s.id) : false;
    const isViewing3D = !!(s && supports3D && (!splitModal3D || state.modalViewMode === '3d'));

    const loupeButtonHtml = `
      <button class="loupe-toggle-btn ${state.loupeEnabled ? 'active' : ''}" id="loupeToggleBtn" type="button" aria-pressed="${state.loupeEnabled}" title="${esc(t('切换 2.6× 光学放大镜', 'Toggle 2.6× optical loupe'))}">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none"><circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="1.8"/><path d="M20 20l-3.8-3.8M11 8v6M8 11h6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>
        <span>${esc(t('放大镜', 'Loupe'))}</span>
      </button>
    `;

    const build2DPlateHtml = (spec) => `
      ${loupeButtonHtml}
      <div class="plate2d-stage ${state.loupeEnabled ? 'is-loupe-on' : ''}" id="plate2dStage">
        <img id="plate2dImg" src="${spec.image}" alt="${esc(sName(spec))}" draggable="false" />
        <div class="plate-loupe" id="plateLoupe" hidden></div>
      </div>
    `;

    const visualPaneHtml = (() => {
      if (!s) return '';
      if (!supports3D) {
        return build2DPlateHtml(s);
      }
      const spinIcon = state.viewerAutoSpin
        ? '<svg width="13" height="13" viewBox="0 0 16 16" fill="none"><rect x="4" y="3" width="3" height="10" rx="1" fill="currentColor"/><rect x="9" y="3" width="3" height="10" rx="1" fill="currentColor"/></svg>'
        : '<svg width="13" height="13" viewBox="0 0 16 16" fill="none"><path d="M5 3.2L12.2 8L5 12.8V3.2Z" fill="currentColor"/></svg>';
      const fullIcon = state.stageExpanded
        ? '<svg width="13" height="13" viewBox="0 0 16 16" fill="none"><path d="M6 2v4H2M10 6h4V2M10 14v-4h4M6 10H2v4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
        : '<svg width="13" height="13" viewBox="0 0 16 16" fill="none"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      const viewerTools = `
        <div class="viewer3d-tools">
          <button class="viewer3d-tool-btn" id="viewerZoomInBtn" type="button" title="${esc(t('放大 (+)', 'Zoom in (+)'))}" aria-label="Zoom in">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none"><path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
          </button>
          <button class="viewer3d-tool-btn" id="viewerZoomOutBtn" type="button" title="${esc(t('缩小 (-)', 'Zoom out (-)'))}" aria-label="Zoom out">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none"><path d="M3 8h10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
          </button>
          <button class="viewer3d-tool-btn ${state.viewerAutoSpin ? 'active' : ''}" id="viewerSpinBtn" type="button" title="${esc(t('暂停 / 继续旋转 (空格)', 'Toggle auto-rotate (Space)'))}" aria-label="Toggle auto-rotate">${spinIcon}</button>
          <button class="viewer3d-tool-btn" id="viewerResetBtn" type="button" title="${esc(t('复位视角 (0)', 'Reset view (0)'))}" aria-label="Reset camera">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none"><path d="M3 8a5 5 0 1 1 1.4 3.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M2.5 5.2V8.6H5.9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
          <button class="viewer3d-tool-btn ${state.stageExpanded ? 'active' : ''}" id="viewerFullBtn" type="button" title="${esc(t(state.stageExpanded ? '退出放大舞台' : '放大观察舞台', state.stageExpanded ? 'Restore split panel' : 'Expand 3D stage'))}" aria-label="Expand 3D stage">${fullIcon}</button>
        </div>
      `;
      const presetDefs = isTrilobites
        ? [
            ['front', t('背视', 'Dorsal')],
            ['side', t('侧视', 'Side')],
            ['top', t('头甲', 'Cephalon')],
            ['bottom', t('腹视', 'Ventral')],
          ]
        : isCephalopods
        ? [
            ['side', t('侧视', 'Side')],
            ['aperture', t('壳口', 'Aperture')],
            ['dorsal', t('俯视', 'Dorsal')],
            ['section', t('剖面', 'Section')],
          ]
        : isJellyfish
        ? [
            ['side', t('侧视', 'Side')],
            ['dorsal', t('俯视伞顶', 'Bell Top')],
            ['oral', t('仰视口腕', 'Oral View')],
            ['macro', t('微观近景', 'Macro')],
          ]
        : [
            ['front', t('正面', 'Front')],
            ['side', t('侧面', 'Side')],
            ['top', t('俯视', 'Top')],
            ['bottom', t('仰视', 'Bottom')],
          ];
      const presetsHtml = (solo) => `
        <div class="viewer3d-presets ${solo ? 'is-solo' : ''}" role="group" aria-label="${esc(t('观察视角', 'View presets'))}">
          ${presetDefs.map(([k, lbl]) => `
            <button class="viewer3d-preset-btn ${state.activePreset === k ? 'active' : ''}" type="button" data-view-preset="${k}">${esc(lbl)}</button>
          `).join('')}
        </div>
      `;
      if (!splitModal3D) {
        // Exoplanets: unified approved real-time 3D raymarcher (no split tab)
        return `
          ${viewerTools}
          <div class="viewer3d-stage" id="viewer3dStage"></div>
          <div class="viewer3d-hint is-solo" id="viewer3dHint">${esc(t('拖拽 360° 旋转 · 滚轮缩放 · 双击复位', 'Drag to orbit 360° · Scroll to zoom · Double-click to reset'))}</div>
          ${presetsHtml(true)}
        `;
      }
      const isSplatDemo = !isBlenderVol && !isJellyfish && !!getSpecimenSplatConfig(config.id, s.id);
      const tab2DLabel = isTrilobites ? t('背面原图', 'Dorsal Plate') : ((isCephalopods || isJellyfish) ? t('精绘原图', 'Plate Art') : t('原图图鉴', 'Plate Art'));
      const tab3DLabel = isBlenderVol ? t('✦ Blender 3D', '✦ Blender 3D') : (isJellyfish ? t('✦ 实时 3D', '✦ Live 3D') : (isSplatDemo ? t('✦ 3DGS 实景', '✦ 3DGS') : t('✦ 3D 互动', '✦ 3D Lab')));
      const modeSwitch = `
        <div class="modal-view-switch" role="tablist" aria-label="View Mode">
          <button class="view-switch-btn ${state.modalViewMode === '2d' ? 'active' : ''}" type="button" data-modal-view="2d" role="tab" aria-selected="${state.modalViewMode === '2d'}">${esc(tab2DLabel)}</button>
          <button class="view-switch-btn ${state.modalViewMode === '3d' ? 'active' : ''}" type="button" data-modal-view="3d" role="tab" aria-selected="${state.modalViewMode === '3d'}">${esc(tab3DLabel)}</button>
        </div>
      `;
      if (state.modalViewMode === '2d') {
        return `${modeSwitch}${build2DPlateHtml(s)}`;
      }
      const lightLabelMap = {
        museum: t('馆藏暖光', 'Museum'),
        raking: t('斜射浮雕', 'Raking'),
        amber: t('偏光琥珀', 'Amber'),
      };
      const triloToolsHtml = isTrilobites ? `
        <div class="trilo-anatomy-legend" id="triloAnatomyLegend" ${state.triloAnatomy ? '' : 'hidden'}>
          <span><i class="trilo-leg-dot" style="background:#e6b85c;"></i>${esc(t('头甲 Cephalon', 'Cephalon'))}</span>
          <span><i class="trilo-leg-dot" style="background:#6ec4ad;"></i>${esc(t('胸甲 Thorax', 'Thorax'))}</span>
          <span><i class="trilo-leg-dot" style="background:#d97757;"></i>${esc(t('尾甲 Pygidium', 'Pygidium'))}</span>
        </div>
        <div class="viewer3d-trilo-tools" role="group" aria-label="${esc(t('三叶虫解剖工具', 'Trilobite anatomy tools'))}">
          <button class="trilo-tool-chip ${state.triloAnatomy ? 'active' : ''}" id="triloAnatomyBtn" type="button" aria-pressed="${state.triloAnatomy}">${esc(t('三叶解剖', 'Anatomy'))}</button>
          <button class="trilo-tool-chip ${state.triloVentral ? 'active' : ''}" id="triloVentralBtn" type="button" aria-pressed="${state.triloVentral}">${esc(t('腹面附肢', 'Ventral Limbs'))}</button>
          <button class="trilo-tool-chip" id="triloLightBtn" type="button">${esc(lightLabelMap[state.triloLightMode] || lightLabelMap.museum)}</button>
        </div>
      ` : '';
      const cephLightLabelMap = {
        gallery: t('展厅柔光', 'Gallery'),
        nacre: t('珠光偏振', 'Nacre'),
        abyss: t('深海微光', 'Abyssal'),
      };
      const cephToolsHtml = isCephalopods ? `
        <div class="ceph-cutaway-legend" id="cephCutawayLegend" ${state.cephCutaway ? '' : 'hidden'}>
          ${s.hasExternalShell
            ? `<span><i class="trilo-leg-dot" style="background:#b5883b;"></i>${esc(t('细体管 Siphuncle', 'Siphuncle'))}</span>
               <span><i class="trilo-leg-dot" style="background:#0d6e7c;"></i>${esc(t('珠光气室隔壁', 'Chamber Septa'))}</span>`
            : `<span><i class="trilo-leg-dot" style="background:#0d6e7c;"></i>${esc(t(s.internalLabelZh, s.internalLabelEn))}</span>`}
        </div>
        <div class="viewer3d-ceph-tools" role="group" aria-label="${esc(t('头足解剖工具', 'Cephalopod anatomy tools'))}">
          ${s.hasExternalShell
            ? `<button class="ceph-tool-chip ${state.cephSoftBody ? 'active' : ''}" id="cephSoftBtn" type="button" aria-pressed="${state.cephSoftBody}">${esc(t('活体软躯体', 'Soft Body'))}</button>`
            : ''}
          <button class="ceph-tool-chip ${state.cephCutaway ? 'active' : ''}" id="cephCutawayBtn" type="button" aria-pressed="${state.cephCutaway}">${esc(s.hasExternalShell ? t('半剖气室', 'Cutaway') : t('内壳透视', 'X-Ray Shell'))}</button>
          <button class="ceph-tool-chip" id="cephLightBtn" type="button">${esc(cephLightLabelMap[state.cephLightMode] || cephLightLabelMap.gallery)}</button>
        </div>
      ` : '';
      const jellyLightLabelMap = {
        abyssal: t('深蓝水箱', 'Sapphire'),
        uv_biolum: t('紫外荧光', 'UV Biolum'),
        backlit: t('极光透射', 'Backlit'),
      };
      const jellyToolsHtml = isJellyfish ? `
        <div class="jelly-anatomy-legend" id="jellyAnatomyLegend" ${state.jellyAnatomy ? '' : 'hidden'}>
          <span><i class="trilo-leg-dot" style="background:${esc(s.model3d?.colors?.gonad || '#f09cd8')};"></i>${esc(t('生殖腺 Gonads', 'Gonads'))}</span>
          <span><i class="trilo-leg-dot" style="background:${esc(s.model3d?.colors?.biolum || '#56e0f5')};"></i>${esc(t('感觉棍 / 辐射管', 'Rhopalia & Canals'))}</span>
        </div>
        <div class="viewer3d-jelly-tools" role="group" aria-label="${esc(t('水母解剖与灯光工具', 'Jellyfish anatomy & light tools'))}">
          <button class="jelly-tool-chip ${state.jellyAnatomy ? 'active' : ''}" id="jellyAnatomyBtn" type="button" aria-pressed="${state.jellyAnatomy}">${esc(t('解剖荧光', 'Anatomy Glow'))}</button>
          <button class="jelly-tool-chip" id="jellyLightBtn" type="button">${esc(jellyLightLabelMap[state.jellyLightMode] || jellyLightLabelMap.abyssal)}</button>
        </div>
      ` : '';
      return `
        ${modeSwitch}
        ${viewerTools}
        <div class="viewer3d-stage" id="viewer3dStage"></div>
        <div class="viewer3d-hint" id="viewer3dHint">${esc(t('点击互动 · 拖拽旋转 · 滚轮缩放', 'Click to interact · Drag to orbit · Scroll zoom'))}</div>
        ${triloToolsHtml}${cephToolsHtml}${jellyToolsHtml}
        ${presetsHtml(false)}
        <div class="viewer3d-lab-bar" id="viewerLabBar">
          <span class="viewer3d-status-pill" id="viewer3dStatus">…</span>
          <button class="viewer3d-action-btn" id="viewerActionBtn" type="button">…</button>
          <button class="viewer3d-clear-btn" id="viewerClearActionBtn" type="button" hidden>${esc(t('复位', 'Reset'))}</button>
        </div>
      `;
    })();

    const visualPaneCls = [
      'modal-visual-pane',
      isViewing3D ? (splitModal3D ? 'is-split-3d' : 'is-solo-3d') : '',
      isViewing3D && state.stageExpanded ? 'is-stage-expanded' : '',
    ].filter(Boolean).join(' ');

    const modalHtml = s ? `
      <div class="modal-backdrop open" id="monographBackdrop" role="dialog" aria-modal="true">
        <div class="monograph-modal ${isViewing3D && state.stageExpanded ? 'has-expanded-stage' : ''}">
          <button class="modal-close" id="closeModalBtn" type="button" aria-label="Close">×</button>
          <div class="${visualPaneCls}">
            ${visualPaneHtml}
            <div class="modal-nav-arrows">
              <button class="btn-soft" id="prevSpecBtn" type="button">← ${esc(t('上一枚', 'Prev'))}</button>
              <button class="btn-soft" id="nextSpecBtn" type="button">${esc(t('下一枚', 'Next'))} →</button>
            </div>
          </div>
          <div class="modal-content-pane">
            <div>
              <div class="mono-kicker">${esc(config.titleEn)} · ${esc(s.id.toUpperCase())}${s.isBenchmark ? ` · ${s.benchmarkSymbol} ${esc(t('基准尺', 'BENCHMARK'))}` : ''}</div>
              <h2 class="mono-title-zh">${esc(sName(s))}</h2>
              <div class="mono-latin">${esc(s.latin)}</div>
            </div>
            <p class="mono-summary">${esc(t(s.summaryZh, s.summaryEn))}</p>
            ${getGaugeHTML(s)}
            <dl class="mono-specs">
              ${getSpecRows(s).map(([k, v]) => `<div class="spec-row"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}
            </dl>
            <ul class="mono-facts">
              ${(state.lang === 'zh' ? s.factsZh : s.factsEn).map((f) => `<li>${esc(f)}</li>`).join('')}
            </ul>
            <div class="mono-actions">
              <button class="btn-primary" id="toggleCollectBtn" type="button">
                ${isCol ? '★ ' + esc(t('已收入典藏', 'Collected')) : '☆ ' + esc(t('收入典藏', 'Collect'))}
              </button>
              <button class="btn-soft ${state.speaking ? 'active' : ''}" id="speakMonoBtn" type="button">
                ${speakIconHtml(state.speaking)}<span>${esc(state.speaking ? t('停止朗读', 'Stop') : t('听简介', 'Listen'))}</span>
              </button>
              <button class="btn-soft" id="jumpCompareBtn" type="button">
                ${esc(t('加入同尺对比 →', 'Compare Scale →'))}
              </button>
            </div>
          </div>
        </div>
      </div>
    ` : '';

    const aboutHtml = state.aboutOpen ? `
      <div class="modal-backdrop open" id="aboutBackdrop" role="dialog" aria-modal="true">
        <div class="about-modal">
          <button class="modal-close" id="closeAboutBtn" type="button" aria-label="Close">×</button>
          <div class="mono-kicker">PROVENANCE &amp; LICENSE</div>
          <h2 class="about-title">${esc(t('关于本卷与素材来源', 'About This Volume & Provenance'))}</h2>
          <div class="about-body">
            ${state.lang === 'zh' ? `
              <p><strong>《零息毒书 · VIROSPHERE》</strong>为独立静态互动图鉴，涵盖巴尔的摩分类法全部七大类群的 25 种代表性病毒。</p>
              <ul>
                <li><strong>馆藏图版</strong>：25 张冷冻电镜风格透明 WebP 插画（AI 辅助绘制，为示意性艺术再现，非真实电镜照片）。</li>
                <li><strong>3D 高斯泼溅</strong>：25 个标本由单张插画经 <code>VAST-AI/TripoSplat</code> 重建为 SPZ 点云，属 AI 推测重建、非实测结构；由本地托管 <code>Three.js</code> 与 <code>Spark 2.5.0</code> 渲染。</li>
                <li><strong>音频与朗读</strong>：环境音为纯 Web Audio 实时合成且默认静音；朗读调用浏览器本地 <code>SpeechSynthesis</code>。</li>
                <li><strong>科学依据</strong>：ICTV 与 NCBI Taxonomy 等公开分类资料。</li>
                <li><strong>隐私保护</strong>：零外部字体、零统计脚本、零位置或个人数据采集；典藏记录仅保存在浏览器本地。</li>
              </ul>
            ` : `
              <p><strong>VIROSPHERE</strong> is a standalone interactive atlas of 25 representative viruses spanning all seven Baltimore classes.</p>
              <ul>
                <li><strong>Plates</strong>: 25 transparent WebP cryo-EM-style illustrations (AI-assisted artistic renderings, not real micrographs).</li>
                <li><strong>3D Gaussian Splatting</strong>: 25 specimens reconstructed from single plates via <code>VAST-AI/TripoSplat</code> into SPZ; AI-inferred, not measured structures; rendered locally with self-hosted <code>Three.js</code> + <code>Spark 2.5.0</code>.</li>
                <li><strong>Audio &amp; Speech</strong>: Procedural Web Audio (muted by default) plus native browser <code>SpeechSynthesis</code>.</li>
                <li><strong>Scientific Sources</strong>: Public taxonomy references such as ICTV and NCBI Taxonomy.</li>
                <li><strong>Privacy</strong>: No external fonts, trackers, location or personal data; collections stay in your browser.</li>
              </ul>
            `}
          </div>
        </div>
      </div>
    ` : '';

    const searchHtml = state.searchOpen ? `
      <div class="modal-backdrop open" id="searchBackdrop" role="dialog" aria-modal="true">
        <div class="search-modal">
          <div class="search-input-wrap">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="1.8"/><path d="M20 20L16.2 16.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
            <input id="searchInput" type="text" placeholder="${esc(t('输入中英文名、拉丁名或特征…', 'Search Chinese, English, Latin…'))}" autocomplete="off" />
            <button class="btn-soft" id="closeSearchBtn" type="button" style="padding:4px 10px;">Esc</button>
          </div>
          <div class="search-results" id="searchResults"></div>
        </div>
      </div>
    ` : '';

    const immSpec = specimens[state.immersiveIdx % specimens.length];
    const immersiveHtml = `
      <div class="immersive-overlay ${state.immersiveOpen ? 'open' : ''}" id="immersiveOverlay">
        <button class="modal-close" id="closeImmersiveBtn" type="button" style="top:24px;right:24px;">×</button>
        <div class="mono-kicker" style="margin-bottom:14px;">${esc(t(config.immersiveTitleZh, config.immersiveTitleEn))} · ${(state.immersiveIdx % specimens.length) + 1} / ${specimens.length}</div>
        <img class="immersive-img" src="${immSpec.image}" alt="${esc(sName(immSpec))}" />
        <h2 style="font-family:var(--font-serif);font-size:clamp(28px,3.2vw,42px);font-weight:500;letter-spacing:0.12em;">${esc(sName(immSpec))}</h2>
        <div style="font-family:var(--font-serif);font-style:italic;color:var(--ink-muted);margin-top:4px;font-size:16px;">${esc(immSpec.latin)}</div>
        <p style="max-width:600px;margin-top:14px;font-size:14px;line-height:1.7;color:var(--ink-muted);">${esc(t(immSpec.summaryZh, immSpec.summaryEn))}</p>
        <div class="immersive-controls">
          <button class="btn-soft" id="immPrevBtn" type="button">←</button>
          <button class="btn-primary" id="immOpenMonoBtn" type="button">${esc(t('详阅档案', 'Inspect'))}</button>
          <button class="btn-soft" id="immNextBtn" type="button">→</button>
        </div>
      </div>
    `;

    return modalHtml + aboutHtml + searchHtml + immersiveHtml;
  }

  function bindGallery3DTilt() {
    const cards = root.querySelectorAll('.plate-cell, .plate-hero-cell, .wall-cell, .wall-hero-cell');
    cards.forEach((card) => {
      const maxDeg = card.classList.contains('plate-hero-cell') || card.classList.contains('wall-hero-cell') ? 7 : 11;
      card.addEventListener('pointermove', (e) => {
        const rect = card.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const nx = (e.clientX - rect.left) / rect.width - 0.5;
        const ny = (e.clientY - rect.top) / rect.height - 0.5;
        card.style.setProperty('--tilt-rx', `${(-ny * 2 * maxDeg).toFixed(1)}deg`);
        card.style.setProperty('--tilt-ry', `${(nx * 2 * maxDeg).toFixed(1)}deg`);
        card.classList.add('tilting');
      });
      card.addEventListener('pointerleave', () => {
        card.classList.remove('tilting');
        card.style.setProperty('--tilt-rx', '0deg');
        card.style.setProperty('--tilt-ry', '0deg');
      });
    });
  }

  function saveViewerPose() {
    if (activeViewer3D) {
      state.savedViewerPose = activeViewer3D.getView();
    }
  }

  let swapDragCleanup = null;
  let aquariumCleanup = null;

  function render() {
    viewerMountToken += 1;
    if (activeViewer3D) {
      activeViewer3D.destroy();
      activeViewer3D = null;
    }
    if (swapDragCleanup) {
      swapDragCleanup();
      swapDragCleanup = null;
    }
    if (aquariumCleanup) {
      aquariumCleanup();
      aquariumCleanup = null;
    }

    let activeHtml = '';
    if (state.activeTab === 'atlas') {
      if (config.layout === 'plate') activeHtml = renderPlateView();
      else if (config.layout === 'wall') activeHtml = renderWallView();
      else if (config.layout === 'pelagic') activeHtml = renderPelagicView();
      else if (config.layout === 'aquarium') activeHtml = renderAquariumView();
      else activeHtml = renderConstellationView();
    } else if (state.activeTab === 'taxonomy') {
      activeHtml = renderTaxonomyView();
    } else if (state.activeTab === 'compare') {
      activeHtml = renderCompareView();
    } else if (state.activeTab === 'quiz') {
      activeHtml = renderQuizView();
    } else if (state.activeTab === 'collection') {
      activeHtml = renderCollectionView();
    }

    const showVolumeFooter = !((config.layout === 'constellation' || config.layout === 'pelagic' || config.layout === 'aquarium') && state.activeTab === 'atlas');
    const volumeFooterHtml = showVolumeFooter ? `
      <footer class="volume-footer">
        <span>${esc(t(config.titleZh, config.titleEn))} · ${specimens.length} ${esc(t(currentVol.unitZh, currentVol.unitEn))} · ${esc(t('科学核验：ICTV / NCBI / IMA / NASA / PBDB · 零外链字体与追踪', 'Verified: ICTV / NCBI / IMA / NASA / PBDB · Zero external fonts or trackers'))}</span>
        <button class="footer-link-btn" id="openAboutBtn" type="button">${esc(t('关于与素材来源', 'About & Sources'))}</button>
      </footer>
    ` : '';

    root.innerHTML = `
      ${renderNav()}
      <main class="app-main">${activeHtml}${volumeFooterHtml}</main>
      ${renderModals()}
    `;

    bindEvents();
    lastLabCount = null;
    if (supports3D && state.modalId && (!splitModal3D || state.modalViewMode === '3d')) {
      const stageEl = document.getElementById('viewer3dStage');
      const spec = byId[state.modalId];
      if (stageEl && spec) {
        const updateLabHUD = (st) => {
          if (!st) return;
          if (lastLabCount !== null && typeof st.count === 'number' && st.count > lastLabCount) {
            sound.playAction(st.mode);
          }
          if (typeof st.count === 'number') lastLabCount = st.count;
          const statusEl = document.getElementById('viewer3dStatus');
          const actBtn = document.getElementById('viewerActionBtn');
          const clrBtn = document.getElementById('viewerClearActionBtn');
          const hintEl = document.getElementById('viewer3dHint');
          if (statusEl) statusEl.textContent = t(st.labelZh, st.labelEn);
          if (actBtn) actBtn.textContent = t(st.actionZh, st.actionEn);
          if (clrBtn) clrBtn.hidden = !st.canReset;
          if (hintEl) hintEl.textContent = t(st.hintZh, st.hintEn);
        };
        if (isTrilobites) {
          const myToken = viewerMountToken;
          import('./trilobiteViewer3d.js?v=2').then(({ mountTrilobiteViewer3D }) => {
            if (myToken !== viewerMountToken || !stageEl.isConnected) return;
            activeViewer3D = mountTrilobiteViewer3D(stageEl, {
              specimen: spec,
              initialView: state.savedViewerPose,
              autoSpin: state.viewerAutoSpin,
              onStateChange: updateLabHUD,
            });
            if (state.triloAnatomy) activeViewer3D.toggleAnatomy?.();
            if (state.triloVentral) activeViewer3D.toggleVentral?.();
          }).catch((err) => {
            console.error('Failed to load trilobiteViewer3d.js:', err);
          });
        } else if (isCephalopods) {
          const myToken = viewerMountToken;
          import('./cephalopodViewer3d.js?v=2').then(({ mountCephalopodViewer3D }) => {
            if (myToken !== viewerMountToken || !stageEl.isConnected) return;
            activeViewer3D = mountCephalopodViewer3D(stageEl, {
              specimen: spec,
              initialView: state.savedViewerPose,
              autoSpin: state.viewerAutoSpin,
              onStateChange: updateLabHUD,
            });
            activeViewer3D.setSoftBody?.(state.cephSoftBody);
            activeViewer3D.setCutaway?.(state.cephCutaway);
            activeViewer3D.setLightingMode?.(state.cephLightMode);
          }).catch((err) => {
            console.error('Failed to load cephalopodViewer3d.js:', err);
          });
        } else if (isJellyfish) {
          const myToken = viewerMountToken;
          import('./jellyfishViewer3d.js?v=2').then(({ mountJellyfishViewer3D }) => {
            if (myToken !== viewerMountToken || !stageEl.isConnected) return;
            activeViewer3D = mountJellyfishViewer3D(stageEl, {
              specimen: spec,
              initialView: state.savedViewerPose,
              autoSpin: state.viewerAutoSpin,
              onStateChange: updateLabHUD,
            });
            activeViewer3D.setAnatomyGlow?.(state.jellyAnatomy);
            activeViewer3D.setLightingMode?.(state.jellyLightMode);
          }).catch((err) => {
            console.error('Failed to load jellyfishViewer3d.js:', err);
          });
        } else {
          const splatCfg = getSpecimenSplatConfig(config.id, spec.id);
          if (splatCfg) {
            const myToken = viewerMountToken;
            import('./splatViewer3d.js?v=13').then(({ mountSplatSpecimen3D }) => {
              if (myToken !== viewerMountToken || !stageEl.isConnected) return;
              activeViewer3D = mountSplatSpecimen3D(stageEl, {
                bookId: config.id,
                specimen: spec,
                splatConfig: splatCfg,
                initialView: state.savedViewerPose,
                autoSpin: state.viewerAutoSpin,
                onStateChange: splitModal3D ? updateLabHUD : null,
              });
            }).catch((err) => {
              console.error('Failed to load splatViewer3d.js:', err);
              if (myToken !== viewerMountToken || !stageEl.isConnected) return;
              activeViewer3D = mountSpecimen3D(stageEl, {
                bookId: config.id,
                specimen: spec,
                initialView: state.savedViewerPose,
                autoSpin: state.viewerAutoSpin,
                onStateChange: splitModal3D ? updateLabHUD : null,
              });
            });
          } else {
            activeViewer3D = mountSpecimen3D(stageEl, {
              bookId: config.id,
              specimen: spec,
              initialView: state.savedViewerPose,
              autoSpin: state.viewerAutoSpin,
              onStateChange: splitModal3D ? updateLabHUD : null,
            });
          }
        }
      }
    }
    if (state.activeTab === 'atlas' && config.layout !== 'pelagic' && config.layout !== 'aquarium') {
      bindCenterSwapDrag();
    }
    if (supports3D && state.activeTab === 'atlas' && config.layout !== 'pelagic' && config.layout !== 'aquarium') {
      bindGallery3DTilt();
    }
    if (state.activeTab === 'atlas' && (config.layout === 'constellation' || config.layout === 'pelagic')) {
      initConstellationControls();
    }
    if (state.activeTab === 'atlas' && config.layout === 'aquarium') {
      initAquariumEngine();
    }
    if (state.searchOpen) {
      const inp = document.getElementById('searchInput');
      populateSearchResults('');
      if (inp) inp.focus();
    }
  }

  function populateSearchResults(query) {
    const box = document.getElementById('searchResults');
    if (!box) return;
    const q = query.trim().toLowerCase();
    const hits = specimens.filter((s) => {
      if (!q) return true;
      return [s.nameZh, s.nameEn, s.latin, s.summaryZh, s.summaryEn, s.formula, s.phylumZh, s.baltimore, s.epochZh, s.categoryZh, s.catalogNo, s.orderZh, s.orderEn, s.eraZh, s.eraEn, s.localityZh, s.localityEn, s.cladeZh, s.cladeEn, s.sutureZh, s.shellFormZh, s.depthZh, s.depthEn, s.biolumZh, s.biolumEn, s.habitatZh, s.habitatEn, s.featureZh, s.featureEn]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    }).slice(0, 18);

    box.innerHTML = hits.length
      ? hits.map((s) => `
          <button class="search-row" type="button" data-search-pick="${s.id}">
            <img src="${s.image}" alt="${esc(sName(s))}"/>
            <span style="flex:1;min-width:0;">
              <span style="display:block;font-family:var(--font-serif);font-size:15px;">${esc(sName(s))}</span>
              <span style="display:block;font-size:12px;color:var(--ink-muted);">${esc(s.latin)}</span>
            </span>
          </button>
        `).join('')
      : `<div style="padding:20px;text-align:center;color:var(--ink-muted);font-size:13px;">${esc(t('未找到匹配标本', 'No matching specimens'))}</div>`;

    box.querySelectorAll('[data-search-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextId = btn.dataset.searchPick;
        state.searchOpen = false;
        state.savedViewerPose = null;
        if (splitModal3D) {
          state.modalViewMode = hasHiFi3D(nextId) ? '3d' : '2d';
        }
        state.triloAnatomy = false;
        state.triloVentral = false;
        state.triloLightMode = 'museum';
        state.cephSoftBody = true;
        state.cephCutaway = false;
        state.cephLightMode = 'gallery';
        state.modalId = nextId;
        render();
      });
    });
  }

  function bindCenterSwapDrag() {
    const items = root.querySelectorAll('[data-swap-role]');
    if (!items.length) return;

    let active = null; // { sourceEl, id, role, startX, startY, started, ghost, hoveredEl }
    const hitRect = (el, x, y) => {
      const r = el.getBoundingClientRect();
      return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    };

    const clearVisuals = () => {
      if (!active) return;
      active.sourceEl.classList.remove('is-dragging-source');
      active.ghost?.remove();
      root.querySelectorAll('.drop-target-ready').forEach((el) => el.classList.remove('drop-target-ready'));
      root.querySelectorAll('.drop-target-active').forEach((el) => el.classList.remove('drop-target-active'));
      active = null;
    };

    const onPointerDown = (e) => {
      if (e.button !== 0) return;
      const sourceEl = e.currentTarget;
      const id = sourceEl.dataset.openId;
      const role = sourceEl.dataset.swapRole;
      if (!id || !byId[id]) return;
      active = {
        sourceEl,
        id,
        role,
        startX: e.clientX,
        startY: e.clientY,
        started: false,
        ghost: null,
        hoveredEl: null,
      };
    };

    const onPointerMove = (e) => {
      if (!active) return;
      const dx = e.clientX - active.startX;
      const dy = e.clientY - active.startY;
      if (!active.started) {
        if (Math.hypot(dx, dy) < 8) return;
        active.started = true;
        active.sourceEl.classList.add('is-dragging-source');

        const s = byId[active.id];
        const ghost = document.createElement('div');
        ghost.className = 'drag-swap-ghost';
        ghost.innerHTML = `<img src="${s.image}" alt="" /><span>${esc(sName(s))}</span>`;
        document.body.appendChild(ghost);
        active.ghost = ghost;

        if (active.role === 'slot') {
          root.querySelector('[data-drop-zone="center"]')?.classList.add('drop-target-ready');
        }
      }

      if (active.ghost) {
        active.ghost.style.left = `${e.clientX}px`;
        active.ghost.style.top = `${e.clientY}px`;
      }

      let nextHover = null;
      if (active.role === 'slot') {
        const centerZone = root.querySelector('[data-drop-zone="center"]');
        if (centerZone && hitRect(centerZone, e.clientX, e.clientY)) nextHover = centerZone;
      } else if (active.role === 'center') {
        const slots = root.querySelectorAll('[data-swap-role="slot"]');
        for (const sl of slots) {
          if (hitRect(sl, e.clientX, e.clientY)) {
            nextHover = sl;
            break;
          }
        }
      }

      if (nextHover !== active.hoveredEl) {
        active.hoveredEl?.classList.remove('drop-target-active');
        nextHover?.classList.add('drop-target-active');
        active.hoveredEl = nextHover;
      }
    };

    const onPointerUp = () => {
      if (!active) return;
      const { started, role, id, hoveredEl } = active;
      let swapId = null;
      if (started && hoveredEl) {
        if (role === 'slot') swapId = id;
        else if (role === 'center' && hoveredEl.dataset.openId) swapId = hoveredEl.dataset.openId;
      }
      clearVisuals();
      if (started) {
        root.dataset.justDraggedSwap = '1';
        setTimeout(() => { delete root.dataset.justDraggedSwap; }, 120);
      }
      if (swapId) swapWithCenter(swapId);
    };

    items.forEach((el) => el.addEventListener('pointerdown', onPointerDown));
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    swapDragCleanup = () => {
      clearVisuals();
      items.forEach((el) => el.removeEventListener('pointerdown', onPointerDown));
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }

  function initConstellationControls() {
    const vp = document.getElementById('constellationViewport');
    const world = document.getElementById('constellationWorld');
    const readout = document.getElementById('zoomReadout');
    if (!vp || !world) return;

    const worldW = config.layout === 'pelagic' ? 1720 : 1600;
    const worldH = config.layout === 'pelagic' ? 980 : 1040;
    const defaultPanY = config.layout === 'pelagic' ? -30 : -12;

    const computeFit = () => {
      const vw = vp.clientWidth;
      const vh = vp.clientHeight;
      const padV = config.layout === 'pelagic' ? 108 : 64;
      return Math.min((vw - 24) / worldW, (vh - padV) / worldH, 1.08);
    };

    if (!state.baseFitInitialized) {
      state.baseFit = computeFit();
      state.zoom = 1;
      state.panX = 0;
      state.panY = defaultPanY;
      state.baseFitInitialized = true;
    }

    const applyTransform = () => {
      const sc = state.baseFit * state.zoom;
      world.style.transform = `translate(calc(-50% + ${state.panX}px), calc(-50% + ${state.panY}px)) scale(${sc.toFixed(4)})`;
      if (readout) readout.textContent = `${Math.round(state.zoom * 100)}%`;
    };

    applyTransform();

    const setZoom = (next) => {
      state.zoom = Math.max(0.55, Math.min(2.4, next));
      applyTransform();
    };

    vp.addEventListener('wheel', (e) => {
      e.preventDefault();
      setZoom(state.zoom + (e.deltaY < 0 ? 0.14 : -0.14));
    }, { passive: false });

    let dragging = false;
    let moved = false;
    let startX = 0;
    let startY = 0;
    let origX = 0;
    let origY = 0;

    vp.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.floating-bottom-bar') || e.target.closest('[data-swap-role]')) return;
      dragging = true;
      moved = false;
      startX = e.clientX;
      startY = e.clientY;
      origX = state.panX;
      origY = state.panY;
      vp.classList.add('dragging');
    });

    window.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
      state.panX = origX + dx;
      state.panY = origY + dy;
      applyTransform();
    });

    window.addEventListener('pointerup', () => {
      if (!dragging) return;
      dragging = false;
      vp.classList.remove('dragging');
      if (moved) {
        vp.dataset.justDragged = '1';
        setTimeout(() => { delete vp.dataset.justDragged; }, 80);
      }
    });

    document.getElementById('zoomInBtn')?.addEventListener('click', () => setZoom(state.zoom + 0.2));
    document.getElementById('zoomOutBtn')?.addEventListener('click', () => setZoom(state.zoom - 0.2));
    document.getElementById('zoomFitBtn')?.addEventListener('click', () => {
      state.baseFit = computeFit();
      state.zoom = 1;
      state.panX = 0;
      state.panY = defaultPanY;
      applyTransform();
    });
  }

  function initAquariumEngine() {
    const vp = document.getElementById('aquariumViewport');
    const canvas = document.getElementById('aquariumAmbientCanvas');
    const stage = document.getElementById('aquariumStage');
    if (!vp || !canvas || !stage) return;

    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let vw = Math.max(320, vp.clientWidth);
    let vh = Math.max(320, vp.clientHeight);
    let alive = true;
    let rafId = 0;

    const resize = () => {
      vw = Math.max(320, vp.clientWidth);
      vh = Math.max(320, vp.clientHeight);
      canvas.width = Math.round(vw * dpr);
      canvas.height = Math.round(vh * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const widthScale = () => Math.max(0.56, Math.min(1.06, vw / 1380));

    // Preserve positions smoothly across filter/label/modal re-renders using persistent map on state
    if (!state.aquariumPositions) state.aquariumPositions = {};
    const nodes = [...stage.querySelectorAll('.aquarium-jelly')];
    const jellies = nodes.map((el, idx) => {
      const key = `${el.dataset.openId}_${el.dataset.primary === '1' ? 'p' : 'c'}_${idx}`;
      const baseW = Number(el.dataset.scaleW) || 120;
      const laneX = Number(el.dataset.laneX) || 50;
      const startY = Number(el.dataset.startY) || 50;
      const speed = Number(el.dataset.speed) || 15;
      const pulseHz = Number(el.dataset.pulseHz) || 0.56;
      const swayAmp = Number(el.dataset.swayAmp) || 16;
      const tilt = Number(el.dataset.tilt) || 0;
      const saved = state.aquariumPositions[key];
      const item = {
        key,
        el,
        baseW,
        w: Math.round(baseW * widthScale()),
        laneX,
        y: saved ? saved.y : (vh * startY) / 100,
        speed,
        pulseHz,
        swayAmp,
        tilt,
        phase: idx * 1.13 + (laneX * 0.07),
        hovered: false,
      };
      el.style.width = `${item.w}px`;
      el.addEventListener('pointerenter', () => { item.hovered = true; });
      el.addEventListener('pointerleave', () => { item.hovered = false; });
      return item;
    });

    // Ambient bubbles & bioluminescent plankton motes
    const bubbles = Array.from({ length: 42 }, () => ({
      x: Math.random() * vw,
      y: Math.random() * vh,
      r: 1.4 + Math.random() * 4.4,
      vy: 18 + Math.random() * 34,
      wobble: Math.random() * Math.PI * 2,
      alpha: 0.14 + Math.random() * 0.34,
    }));
    const motes = Array.from({ length: 58 }, () => ({
      x: Math.random() * vw,
      y: Math.random() * vh,
      r: 0.8 + Math.random() * 2.1,
      vx: (Math.random() - 0.5) * 6,
      vy: -(3 + Math.random() * 9),
      phase: Math.random() * Math.PI * 2,
      hue: Math.random() > 0.25 ? '86,224,245' : '228,195,132',
    }));
    const ripples = [];

    const onWaterClick = (e) => {
      if (e.target.closest('.aquarium-jelly') || e.target.closest('.floating-bottom-bar')) return;
      const rect = vp.getBoundingClientRect();
      const rx = e.clientX - rect.left;
      const ry = e.clientY - rect.top;
      ripples.push({ x: rx, y: ry, r: 8, maxR: 120, alpha: 0.72 });
      for (let i = 0; i < 6; i++) {
        bubbles.push({
          x: rx + (Math.random() - 0.5) * 28,
          y: ry + (Math.random() - 0.5) * 16,
          r: 1.6 + Math.random() * 3.2,
          vy: 38 + Math.random() * 38,
          wobble: Math.random() * Math.PI * 2,
          alpha: 0.52,
        });
      }
      if (bubbles.length > 72) bubbles.splice(0, bubbles.length - 72);
    };
    vp.addEventListener('click', onWaterClick);

    const onResize = () => {
      resize();
      const sc = widthScale();
      jellies.forEach((j) => {
        j.w = Math.round(j.baseW * sc);
        j.el.style.width = `${j.w}px`;
      });
    };
    window.addEventListener('resize', onResize);

    const applyJellyPositions = (tSec, dt, frozen) => {
      for (const j of jellies) {
        const pulse = Math.sin(tSec * j.pulseHz * Math.PI * 2 + j.phase);
        if (!frozen && !j.hovered) {
          const thrust = 0.66 + 0.54 * Math.max(0, pulse);
          j.y -= dt * j.speed * thrust;
          const wrapPad = j.w * 1.1 + 36;
          if (j.y < -wrapPad) {
            j.y = vh + wrapPad * 0.78;
          }
          state.aquariumPositions[j.key] = { y: j.y };
        }
        const xBase = (j.laneX / 100) * vw;
        const x = xBase + (j.hovered ? 0 : Math.sin(tSec * 0.42 + j.phase) * j.swayAmp);
        const rot = j.tilt + (j.hovered ? 0 : Math.sin(tSec * 0.55 + j.phase) * 3.2);
        j.el.style.transform = `translate3d(${x.toFixed(1)}px, ${j.y.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${rot.toFixed(2)}deg)`;
      }
    };

    let lastNow = performance.now();
    let tSec = 0;
    // Place immediately on frame 0 so initial paint is lushly populated!
    applyJellyPositions(0, 0, true);

    const tick = (now) => {
      if (!alive) return;
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      const frozen = state.aquariumPaused || !!state.modalId;
      if (!frozen) tSec += dt;

      applyJellyPositions(tSec, dt, frozen);

      // Draw ambient canvas (bubbles, marine snow & interactive ripples)
      ctx.clearRect(0, 0, vw, vh);
      const uv = state.aquariumUv;
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        if (!frozen) {
          m.x += m.vx * dt + Math.sin(tSec * 0.7 + m.phase) * 4 * dt;
          m.y += m.vy * dt;
          if (m.y < -8) { m.y = vh + 8; m.x = Math.random() * vw; }
          if (m.x < -8) m.x = vw + 8;
          if (m.x > vw + 8) m.x = -8;
        }
        const twinkle = 0.24 + 0.36 * (0.5 + 0.5 * Math.sin(tSec * 1.9 + m.phase));
        ctx.fillStyle = `rgba(${m.hue}, ${(twinkle * (uv ? 1.35 : 0.9)).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = 0; i < bubbles.length; i++) {
        const b = bubbles[i];
        if (!frozen) {
          b.y -= b.vy * dt;
          b.wobble += dt * 1.8;
          b.x += Math.sin(b.wobble) * 14 * dt;
          if (b.y < -12) {
            b.y = vh + 10 + Math.random() * 40;
            b.x = Math.random() * vw;
          }
        }
        ctx.strokeStyle = `rgba(186, 240, 255, ${b.alpha.toFixed(2)})`;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = `rgba(235, 252, 255, ${(b.alpha * 0.75).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, Math.max(0.5, b.r * 0.28), 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += dt * 120;
        rp.alpha -= dt * 0.75;
        if (rp.alpha <= 0.01) {
          ripples.splice(i, 1);
          continue;
        }
        ctx.strokeStyle = `rgba(126, 232, 250, ${rp.alpha.toFixed(2)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.stroke();
      }
    };
    rafId = requestAnimationFrame(tick);

    aquariumCleanup = () => {
      alive = false;
      cancelAnimationFrame(rafId);
      vp.removeEventListener('click', onWaterClick);
      window.removeEventListener('resize', onResize);
    };
  }

  function syncSpinButton() {
    const btn = document.getElementById('viewerSpinBtn');
    if (!btn) return;
    btn.classList.toggle('active', state.viewerAutoSpin);
    btn.innerHTML = state.viewerAutoSpin
      ? '<svg width="13" height="13" viewBox="0 0 16 16" fill="none"><rect x="4" y="3" width="3" height="10" rx="1" fill="currentColor"/><rect x="9" y="3" width="3" height="10" rx="1" fill="currentColor"/></svg>'
      : '<svg width="13" height="13" viewBox="0 0 16 16" fill="none"><path d="M5 3.2L12.2 8L5 12.8V3.2Z" fill="currentColor"/></svg>';
  }

  function stepModal(dir) {
    if (!state.modalId) return;
    stopSpeech();
    const idx = specimens.findIndex((s) => s.id === state.modalId);
    const next = (idx + dir + specimens.length) % specimens.length;
    state.savedViewerPose = null;
    state.activePreset = null;
    state.triloAnatomy = false;
    state.triloVentral = false;
    state.triloLightMode = 'museum';
    state.cephSoftBody = true;
    state.cephCutaway = false;
    state.cephLightMode = 'gallery';
    state.modalId = specimens[next].id;
    render();
  }

  function bindEvents() {
    // Switcher dropdown
    const swBtn = document.getElementById('switcherBtn');
    const swMenu = document.getElementById('switcherMenu');
    swBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = swMenu.classList.toggle('open');
      swBtn.setAttribute('aria-expanded', String(open));
    });

    // Soundscape toggle (muted by default)
    document.getElementById('soundToggleBtn')?.addEventListener('click', (e) => {
      const enabled = sound.toggle();
      const btn = e.currentTarget;
      btn.setAttribute('aria-pressed', String(enabled));
      btn.innerHTML = enabled
        ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M11 5L6 9H3v6h3l5 4V5Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'
        : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M11 5L6 9H3v6h3l5 4V5Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M22 9l-6 6M16 9l6 6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
      showToast(enabled
        ? t('已开启博物馆环境音效', 'Ambient museum sound enabled')
        : t('已静音', 'Sound muted'));
    });

    // Tabs
    root.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeTab = btn.dataset.tab;
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

    // Filters
    root.querySelectorAll('[data-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.filter = btn.dataset.filter;
        if (config.layout === 'aquarium') {
          root.querySelectorAll('.aquarium-pill[data-filter]').forEach((b) => {
            b.classList.toggle('active', b.dataset.filter === state.filter);
          });
          root.querySelectorAll('.aquarium-jelly').forEach((el) => {
            const spec = byId[el.dataset.openId];
            el.classList.toggle('dimmed', spec ? !matchesFilter(spec) : false);
          });
          return;
        }
        render();
      });
    });

    // Language toggle
    document.getElementById('langToggleBtn')?.addEventListener('click', () => {
      stopSpeech();
      saveViewerPose();
      state.lang = state.lang === 'zh' ? 'en' : 'zh';
      localStorage.setItem(STORAGE_LANG_KEY, state.lang);
      render();
    });

    // Labels toggle (wall, constellation, pelagic & aquarium)
    document.getElementById('toggleLabelsBtn')?.addEventListener('click', () => {
      state.showLabels = !state.showLabels;
      if (config.layout === 'aquarium') {
        document.getElementById('aquariumViewport')?.classList.toggle('show-labels', state.showLabels);
        document.getElementById('toggleLabelsBtn')?.classList.toggle('active', state.showLabels);
        return;
      }
      render();
    });

    // Aquarium live pause & UV blacklight toggles (no full re-render so live positions stay smooth!)
    document.getElementById('pauseAquariumBtn')?.addEventListener('click', (e) => {
      state.aquariumPaused = !state.aquariumPaused;
      document.getElementById('aquariumViewport')?.classList.toggle('is-paused', state.aquariumPaused);
      e.currentTarget.classList.toggle('active', state.aquariumPaused);
      e.currentTarget.textContent = state.aquariumPaused ? t('继续游动', 'Resume') : t('定格观察', 'Pause');
    });
    document.getElementById('toggleUvBtn')?.addEventListener('click', (e) => {
      state.aquariumUv = !state.aquariumUv;
      document.getElementById('aquariumViewport')?.classList.toggle('uv-mode', state.aquariumUv);
      e.currentTarget.classList.toggle('active', state.aquariumUv);
    });

    // Fullscreen toggle
    document.getElementById('fullscreenBtn')?.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    });

    // Reset centerpiece layout
    document.getElementById('resetCenterBtn')?.addEventListener('click', () => {
      resetCenterLayout();
    });

    // Open Monograph (+ 220ms hover prefetch for 3DGS SPZ or Blender GLB bytes)
    root.querySelectorAll('[data-open-id]').forEach((el) => {
      const targetId = el.dataset.openId;
      const hoverCfg = splitModal3D && !isBlenderVol && !isJellyfish ? getSpecimenSplatConfig(config.id, targetId) : null;
      const hoverGlbUrl = isBlenderVol ? byId[targetId]?.glbUrl : null;
      if (hoverCfg || hoverGlbUrl) {
        let hoverTimer = 0;
        el.addEventListener('pointerenter', () => {
          clearTimeout(hoverTimer);
          hoverTimer = setTimeout(() => {
            if (isCephalopods && hoverGlbUrl) {
              import('./cephalopodViewer3d.js?v=2')
                .then(({ prefetchCephalopodGlb }) => prefetchCephalopodGlb(hoverGlbUrl))
                .catch(() => {});
            } else if (hoverGlbUrl) {
              import('./trilobiteViewer3d.js?v=2')
                .then(({ prefetchTrilobiteGlb }) => prefetchTrilobiteGlb(hoverGlbUrl))
                .catch(() => {});
            } else if (hoverCfg) {
              import('./splatViewer3d.js?v=13')
                .then(({ prefetchSplatBytes }) => prefetchSplatBytes(hoverCfg.url))
                .catch(() => {});
            }
          }, 220);
        });
        el.addEventListener('pointerleave', () => {
          clearTimeout(hoverTimer);
        });
      }
      el.addEventListener('click', () => {
        if (root.dataset.justDraggedSwap === '1') return;
        const vp = document.getElementById('constellationViewport');
        if (vp?.dataset.justDragged === '1') return;
        const nextId = el.dataset.openId;
        stopSpeech();
        state.savedViewerPose = null;
        state.activePreset = null;
        state.triloAnatomy = false;
        state.triloVentral = false;
        state.triloLightMode = 'museum';
        state.cephSoftBody = true;
        state.cephCutaway = false;
        state.cephLightMode = 'gallery';
        state.jellyAnatomy = false;
        state.jellyLightMode = 'abyssal';
        if (splitModal3D) {
          state.modalViewMode = hasHiFi3D(nextId) ? '3d' : '2d';
        }
        state.modalId = nextId;
        render();
      });
    });

    // 3D / 2D Modal View switch & interactive lab controls
    root.querySelectorAll('[data-modal-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = btn.dataset.modalView;
        if (nextMode === state.modalViewMode) return;
        saveViewerPose();
        state.modalViewMode = nextMode;
        if (nextMode === '2d') state.stageExpanded = false;
        render();
      });
    });
    document.getElementById('viewerActionBtn')?.addEventListener('click', () => {
      activeViewer3D?.triggerInteract();
    });
    document.getElementById('viewerClearActionBtn')?.addEventListener('click', () => {
      activeViewer3D?.resetInteraction();
    });
    document.getElementById('triloAnatomyBtn')?.addEventListener('click', (e) => {
      const res = activeViewer3D?.toggleAnatomy?.();
      if (!res) return;
      state.triloAnatomy = !!res.active;
      e.currentTarget.classList.toggle('active', state.triloAnatomy);
      e.currentTarget.setAttribute('aria-pressed', String(state.triloAnatomy));
      const leg = document.getElementById('triloAnatomyLegend');
      if (leg) leg.hidden = !state.triloAnatomy;
    });
    document.getElementById('triloVentralBtn')?.addEventListener('click', (e) => {
      const res = activeViewer3D?.toggleVentral?.();
      if (!res) return;
      state.triloVentral = !!res.active;
      e.currentTarget.classList.toggle('active', state.triloVentral);
      e.currentTarget.setAttribute('aria-pressed', String(state.triloVentral));
    });
    document.getElementById('triloLightBtn')?.addEventListener('click', (e) => {
      const res = activeViewer3D?.cycleLighting?.();
      if (!res) return;
      state.triloLightMode = res.mode;
      e.currentTarget.textContent = t(res.labelZh, res.labelEn);
    });
    document.getElementById('cephSoftBtn')?.addEventListener('click', (e) => {
      const res = activeViewer3D?.toggleSoftBody?.();
      if (!res) return;
      state.cephSoftBody = !!res.active;
      e.currentTarget.classList.toggle('active', state.cephSoftBody);
      e.currentTarget.setAttribute('aria-pressed', String(state.cephSoftBody));
    });
    document.getElementById('cephCutawayBtn')?.addEventListener('click', (e) => {
      const res = activeViewer3D?.toggleCutaway?.();
      if (!res) return;
      state.cephCutaway = !!res.active;
      e.currentTarget.classList.toggle('active', state.cephCutaway);
      e.currentTarget.setAttribute('aria-pressed', String(state.cephCutaway));
      const leg = document.getElementById('cephCutawayLegend');
      if (leg) leg.hidden = !state.cephCutaway;
    });
    document.getElementById('cephLightBtn')?.addEventListener('click', (e) => {
      const res = activeViewer3D?.cycleLighting?.();
      if (!res) return;
      state.cephLightMode = res.mode;
      e.currentTarget.textContent = t(res.labelZh, res.labelEn);
    });
    document.getElementById('jellyAnatomyBtn')?.addEventListener('click', (e) => {
      const res = activeViewer3D?.toggleAnatomyGlow?.();
      if (!res) return;
      state.jellyAnatomy = !!res.active;
      e.currentTarget.classList.toggle('active', state.jellyAnatomy);
      e.currentTarget.setAttribute('aria-pressed', String(state.jellyAnatomy));
      const leg = document.getElementById('jellyAnatomyLegend');
      if (leg) leg.hidden = !state.jellyAnatomy;
    });
    document.getElementById('jellyLightBtn')?.addEventListener('click', (e) => {
      const res = activeViewer3D?.cycleLighting?.();
      if (!res) return;
      state.jellyLightMode = res.mode;
      e.currentTarget.textContent = t(res.labelZh, res.labelEn);
    });

    // 3D Viewer controls (zoom, spin, reset, expand stage, view presets)
    document.getElementById('viewerZoomInBtn')?.addEventListener('click', () => {
      activeViewer3D?.zoomBy?.(1.16);
    });
    document.getElementById('viewerZoomOutBtn')?.addEventListener('click', () => {
      activeViewer3D?.zoomBy?.(0.86);
    });
    document.getElementById('viewerSpinBtn')?.addEventListener('click', () => {
      state.viewerAutoSpin = !state.viewerAutoSpin;
      activeViewer3D?.setAutoSpin(state.viewerAutoSpin);
      syncSpinButton();
    });
    document.getElementById('viewerResetBtn')?.addEventListener('click', () => {
      state.savedViewerPose = null;
      state.activePreset = null;
      root.querySelectorAll('[data-view-preset]').forEach((b) => b.classList.remove('active'));
      activeViewer3D?.resetView();
    });
    document.getElementById('viewerFullBtn')?.addEventListener('click', () => {
      saveViewerPose();
      state.stageExpanded = !state.stageExpanded;
      render();
    });
    root.querySelectorAll('[data-view-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = btn.dataset.viewPreset;
        state.activePreset = preset;
        state.viewerAutoSpin = false;
        syncSpinButton();
        root.querySelectorAll('[data-view-preset]').forEach((b) => {
          b.classList.toggle('active', b.dataset.viewPreset === preset);
        });
        activeViewer3D?.setAutoSpin(false);
        activeViewer3D?.setPresetView?.(preset);
        if (isCephalopods && preset === 'section') {
          state.cephCutaway = true;
          const cb = document.getElementById('cephCutawayBtn');
          if (cb) { cb.classList.add('active'); cb.setAttribute('aria-pressed', 'true'); }
          const leg = document.getElementById('cephCutawayLegend');
          if (leg) leg.hidden = false;
        }
      });
    });

    // 2D Optical Loupe Magnifier
    const loupeBtn = document.getElementById('loupeToggleBtn');
    const plateStage = document.getElementById('plate2dStage');
    const plateImg = document.getElementById('plate2dImg');
    const plateLoupe = document.getElementById('plateLoupe');
    const updateLoupe = (clientX, clientY) => {
      if (!state.loupeEnabled || !plateStage || !plateImg || !plateLoupe) return;
      const r = plateImg.getBoundingClientRect();
      const sr = plateStage.getBoundingClientRect();
      if (!r.width || !r.height || clientX < r.left || clientX > r.right || clientY < r.top || clientY > r.bottom) {
        plateLoupe.hidden = true;
        return;
      }
      const mag = 2.6;
      const px = clientX - r.left;
      const py = clientY - r.top;
      const lensRadius = 74;
      plateLoupe.hidden = false;
      plateLoupe.style.left = `${(clientX - sr.left).toFixed(1)}px`;
      plateLoupe.style.top = `${(clientY - sr.top).toFixed(1)}px`;
      plateLoupe.style.backgroundImage = `url("${plateImg.currentSrc || plateImg.src}")`;
      plateLoupe.style.backgroundSize = `${(r.width * mag).toFixed(1)}px ${(r.height * mag).toFixed(1)}px`;
      plateLoupe.style.backgroundPosition = `${(lensRadius - px * mag).toFixed(1)}px ${(lensRadius - py * mag).toFixed(1)}px`;
    };
    loupeBtn?.addEventListener('click', () => {
      state.loupeEnabled = !state.loupeEnabled;
      loupeBtn.classList.toggle('active', state.loupeEnabled);
      loupeBtn.setAttribute('aria-pressed', String(state.loupeEnabled));
      plateStage?.classList.toggle('is-loupe-on', state.loupeEnabled);
      if (!state.loupeEnabled && plateLoupe) plateLoupe.hidden = true;
    });
    plateStage?.addEventListener('pointermove', (e) => updateLoupe(e.clientX, e.clientY));
    plateStage?.addEventListener('pointerleave', () => {
      if (plateLoupe) plateLoupe.hidden = true;
    });

    // Monograph controls
    document.getElementById('closeModalBtn')?.addEventListener('click', closeModal);
    document.getElementById('monographBackdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'monographBackdrop') closeModal();
    });
    document.getElementById('prevSpecBtn')?.addEventListener('click', () => stepModal(-1));
    document.getElementById('nextSpecBtn')?.addEventListener('click', () => stepModal(1));
    document.getElementById('speakMonoBtn')?.addEventListener('click', () => {
      toggleSpeech(byId[state.modalId]);
    });
    document.getElementById('toggleCollectBtn')?.addEventListener('click', () => {
      if (!state.modalId) return;
      saveViewerPose();
      if (state.collected.has(state.modalId)) state.collected.delete(state.modalId);
      else state.collected.add(state.modalId);
      saveCollection();
      render();
    });
    document.getElementById('jumpCompareBtn')?.addEventListener('click', () => {
      stopSpeech();
      if (state.modalId && !state.compareIds.includes(state.modalId)) {
        const maxC = config.id === 'minerals' ? 6 : 5;
        if (state.compareIds.length >= maxC) {
          const rmIdx = state.compareIds.findIndex((id) => !(config.scaleConfig.pinnedIds || []).includes(id));
          if (rmIdx >= 0) state.compareIds.splice(rmIdx, 1);
        }
        state.compareIds.push(state.modalId);
      }
      state.savedViewerPose = null;
      state.stageExpanded = false;
      state.activePreset = null;
      state.modalId = null;
      state.activeTab = 'compare';
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    // Collection JSON Export / Import
    document.getElementById('exportColBtn')?.addEventListener('click', () => {
      const payload = JSON.stringify({
        version: 1,
        volume: config.id,
        exportedAt: new Date().toISOString(),
        collected: [...state.collected],
      }, null, 2);
      const blob = new Blob([payload], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `codex-${config.id}-collection.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(t('已导出典藏 JSON', 'Collection exported as JSON'));
    });
    document.getElementById('importColBtn')?.addEventListener('click', () => {
      document.getElementById('importColInput')?.click();
    });
    document.getElementById('importColInput')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || '{}'));
          const ids = Array.isArray(parsed) ? parsed : parsed.collected;
          if (!Array.isArray(ids)) throw new Error('Invalid format');
          let added = 0;
          ids.forEach((id) => {
            if (byId[id] && !state.collected.has(id)) {
              state.collected.add(id);
              added += 1;
            }
          });
          saveCollection();
          render();
          showToast(t(`已导入 ${added} 枚新典藏`, `Imported ${added} specimen(s)`));
        } catch {
          showToast(t('JSON 格式无效，导入取消', 'Invalid JSON file'));
        }
      };
      reader.readAsText(file);
    });

    // About & Provenance modal
    document.getElementById('openAboutBtn')?.addEventListener('click', () => {
      state.aboutOpen = true;
      render();
    });
    document.getElementById('closeAboutBtn')?.addEventListener('click', () => {
      state.aboutOpen = false;
      render();
    });
    document.getElementById('aboutBackdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'aboutBackdrop') {
        state.aboutOpen = false;
        render();
      }
    });

    // Compare Studio controls
    document.getElementById('compareAddBtn')?.addEventListener('click', () => {
      const sel = document.getElementById('compareAddSelect');
      if (!sel) return;
      const id = sel.value;
      const maxC = config.id === 'minerals' ? 6 : 5;
      if (!state.compareIds.includes(id)) {
        if (state.compareIds.length >= maxC) {
          const rmIdx = state.compareIds.findIndex((cid) => !(config.scaleConfig.pinnedIds || []).includes(cid));
          if (rmIdx >= 0) state.compareIds.splice(rmIdx, 1);
        }
        state.compareIds.push(id);
        render();
      }
    });
    root.querySelectorAll('[data-remove-compare]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.compareIds = state.compareIds.filter((id) => id !== btn.dataset.removeCompare);
        render();
      });
    });
    root.querySelectorAll('[data-scale-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.scaleMode = btn.dataset.scaleMode;
        render();
      });
    });

    // Quiz controls
    root.querySelectorAll('[data-quiz-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (state.quiz.answered) return;
        const pick = btn.dataset.quizPick;
        state.quiz.answered = pick;
        state.quiz.total += 1;
        if (pick === state.quiz.current.id) {
          state.quiz.correct += 1;
          state.quiz.streak += 1;
        } else {
          state.quiz.streak = 0;
        }
        render();
      });
    });
    document.getElementById('quizNextBtn')?.addEventListener('click', () => {
      state.quiz.current = null;
      render();
    });

    // Search controls
    document.getElementById('openSearchBtn')?.addEventListener('click', () => {
      state.searchOpen = true;
      render();
    });
    document.getElementById('closeSearchBtn')?.addEventListener('click', () => {
      state.searchOpen = false;
      render();
    });
    document.getElementById('searchBackdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'searchBackdrop') {
        state.searchOpen = false;
        render();
      }
    });
    document.getElementById('searchInput')?.addEventListener('input', (e) => {
      populateSearchResults(e.target.value);
    });

    // Immersive Tour overlay
    document.getElementById('immersiveBtn')?.addEventListener('click', () => {
      state.immersiveOpen = true;
      render();
    });
    document.getElementById('closeImmersiveBtn')?.addEventListener('click', () => {
      state.immersiveOpen = false;
      render();
    });
    document.getElementById('immPrevBtn')?.addEventListener('click', () => {
      state.immersiveIdx = (state.immersiveIdx - 1 + specimens.length) % specimens.length;
      render();
    });
    document.getElementById('immNextBtn')?.addEventListener('click', () => {
      state.immersiveIdx = (state.immersiveIdx + 1) % specimens.length;
      render();
    });
    document.getElementById('immOpenMonoBtn')?.addEventListener('click', () => {
      state.immersiveOpen = false;
      state.savedViewerPose = null;
      state.activePreset = null;
      state.triloAnatomy = false;
      state.triloVentral = false;
      state.triloLightMode = 'museum';
      const nextId = specimens[state.immersiveIdx % specimens.length].id;
      if (splitModal3D) {
        state.modalViewMode = hasHiFi3D(nextId) ? '3d' : '2d';
      }
      state.modalId = nextId;
      render();
    });
  }

  // Global keyboard, hashchange & click-outside listeners (bound once)
  document.addEventListener('click', (e) => {
    const swMenu = document.getElementById('switcherMenu');
    const swBtn = document.getElementById('switcherBtn');
    if (swMenu && swMenu.classList.contains('open') && !e.target.closest('.switcher-wrap')) {
      swMenu.classList.remove('open');
      swBtn?.setAttribute('aria-expanded', 'false');
    }
  });

  window.addEventListener('hashchange', () => {
    const openId = parseHashOpen();
    if (!openId) return;
    stopSpeech();
    state.savedViewerPose = null;
    state.activePreset = null;
    state.triloAnatomy = false;
    state.triloVentral = false;
    state.triloLightMode = 'museum';
    if (splitModal3D) {
      state.modalViewMode = hasHiFi3D(openId) ? '3d' : '2d';
    }
    state.modalId = openId;
    render();
  });

  document.addEventListener('keydown', (e) => {
    const inText = document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA';
    if (e.key === '/' && !state.searchOpen && !inText) {
      e.preventDefault();
      state.searchOpen = true;
      render();
    } else if (e.key === 'Escape') {
      if (state.aboutOpen) { state.aboutOpen = false; render(); }
      else if (state.searchOpen) { state.searchOpen = false; render(); }
      else if (state.modalId) closeModal();
      else if (state.immersiveOpen) { state.immersiveOpen = false; render(); }
    } else if (!state.aboutOpen && !state.searchOpen && !inText && state.modalId && e.key === 'ArrowLeft') {
      stepModal(-1);
    } else if (!state.aboutOpen && !state.searchOpen && !inText && state.modalId && e.key === 'ArrowRight') {
      stepModal(1);
    } else if (!state.aboutOpen && !state.searchOpen && !inText && state.modalId && supports3D && (!splitModal3D || state.modalViewMode === '3d')) {
      if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        activeViewer3D?.zoomBy?.(1.16);
      } else if (e.key === '-') {
        e.preventDefault();
        activeViewer3D?.zoomBy?.(0.86);
      } else if (e.key === '0') {
        e.preventDefault();
        state.savedViewerPose = null;
        state.activePreset = null;
        root.querySelectorAll('[data-view-preset]').forEach((b) => b.classList.remove('active'));
        activeViewer3D?.resetView();
      } else if (e.key === ' ') {
        e.preventDefault();
        state.viewerAutoSpin = !state.viewerAutoSpin;
        activeViewer3D?.setAutoSpin(state.viewerAutoSpin);
        syncSpinButton();
      }
    } else if (state.immersiveOpen && e.key === 'ArrowLeft') {
      state.immersiveIdx = (state.immersiveIdx - 1 + specimens.length) % specimens.length;
      render();
    } else if (state.immersiveOpen && e.key === 'ArrowRight') {
      state.immersiveIdx = (state.immersiveIdx + 1) % specimens.length;
      render();
    }
  });

  render();
}
