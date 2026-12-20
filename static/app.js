(() => {
  'use strict';

  const tg = window.Telegram && window.Telegram.WebApp;
  const initData = tg ? (tg.initData || '') : '';
  if (tg) {
    try {
      tg.ready();
      tg.expand();
      if (tg.setHeaderColor) tg.setHeaderColor('#08090c');
      if (tg.setBackgroundColor) tg.setBackgroundColor('#000000');
    } catch (_) {}
  }

  const $ = (id) => document.getElementById(id);
  const qsa = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  // Safe localStorage wrapper
  const memStore = {};
  const safeStore = {
    get(k, fb = null) {
      try { const v = window.localStorage.getItem(k); return v === null ? fb : v; }
      catch (_) { return k in memStore ? memStore[k] : fb; }
    },
    set(k, v) {
      try { window.localStorage.setItem(k, String(v)); }
      catch (_) { memStore[k] = String(v); }
    },
  };

  // Monochrome Apple-style inline SVG icons (ZERO emojis anywhere)
  const ICO = {
    play: '<svg viewBox="0 0 24 24"><polygon points="6 4 20 12 6 20 6 4"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>',
    download: '<svg viewBox="0 0 24 24"><path d="M12 3v12m0 0l-4-4m4 4l4-4M4 19h16"/></svg>',
    star: '<svg viewBox="0 0 24 24"><polygon points="12 2 15.1 8.3 22 9.3 17 14.1 18.2 21 12 17.7 5.8 21 7 14.1 2 9.3 8.9 8.3 12 2"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>',
    copy: '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>',
    sliders: '<svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h10M4 17h16"/><circle cx="17" cy="12" r="2.5"/></svg>',
    film: '<svg viewBox="0 0 24 24"><rect x="2" y="5" width="14" height="14" rx="2.5"/><path d="M16 10l6-3v10l-6-3z"/></svg>',
    frame: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="1.4"/><path d="M21 16l-5-4-6 6"/></svg>',
    sparkles: '<svg viewBox="0 0 24 24"><polygon points="12 3 14.5 9.5 21 12 14.5 14.5 12 21 9.5 14.5 3 12 9.5 9.5"/></svg>',
    repeat: '<svg viewBox="0 0 24 24"><path d="M17 2l4 4-4 4"/><path d="M3 11V9a4 4 0 014-4h14"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a4 4 0 01-4 4H3"/></svg>',
    up: '<svg viewBox="0 0 24 24"><path d="M12 19V5m0 0l-6 6m6-6l6 6"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12"/></svg>',
    check: '<svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>',
    alert: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
  };

  const DEFAULT_ENGINES = {
    happywan: {
      name: 'HappyWan Prime',
      min_duration: 2, max_duration: 45, default_duration: 5,
      prices: { '480P': 0.068, '720P': 0.14, '1080P': 0.28 },
      enabled: false,
      modes: [
        { id: 'r2v', label: 'Референс → Видео', hint: 'Фото + музыка + сценарий' },
        { id: 't2v', label: 'Текст → Видео', hint: 'Генерация с нуля по описанию' },
        { id: 'v2v_edit', label: 'Видео → Редакт', hint: 'Пересборка исходного видео' },
        { id: 'extend', label: 'Продление видео', hint: 'Продолжение загруженного клипа' },
      ],
    },
    kling: {
      name: 'Kling 3.0 Pro',
      min_duration: 3, max_duration: 15, default_duration: 5,
      prices: { '480P': 0.12, '720P': 0.14, '1080P': 0.16 },
      enabled: false,
      modes: [
        { id: 'i2v', label: 'Кадр А → Б', hint: 'Стартовый и финальный кадры' },
        { id: 't2v', label: 'Текст → Видео', hint: 'Киногенерация по тексту' },
        { id: 'v2v_edit', label: 'Видео → Видео', hint: 'Kling O1 Edit по исходному видео' },
        { id: 'r2v', label: 'Референс → Видео', hint: 'Kling O1 с референсами @Image1' },
      ],
    },
    seedance: {
      name: 'Seedance 2.0',
      min_duration: 4, max_duration: 12, default_duration: 5,
      prices: { '480P': 0.06, '720P': 0.10, '1080P': 0.18 },
      enabled: false,
      modes: [
        { id: 'i2v', label: 'Кадр А → Б', hint: 'Анимация от первого к последнему кадру' },
        { id: 't2v', label: 'Текст → Видео', hint: 'Сцена с нативным звуком' },
        { id: 'r2v', label: 'Референс → Видео', hint: 'Фото, видео и музыка (@Image1 / @Audio1)' },
      ],
    },
  };

  const CAM_LABELS = {
    dolly_in: 'Dolly In',
    dolly_out: 'Dolly Out',
    orbit_360: 'Orbit 360',
    fpv_drone: 'FPV Drone',
    crash_zoom: 'Crash Zoom',
    crane_up: 'Crane Up',
    handheld: 'Handheld',
    bullet_time: 'Bullet Time',
    tracking_side: 'Side Track',
  };

  const CAM_PROMPTS_EN = {
    dolly_in: 'smooth cinematic dolly-in gliding closer to the subject with shallow depth of field',
    dolly_out: 'measured cinematic pull-back dolly-out revealing the surrounding space',
    orbit_360: 'fluid 360-degree orbital arc sweeping smoothly around the subject',
    fpv_drone: 'dynamic high-speed FPV cinema drone fly-through with banking turns and deep parallax',
    crash_zoom: 'sudden crisp cinema crash-zoom snapping tightly onto the focal subject',
    crane_up: 'sweeping jib crane ascent rising high to reveal environmental scale',
    handheld: 'intimate naturalistic handheld 35mm documentary camera with subtle organic motion',
    bullet_time: 'ultra-slow-motion bullet-time arc gliding smoothly around suspended action',
    tracking_side: 'crisp lateral Steadicam tracking shot moving parallel alongside the subject',
  };

  const CAM_TRANSITIONS = [
    { id: 'smooth',      label: 'Плавный переход',   en: 'seamlessly flowing without a cut into' },
    { id: 'whip_pan',    label: 'Whip-Pan свуш',     en: 'followed by a rapid horizontal whip-pan motion-blur transition into' },
    { id: 'match_cut',   label: 'Match Cut',         en: 'cutting via a precision match-cut preserving subject silhouette into' },
    { id: 'crash_cut',   label: 'Crash Zoom Cut',    en: 'snapping via an energetic crash-zoom push transition into' },
    { id: 'hard_cut',    label: 'Склейка (Hard Cut)',en: 'then making a crisp cinematic hard cut to a new camera angle with' },
    { id: 'light_flash', label: 'Свет / Вспышка',    en: 'bridged by a warm film light-leak flash transition into' },
    { id: 'fade',        label: 'Затемнение (Fade)', en: 'briefly dipping through shadow before revealing' },
  ];

  const CAM_RECIPES = {
    dolly_orbit:  [{ move: 'dolly_in', ratio: 0.48, tr: 'smooth' }, { move: 'orbit_360', ratio: 1.0, tr: 'smooth' }],
    fpv_crash:    [{ move: 'fpv_drone', ratio: 0.62, tr: 'smooth' }, { move: 'crash_zoom', ratio: 1.0, tr: 'crash_cut' }],
    whip_clip:    [{ move: 'tracking_side', ratio: 0.45, tr: 'smooth' }, { move: 'handheld', ratio: 0.78, tr: 'whip_pan' }, { move: 'dolly_in', ratio: 1.0, tr: 'light_flash' }],
    match_bullet: [{ move: 'dolly_in', ratio: 0.45, tr: 'smooth' }, { move: 'bullet_time', ratio: 1.0, tr: 'match_cut' }],
    crane_reveal: [{ move: 'handheld', ratio: 0.45, tr: 'smooth' }, { move: 'crane_up', ratio: 1.0, tr: 'smooth' }],
  };

  const MODE_LABELS = {
    r2v: 'R2V', t2v: 'T2V', i2v: 'A→B', v2v_edit: 'V2V', extend: 'Extend', edit: 'Монтаж', stitch: 'Склейка',
  };

  const ENGINE_LABELS = {
    happywan: 'HappyWan', kling: 'Kling 3.0', seedance: 'Seedance 2', edit: 'Монтаж', stitch: 'Склейка',
  };

  // Mirrors COLOR_LUTS from main.py for live CSS preview & LUT frame thumbnails
  const LUT_PREVIEW = {
    none:        { b: 0.00, c: 1.00, s: 1.00, warm: 0,   tint: 0,   vig: 0,  hue: 0,   sepia: 0.00 },
    kodak2383:   { b: 0.02, c: 1.14, s: 1.08, warm: 14,  tint: 4,   vig: 22, hue: -3,  sepia: 0.12 },
    teal_orange: { b: 0.00, c: 1.18, s: 1.18, warm: 10,  tint: -4,  vig: 25, hue: -8,  sepia: 0.16 },
    noir:        { b: -0.02,c: 1.32, s: 0.00, warm: 0,   tint: 0,   vig: 42, hue: 0,   sepia: 0.00 },
    cyber:       { b: 0.00, c: 1.16, s: 1.30, warm: -18, tint: 14,  vig: 20, hue: 14,  sepia: 0.00 },
    golden:      { b: 0.03, c: 1.08, s: 1.15, warm: 32,  tint: 6,   vig: 28, hue: -6,  sepia: 0.24 },
    a24_matte:   { b: 0.05, c: 0.92, s: 0.86, warm: 8,   tint: -6,  vig: 18, hue: -2,  sepia: 0.08 },
    bleach:      { b: -0.02,c: 1.38, s: 0.44, warm: -8,  tint: -4,  vig: 34, hue: 5,   sepia: 0.04 },
  };

  const state = {
    mode: 'video',
    mobileView: 'create',
    edTab: 'cut',             // 'cut' | 'audio' | 'color' | 'stitch'
    engine: 'happywan',
    genMode: 'r2v',
    engines: JSON.parse(JSON.stringify(DEFAULT_ENGINES)),
    me: null,
    authed: false,

    // Video composer
    videoPhotos: [],
    endPhoto: null,
    sourceVideo: null,
    videoAudios: [],
    cameraCues: [],           // [{ move, start, end, transition }]
    videoStyle: 'cinematic',
    videoPrevPrompt: '',
    videoRes: '720P',
    videoRatio: 'adaptive',
    lastVideoJobId: null,

    // Nano Banana composer
    nanoPhotos: [],
    nanoStyle: 'cinematic',
    nanoPrevPrompt: '',
    nanoTier: 'standard',
    nanoRes: '1K',
    lastImageJobId: null,

    // CapCut NLE Editor
    edJobId: null,
    edVideoFile: null,
    edVideoUrl: '',
    edSourceLabel: 'Не выбрано',
    edDuration: 0,
    edSegments: [],           // [{ id, start, end }] in source video seconds
    edSelectedSegId: null,
    edThumbs: [],             // dataURLs of extracted filmstrip frames
    edSpeed: 1,
    edZoom: 1,
    edPlayheadTl: 0,          // current timeline time in seconds
    edLastTl: -1,             // for SFX trigger detection during playback
    edPlaying: false,
    edCompareOrig: false,

    // Color Grading
    edLut: 'none',
    edBright: 0,
    edCont: 1,
    edSat: 1,
    edWarm: 0,
    edTint: 0,
    edShadows: 0,
    edHighlights: 0,
    edVig: 0,
    edGrain: 0,

    // Audio A1 Music + A2 SFX
    edVidVol: 1,
    edAudVol: 1,
    edAudioFile: null,
    edAudioUrl: '',
    edAudioDuration: 0,
    edAudioOffset: 0,
    edMusicDelay: 0,
    edAudioEl: null,
    edSfxClips: [],           // [{ uid, sfxId, title, url, duration, time, volume }]
    edSelectedSfxUid: null,
    edActiveSfxPlayers: [],

    // SFX Library
    sfxFolders: [],
    sfxItems: [],
    sfxActiveFolder: 'all',
    sfxLoaded: false,
    sfxAudition: null,        // { id, audio }

    // Stitcher
    stitchIds: [],
    stitchMusic: null,

    // Vault & UI
    tasks: [],
    images: [],
    savedPrompts: [],
    filter: 'all',
    search: '',
    stageKey: null,
    stageVersion: 'orig',
    lbKey: null,
    lbVersion: 'orig',
    pollTimer: null,
    clockTimer: null,
    activeAudioPreview: null,
  };

  // ---------------- Utilities ----------------

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function toast(msg, ms = 2600) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove('show'), ms);
  }

  function haptic(kind = 'light') {
    try {
      if (tg && tg.HapticFeedback) {
        if (kind === 'success' || kind === 'error') tg.HapticFeedback.notificationOccurred(kind);
        else tg.HapticFeedback.impactOccurred(kind);
      }
    } catch (_) {}
  }

  function fmtDate(ts) {
    if (!ts) return '';
    const d = new Date(ts * 1000);
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function fmtClock(sec) {
    const s = Math.max(0, Math.floor(sec));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  function fmtTC(sec) {
    const s = Math.max(0, Number(sec) || 0);
    const m = Math.floor(s / 60);
    const r = (s % 60).toFixed(1).padStart(4, '0');
    return `${String(m).padStart(2, '0')}:${r}`;
  }

  function uidStr(prefix = 'id') {
    return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
  }

  async function api(url, opts = {}) {
    const headers = Object.assign({}, opts.headers || {});
    if (initData) headers['X-Telegram-Init-Data'] = initData;
    const res = await fetch(url, { credentials: 'same-origin', ...opts, headers });
    if (res.status === 401) {
      showLoginGate();
      throw new Error('Требуется авторизация');
    }
    const ct = res.headers.get('content-type') || '';
    const data = ct.includes('application/json') ? await res.json() : await res.text();
    if (!res.ok) {
      const detail = (data && typeof data === 'object' && data.detail) ? data.detail : (typeof data === 'string' ? data : `HTTP ${res.status}`);
      throw new Error(typeof detail === 'string' ? detail : JSON.stringify(detail));
    }
    return data;
  }

  // ---------------- Resizable Desktop Splitter & Collapse ----------------

  function initSplitter() {
    const savedW = parseInt(safeStore.get('lm_inspector_w', '470'), 10);
    if (!isNaN(savedW) && savedW >= 340 && savedW <= 760) {
      document.documentElement.style.setProperty('--inspector-w', `${savedW}px`);
    }
    if (safeStore.get('lm_inspector_collapsed', '0') === '1') {
      document.body.classList.add('inspector-collapsed');
      $('toggleInspectorBtn').classList.add('active');
    }

    const splitter = $('splitter');
    const ws = $('workspace');
    if (splitter && ws) {
      let dragging = false;
      splitter.addEventListener('pointerdown', (e) => {
        if (window.innerWidth <= 960) return;
        dragging = true;
        ws.classList.add('resizing');
        splitter.setPointerCapture(e.pointerId);
      });
      splitter.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        const maxW = Math.max(420, Math.min(760, window.innerWidth - 400));
        const w = Math.max(340, Math.min(maxW, Math.round(e.clientX)));
        document.documentElement.style.setProperty('--inspector-w', `${w}px`);
      });
      const stopDrag = () => {
        if (!dragging) return;
        dragging = false;
        ws.classList.remove('resizing');
        const cur = getComputedStyle(document.documentElement).getPropertyValue('--inspector-w').replace('px', '').trim();
        if (cur) safeStore.set('lm_inspector_w', cur);
      };
      splitter.addEventListener('pointerup', stopDrag);
      splitter.addEventListener('pointercancel', stopDrag);
      splitter.addEventListener('dblclick', () => {
        document.documentElement.style.setProperty('--inspector-w', '470px');
        safeStore.set('lm_inspector_w', '470');
        toast('Ширина панелей сброшена');
      });
    }

    $('toggleInspectorBtn').addEventListener('click', () => {
      const collapsed = document.body.classList.toggle('inspector-collapsed');
      $('toggleInspectorBtn').classList.toggle('active', collapsed);
      safeStore.set('lm_inspector_collapsed', collapsed ? '1' : '0');
    });
  }

  // ---------------- Mode, Mobile Dock & Montage Tool Tabs ----------------

  function setMode(mode, switchToCreateOnMobile = true) {
    if (!['video', 'image', 'montage'].includes(mode)) return;
    state.mode = mode;
    document.body.dataset.mode = mode;
    if (switchToCreateOnMobile) {
      state.mobileView = 'create';
      document.body.dataset.mobileView = 'create';
    }

    qsa('.top-mode-btn').forEach((b) => b.classList.toggle('active', b.dataset.setMode === mode));
    $('paneVideo').classList.toggle('active', mode === 'video');
    $('paneImage').classList.toggle('active', mode === 'image');
    $('paneMontage').classList.toggle('active', mode === 'montage');

    syncDockButtons();
    syncStageVisibility();
    if (mode === 'montage') {
      if (!state.sfxLoaded && state.authed) loadSfxLibrary();
      if (state.edTab === 'stitch') renderGallery();
      renderNleTimeline();
    } else if (state.edPlaying) {
      stopEditorPlayback();
    }
  }

  function setMobileView(view) {
    state.mobileView = view;
    document.body.dataset.mobileView = view;
    syncDockButtons();
    if (view === 'gallery' && state.edPlaying) stopEditorPlayback();
  }

  function setEdTab(tab) {
    if (!['cut', 'audio', 'color', 'stitch'].includes(tab)) return;
    state.edTab = tab;
    document.body.dataset.edTab = tab;

    qsa('#edToolTabs .ed-tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.edtab === tab));
    $('edPaneCut').classList.toggle('active', tab === 'cut');
    $('edPaneAudio').classList.toggle('active', tab === 'audio');
    $('edPaneColor').classList.toggle('active', tab === 'color');
    $('edPaneStitch').classList.toggle('active', tab === 'stitch');
    $('edExportCard').style.display = tab === 'stitch' ? 'none' : '';

    if (tab === 'audio' && !state.sfxLoaded && state.authed) loadSfxLibrary();
    if (tab === 'stitch' && state.edPlaying) stopEditorPlayback();
    syncStageVisibility();
    renderGallery();
  }

  function syncDockButtons() {
    const isGal = state.mobileView === 'gallery';
    $('dockVideo').classList.toggle('active', !isGal && state.mode === 'video');
    $('dockImage').classList.toggle('active', !isGal && state.mode === 'image');
    $('dockMontage').classList.toggle('active', !isGal && state.mode === 'montage');
    $('dockGallery').classList.toggle('active', isGal);
  }

  function syncStageVisibility() {
    const showEd = state.mode === 'montage' && state.edTab !== 'stitch';
    $('editorMonitor').classList.toggle('show', showEd);
    if (showEd) {
      $('cinemaStage').classList.remove('show');
    } else {
      renderCinemaStage();
    }
  }

  // ---------------- Settings & API Keys Modal ----------------

  async function openSettingsModal() {
    $('settingsModal').classList.add('open');
    $('setGemMsg').textContent = '';
    $('setGeminiInput').value = '';
    $('setFalInput').value = '';
    try {
      const s = await api('/api/settings');
      applySettingsStatus(s);
    } catch (err) {
      $('setGemMsg').textContent = err.message;
    }
  }

  function closeSettingsModal() {
    $('settingsModal').classList.remove('open');
  }

  function applySettingsStatus(s) {
    if (!s) return;
    $('setGemStatus').textContent = s.gemini_configured ? `Активен (${s.gemini_masked})` : 'Не задан';
    $('setGemStatus').style.color = s.gemini_configured ? 'var(--green)' : 'var(--text-3)';
    $('clearGeminiBtn').style.display = s.gemini_source === 'ui' ? '' : 'none';
    $('setFalStatus').textContent = s.fal_configured ? `Активен (${s.fal_masked})` : 'Не задан';
    $('setFalStatus').style.color = s.fal_configured ? 'var(--green)' : 'var(--text-3)';
  }

  async function testGeminiKey() {
    const key = $('setGeminiInput').value.trim();
    const msg = $('setGemMsg');
    msg.style.color = 'var(--text-2)';
    msg.textContent = 'Проверяем подключение к Gemini…';
    $('testGeminiBtn').disabled = true;
    try {
      const res = await api('/api/settings/test-gemini', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gemini_api_key: key || null }),
      });
      msg.style.color = 'var(--green)';
      msg.textContent = res.message || 'Ключ Gemini подтверждён';
    } catch (err) {
      msg.style.color = 'var(--red)';
      msg.textContent = err.message;
    } finally {
      $('testGeminiBtn').disabled = false;
    }
  }

  async function saveApiSettings() {
    const gem = $('setGeminiInput').value.trim();
    const fal = $('setFalInput').value.trim();
    if (!gem && !fal) {
      closeSettingsModal();
      return;
    }
    $('saveSettingsBtn').disabled = true;
    try {
      const payload = {};
      if (gem) payload.gemini_api_key = gem;
      if (fal) payload.fal_key = fal;
      const res = await api('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      applySettingsStatus(res);
      await refreshAll();
      toast('API-ключи сохранены и активированы');
      closeSettingsModal();
    } catch (err) {
      $('setGemMsg').style.color = 'var(--red)';
      $('setGemMsg').textContent = err.message;
    } finally {
      $('saveSettingsBtn').disabled = false;
    }
  }

  // ---------------- Engine & Dynamic Generation Modes ----------------

  function curEngineCfg() {
    return state.engines[state.engine] || DEFAULT_ENGINES.happywan;
  }

  function selectEngine(engKey) {
    if (!state.engines[engKey]) return;
    state.engine = engKey;
    document.body.dataset.engine = engKey;
    qsa('#engineDeck .eng-card').forEach((c) => c.classList.toggle('active', c.dataset.eng === engKey));

    const cfg = curEngineCfg();
    const durInput = $('duration');
    durInput.min = cfg.min_duration;
    durInput.max = cfg.max_duration;
    let curDur = parseInt(durInput.value, 10) || cfg.default_duration;
    curDur = Math.max(cfg.min_duration, Math.min(cfg.max_duration, curDur));
    durInput.value = curDur;
    $('durVal').textContent = curDur;
    renderDurationTicks(cfg.min_duration, cfg.max_duration);
    clampCameraCues(curDur);

    const modes = cfg.modes || [];
    if (!modes.some((m) => m.id === state.genMode)) {
      state.genMode = modes[0] ? modes[0].id : 'r2v';
    }
    renderGenModes();
    applyGenModeUI();
    updateVideoPrice();
  }

  function renderDurationTicks(mn, mx) {
    const mid1 = Math.round(mn + (mx - mn) / 3);
    const mid2 = Math.round(mn + ((mx - mn) * 2) / 3);
    $('durTicks').innerHTML = `<span>${mn}с</span><span>${mid1}с</span><span>${mid2}с</span><span>${mx}с</span>`;
  }

  function renderGenModes() {
    const cfg = curEngineCfg();
    const bar = $('genModeBar');
    const modes = cfg.modes || [];
    bar.dataset.count = String(modes.length);
    bar.innerHTML = modes.map((m) => (
      `<button type="button" class="gmode-btn${m.id === state.genMode ? ' active' : ''}" data-gmode="${esc(m.id)}">${esc(m.label)}</button>`
    )).join('');
    bar.querySelectorAll('.gmode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.genMode = btn.dataset.gmode;
        bar.querySelectorAll('.gmode-btn').forEach((b) => b.classList.toggle('active', b === btn));
        applyGenModeUI();
        haptic('light');
      });
    });
  }

  function applyGenModeUI() {
    const cfg = curEngineCfg();
    const modeObj = (cfg.modes || []).find((m) => m.id === state.genMode) || (cfg.modes || [])[0];
    $('genModeHint').textContent = modeObj ? modeObj.hint : '';

    const eng = state.engine;
    const gm = state.genMode;
    const mediaCard = $('mediaCard');
    const srcSlot = $('srcVideoSlot');
    const dualSlot = $('dualFrameSlot');
    const multiSlot = $('multiPhotoSlot');
    const audioWrap = $('audioRefWrap');
    const titleEl = $('mediaCardTitle');
    const ctaText = $('startVideoText');

    if (gm === 't2v') {
      mediaCard.style.display = 'none';
      ctaText.textContent = 'Создать видео по тексту';
      return;
    }

    mediaCard.style.display = '';
    if (gm === 'i2v') {
      titleEl.textContent = 'Кадр А (Старт) → Кадр Б (Финал)';
      srcSlot.style.display = 'none';
      dualSlot.style.display = '';
      multiSlot.style.display = 'none';
      audioWrap.style.display = 'none';
      ctaText.textContent = 'Анимировать кадр';
    } else if (gm === 'v2v_edit') {
      titleEl.textContent = eng === 'kling' ? 'Видео для Kling O1 Edit + референс-фото' : 'Исходное видео для редактирования';
      srcSlot.style.display = '';
      dualSlot.style.display = 'none';
      multiSlot.style.display = '';
      audioWrap.style.display = 'none';
      ctaText.textContent = 'Редактировать видео';
    } else if (gm === 'extend') {
      titleEl.textContent = 'Исходное видео для продления';
      srcSlot.style.display = '';
      dualSlot.style.display = 'none';
      multiSlot.style.display = 'none';
      audioWrap.style.display = 'none';
      ctaText.textContent = 'Продлить видео';
    } else {
      if (eng === 'seedance') {
        titleEl.textContent = 'Мульти-референсы (@Image1 · видео · @Audio1)';
        srcSlot.style.display = '';
        dualSlot.style.display = 'none';
        multiSlot.style.display = '';
        audioWrap.style.display = '';
      } else if (eng === 'kling') {
        titleEl.textContent = 'Видео + референс-фото (Kling O1 Reference)';
        srcSlot.style.display = '';
        dualSlot.style.display = 'none';
        multiSlot.style.display = '';
        audioWrap.style.display = 'none';
      } else {
        titleEl.textContent = 'Референс-фото и музыка';
        srcSlot.style.display = 'none';
        dualSlot.style.display = 'none';
        multiSlot.style.display = '';
        audioWrap.style.display = '';
      }
      ctaText.textContent = 'Создать видео';
    }
  }

  function updateVideoPrice() {
    const cfg = curEngineCfg();
    const dur = parseInt($('duration').value, 10) || cfg.default_duration;
    const rate = (cfg.prices && cfg.prices[state.videoRes]) || 0.14;
    $('videoPriceLabel').textContent = `Оценка рендера (${cfg.name})`;
    $('videoPriceLine').textContent = `$${(rate * dur).toFixed(2)}`;
  }

  function updateNanoPrice() {
    let price = state.nanoTier === 'pro' ? 0.14 : 0.04;
    if (state.nanoTier === 'pro' && state.nanoRes === '4K') price = 0.24;
    $('nanoPriceLine').textContent = `~$${price.toFixed(2)}`;
  }

  // ---------------- Camera Motion, 1-Click Recipes & AI-Readable Transitions ----------------

  function applyCameraRecipe(recipeKey) {
    const steps = CAM_RECIPES[recipeKey];
    if (!steps) return;
    const dur = Math.max(2, parseInt($('duration').value, 10) || 5);
    let prevEnd = 0;
    state.cameraCues = steps.map((s) => {
      const en = Math.min(dur, Math.max(prevEnd + 0.5, Math.round(dur * s.ratio * 2) / 2));
      const cue = { move: s.move, start: Math.round(prevEnd * 10) / 10, end: Math.round(en * 10) / 10, transition: s.tr || 'smooth' };
      prevEnd = en;
      return cue;
    });
    if (state.cameraCues.length) state.cameraCues[state.cameraCues.length - 1].end = dur;
    renderCameraCues();
    haptic('light');
    toast('Сценарий камеры и переходы применены');
  }

  function clampCameraCues(maxDur) {
    state.cameraCues = state.cameraCues
      .map((c) => {
        const st = Math.max(0, Math.min(maxDur - 0.5, Number(c.start) || 0));
        const en = Math.max(st + 0.5, Math.min(maxDur, Number(c.end) || maxDur));
        return { move: c.move, start: Math.round(st * 10) / 10, end: Math.round(en * 10) / 10, transition: c.transition || 'smooth' };
      })
      .filter((c) => c.end > c.start);
    renderCameraCues();
  }

  function addCameraCue(move) {
    if (!CAM_LABELS[move]) return;
    if (state.cameraCues.length >= 4) {
      toast('Максимум 4 движения камеры на один ролик');
      return;
    }
    const dur = Math.max(2, parseInt($('duration').value, 10) || 5);
    let start = 0;
    let end = Math.min(dur, Math.max(2, Math.round((dur / 2) * 2) / 2));

    if (state.cameraCues.length > 0) {
      const last = state.cameraCues[state.cameraCues.length - 1];
      if (last.end < dur - 0.5) {
        start = last.end;
        end = dur;
      } else {
        const mid = Math.round(((last.start + last.end) / 2) * 2) / 2;
        if (mid > last.start && mid < last.end) {
          last.end = mid;
          start = mid;
          end = dur;
        } else {
          start = Math.max(0, dur - 2);
          end = dur;
        }
      }
    }
    state.cameraCues.push({
      move,
      start: Math.round(start * 10) / 10,
      end: Math.round(end * 10) / 10,
      transition: state.cameraCues.length > 0 ? 'smooth' : 'smooth',
    });
    renderCameraCues();
    haptic('light');
  }

  function compileAiCameraPreview() {
    if (!state.cameraCues.length) return '';
    if (state.cameraCues.length === 1) {
      const c0 = state.cameraCues[0];
      return `Cinematography (${c0.start}s-${c0.end}s): Execute a ${CAM_PROMPTS_EN[c0.move]}, maintaining natural camera inertia, consistent lighting, and smooth motion.`;
    }
    const parts = state.cameraCues.map((c, idx) => {
      const span = `(${c.start}s-${c.end}s)`;
      if (idx === 0) return `Start ${span} with a ${CAM_PROMPTS_EN[c.move]}`;
      const tr = CAM_TRANSITIONS.find((x) => x.id === c.transition) || CAM_TRANSITIONS[0];
      return `${tr.en} ${span} a ${CAM_PROMPTS_EN[c.move]}`;
    });
    return `Cinematography & camera choreography: ${parts.join('; ')}. Maintain coherent subject identity, natural camera physics, and seamless visual continuity.`;
  }

  function renderCameraCues() {
    const dur = Math.max(2, parseInt($('duration').value, 10) || 5);
    const activeMoves = new Set(state.cameraCues.map((c) => c.move));
    qsa('#cameraGrid .cam-card').forEach((c) => c.classList.toggle('active', activeMoves.has(c.dataset.cam)));

    const vis = $('camTrackVis');
    const list = $('camCueList');
    const prevEl = $('camAiPreview');

    if (!state.cameraCues.length) {
      vis.innerHTML = '';
      list.innerHTML = '<span style="font-size:11px;color:var(--text-3)">Выбери готовый сценарий камеры выше или кликай по карточкам — между шагами появятся переходы</span>';
      prevEl.textContent = '';
      return;
    }

    vis.innerHTML = state.cameraCues.map((c) => {
      const leftPct = Math.max(0, Math.min(100, (c.start / dur) * 100));
      const widthPct = Math.max(6, Math.min(100 - leftPct, ((c.end - c.start) / dur) * 100));
      const label = CAM_LABELS[c.move] || c.move;
      return `<div class="cam-seg" style="left:${leftPct.toFixed(1)}%;width:${widthPct.toFixed(1)}%" title="${esc(label)} ${c.start}-${c.end}с">${esc(label)} ${c.start}-${c.end}с</div>`;
    }).join('');

    let html = '';
    state.cameraCues.forEach((c, idx) => {
      if (idx > 0) {
        const opts = CAM_TRANSITIONS.map((t) => `<option value="${esc(t.id)}"${t.id === (c.transition || 'smooth') ? ' selected' : ''}>Переход: ${esc(t.label)}</option>`).join('');
        html += `
          <div class="cam-transition-row" data-tidx="${idx}">
            <span class="cam-transition-line"></span>
            <select class="cue-tr-sel">${opts}</select>
          </div>
        `;
      }
      html += `
        <div class="cam-cue-row" data-cidx="${idx}">
          <span class="cam-cue-name">${idx + 1}. ${esc(CAM_LABELS[c.move] || c.move)}</span>
          <div class="cam-cue-time">
            <span>с</span>
            <input type="number" class="cue-st" min="0" max="${dur}" step="0.5" value="${c.start}">
            <span>до</span>
            <input type="number" class="cue-en" min="0.5" max="${dur}" step="0.5" value="${c.end}">
            <span>с</span>
          </div>
          <button type="button" class="btn-xs danger cue-rm" style="padding:3px 6px" title="Убрать">${ICO.x}</button>
        </div>
      `;
    });
    list.innerHTML = html;

    prevEl.textContent = compileAiCameraPreview();

    list.querySelectorAll('.cam-transition-row').forEach((row) => {
      const idx = parseInt(row.dataset.tidx, 10);
      row.querySelector('.cue-tr-sel').addEventListener('change', (e) => {
        state.cameraCues[idx].transition = e.target.value;
        prevEl.textContent = compileAiCameraPreview();
      });
    });

    list.querySelectorAll('.cam-cue-row').forEach((row) => {
      const idx = parseInt(row.dataset.cidx, 10);
      const stIn = row.querySelector('.cue-st');
      const enIn = row.querySelector('.cue-en');
      const syncTimes = () => {
        let st = Math.max(0, Math.min(dur - 0.5, parseFloat(stIn.value) || 0));
        let en = Math.max(st + 0.5, Math.min(dur, parseFloat(enIn.value) || dur));
        state.cameraCues[idx].start = Math.round(st * 10) / 10;
        state.cameraCues[idx].end = Math.round(en * 10) / 10;
        renderCameraCues();
      };
      stIn.addEventListener('change', syncTimes);
      enIn.addEventListener('change', syncTimes);
      row.querySelector('.cue-rm').addEventListener('click', () => {
        state.cameraCues.splice(idx, 1);
        renderCameraCues();
      });
    });
  }

  // ---------------- Media Slots & Audio Waveforms ----------------

  function addPhotoFiles(listKey, files, maxCount = 8) {
    const arr = state[listKey];
    for (const f of Array.from(files || [])) {
      if (!f) continue;
      if (arr.length >= maxCount) { toast(`Максимум ${maxCount} фото`); break; }
      arr.push({ file: f, url: URL.createObjectURL(f), name: f.name || 'image.png' });
    }
    if (listKey === 'videoPhotos') renderVideoThumbs();
    else renderNanoThumbs();
  }

  function renderVideoThumbs() {
    const wrap = $('videoThumbs');
    wrap.innerHTML = state.videoPhotos.map((p, idx) => `
      <div class="thumb">
        <img src="${esc(p.url)}" alt="">
        <span class="thumb-badge">${state.genMode === 'i2v' && idx === 0 ? 'A' : `@Img${idx + 1}`}</span>
        <button type="button" class="thumb-rm" data-rm="${idx}" title="Убрать">×</button>
        ${state.videoPhotos.length > 1 ? `
          <div class="thumb-move">
            <button type="button" data-mv="${idx}" data-dir="-1">‹</button>
            <button type="button" data-mv="${idx}" data-dir="1">›</button>
          </div>` : ''}
      </div>
    `).join('');
    wrap.querySelectorAll('.thumb-rm').forEach((b) => b.addEventListener('click', () => {
      const i = parseInt(b.dataset.rm, 10);
      const item = state.videoPhotos[i];
      if (item && item.file && item.url) URL.revokeObjectURL(item.url);
      state.videoPhotos.splice(i, 1);
      renderVideoThumbs();
    }));
    wrap.querySelectorAll('[data-mv]').forEach((b) => b.addEventListener('click', () => {
      const i = parseInt(b.dataset.mv, 10);
      const ni = i + parseInt(b.dataset.dir, 10);
      if (ni < 0 || ni >= state.videoPhotos.length) return;
      const tmp = state.videoPhotos[i];
      state.videoPhotos[i] = state.videoPhotos[ni];
      state.videoPhotos[ni] = tmp;
      renderVideoThumbs();
    }));
  }

  function renderEndPhoto() {
    const wrap = $('endFramePreview');
    if (!state.endPhoto) { wrap.innerHTML = ''; return; }
    wrap.innerHTML = `
      <img src="${esc(state.endPhoto.url)}" alt="">
      <div style="min-width:0;flex:1">
        <div style="font-size:12px;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Кадр Б: ${esc(state.endPhoto.name)}</div>
        <div style="font-size:10.5px;color:var(--text-3)">Финальный кадр перехода</div>
      </div>
      <button type="button" class="btn-xs danger" id="rmEndPhotoBtn">${ICO.x}</button>
    `;
    $('rmEndPhotoBtn').addEventListener('click', () => {
      if (state.endPhoto && state.endPhoto.file && state.endPhoto.url) URL.revokeObjectURL(state.endPhoto.url);
      state.endPhoto = null;
      $('endPhotoInput').value = '';
      renderEndPhoto();
    });
  }

  function renderSourceVideo() {
    const wrap = $('srcVideoPreview');
    if (!state.sourceVideo) { wrap.innerHTML = ''; return; }
    wrap.innerHTML = `
      <video src="${esc(state.sourceVideo.url)}" muted playsinline preload="metadata"></video>
      <div style="min-width:0;flex:1">
        <div style="font-size:12px;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(state.sourceVideo.name)}</div>
        <div style="font-size:10.5px;color:var(--text-3)">${state.sourceVideo.id ? 'Из галереи студии' : 'Локальный файл'}</div>
      </div>
      <button type="button" class="btn-xs danger" id="rmSrcVideoBtn">${ICO.x}</button>
    `;
    $('rmSrcVideoBtn').addEventListener('click', () => {
      if (state.sourceVideo && state.sourceVideo.file && state.sourceVideo.url) URL.revokeObjectURL(state.sourceVideo.url);
      state.sourceVideo = null;
      $('srcVideoInput').value = '';
      renderSourceVideo();
    });
  }

  function renderNanoThumbs() {
    const wrap = $('nanoThumbs');
    wrap.innerHTML = state.nanoPhotos.map((p, idx) => `
      <div class="thumb">
        <img src="${esc(p.url)}" alt="">
        <span class="thumb-badge">#${idx + 1}</span>
        <button type="button" class="thumb-rm" data-rm="${idx}" title="Убрать">×</button>
      </div>
    `).join('');
    wrap.querySelectorAll('.thumb-rm').forEach((b) => b.addEventListener('click', () => {
      const i = parseInt(b.dataset.rm, 10);
      const item = state.nanoPhotos[i];
      if (item && item.file && item.url) URL.revokeObjectURL(item.url);
      state.nanoPhotos.splice(i, 1);
      renderNanoThumbs();
    }));
  }

  async function decodeWaveformPeaks(file, bars = 72) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return { duration: 0, peaks: [] };
      const ctx = new AC();
      const buf = await file.arrayBuffer();
      const audioBuf = await ctx.decodeAudioData(buf.slice(0));
      const ch = audioBuf.getChannelData(0);
      const step = Math.max(1, Math.floor(ch.length / bars));
      const peaks = [];
      for (let i = 0; i < bars; i++) {
        let max = 0;
        const start = i * step;
        const end = Math.min(ch.length, start + step);
        for (let j = start; j < end; j += Math.max(1, Math.floor(step / 120))) {
          const v = Math.abs(ch[j]);
          if (v > max) max = v;
        }
        peaks.push(max);
      }
      ctx.close().catch(() => {});
      return { duration: audioBuf.duration || 0, peaks };
    } catch (_) {
      return { duration: 0, peaks: [] };
    }
  }

  function drawWaveform(canvas, peaks, progress = 0, accentColor = '#6e7bff') {
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth || 320;
    const h = canvas.clientHeight || 36;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    const arr = (peaks && peaks.length) ? peaks : Array.from({ length: 64 }, (_, i) => 0.25 + 0.55 * Math.abs(Math.sin(i * 0.45)));
    const bw = w / arr.length;
    const mid = h / 2;
    arr.forEach((p, i) => {
      const bh = Math.max(3, p * (h - 8));
      const pct = i / arr.length;
      ctx.fillStyle = pct <= progress ? accentColor : 'rgba(255,255,255,0.28)';
      ctx.fillRect(i * bw + 1, mid - bh / 2, Math.max(1.5, bw - 2), bh);
    });
  }

  async function addVideoAudioFiles(files) {
    for (const f of Array.from(files || [])) {
      if (!f) continue;
      if (state.videoAudios.length >= 2) { toast('Максимум 2 аудиодорожки'); break; }
      const url = URL.createObjectURL(f);
      const item = { file: f, url, name: f.name || 'audio.mp3', duration: 0, peaks: [] };
      state.videoAudios.push(item);
      renderVideoAudioList();
      decodeWaveformPeaks(f).then(({ duration, peaks }) => {
        item.duration = duration;
        item.peaks = peaks;
        renderVideoAudioList();
      });
    }
  }

  function renderVideoAudioList() {
    const wrap = $('videoAudioList');
    wrap.innerHTML = state.videoAudios.map((a, idx) => {
      const durStr = a.duration ? `${a.duration.toFixed(1)}с` : 'трек';
      const warn = a.duration > 45 ? ' warn' : '';
      return `
        <div class="audio-chip" data-aidx="${idx}">
          <div class="audio-chip-top">
            <span class="audio-chip-name">@Audio${idx + 1} · ${esc(a.name)}</span>
            <span class="audio-meta-tag${warn}">${durStr}${a.duration > 45 ? ' (обрежется до 45с)' : ''}</span>
            <button type="button" class="btn-xs danger audio-rm" style="padding:3px 6px">${ICO.x}</button>
          </div>
          <div class="wave-row">
            <button type="button" class="wave-play">${ICO.play}</button>
            <canvas class="wave-canvas"></canvas>
          </div>
        </div>
      `;
    }).join('');

    const accent = getComputedStyle(document.body).getPropertyValue('--accent').trim() || '#6e7bff';
    wrap.querySelectorAll('.audio-chip').forEach((chip) => {
      const idx = parseInt(chip.dataset.aidx, 10);
      const item = state.videoAudios[idx];
      const canvas = chip.querySelector('canvas');
      const playBtn = chip.querySelector('.wave-play');
      drawWaveform(canvas, item.peaks, 0, accent);

      playBtn.addEventListener('click', () => {
        if (state.activeAudioPreview && state.activeAudioPreview.item === item) {
          state.activeAudioPreview.audio.pause();
          state.activeAudioPreview = null;
          playBtn.innerHTML = ICO.play;
          return;
        }
        if (state.activeAudioPreview) {
          state.activeAudioPreview.audio.pause();
          state.activeAudioPreview.btn.innerHTML = ICO.play;
        }
        const au = new Audio(item.url);
        state.activeAudioPreview = { item, audio: au, btn: playBtn, canvas };
        playBtn.innerHTML = ICO.pause;
        au.play().catch(() => {});
        au.addEventListener('timeupdate', () => drawWaveform(canvas, item.peaks, au.duration ? au.currentTime / au.duration : 0, accent));
        au.addEventListener('ended', () => { playBtn.innerHTML = ICO.play; drawWaveform(canvas, item.peaks, 0, accent); state.activeAudioPreview = null; });
      });

      chip.querySelector('.audio-rm').addEventListener('click', () => {
        if (state.activeAudioPreview && state.activeAudioPreview.item === item) {
          state.activeAudioPreview.audio.pause();
          state.activeAudioPreview = null;
        }
        URL.revokeObjectURL(item.url);
        state.videoAudios.splice(idx, 1);
        renderVideoAudioList();
      });
    });
  }

  function wireDropZone(el, onFiles) {
    if (!el) return;
    ['dragenter', 'dragover'].forEach((ev) => el.addEventListener(ev, (e) => { e.preventDefault(); el.classList.add('dragover'); }));
    ['dragleave', 'drop'].forEach((ev) => el.addEventListener(ev, (e) => { e.preventDefault(); el.classList.remove('dragover'); }));
    el.addEventListener('drop', (e) => { if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) onFiles(e.dataTransfer.files); });
  }

  // ---------------- Saved Prompt Vault & AI Director ----------------

  async function loadSavedPrompts() {
    try {
      state.savedPrompts = await api('/api/prompts');
      renderSavedPrompts();
    } catch (_) {}
  }

  function renderSavedPrompts() {
    const list = $('savedPromptsList');
    if (!state.savedPrompts.length) {
      list.innerHTML = '<div style="font-size:11.5px;color:var(--text-3);padding:4px 2px">Пока нет сохранённых шаблонов.</div>';
      return;
    }
    list.innerHTML = state.savedPrompts.map((p) => `
      <div class="saved-p-item" data-pid="${esc(p.id)}">
        <div style="min-width:0;flex:1">
          <div style="font-size:12px;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(p.title)}</div>
          <div style="font-size:10.5px;color:var(--text-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(p.prompt)}</div>
        </div>
        <button type="button" class="btn-xs danger sp-del" style="padding:3px 6px" title="Удалить">${ICO.x}</button>
      </div>
    `).join('');

    list.querySelectorAll('.saved-p-item').forEach((row) => {
      const pid = row.dataset.pid;
      const item = state.savedPrompts.find((x) => x.id === pid);
      row.addEventListener('click', (e) => {
        if (e.target.closest('.sp-del') || !item) return;
        $('videoPrompt').value = item.prompt;
        $('videoPromptCount').textContent = item.prompt.length;
        $('promptVaultDrawer').classList.remove('show');
        toast(`Шаблон «${item.title}» вставлен`);
      });
      row.querySelector('.sp-del').addEventListener('click', async (e) => {
        e.stopPropagation();
        try {
          await api(`/api/prompts/${pid}`, { method: 'DELETE' });
          state.savedPrompts = state.savedPrompts.filter((x) => x.id !== pid);
          renderSavedPrompts();
          toast('Шаблон удалён');
        } catch (err) { toast(err.message); }
      });
    });
  }

  async function saveCurrentPrompt() {
    const title = $('savePromptTitle').value.trim();
    const prompt = $('videoPrompt').value.trim();
    if (!prompt) { toast('Сначала напиши сценарий'); return; }
    try {
      const created = await api('/api/prompts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: title || prompt.slice(0, 36), prompt, kind: 'video' }),
      });
      state.savedPrompts.unshift(created);
      $('savePromptTitle').value = '';
      renderSavedPrompts();
      toast('Шаблон сохранён в облако');
    } catch (err) { toast(err.message); }
  }

  async function runDirector(kind, mode) {
    if (state.me && !state.me.director_enabled) {
      toast('Вставь GEMINI_API_KEY в настройках, чтобы включить AI-режиссёра');
      openSettingsModal();
      return;
    }

    const isImg = kind === 'image';
    const ta = isImg ? $('nanoPrompt') : $('videoPrompt');
    const tipEl = isImg ? $('imageDirectorTip') : $('videoDirectorTip');
    const undoBtn = isImg ? $('undoImagePrompt') : $('undoVideoPrompt');
    const ideasEl = isImg ? null : $('videoIdeasList');
    const photos = isImg ? state.nanoPhotos : state.videoPhotos;
    const style = isImg ? state.nanoStyle : state.videoStyle;

    const idea = ta.value.trim();
    if (!idea && !photos.length) { toast('Напиши идею или прикрепи фото-референс'); return; }

    const fd = new FormData();
    fd.append('idea', idea);
    fd.append('mode', mode);
    fd.append('style', style);
    fd.append('engine', state.engine);
    fd.append('camera_cues', JSON.stringify(state.cameraCues));
    fd.append('duration', String($('duration').value || 5));

    const srcIds = photos.filter((p) => p.id).map((p) => p.id);
    if (srcIds.length) fd.append('source_image_ids', JSON.stringify(srcIds));
    photos.filter((p) => p.file).slice(0, 3).forEach((p) => fd.append('photos', p.file));

    ta.classList.add('ai-loading');
    const btns = qsa(isImg ? '#aiEnhanceImage' : '#aiEnhanceVideo, #aiIdeasVideo');
    btns.forEach((b) => (b.disabled = true));

    try {
      const res = await api('/api/ai/director', { method: 'POST', body: fd });
      if (mode === 'ideas' && ideasEl) {
        const ideas = res.ideas || [];
        ideasEl.innerHTML = ideas.map((it, idx) => `
          <button type="button" class="idea-card" data-iidx="${idx}">
            <b>${esc(it.title || `Концепт ${idx + 1}`)}</b>
            <span>${esc(it.note || (it.prompt || '').slice(0, 110))}</span>
          </button>
        `).join('');
        ideasEl.querySelectorAll('.idea-card').forEach((card) => {
          card.addEventListener('click', () => {
            const chosen = ideas[parseInt(card.dataset.iidx, 10)];
            if (!chosen) return;
            state.videoPrevPrompt = ta.value;
            ta.value = chosen.prompt || '';
            $('videoPromptCount').textContent = ta.value.length;
            undoBtn.style.display = '';
            ideasEl.innerHTML = '';
            toast('Концепт вставлен в сценарий');
          });
        });
      } else if (res.prompt) {
        if (isImg) state.nanoPrevPrompt = ta.value;
        else state.videoPrevPrompt = ta.value;
        ta.value = res.prompt;
        (isImg ? $('nanoPromptCount') : $('videoPromptCount')).textContent = ta.value.length;
        undoBtn.style.display = '';
        if (res.tip) { tipEl.textContent = res.tip; tipEl.classList.add('show'); }
        toast('Промпт улучшен режиссёром Gemini');
      }
    } catch (err) {
      toast(err.message);
    } finally {
      ta.classList.remove('ai-loading');
      btns.forEach((b) => (b.disabled = false));
    }
  }

  // ---------------- Submit Video / Nano Banana ----------------

  async function submitVideo() {
    const prompt = $('videoPrompt').value.trim();
    const gm = state.genMode;
    const hasSrcVid = Boolean(state.sourceVideo);

    if ((gm === 'v2v_edit' || gm === 'extend') && !hasSrcVid) {
      toast('Загрузи исходное видео или нажми «V2V» в галерее');
      return;
    }
    if (!prompt && !state.videoPhotos.length && !hasSrcVid) {
      toast('Напиши сценарий, прикрепи фото или видео');
      return;
    }

    const btn = $('startVideoBtn');
    btn.disabled = true;

    const fd = new FormData();
    fd.append('prompt', prompt);
    fd.append('engine', state.engine);
    fd.append('gen_mode', gm);
    fd.append('duration', String($('duration').value || 5));
    fd.append('resolution', state.videoRes);
    fd.append('ratio', state.videoRatio);
    fd.append('audio', $('audioOut').checked ? '1' : '0');
    fd.append('camera', state.cameraCues[0] ? state.cameraCues[0].move : '');
    fd.append('camera_cues', JSON.stringify(state.cameraCues));

    if (gm !== 't2v') {
      if (state.sourceVideo) {
        if (state.sourceVideo.file) fd.append('source_video', state.sourceVideo.file);
        else if (state.sourceVideo.id) fd.append('source_video_id', state.sourceVideo.id);
      }
      const srcImgIds = state.videoPhotos.filter((p) => p.id).map((p) => p.id);
      if (srcImgIds.length) fd.append('source_image_ids', JSON.stringify(srcImgIds));
      state.videoPhotos.filter((p) => p.file).forEach((p) => fd.append('photos', p.file));

      if (gm === 'i2v' && state.endPhoto) {
        if (state.endPhoto.file) fd.append('end_photo', state.endPhoto.file);
        else if (state.endPhoto.id) fd.append('end_image_id', state.endPhoto.id);
      }
      if (gm === 'r2v' && (state.engine === 'happywan' || state.engine === 'seedance')) {
        state.videoAudios.forEach((a) => fd.append('audios', a.file));
      }
    }

    try {
      const res = await api('/api/tasks', { method: 'POST', body: fd });
      state.lastVideoJobId = res.id;
      haptic('success');
      toast(`${curEngineCfg().name}: генерация запущена`);
      await refreshAll();
      startPolling();
    } catch (err) {
      haptic('error');
      toast(err.message, 3600);
    } finally {
      btn.disabled = false;
    }
  }

  async function submitImage() {
    const prompt = $('nanoPrompt').value.trim();
    if (!prompt) { toast('Напиши промпт для Nano Banana'); return; }
    const btn = $('startImageBtn');
    btn.disabled = true;

    const fd = new FormData();
    fd.append('prompt', prompt);
    fd.append('tier', state.nanoTier);
    fd.append('provider', $('nanoProvider').value || 'auto');
    fd.append('aspect_ratio', $('nanoAspect').value || 'auto');
    fd.append('resolution', state.nanoRes);
    const srcIds = state.nanoPhotos.filter((p) => p.id).map((p) => p.id);
    if (srcIds.length) fd.append('source_image_ids', JSON.stringify(srcIds));
    state.nanoPhotos.filter((p) => p.file).forEach((p) => fd.append('photos', p.file));

    try {
      const res = await api('/api/images', { method: 'POST', body: fd });
      state.lastImageJobId = res.id;
      haptic('success');
      toast('Nano Banana: генерация запущена');
      await refreshAll();
      startPolling();
    } catch (err) {
      haptic('error');
      toast(err.message, 3600);
    } finally {
      btn.disabled = false;
    }
  }

  // ---------------- Categorized SFX Folder Library ----------------

  async function loadSfxLibrary() {
    try {
      const data = await api('/api/sfx');
      state.sfxFolders = data.folders || [];
      state.sfxItems = data.items || [];
      state.sfxLoaded = true;
      renderSfxLibrary();
    } catch (_) {
      $('sfxList').innerHTML = '<div style="font-size:11.5px;color:var(--text-3);padding:8px">Не удалось загрузить папку звуков</div>';
    }
  }

  function stopSfxAudition() {
    if (state.sfxAudition) {
      state.sfxAudition.audio.pause();
      state.sfxAudition = null;
      qsa('#sfxList .sfx-row.playing').forEach((r) => {
        r.classList.remove('playing');
        const b = r.querySelector('.sfx-play');
        if (b) b.innerHTML = ICO.play;
      });
    }
  }

  function auditionSfx(item, rowEl) {
    if (state.sfxAudition && state.sfxAudition.id === item.id) {
      stopSfxAudition();
      return;
    }
    stopSfxAudition();
    const au = new Audio(item.url);
    state.sfxAudition = { id: item.id, audio: au };
    if (rowEl) {
      rowEl.classList.add('playing');
      const b = rowEl.querySelector('.sfx-play');
      if (b) b.innerHTML = ICO.pause;
    }
    au.play().catch(() => {});
    au.addEventListener('ended', stopSfxAudition);
  }

  function addSfxToTimeline(item) {
    const total = getTotalTimelineDur();
    const t = total > 0 ? Math.max(0, Math.min(Math.max(0, total - 0.1), state.edPlayheadTl)) : 0;
    const clip = {
      uid: uidStr('sfx'),
      sfxId: item.id,
      title: item.title,
      url: item.url,
      duration: item.duration || 1.0,
      time: Math.round(t * 20) / 20,
      volume: 1.0,
    };
    state.edSfxClips.push(clip);
    state.edSelectedSfxUid = clip.uid;
    renderNleTimeline();
    renderSfxInspector();
    // Crisp instant audition
    const au = new Audio(item.url);
    au.volume = 0.7;
    au.play().catch(() => {});
    haptic('light');
    toast(`«${item.title}» добавлен на A2 (${clip.time.toFixed(2)}с)`);
  }

  function renderSfxLibrary() {
    const fbar = $('sfxFolderBar');
    const folders = [{ id: 'all', label: 'Все' }, ...state.sfxFolders];
    fbar.innerHTML = folders.map((f) => (
      `<button type="button" class="sfx-folder-btn${state.sfxActiveFolder === f.id ? ' active' : ''}" data-sf="${esc(f.id)}">${esc(f.label)}</button>`
    )).join('');
    fbar.querySelectorAll('.sfx-folder-btn').forEach((b) => {
      b.addEventListener('click', () => {
        state.sfxActiveFolder = b.dataset.sf;
        renderSfxLibrary();
      });
    });

    const list = $('sfxList');
    const items = state.sfxActiveFolder === 'all'
      ? state.sfxItems
      : state.sfxItems.filter((x) => x.folder === state.sfxActiveFolder);

    if (!items.length) {
      list.innerHTML = '<div style="font-size:11.5px;color:var(--text-3);padding:10px 4px">В этой папке пока пусто. Нажми «+ Свой звук» выше, чтобы загрузить MP3/WAV.</div>';
      return;
    }

    list.innerHTML = items.map((it) => `
      <div class="sfx-row${state.sfxAudition && state.sfxAudition.id === it.id ? ' playing' : ''}" data-sid="${esc(it.id)}">
        <button type="button" class="sfx-play" title="Прослушать">${state.sfxAudition && state.sfxAudition.id === it.id ? ICO.pause : ICO.play}</button>
        <div class="sfx-meta">
          <div class="sfx-title">${esc(it.title)}</div>
          <div class="sfx-desc">${esc(it.desc || '')}</div>
        </div>
        <span class="sfx-dur">${Number(it.duration || 1).toFixed(1)}с</span>
        <button type="button" class="btn-xs accent sfx-add" title="Добавить на таймлайн в позицию курсора">${ICO.plus}</button>
        ${!it.builtin ? `<button type="button" class="btn-xs danger sfx-del" style="padding:4px 6px" title="Удалить">${ICO.x}</button>` : ''}
      </div>
    `).join('');

    list.querySelectorAll('.sfx-row').forEach((row) => {
      const item = state.sfxItems.find((x) => x.id === row.dataset.sid);
      if (!item) return;
      row.querySelector('.sfx-play').addEventListener('click', () => auditionSfx(item, row));
      row.querySelector('.sfx-add').addEventListener('click', () => addSfxToTimeline(item));
      const del = row.querySelector('.sfx-del');
      if (del) {
        del.addEventListener('click', async () => {
          try {
            await api(`/api/sfx/${item.id}`, { method: 'DELETE' });
            state.sfxItems = state.sfxItems.filter((x) => x.id !== item.id);
            renderSfxLibrary();
            toast('Звук удалён');
          } catch (err) { toast(err.message); }
        });
      }
    });
  }

  async function uploadCustomSfx(file) {
    if (!file) return;
    const fd = new FormData();
    fd.append('audio', file);
    fd.append('folder', 'custom');
    fd.append('title', file.name.replace(/\.[^.]+$/, '').slice(0, 60));
    try {
      const created = await api('/api/sfx/upload', { method: 'POST', body: fd });
      state.sfxItems.push(created);
      state.sfxActiveFolder = 'custom';
      renderSfxLibrary();
      toast(`Звук «${created.title}» добавлен в «Мои звуки»`);
    } catch (err) {
      toast(err.message);
    }
  }

  // ---------------- CapCut Multi-Track NLE Timeline & Filmstrip ----------------

  function getTotalTimelineDur() {
    if (!state.edSegments.length) return Math.max(0, state.edDuration / state.edSpeed);
    const raw = state.edSegments.reduce((acc, s) => acc + Math.max(0, s.end - s.start), 0);
    return Math.max(0.1, raw / state.edSpeed);
  }

  function timelineToSource(tlSec) {
    if (!state.edSegments.length) return { segIdx: 0, srcTime: Math.max(0, tlSec * state.edSpeed) };
    let acc = 0;
    for (let i = 0; i < state.edSegments.length; i++) {
      const s = state.edSegments[i];
      const segTl = (s.end - s.start) / state.edSpeed;
      if (tlSec <= acc + segTl || i === state.edSegments.length - 1) {
        const local = Math.max(0, Math.min(segTl, tlSec - acc));
        return { segIdx: i, srcTime: s.start + local * state.edSpeed };
      }
      acc += segTl;
    }
    const last = state.edSegments[state.edSegments.length - 1];
    return { segIdx: state.edSegments.length - 1, srcTime: last.end };
  }

  function sourceToTimeline(srcSec) {
    if (!state.edSegments.length) return Math.max(0, srcSec / state.edSpeed);
    let acc = 0;
    for (let i = 0; i < state.edSegments.length; i++) {
      const s = state.edSegments[i];
      if (srcSec >= s.start - 0.03 && srcSec <= s.end + 0.03) {
        return acc + Math.max(0, srcSec - s.start) / state.edSpeed;
      }
      acc += (s.end - s.start) / state.edSpeed;
    }
    return state.edPlayheadTl;
  }

  function seekTimeline(tlSec) {
    const total = getTotalTimelineDur();
    const clamped = Math.max(0, Math.min(total, tlSec));
    state.edPlayheadTl = clamped;
    const { srcTime } = timelineToSource(clamped);
    const vid = $('edPreviewVideo');
    if (state.edVideoUrl && isFinite(srcTime)) {
      try { vid.currentTime = srcTime; } catch (_) {}
    }
    updatePlayheadVisual();
  }

  function updatePlayheadVisual() {
    const total = Math.max(0.1, getTotalTimelineDur());
    const pct = Math.max(0, Math.min(100, (state.edPlayheadTl / total) * 100));
    const ph = $('nlePlayhead');
    if (ph) ph.style.left = `${pct.toFixed(3)}%`;
    $('edTimecode').textContent = `${fmtTC(state.edPlayheadTl)} / ${fmtTC(total)}`;
    $('edCutSummary').textContent = `Итог: ${total.toFixed(1)}с`;
    $('edSegSummary').textContent = `Сегментов на V1: ${state.edSegments.length || 0} · SFX на A2: ${state.edSfxClips.length}`;
  }

  async function extractVideoFilmstrip(url, dur) {
    state.edThumbs = [];
    if (!url || !dur) return;
    try {
      const v = document.createElement('video');
      v.muted = true;
      v.playsInline = true;
      v.crossOrigin = 'anonymous';
      v.src = url;
      await new Promise((res, rej) => { v.onloadeddata = res; v.onerror = rej; setTimeout(res, 2500); });
      const canvas = document.createElement('canvas');
      canvas.width = 144;
      canvas.height = 84;
      const ctx = canvas.getContext('2d');
      const count = 8;
      const thumbs = [];
      for (let i = 0; i < count; i++) {
        const t = Math.min(Math.max(0.05, dur - 0.08), (dur * (i + 0.5)) / count);
        v.currentTime = t;
        await new Promise((res) => { v.onseeked = res; setTimeout(res, 450); });
        ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
        thumbs.push(canvas.toDataURL('image/jpeg', 0.65));
      }
      state.edThumbs = thumbs;
      updateLutThumbnails();
      renderNleTimeline();
    } catch (_) {}
  }

  function buildCssFilterForLut(lutKey, fine = false) {
    const base = LUT_PREVIEW[lutKey] || LUT_PREVIEW.none;
    const br = fine ? state.edBright + state.edShadows * 0.08 + state.edHighlights * 0.06 : 0;
    const co = fine ? state.edCont * (1 + state.edHighlights * 0.12 - state.edShadows * 0.08) : 1;
    const sa = fine ? state.edSat : 1;
    const wm = fine ? state.edWarm : 0;
    const tn = fine ? state.edTint : 0;

    const b = Math.max(0.55, Math.min(1.5, 1 + base.b + br));
    const c = Math.max(0.5, Math.min(1.85, base.c * co));
    const s = base.s === 0 ? 0 : Math.max(0, Math.min(2.4, base.s * sa));
    const warmTotal = Math.max(-100, Math.min(100, base.warm + wm));
    const tintTotal = Math.max(-80, Math.min(80, (base.tint || 0) + tn));
    const sepia = Math.max(0, Math.min(0.6, base.sepia + (warmTotal > 0 ? warmTotal * 0.004 : 0)));
    const hue = base.hue + (warmTotal < 0 ? Math.abs(warmTotal) * 0.25 : -warmTotal * 0.07) + tintTotal * 0.35;
    return `brightness(${b.toFixed(2)}) contrast(${c.toFixed(2)}) saturate(${s.toFixed(2)}) sepia(${sepia.toFixed(2)}) hue-rotate(${hue.toFixed(1)}deg)`;
  }

  function updateLutThumbnails() {
    const frameUrl = state.edThumbs[Math.floor(state.edThumbs.length / 2)] || state.edThumbs[0] || '';
    qsa('#edLutGrid .lut-btn').forEach((btn) => {
      const thumb = btn.querySelector('.lut-thumb');
      if (!thumb) return;
      if (frameUrl) thumb.style.backgroundImage = `url("${frameUrl}")`;
      thumb.style.filter = buildCssFilterForLut(btn.dataset.lut, false);
    });
  }

  function applyEditorColorFilter() {
    const vid = $('edPreviewVideo');
    const vigEl = $('edVignetteOverlay');
    const grainEl = $('edGrainOverlay');
    if (state.edCompareOrig) {
      vid.style.filter = 'none';
      vigEl.style.opacity = '0';
      grainEl.style.opacity = '0';
      return;
    }
    const base = LUT_PREVIEW[state.edLut] || LUT_PREVIEW.none;
    vid.style.filter = buildCssFilterForLut(state.edLut, true);
    const vigTotal = Math.max(0, Math.min(100, base.vig + state.edVig));
    vigEl.style.opacity = ((vigTotal / 100) * 0.92).toFixed(2);
    grainEl.style.opacity = Math.min(0.45, state.edGrain / 65).toFixed(2);
  }

  function renderNleTimeline() {
    const lanes = $('nleLanes');
    const ruler = $('nleRuler');
    const vTrack = $('nleVideoTrack');
    const mTrack = $('nleMusicTrack');
    const sTrack = $('nleSfxTrack');
    if (!lanes) return;

    const total = Math.max(1, getTotalTimelineDur());
    lanes.style.width = `${Math.round(state.edZoom * 100)}%`;

    // Ruler ticks
    const step = total <= 6 ? 1 : (total <= 18 ? 2 : 5);
    let rHtml = '';
    for (let t = 0; t <= total + 0.001; t += step) {
      const pct = (t / total) * 100;
      if (pct > 98 && t > 0) continue;
      rHtml += `<div class="nle-tick" style="left:${pct.toFixed(2)}%">${t}с</div>`;
    }
    ruler.innerHTML = rHtml;

    // V1 Video Filmstrip Segments
    if (!state.edSegments.length) {
      vTrack.innerHTML = '<div class="nle-lane-hint">Загрузи видео, чтобы появилась плёнка кадров</div>';
    } else {
      let acc = 0;
      vTrack.innerHTML = state.edSegments.map((seg, idx) => {
        const segTl = (seg.end - seg.start) / state.edSpeed;
        const leftPct = (acc / total) * 100;
        const widthPct = Math.max(3, (segTl / total) * 100);
        acc += segTl;
        const sel = seg.id === state.edSelectedSegId ? ' selected' : '';
        const stripImgs = state.edThumbs.length
          ? `<div class="nle-filmstrip">${state.edThumbs.map((u) => `<img src="${u}" alt="">`).join('')}</div>`
          : '';
        return `
          <div class="nle-vclip${sel}" data-segid="${esc(seg.id)}" style="left:${leftPct.toFixed(2)}%;width:${widthPct.toFixed(2)}%">
            ${stripImgs}
            <div class="clip-handle left" data-edge="left" title="Тяни, чтобы обрезать начало"></div>
            <span class="nle-vclip-label">#${idx + 1} · ${seg.start.toFixed(1)}–${seg.end.toFixed(1)}с</span>
            <div class="clip-handle right" data-edge="right" title="Тяни, чтобы обрезать конец"></div>
          </div>
        `;
      }).join('');

      vTrack.querySelectorAll('.nle-vclip').forEach((el) => {
        const segId = el.dataset.segid;
        el.addEventListener('pointerdown', (e) => {
          const handle = e.target.closest('.clip-handle');
          state.edSelectedSegId = segId;
          vTrack.querySelectorAll('.nle-vclip').forEach((c) => c.classList.toggle('selected', c.dataset.segid === segId));
          if (!handle) return;
          e.stopPropagation();
          const edge = handle.dataset.edge;
          const seg = state.edSegments.find((s) => s.id === segId);
          if (!seg) return;
          const startX = e.clientX;
          const origStart = seg.start;
          const origEnd = seg.end;
          const laneW = lanes.getBoundingClientRect().width || 600;
          handle.setPointerCapture(e.pointerId);

          const onMove = (ev) => {
            const dxSec = ((ev.clientX - startX) / laneW) * total * state.edSpeed;
            if (edge === 'left') {
              seg.start = Math.round(Math.max(0, Math.min(origEnd - 0.3, origStart + dxSec)) * 20) / 20;
              $('edPreviewVideo').currentTime = seg.start;
            } else {
              seg.end = Math.round(Math.max(origStart + 0.3, Math.min(state.edDuration, origEnd + dxSec)) * 20) / 20;
              $('edPreviewVideo').currentTime = seg.end;
            }
            renderNleTimeline();
          };
          const onUp = () => {
            handle.removeEventListener('pointermove', onMove);
            handle.removeEventListener('pointerup', onUp);
            handle.removeEventListener('pointercancel', onUp);
          };
          handle.addEventListener('pointermove', onMove);
          handle.addEventListener('pointerup', onUp);
          handle.addEventListener('pointercancel', onUp);
        });
      });
    }

    // A1 Music Track
    if (!state.edAudioFile) {
      mTrack.innerHTML = '<div class="nle-lane-hint">Дорожка музыки A1 пуста — добавь трек во вкладке «Звуки SFX»</div>';
    } else {
      const mLeft = Math.min(92, (state.edMusicDelay / total) * 100);
      const mDur = Math.max(0.5, (state.edAudioDuration || total) - state.edAudioOffset);
      const mWidth = Math.max(12, Math.min(100 - mLeft, (mDur / total) * 100));
      mTrack.innerHTML = `
        <div class="nle-aclip music" id="nleMusicClip" style="left:${mLeft.toFixed(2)}%;width:${mWidth.toFixed(2)}%" title="Перетащи влево/вправо для сдвига старта музыки">
          <span>${esc(state.edAudioFile.name)}${state.edMusicDelay > 0.05 ? ` (+${state.edMusicDelay.toFixed(1)}с)` : ''}</span>
          <button type="button" class="nle-aclip-rm" id="nleRmMusic">×</button>
        </div>`;
      $('nleRmMusic').addEventListener('click', (e) => { e.stopPropagation(); clearEditorAudio(); });
      const mc = $('nleMusicClip');
      mc.addEventListener('pointerdown', (e) => {
        if (e.target.closest('.nle-aclip-rm')) return;
        e.stopPropagation();
        const startX = e.clientX;
        const origDelay = state.edMusicDelay;
        const laneW = lanes.getBoundingClientRect().width || 600;
        mc.setPointerCapture(e.pointerId);
        const onMove = (ev) => {
          const dt = ((ev.clientX - startX) / laneW) * total;
          state.edMusicDelay = Math.round(Math.max(0, Math.min(Math.max(0, total - 0.4), origDelay + dt)) * 20) / 20;
          mc.style.left = `${((state.edMusicDelay / total) * 100).toFixed(2)}%`;
          mc.querySelector('span').textContent = `${state.edAudioFile.name}${state.edMusicDelay > 0.05 ? ` (+${state.edMusicDelay.toFixed(1)}с)` : ''}`;
        };
        const onUp = () => {
          mc.removeEventListener('pointermove', onMove);
          mc.removeEventListener('pointerup', onUp);
          mc.removeEventListener('pointercancel', onUp);
        };
        mc.addEventListener('pointermove', onMove);
        mc.addEventListener('pointerup', onUp);
        mc.addEventListener('pointercancel', onUp);
      });
    }

    // A2 SFX Track (Multiple Draggable SFX Clips with Automatic Sub-Lane Packing!)
    const sfxHeader = document.querySelector('.nle-track-headers .nle-th:nth-child(4)');
    if (!state.edSfxClips.length) {
      sTrack.style.height = '40px';
      if (sfxHeader) sfxHeader.style.height = '40px';
      sTrack.innerHTML = '<div class="nle-lane-hint">Дорожка эффектов A2 — жми «+» в папке звуков (Свуши, Бас, Райзеры…)</div>';
    } else {
      // Greedy interval packing so overlapping SFX stack neatly into sub-rows
      const rowEnds = [];
      const clipRows = new Map();
      const sortedClips = [...state.edSfxClips].sort((a, b) => a.time - b.time);
      sortedClips.forEach((c) => {
        const cEnd = c.time + Math.max(0.45, c.duration || 0.8);
        let r = rowEnds.findIndex((endT) => endT <= c.time + 0.02);
        if (r < 0) { r = rowEnds.length; rowEnds.push(cEnd); }
        else { rowEnds[r] = cEnd; }
        clipRows.set(c.uid, r);
      });
      const laneH = Math.max(40, rowEnds.length * 33 + 8);
      sTrack.style.height = `${laneH}px`;
      if (sfxHeader) sfxHeader.style.height = `${laneH}px`;

      sTrack.innerHTML = state.edSfxClips.map((c) => {
        const left = Math.max(0, Math.min(94, (c.time / total) * 100));
        const w = Math.max(8, Math.min(100 - left, ((c.duration || 0.8) / total) * 100));
        const topPx = 5 + (clipRows.get(c.uid) || 0) * 33;
        const sel = c.uid === state.edSelectedSfxUid ? ' selected' : '';
        return `
          <div class="nle-aclip sfx${sel}" data-sfxuid="${esc(c.uid)}" style="left:${left.toFixed(2)}%;width:${w.toFixed(2)}%;top:${topPx}px" title="Перетащи на нужный кадр">
            <span>${esc(c.title)} · ${c.time.toFixed(1)}с</span>
            <button type="button" class="nle-aclip-rm" data-sfxrm="${esc(c.uid)}">×</button>
          </div>`;
      }).join('');

      sTrack.querySelectorAll('.nle-aclip.sfx').forEach((el) => {
        const uid = el.dataset.sfxuid;
        el.querySelector('.nle-aclip-rm').addEventListener('click', (e) => {
          e.stopPropagation();
          state.edSfxClips = state.edSfxClips.filter((x) => x.uid !== uid);
          if (state.edSelectedSfxUid === uid) state.edSelectedSfxUid = null;
          renderNleTimeline();
          renderSfxInspector();
        });
        el.addEventListener('pointerdown', (e) => {
          if (e.target.closest('.nle-aclip-rm')) return;
          e.stopPropagation();
          state.edSelectedSfxUid = uid;
          sTrack.querySelectorAll('.nle-aclip.sfx').forEach((c) => c.classList.toggle('selected', c.dataset.sfxuid === uid));
          renderSfxInspector();

          const clip = state.edSfxClips.find((x) => x.uid === uid);
          if (!clip) return;
          const startX = e.clientX;
          const origTime = clip.time;
          const laneW = lanes.getBoundingClientRect().width || 600;
          el.setPointerCapture(e.pointerId);

          const onMove = (ev) => {
            const dt = ((ev.clientX - startX) / laneW) * total;
            clip.time = Math.round(Math.max(0, Math.min(Math.max(0, total - 0.1), origTime + dt)) * 20) / 20;
            el.style.left = `${((clip.time / total) * 100).toFixed(2)}%`;
            el.querySelector('span').textContent = `${clip.title} · ${clip.time.toFixed(1)}с`;
            renderSfxInspector();
          };
          const onUp = () => {
            el.removeEventListener('pointermove', onMove);
            el.removeEventListener('pointerup', onUp);
            el.removeEventListener('pointercancel', onUp);
            renderNleTimeline();
          };
          el.addEventListener('pointermove', onMove);
          el.addEventListener('pointerup', onUp);
          el.addEventListener('pointercancel', onUp);
        });
      });
    }

    updatePlayheadVisual();
  }

  function renderSfxInspector() {
    const bar = $('nleSfxInspector');
    const clip = state.edSfxClips.find((x) => x.uid === state.edSelectedSfxUid);
    if (!clip) {
      bar.classList.remove('show');
      bar.innerHTML = '';
      return;
    }
    bar.classList.add('show');
    bar.innerHTML = `
      <strong>SFX: ${esc(clip.title)}</strong>
      <span class="hint-pill">Момент: ${clip.time.toFixed(2)}с</span>
      <label style="display:inline-flex;align-items:center;gap:6px;margin-left:auto">
        <span>Громкость ${Math.round(clip.volume * 100)}%</span>
        <input type="range" id="sfxSelVol" min="0.1" max="1.8" step="0.05" value="${clip.volume}" style="width:90px">
      </label>
      <button type="button" class="btn-xs" id="sfxSelPlay">${ICO.play}</button>
      <button type="button" class="btn-xs danger" id="sfxSelDel">Удалить</button>
    `;
    $('sfxSelVol').addEventListener('input', (e) => {
      clip.volume = parseFloat(e.target.value) || 1;
      bar.querySelector('label span').textContent = `Громкость ${Math.round(clip.volume * 100)}%`;
    });
    $('sfxSelPlay').addEventListener('click', () => {
      const a = new Audio(clip.url);
      a.volume = Math.min(1, clip.volume);
      a.play().catch(() => {});
    });
    $('sfxSelDel').addEventListener('click', () => {
      state.edSfxClips = state.edSfxClips.filter((x) => x.uid !== clip.uid);
      state.edSelectedSfxUid = null;
      renderNleTimeline();
      renderSfxInspector();
    });
  }

  function splitAtPlayhead() {
    if (!state.edSegments.length) return;
    const { segIdx, srcTime } = timelineToSource(state.edPlayheadTl);
    const seg = state.edSegments[segIdx];
    if (!seg) return;
    if (srcTime - seg.start < 0.25 || seg.end - srcTime < 0.25) {
      toast('Сдвинь курсор ближе к центру клипа для разреза');
      return;
    }
    const splitPt = Math.round(srcTime * 20) / 20;
    const left = { id: seg.id, start: seg.start, end: splitPt };
    const right = { id: uidStr('seg'), start: splitPt, end: seg.end };
    state.edSegments.splice(segIdx, 1, left, right);
    state.edSelectedSegId = right.id;
    renderNleTimeline();
    haptic('light');
    toast(`Разрез на ${state.edPlayheadTl.toFixed(1)}с`);
  }

  function deleteSelectedSegment() {
    if (state.edSegments.length <= 1) {
      toast('Нельзя удалить единственный сегмент (используй обрезку краёв)');
      return;
    }
    const idx = state.edSegments.findIndex((s) => s.id === state.edSelectedSegId);
    const targetIdx = idx >= 0 ? idx : state.edSegments.length - 1;
    state.edSegments.splice(targetIdx, 1);
    state.edSelectedSegId = state.edSegments[Math.max(0, targetIdx - 1)].id;
    seekTimeline(Math.min(state.edPlayheadTl, getTotalTimelineDur()));
    renderNleTimeline();
    haptic('light');
    toast('Сегмент удалён, клипы сомкнуты');
  }

  function loadEditorVideoSource({ url, label, jobId = null, file = null }) {
    stopEditorPlayback();
    if (state.edVideoFile && state.edVideoUrl) URL.revokeObjectURL(state.edVideoUrl);

    state.edJobId = jobId;
    state.edVideoFile = file;
    state.edVideoUrl = url;
    state.edSourceLabel = label || 'Видео';
    state.edSegments = [];
    state.edThumbs = [];
    state.edPlayheadTl = 0;

    $('edSourceTag').textContent = state.edSourceLabel.slice(0, 28);
    $('edEmptyOverlay').classList.add('hidden');

    const vid = $('edPreviewVideo');
    vid.src = url;
    vid.load();
    applyEditorColorFilter();
  }

  function openInEditor(job) {
    if (!job || !job.video_url) return;
    const bestUp = (job.upscales || []).find((u) => u.status === 'done' && u.video_url);
    const url = bestUp ? bestUp.video_url : job.video_url;
    loadEditorVideoSource({ url, label: (job.prompt || 'Видео').slice(0, 26), jobId: job.id, file: null });
    $('edTitle').value = `Монтаж · ${(job.prompt || 'сцена').slice(0, 32)}`;
    setMode('montage', true);
    setEdTab('cut');
    toast('Видео загружено на монтажный стол CapCut');
  }

  function sendVideoToV2V(job) {
    if (!job || !job.video_url) return;
    if (state.sourceVideo && state.sourceVideo.file && state.sourceVideo.url) URL.revokeObjectURL(state.sourceVideo.url);
    state.sourceVideo = { id: job.id, url: job.video_url, name: (job.prompt || 'Видео').slice(0, 34) };
    renderSourceVideo();
    const cfg = curEngineCfg();
    state.genMode = (cfg.modes || []).some((m) => m.id === 'v2v_edit') ? 'v2v_edit' : 'r2v';
    setMode('video', true);
    renderGenModes();
    applyGenModeUI();
    toast('Видео прикреплено как исходник для V2V / Edit');
  }

  function stopEditorPlayback() {
    state.edPlaying = false;
    state.edLastTl = -1;
    const vid = $('edPreviewVideo');
    if (vid) vid.pause();
    if (state.edAudioEl) state.edAudioEl.pause();
    state.edActiveSfxPlayers.forEach((a) => { try { a.pause(); } catch (_) {} });
    state.edActiveSfxPlayers = [];
    const btn = $('edPlayBtn');
    if (btn) btn.textContent = 'Воспроизвести';
  }

  function toggleEditorPlayback() {
    const vid = $('edPreviewVideo');
    if (!state.edVideoUrl || !state.edSegments.length) {
      toast('Сначала загрузи видео на монтажный стол');
      return;
    }
    if (state.edPlaying) {
      stopEditorPlayback();
      return;
    }
    const total = getTotalTimelineDur();
    if (state.edPlayheadTl >= total - 0.08) seekTimeline(0);
    const { srcTime } = timelineToSource(state.edPlayheadTl);
    vid.currentTime = srcTime;
    vid.playbackRate = state.edSpeed;
    vid.volume = Math.min(1, state.edVidVol);
    vid.muted = state.edVidVol <= 0.01;
    state.edPlaying = true;
    state.edLastTl = state.edPlayheadTl - 0.02;
    $('edPlayBtn').textContent = 'Пауза';
    vid.play().catch(() => {});

    if (state.edAudioEl && state.edAudVol > 0.01 && state.edPlayheadTl >= state.edMusicDelay) {
      const mPos = state.edAudioOffset + (state.edPlayheadTl - state.edMusicDelay);
      state.edAudioEl.currentTime = Math.min(Math.max(0, state.edAudioDuration - 0.1), Math.max(0, mPos));
      state.edAudioEl.volume = Math.min(1, state.edAudVol);
      state.edAudioEl.play().catch(() => {});
    }
  }

  function tickEditorAudioSync(prevTl, curTl) {
    // Trigger A1 Music if crossing musicDelay
    if (state.edAudioEl && state.edAudVol > 0.01 && state.edAudioEl.paused && curTl >= state.edMusicDelay && prevTl < state.edMusicDelay) {
      state.edAudioEl.currentTime = state.edAudioOffset;
      state.edAudioEl.volume = Math.min(1, state.edAudVol);
      state.edAudioEl.play().catch(() => {});
    }
    // Fire A2 SFX clips whose timestamp falls in (prevTl, curTl]
    state.edSfxClips.forEach((c) => {
      if (c.time > prevTl && c.time <= curTl + 0.04) {
        const a = new Audio(c.url);
        a.volume = Math.min(1, c.volume);
        a.play().catch(() => {});
        state.edActiveSfxPlayers.push(a);
        a.addEventListener('ended', () => {
          state.edActiveSfxPlayers = state.edActiveSfxPlayers.filter((x) => x !== a);
        });
      }
    });
  }

  async function setEditorAudioFile(file) {
    if (!file) return;
    if (state.edAudioEl) state.edAudioEl.pause();
    if (state.edAudioUrl) URL.revokeObjectURL(state.edAudioUrl);

    state.edAudioFile = file;
    state.edAudioUrl = URL.createObjectURL(file);
    state.edAudioEl = new Audio(state.edAudioUrl);
    state.edAudioOffset = 0;
    state.edMusicDelay = 0;

    $('edAudioName').textContent = file.name;
    $('edClearAudioBtn').style.display = '';
    $('edWaveBox').style.display = '';
    $('edAudioOffset').value = '0';
    $('edAudioOffVal').innerHTML = '0.0<small>с</small>';

    const { duration, peaks } = await decodeWaveformPeaks(file, 84);
    state.edAudioDuration = duration || 60;
    $('edAudioOffset').max = Math.max(5, Math.floor(state.edAudioDuration));
    drawWaveform($('edWaveCanvas'), peaks, 0, '#10b981');
    renderNleTimeline();
  }

  function clearEditorAudio() {
    if (state.edAudioEl) state.edAudioEl.pause();
    if (state.edAudioUrl) URL.revokeObjectURL(state.edAudioUrl);
    state.edAudioFile = null;
    state.edAudioUrl = '';
    state.edAudioEl = null;
    state.edAudioDuration = 0;
    state.edAudioOffset = 0;
    state.edMusicDelay = 0;
    $('edAudioInput').value = '';
    $('edAudioName').textContent = 'Добавить музыку на дорожку A1';
    $('edClearAudioBtn').style.display = 'none';
    $('edWaveBox').style.display = 'none';
    renderNleTimeline();
  }

  function resetEditorColor() {
    state.edLut = 'none';
    state.edBright = 0;
    state.edCont = 1;
    state.edSat = 1;
    state.edWarm = 0;
    state.edTint = 0;
    state.edShadows = 0;
    state.edHighlights = 0;
    state.edVig = 0;
    state.edGrain = 0;
    qsa('#edLutGrid .lut-btn').forEach((b) => b.classList.toggle('active', b.dataset.lut === 'none'));
    $('cBright').value = '0';      $('cBrightVal').textContent = '0.00';
    $('cCont').value = '1';        $('cContVal').textContent = '1.00';
    $('cSat').value = '1';         $('cSatVal').textContent = '1.00';
    $('cWarm').value = '0';        $('cWarmVal').textContent = '0';
    $('cTint').value = '0';        $('cTintVal').textContent = '0';
    $('cShadows').value = '0';     $('cShadowsVal').textContent = '0.0';
    $('cHighlights').value = '0';  $('cHighlightsVal').textContent = '0.0';
    $('cVig').value = '0';         $('cVigVal').textContent = '0%';
    $('cGrain').value = '0';       $('cGrainVal').textContent = '0';
    applyEditorColorFilter();
  }

  async function exportEditedVideo() {
    if (!state.edJobId && !state.edVideoFile) {
      toast('Выбери видео из галереи или загрузи MP4/MOV');
      return;
    }
    stopEditorPlayback();
    const btn = $('edExportBtn');
    const st = $('edExportStatus');
    btn.disabled = true;
    st.className = 'inline-gen show';
    st.innerHTML = `<div class="inline-gen-head"><span class="spinner"></span><span>Рендерим нарезку, цвет и дорожки SFX в FFmpeg…</span></div>`;

    const segArr = state.edSegments.map((s) => [s.start, s.end]);
    const sfxArr = state.edSfxClips.map((c) => ({ id: c.sfxId, time: c.time, volume: c.volume }));

    const fd = new FormData();
    if (state.edVideoFile) fd.append('video', state.edVideoFile);
    else if (state.edJobId) fd.append('job_id', state.edJobId);
    fd.append('title', $('edTitle').value.trim() || 'Мастер-монтаж');
    fd.append('trim_start', String(segArr[0] ? segArr[0][0] : 0));
    fd.append('trim_end', String(segArr[0] ? segArr[0][1] : state.edDuration || 0));
    fd.append('segments', JSON.stringify(segArr));
    fd.append('speed', String(state.edSpeed));
    fd.append('ratio', $('edRatio').value || 'keep');
    fd.append('lut', state.edLut);
    fd.append('brightness', String(state.edBright));
    fd.append('contrast', String(state.edCont));
    fd.append('saturation', String(state.edSat));
    fd.append('warmth', String(state.edWarm));
    fd.append('tint', String(state.edTint));
    fd.append('shadows', String(state.edShadows));
    fd.append('highlights', String(state.edHighlights));
    fd.append('vignette', String(state.edVig));
    fd.append('grain', String(state.edGrain));
    fd.append('video_volume', String(state.edVidVol));
    fd.append('audio_offset', String(state.edAudioOffset));
    fd.append('music_delay', String(state.edMusicDelay));
    fd.append('audio_volume', String(state.edAudVol));
    fd.append('audio_fade', $('edAudioFade').checked ? '1' : '0');
    fd.append('sfx_tracks', JSON.stringify(sfxArr));
    if (state.edAudioFile) fd.append('audio', state.edAudioFile);

    try {
      const res = await api('/api/editor/render', { method: 'POST', body: fd });
      haptic('success');
      st.className = 'inline-gen show done';
      st.innerHTML = `
        <div class="inline-gen-head">${ICO.check}<span>Монтаж готов (${res.duration}с) и сохранён в галерею</span></div>
        <div class="inline-gen-sub">
          <a class="btn-xs accent" href="${esc(res.download_url)}" download>${ICO.download} Скачать MP4</a>
          <button type="button" class="btn-xs" id="edOpenResBtn">Открыть в театре</button>
        </div>
      `;
      await refreshAll();
      state.stageKey = `video:${res.id}`;
      state.stageVersion = 'orig';
      const openBtn = $('edOpenResBtn');
      if (openBtn) openBtn.addEventListener('click', () => { setMode('video', false); setMobileView('gallery'); renderCinemaStage(); });
      toast('Монтаж завершён и отправлен в Telegram');
    } catch (err) {
      haptic('error');
      st.className = 'inline-gen show failed';
      st.innerHTML = `<div class="inline-gen-head">${ICO.alert}<span>${esc(err.message)}</span></div>`;
    } finally {
      btn.disabled = false;
    }
  }

  // ---------------- Multi-Clip Stitcher ----------------

  function renderStitchChips() {
    const wrap = $('stitchChips');
    if (!state.stitchIds.length) {
      wrap.innerHTML = '<span style="font-size:11px;color:var(--text-3)">Сцены не выбраны — кликай по готовым видео справа</span>';
      return;
    }
    wrap.innerHTML = state.stitchIds.map((id, i) => {
      const j = state.tasks.find((t) => t.id === id);
      const lbl = j ? (j.prompt || 'Видео').slice(0, 18) : id.slice(0, 6);
      return `<button type="button" class="btn-xs accent" data-srm="${i}">#${i + 1} ${esc(lbl)} ×</button>`;
    }).join('');
    wrap.querySelectorAll('[data-srm]').forEach((b) => {
      b.addEventListener('click', () => {
        state.stitchIds.splice(parseInt(b.dataset.srm, 10), 1);
        renderStitchChips();
        renderGallery();
      });
    });
  }

  async function runStitch() {
    if (state.stitchIds.length < 2) { toast('Выбери минимум 2 готовых видео из галереи'); return; }
    const btn = $('stitchRunBtn');
    btn.disabled = true;
    const fd = new FormData();
    fd.append('job_ids', JSON.stringify(state.stitchIds));
    fd.append('title', $('stitchTitle').value.trim() || 'Финальный клип');
    fd.append('ratio', $('stitchRatio').value || '16:9');
    if (state.stitchMusic) fd.append('audio', state.stitchMusic);
    try {
      const res = await api('/api/stitch', { method: 'POST', body: fd });
      state.stitchIds = [];
      state.stitchMusic = null;
      $('stitchMusicInput').value = '';
      $('stitchMusicLabel').textContent = 'Общий саундтрек (опц.)';
      renderStitchChips();
      await refreshAll();
      state.stageKey = `video:${res.id}`;
      state.stageVersion = 'orig';
      setMode('video', false);
      toast(`Клип склеен (${res.duration}с) и сохранён в галерею`);
    } catch (err) {
      toast(err.message);
    } finally {
      btn.disabled = false;
    }
  }

  // ---------------- Vault, Cinema Stage, Gallery, Lightbox ----------------

  function allItems() {
    const items = [
      ...state.tasks.map((t) => ({ ...t, _key: `video:${t.id}` })),
      ...state.images.map((im) => ({ ...im, _key: `image:${im.id}` })),
    ];
    items.sort((a, b) => (b.created_at || 0) - (a.created_at || 0));
    return items;
  }

  function findItem(key) {
    if (!key) return null;
    const [kind, id] = key.split(':');
    if (kind === 'video') {
      const t = state.tasks.find((x) => x.id === id);
      return t ? { ...t, _key: key } : null;
    }
    const im = state.images.find((x) => x.id === id);
    return im ? { ...im, _key: key } : null;
  }

  function renderInlineStatus() {
    const now = Math.floor(Date.now() / 1000);
    const vBox = $('videoInlineStatus');
    const activeV = state.tasks.find((t) => t.status === 'queued' || t.status === 'running')
      || (state.lastVideoJobId && state.tasks.find((t) => t.id === state.lastVideoJobId));
    if (activeV && (activeV.status === 'queued' || activeV.status === 'running' || activeV.id === state.lastVideoJobId)) {
      const elapsed = Math.max(0, now - (activeV.created_at || now));
      const engName = ENGINE_LABELS[activeV.engine] || 'HappyWan';
      if (activeV.status === 'done') {
        vBox.className = 'inline-gen show done';
        vBox.innerHTML = `
          <div class="inline-gen-head">${ICO.check}<span>${esc(engName)} — видео готово</span></div>
          <div class="inline-gen-sub">
            <span>${esc((activeV.prompt || '').slice(0, 60))}</span>
            <div style="display:flex;gap:5px">
              <button type="button" class="btn-xs accent" id="inlOpenVid">Смотреть</button>
              <button type="button" class="btn-xs" id="inlEditVid">Монтаж</button>
            </div>
          </div>`;
        $('inlOpenVid').addEventListener('click', () => {
          state.stageKey = `video:${activeV.id}`; state.stageVersion = 'orig';
          renderCinemaStage();
          if (window.innerWidth <= 960) openLightbox(`video:${activeV.id}`);
        });
        $('inlEditVid').addEventListener('click', () => openInEditor(activeV));
      } else if (activeV.status === 'failed') {
        vBox.className = 'inline-gen show failed';
        vBox.innerHTML = `<div class="inline-gen-head">${ICO.alert}<span>Ошибка (${esc(engName)})</span></div><div class="inline-gen-sub"><span>${esc((activeV.error || 'Сбой').slice(0, 140))}</span></div>`;
      } else {
        const pct = Math.min(94, 12 + Math.round((elapsed / Math.max(45, activeV.duration * 14)) * 80));
        vBox.className = 'inline-gen show';
        vBox.innerHTML = `<div class="inline-gen-head"><span class="spinner"></span><span>${esc(engName)} · ${activeV.status === 'queued' ? 'в очереди' : 'рендерится'}</span><span class="inline-gen-clock">${fmtClock(elapsed)}</span></div><div class="live-bar"><div style="width:${pct}%"></div></div>`;
      }
    } else { vBox.className = 'inline-gen'; vBox.innerHTML = ''; }

    const nBox = $('nanoInlineStatus');
    const activeI = state.images.find((im) => im.status === 'queued' || im.status === 'running')
      || (state.lastImageJobId && state.images.find((im) => im.id === state.lastImageJobId));
    if (activeI && (activeI.status === 'queued' || activeI.status === 'running' || activeI.id === state.lastImageJobId)) {
      const elapsed = Math.max(0, now - (activeI.created_at || now));
      if (activeI.status === 'done') {
        nBox.className = 'inline-gen show done';
        nBox.innerHTML = `<div class="inline-gen-head">${ICO.check}<span>Nano Banana — кадр готов</span></div><div class="inline-gen-sub"><button type="button" class="btn-xs accent" id="inlImgToVid">Оживить в видео</button><button type="button" class="btn-xs" id="inlImgOpen">Открыть</button></div>`;
        $('inlImgToVid').addEventListener('click', () => sendImageToVideo(activeI));
        $('inlImgOpen').addEventListener('click', () => openLightbox(`image:${activeI.id}`));
      } else if (activeI.status === 'failed') {
        nBox.className = 'inline-gen show failed';
        nBox.innerHTML = `<div class="inline-gen-head">${ICO.alert}<span>${esc((activeI.error || 'Ошибка').slice(0, 140))}</span></div>`;
      } else {
        const pct = Math.min(92, 16 + Math.round((elapsed / 25) * 76));
        nBox.className = 'inline-gen show';
        nBox.innerHTML = `<div class="inline-gen-head"><span class="spinner"></span><span>Nano Banana · ${activeI.status === 'queued' ? 'в очереди' : 'рисует'}</span><span class="inline-gen-clock">${fmtClock(elapsed)}</span></div><div class="live-bar"><div style="width:${pct}%"></div></div>`;
      }
    } else { nBox.className = 'inline-gen'; nBox.innerHTML = ''; }
  }

  function renderActiveQueue() {
    const now = Math.floor(Date.now() / 1000);
    const active = [];
    state.tasks.forEach((t) => {
      if (t.status === 'queued' || t.status === 'running') active.push({ label: `${ENGINE_LABELS[t.engine] || 'Видео'} · ${t.duration}с ${t.resolution}`, prompt: t.prompt, created: t.created_at, est: Math.max(45, t.duration * 14) });
      (t.upscales || []).forEach((u) => {
        if (u.status === 'queued' || u.status === 'running') active.push({ label: `SeedVR2 Апскейл ${u.target.toUpperCase()}`, prompt: t.prompt, created: u.created_at, est: 90 });
      });
    });
    state.images.forEach((im) => {
      if (im.status === 'queued' || im.status === 'running') active.push({ label: `Nano Banana ${im.tier === 'pro' ? 'Pro' : 'Flash'}`, prompt: im.prompt, created: im.created_at, est: 24 });
    });

    $('dockBadge').textContent = active.length ? String(active.length) : '';
    $('activeQueue').innerHTML = active.map((a) => {
      const el = Math.max(0, now - (a.created || now));
      const pct = Math.min(95, 12 + Math.round((el / a.est) * 82));
      return `<div class="job-live-card"><div class="job-live-top"><span class="spinner"></span><span>${esc(a.label)}</span><span class="job-live-clock">${fmtClock(el)}</span></div><div class="job-live-prompt">${esc(a.prompt || 'Без описания')}</div><div class="live-bar"><div style="width:${pct}%"></div></div></div>`;
    }).join('');
  }

  function buildCompareHTML(origUrl, upUrl, label) {
    return `<div class="compare-wrap"><video class="cmp-base" src="${esc(origUrl)}" muted loop autoplay playsinline></video><div class="compare-top"><video class="cmp-top" src="${esc(upUrl)}" muted loop autoplay playsinline></video></div><div class="compare-handle"><div class="compare-knob">↔</div></div><span class="compare-tag left">${esc(label)}</span><span class="compare-tag right">Оригинал</span><input type="range" class="compare-range" min="0" max="100" value="50"></div>`;
  }

  function wireCompareSlider(container) {
    const range = container.querySelector('.compare-range');
    const top = container.querySelector('.compare-top');
    const handle = container.querySelector('.compare-handle');
    const v1 = container.querySelector('.cmp-base');
    const v2 = container.querySelector('.cmp-top');
    if (!range) return;
    range.addEventListener('input', () => {
      const val = Number(range.value);
      top.style.clipPath = `inset(0 ${100 - val}% 0 0)`;
      handle.style.left = `${val}%`;
    });
    if (v1 && v2) v1.addEventListener('timeupdate', () => { if (Math.abs(v1.currentTime - v2.currentTime) > 0.25) v2.currentTime = v1.currentTime; });
  }

  function renderCinemaStage() {
    const stage = $('cinemaStage');
    if (state.mode === 'montage' && state.edTab !== 'stitch') { stage.classList.remove('show'); return; }
    const doneItems = allItems().filter((x) => x.status === 'done');
    if (!doneItems.length) { stage.classList.remove('show'); return; }

    let item = findItem(state.stageKey);
    if (!item || item.status !== 'done') {
      item = doneItems[0];
      state.stageKey = item._key;
      state.stageVersion = 'orig';
    }

    stage.classList.add('show');
    const screen = $('stageScreen');
    const badges = $('stageBadges');
    const vers = $('stageVersions');
    $('stagePrompt').textContent = item.prompt || 'Без сценария';
    const actions = $('stageActions');

    if (item.kind === 'video') {
      const doneUps = (item.upscales || []).filter((u) => u.status === 'done' && u.video_url);
      const bestUp = doneUps[0] || null;
      const engCls = item.engine || 'happywan';
      const modeLbl = MODE_LABELS[item.gen_mode] || '';
      badges.innerHTML = `<span class="mbadge ${esc(engCls)}">${esc(ENGINE_LABELS[engCls] || engCls)}</span>${modeLbl ? `<span class="mbadge">${esc(modeLbl)}</span>` : ''}<span class="mbadge">${item.duration}с · ${esc(item.resolution)}</span>${bestUp ? `<span class="mbadge up4k">${esc(bestUp.target.toUpperCase())}</span>` : ''}`;

      let activeUrl = item.video_url;
      let activeDl = item.download_url;
      if (bestUp && state.stageVersion !== 'orig' && state.stageVersion !== 'compare') {
        const picked = doneUps.find((u) => u.id === state.stageVersion);
        if (picked) { activeUrl = picked.video_url; activeDl = picked.download_url; }
        else state.stageVersion = 'orig';
      }

      vers.innerHTML = doneUps.length ? `<button type="button" class="btn-xs${state.stageVersion === 'orig' ? ' accent' : ''}" data-sver="orig">Оригинал</button>${doneUps.map((u) => `<button type="button" class="btn-xs${state.stageVersion === u.id ? ' gold' : ''}" data-sver="${esc(u.id)}">${esc(u.target.toUpperCase())}</button>`).join('')}<button type="button" class="btn-xs${state.stageVersion === 'compare' ? ' gold' : ''}" data-sver="compare">Сравнить До/После</button>` : '';
      vers.querySelectorAll('[data-sver]').forEach((b) => b.addEventListener('click', () => { state.stageVersion = b.dataset.sver; renderCinemaStage(); }));

      if (state.stageVersion === 'compare' && bestUp) {
        screen.innerHTML = buildCompareHTML(item.video_url, bestUp.video_url, bestUp.target.toUpperCase());
        wireCompareSlider(screen);
      } else {
        screen.innerHTML = `<video src="${esc(activeUrl)}" controls playsinline preload="metadata"></video>`;
      }

      actions.innerHTML = `
        <button type="button" class="btn-xs accent" id="stEditBtn">${ICO.sliders} Монтаж и звук</button>
        <button type="button" class="btn-xs" id="stV2vBtn">${ICO.repeat} В V2V / Редакт</button>
        <button type="button" class="btn-xs" id="stFrameBtn">${ICO.frame} Последний кадр</button>
        ${state.me && state.me.upscale_enabled ? `<button type="button" class="btn-xs gold" id="stUpBtn">${ICO.up} Апскейл 4K</button>` : ''}
        <a class="btn-xs" href="${esc(activeDl)}" download>${ICO.download} Скачать</a>
        <button type="button" class="btn-xs" id="stCopyBtn">${ICO.copy} Промпт</button>
      `;
      $('stEditBtn').addEventListener('click', () => openInEditor(item));
      $('stV2vBtn').addEventListener('click', () => sendVideoToV2V(item));
      $('stFrameBtn').addEventListener('click', () => extractLastFrame(item.id, $('stFrameBtn')));
      if ($('stUpBtn')) $('stUpBtn').addEventListener('click', () => triggerUpscale(item.id, '2160p', $('stUpBtn')));
      $('stCopyBtn').addEventListener('click', () => copyText(item.prompt || ''));
    } else {
      badges.innerHTML = `<span class="mbadge banana">Nano Banana ${item.tier === 'pro' ? 'Pro' : 'Flash'}</span><span class="mbadge">${esc(item.resolution || '1K')}</span>`;
      vers.innerHTML = '';
      screen.innerHTML = `<img src="${esc(item.image_url)}" alt="" style="cursor:zoom-in">`;
      screen.querySelector('img').addEventListener('click', () => openLightbox(item._key));
      actions.innerHTML = `<button type="button" class="btn-xs accent" id="stImgVidBtn">${ICO.film} Оживить в видео</button><button type="button" class="btn-xs" id="stImgEditBtn">${ICO.sparkles} Редактировать</button><a class="btn-xs" href="${esc(item.download_url)}" download>${ICO.download} Скачать</a><button type="button" class="btn-xs" id="stCopyBtn">${ICO.copy} Промпт</button>`;
      $('stImgVidBtn').addEventListener('click', () => sendImageToVideo(item));
      $('stImgEditBtn').addEventListener('click', () => sendImageToNano(item));
      $('stCopyBtn').addEventListener('click', () => copyText(item.prompt || ''));
    }
  }

  function renderCounts() {
    const items = allItems();
    const videos = items.filter((x) => x.kind === 'video');
    $('cntAll').textContent = items.length;
    $('cntVideo').textContent = videos.length;
    $('cntImage').textContent = items.filter((x) => x.kind === 'image').length;
    $('cntUp').textContent = videos.filter((x) => (x.upscales || []).some((u) => u.status === 'done')).length;
    $('cntFav').textContent = items.filter((x) => x.favorite).length;
  }

  function renderGallery() {
    renderCounts();
    const grid = $('galleryGrid');
    const q = state.search.trim().toLowerCase();
    const stitchMode = state.mode === 'montage' && state.edTab === 'stitch';

    let items = allItems();
    if (stitchMode) items = items.filter((x) => x.kind === 'video' && x.status === 'done');
    else if (state.filter === 'video') items = items.filter((x) => x.kind === 'video');
    else if (state.filter === 'image') items = items.filter((x) => x.kind === 'image');
    else if (state.filter === 'upscaled') items = items.filter((x) => x.kind === 'video' && (x.upscales || []).some((u) => u.status === 'done'));
    else if (state.filter === 'fav') items = items.filter((x) => x.favorite);
    if (q) items = items.filter((x) => (x.prompt || '').toLowerCase().includes(q) || (x.engine || '').toLowerCase().includes(q));

    if (!items.length) {
      grid.innerHTML = `<div class="empty-vault"><h3>${stitchMode ? 'Нет готовых видео для склейки' : 'Медиатека пуста'}</h3><p>${stitchMode ? 'Сначала сгенерируй 2 или больше видео.' : 'Создай видео, кадр Nano Banana или экспортируй монтаж.'}</p></div>`;
      return;
    }

    grid.innerHTML = items.map((item) => {
      const isVid = item.kind === 'video';
      const pickIdx = stitchMode && isVid ? state.stitchIds.indexOf(item.id) : -1;
      const isStage = state.stageKey === item._key && !stitchMode;
      const doneUps = isVid ? (item.upscales || []).filter((u) => u.status === 'done') : [];
      const bestUp = doneUps[0] || null;
      const engCls = isVid ? (item.engine || 'happywan') : 'banana';
      const engName = isVid ? (ENGINE_LABELS[engCls] || engCls) : `Banana ${item.tier === 'pro' ? 'Pro' : 'Flash'}`;

      let stageHTML = '';
      if (item.status === 'done') {
        stageHTML = isVid ? `<video src="${esc(item.video_url)}" muted playsinline preload="metadata"></video>` : `<img src="${esc(item.image_url)}" loading="lazy" alt="">`;
      } else if (item.status === 'failed') {
        stageHTML = `<div class="stage-placeholder error">${ICO.alert}<strong style="font-size:12px">Ошибка генерации</strong><span style="font-size:11px;opacity:0.88">${esc((item.error || 'Сбой задачи').slice(0, 110))}</span></div>`;
      } else {
        stageHTML = `<div class="stage-placeholder"><span class="spinner" style="width:20px;height:20px"></span><strong style="font-size:12px">${item.status === 'queued' ? 'В очереди' : 'Рендерится…'}</strong></div>`;
      }

      const modeTag = isVid && item.gen_mode && MODE_LABELS[item.gen_mode] ? `<span class="mbadge">${esc(MODE_LABELS[item.gen_mode])}</span>` : '';
      const metaParts = [fmtDate(item.created_at)];
      if (isVid && item.ratio && item.ratio !== 'adaptive') metaParts.push(item.ratio);
      if (item.price_usd > 0 && item.status !== 'failed') metaParts.push(`$${Number(item.price_usd).toFixed(2)}`);

      let actionsHTML = '';
      if (stitchMode) {
        actionsHTML = `<button type="button" class="btn-xs ${pickIdx >= 0 ? 'accent' : ''}" data-act="stitch">${pickIdx >= 0 ? `Сцена #${pickIdx + 1} (убрать)` : 'Добавить в склейку'}</button>`;
      } else if (item.status === 'done' && isVid) {
        actionsHTML = `<button type="button" class="btn-xs accent" data-act="edit">${ICO.sliders} Монтаж</button><button type="button" class="btn-xs" data-act="v2v">${ICO.repeat} V2V</button><button type="button" class="btn-xs" data-act="frame">${ICO.frame} Кадр</button>${state.me && state.me.upscale_enabled ? `<button type="button" class="btn-xs gold" data-act="up1080">${ICO.up} 4K</button>` : ''}<a class="btn-xs" href="${esc(bestUp ? bestUp.download_url : item.download_url)}" download title="Скачать">${ICO.download}</a><button type="button" class="btn-xs danger" data-act="del" title="Удалить">${ICO.trash}</button>`;
      } else if (item.status === 'done' && !isVid) {
        actionsHTML = `<button type="button" class="btn-xs accent" data-act="to-vid">${ICO.film} В видео</button><button type="button" class="btn-xs" data-act="to-nano">${ICO.sparkles} Редакт</button><a class="btn-xs" href="${esc(item.download_url)}" download title="Скачать">${ICO.download}</a><button type="button" class="btn-xs danger" data-act="del" title="Удалить">${ICO.trash}</button>`;
      } else if (item.status === 'failed') {
        actionsHTML = `<button type="button" class="btn-xs accent" data-act="retry">${ICO.repeat} Исправить и повторить</button><button type="button" class="btn-xs danger" data-act="del" title="Удалить">${ICO.trash}</button>`;
      } else {
        actionsHTML = `<button type="button" class="btn-xs danger" data-act="del" title="Удалить">${ICO.trash} Отменить</button>`;
      }

      const upsRows = isVid && (item.upscales || []).length ? `<div class="upscale-strip">${item.upscales.slice(0, 2).map((u) => `<div class="up-row"><strong>${esc(u.target.toUpperCase())}</strong><span>${u.status === 'done' ? 'Готово' : (u.status === 'failed' ? 'Ошибка' : 'Апскейл…')}</span>${u.status === 'done' && u.download_url ? `<a class="btn-xs gold" href="${esc(u.download_url)}" download style="padding:2px 6px">${ICO.download}</a>` : ''}</div>`).join('')}</div>` : '';

      return `<article class="media-card${isStage ? ' selected-stage' : ''}${pickIdx >= 0 ? ' stitch-picked' : ''}" data-key="${esc(item._key)}"><div class="media-stage">${stageHTML}<div class="stage-badges"><div class="badge-group"><span class="mbadge ${esc(engCls)}">${esc(engName)}</span>${isVid ? `<span class="mbadge">${item.duration}с · ${esc(item.resolution)}</span>` : `<span class="mbadge">${esc(item.resolution || '1K')}</span>`}${modeTag}${bestUp ? `<span class="mbadge up4k">${esc(bestUp.target.toUpperCase())}</span>` : ''}</div><button type="button" class="fav-float${item.favorite ? ' active' : ''}" data-act="fav" title="В избранное">${ICO.star}</button></div>${pickIdx >= 0 ? `<div class="stitch-order-badge">#${pickIdx + 1}</div>` : ''}</div><div class="card-body"><div class="card-prompt">${esc(item.prompt || 'Без описания')}</div><div class="card-meta">${metaParts.map((m) => `<span>${esc(m)}</span>`).join(' · ')}</div>${upsRows}<div class="card-actions">${actionsHTML}</div></div></article>`;
    }).join('');

    grid.querySelectorAll('.media-card').forEach((card) => {
      const key = card.dataset.key;
      const item = findItem(key);
      if (!item) return;
      const mediaEl = card.querySelector('.media-stage');
      const vidPreview = mediaEl.querySelector('video');
      if (vidPreview) {
        mediaEl.addEventListener('mouseenter', () => { vidPreview.play().catch(() => {}); });
        mediaEl.addEventListener('mouseleave', () => { vidPreview.pause(); vidPreview.currentTime = 0; });
      }
      mediaEl.addEventListener('click', (e) => {
        if (e.target.closest('.fav-float')) return;
        if (stitchMode && item.kind === 'video') { toggleStitchPick(item.id); return; }
        if (item.status !== 'done') return;
        if (window.innerWidth > 960 && state.mode !== 'montage') {
          state.stageKey = key; state.stageVersion = 'orig';
          renderCinemaStage();
          grid.querySelectorAll('.media-card').forEach((c) => c.classList.toggle('selected-stage', c.dataset.key === key));
        } else {
          openLightbox(key);
        }
      });
      card.querySelectorAll('[data-act]').forEach((btn) => btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const act = btn.dataset.act;
        if (act === 'fav') toggleFavorite(item);
        else if (act === 'edit') openInEditor(item);
        else if (act === 'v2v') sendVideoToV2V(item);
        else if (act === 'frame') extractLastFrame(item.id, btn);
        else if (act === 'up1080') triggerUpscale(item.id, '2160p', btn);
        else if (act === 'to-vid') sendImageToVideo(item);
        else if (act === 'to-nano') sendImageToNano(item);
        else if (act === 'retry') retryFailedItem(item);
        else if (act === 'del') deleteItem(item);
        else if (act === 'stitch') toggleStitchPick(item.id);
      }));
    });
  }

  function toggleStitchPick(id) {
    const idx = state.stitchIds.indexOf(id);
    if (idx >= 0) state.stitchIds.splice(idx, 1);
    else if (state.stitchIds.length >= 10) toast('Максимум 10 сцен в одной склейке');
    else state.stitchIds.push(id);
    renderStitchChips();
    renderGallery();
  }

  function sendImageToVideo(img) {
    if (!img || !img.image_url) return;
    if (!state.videoPhotos.some((p) => p.id === img.id)) state.videoPhotos.push({ id: img.id, url: img.image_url, name: (img.prompt || 'Кадр').slice(0, 24) });
    if (state.genMode === 't2v' || state.genMode === 'extend') {
      const cfg = curEngineCfg();
      state.genMode = (cfg.modes || []).some((m) => m.id === 'i2v') ? 'i2v' : 'r2v';
    }
    setMode('video', true);
    renderGenModes();
    applyGenModeUI();
    renderVideoThumbs();
    toast('Кадр добавлен в видеостудию');
  }

  function sendImageToNano(img) {
    if (!img || !img.image_url) return;
    if (!state.nanoPhotos.some((p) => p.id === img.id)) state.nanoPhotos.push({ id: img.id, url: img.image_url, name: (img.prompt || 'Кадр').slice(0, 24) });
    setMode('image', true);
    renderNanoThumbs();
    toast('Кадр добавлен как референс в Nano Banana');
  }

  function retryFailedItem(item) {
    if (item.kind === 'video') {
      selectEngine(state.engines[item.engine] ? item.engine : 'happywan');
      if (item.gen_mode && (curEngineCfg().modes || []).some((m) => m.id === item.gen_mode)) {
        state.genMode = item.gen_mode; renderGenModes(); applyGenModeUI();
      }
      $('videoPrompt').value = item.prompt || '';
      $('videoPromptCount').textContent = (item.prompt || '').length;
      if (item.duration) { $('duration').value = item.duration; $('durVal').textContent = item.duration; }
      if (item.resolution) { state.videoRes = item.resolution; qsa('#resPills .seg-pill').forEach((p) => p.classList.toggle('active', p.dataset.res === state.videoRes)); }
      if (item.ratio) { state.videoRatio = item.ratio; qsa('#videoRatioPills .ratio-btn').forEach((b) => b.classList.toggle('active', b.dataset.vratio === state.videoRatio)); }
      if (Array.isArray(item.camera_cues)) { state.cameraCues = item.camera_cues.slice(0, 4); renderCameraCues(); }
      updateVideoPrice();
      setMode('video', true);
      $('videoPrompt').focus();
      toast('Параметры восстановлены');
    } else {
      $('nanoPrompt').value = item.prompt || '';
      $('nanoPromptCount').textContent = (item.prompt || '').length;
      setMode('image', true);
      $('nanoPrompt').focus();
      toast('Промпт восстановлен');
    }
  }

  async function toggleFavorite(item) {
    const url = item.kind === 'video' ? `/api/tasks/${item.id}/favorite` : `/api/images/${item.id}/favorite`;
    try {
      const res = await api(url, { method: 'PATCH' });
      const arr = item.kind === 'video' ? state.tasks : state.images;
      const found = arr.find((x) => x.id === item.id);
      if (found) found.favorite = res.favorite;
      renderGallery();
      haptic('light');
    } catch (err) { toast(err.message); }
  }

  async function deleteItem(item) {
    const url = item.kind === 'video' ? `/api/tasks/${item.id}` : `/api/images/${item.id}`;
    try {
      await api(url, { method: 'DELETE' });
      if (item.kind === 'video') state.tasks = state.tasks.filter((x) => x.id !== item.id);
      else state.images = state.images.filter((x) => x.id !== item.id);
      if (state.stageKey === item._key) state.stageKey = null;
      if (state.lbKey === item._key) closeLightbox();
      renderAll();
      toast('Удалено из медиатеки');
    } catch (err) { toast(err.message); }
  }

  async function extractLastFrame(jobId, btn) {
    if (btn) btn.disabled = true;
    try {
      const res = await api(`/api/tasks/${jobId}/extract-frame`, { method: 'POST' });
      await refreshAll();
      sendImageToVideo({ id: res.id, image_url: res.image_url, prompt: res.prompt });
      toast('Последний кадр загружен в видеостудию');
    } catch (err) { toast(err.message); }
    finally { if (btn) btn.disabled = false; }
  }

  async function triggerUpscale(jobId, target, btn) {
    if (btn) btn.disabled = true;
    const fd = new FormData();
    fd.append('target', target);
    try {
      await api(`/api/tasks/${jobId}/upscale`, { method: 'POST', body: fd });
      toast(`Апскейл ${target.toUpperCase()} запущен (SeedVR2)`);
      await refreshAll();
      startPolling();
    } catch (err) { toast(err.message); }
    finally { if (btn) btn.disabled = false; }
  }

  function copyText(text) {
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => toast('Скопировано в буфер')).catch(() => fallbackCopy(text));
    else fallbackCopy(text);
  }

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast('Скопировано в буфер'); } catch (_) {}
    document.body.removeChild(ta);
  }

  function openLightbox(key) {
    const item = findItem(key);
    if (!item || item.status !== 'done') return;
    state.lbKey = key; state.lbVersion = 'orig';
    renderLightbox();
    $('lightbox').classList.add('open');
  }

  function closeLightbox() {
    $('lightbox').classList.remove('open');
    $('lbStage').innerHTML = '';
    state.lbKey = null;
  }

  function navigateLightbox(dir) {
    const done = allItems().filter((x) => x.status === 'done');
    const idx = done.findIndex((x) => x._key === state.lbKey);
    if (idx < 0 || done.length < 2) return;
    state.lbKey = done[(idx + dir + done.length) % done.length]._key;
    state.lbVersion = 'orig';
    renderLightbox();
  }

  function renderLightbox() {
    const item = findItem(state.lbKey);
    if (!item) return;
    const stage = $('lbStage');
    const badges = $('lbBadges');
    const vers = $('lbVersions');
    const actions = $('lbActions');
    $('lbPrompt').textContent = item.prompt || 'Без описания';
    $('lbMeta').textContent = `${fmtDate(item.created_at)}${item.price_usd > 0 ? ` · $${Number(item.price_usd).toFixed(2)}` : ''}`;

    if (item.kind === 'video') {
      const doneUps = (item.upscales || []).filter((u) => u.status === 'done' && u.video_url);
      const bestUp = doneUps[0] || null;
      badges.innerHTML = `<span class="mbadge ${esc(item.engine || 'happywan')}">${esc(ENGINE_LABELS[item.engine] || 'Видео')}</span><span class="mbadge">${item.duration}с · ${esc(item.resolution)}</span>`;
      let url = item.video_url; let dl = item.download_url;
      if (state.lbVersion !== 'orig' && state.lbVersion !== 'compare') {
        const u = doneUps.find((x) => x.id === state.lbVersion);
        if (u) { url = u.video_url; dl = u.download_url; }
      }
      vers.innerHTML = doneUps.length ? `<button type="button" class="btn-xs${state.lbVersion === 'orig' ? ' accent' : ''}" data-lv="orig">Оригинал</button>${doneUps.map((u) => `<button type="button" class="btn-xs${state.lbVersion === u.id ? ' gold' : ''}" data-lv="${esc(u.id)}">${esc(u.target.toUpperCase())}</button>`).join('')}<button type="button" class="btn-xs${state.lbVersion === 'compare' ? ' gold' : ''}" data-lv="compare">До / После</button>` : '';
      vers.querySelectorAll('[data-lv]').forEach((b) => b.addEventListener('click', () => { state.lbVersion = b.dataset.lv; renderLightbox(); }));
      if (state.lbVersion === 'compare' && bestUp) { stage.innerHTML = buildCompareHTML(item.video_url, bestUp.video_url, bestUp.target.toUpperCase()); wireCompareSlider(stage); }
      else stage.innerHTML = `<video src="${esc(url)}" controls autoplay playsinline></video>`;
      actions.innerHTML = `<button type="button" class="btn-primary tinted" id="lbEditBtn" style="margin-top:0">${ICO.sliders} Открыть в монтаже</button><a class="btn-xs" href="${esc(dl)}" download style="justify-content:center;padding:8px">${ICO.download} Скачать MP4</a><div style="display:flex;gap:6px"><button type="button" class="btn-xs" id="lbV2vBtn" style="flex:1;justify-content:center">${ICO.repeat} В V2V</button><button type="button" class="btn-xs" id="lbCopyBtn" style="flex:1;justify-content:center">${ICO.copy} Промпт</button></div>`;
      $('lbEditBtn').addEventListener('click', () => { closeLightbox(); openInEditor(item); });
      $('lbV2vBtn').addEventListener('click', () => { closeLightbox(); sendVideoToV2V(item); });
      $('lbCopyBtn').addEventListener('click', () => copyText(item.prompt || ''));
    } else {
      badges.innerHTML = `<span class="mbadge banana">Nano Banana ${item.tier === 'pro' ? 'Pro' : 'Flash'}</span><span class="mbadge">${esc(item.resolution || '1K')}</span>`;
      vers.innerHTML = '';
      stage.innerHTML = `<img src="${esc(item.image_url)}" alt="">`;
      actions.innerHTML = `<button type="button" class="btn-primary tinted" id="lbToVidBtn" style="margin-top:0">${ICO.film} Оживить в видео</button><a class="btn-xs" href="${esc(item.download_url)}" download style="justify-content:center;padding:8px">${ICO.download} Скачать файл</a><button type="button" class="btn-xs" id="lbCopyBtn" style="justify-content:center;padding:8px">${ICO.copy} Скопировать промпт</button>`;
      $('lbToVidBtn').addEventListener('click', () => { closeLightbox(); sendImageToVideo(item); });
      $('lbCopyBtn').addEventListener('click', () => copyText(item.prompt || ''));
    }
  }

  // ---------------- Auth & Refresh Loop ----------------

  async function showLoginGate() {
    state.authed = false;
    $('loginGate').classList.add('show');
    try {
      const info = await fetch('/api/public-info').then((r) => r.json());
      if (info && info.bot_username) $('loginBotLink').innerHTML = `<a href="https://t.me/${esc(info.bot_username)}" target="_blank" rel="noopener" style="color:var(--accent-2)">@${esc(info.bot_username)}</a>`;
    } catch (_) {}
  }

  async function submitLoginCode() {
    const code = $('loginCodeInput').value.replace(/\D/g, '');
    $('loginErr').textContent = '';
    if (code.length !== 6) { $('loginErr').textContent = 'Введи 6 цифр кода из команды /web'; return; }
    $('loginSubmitBtn').disabled = true;
    try {
      const r = await fetch('/api/auth/code', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) });
      if (!r.ok) { const d = await r.json().catch(() => ({})); throw new Error(d.detail || 'Неверный код'); }
      $('loginGate').classList.remove('show');
      await bootstrap();
    } catch (err) { $('loginErr').textContent = err.message; }
    finally { $('loginSubmitBtn').disabled = false; }
  }

  function applyMe(me) {
    state.me = me;
    state.authed = true;
    const modeTag = me.auth_mode === 'web' ? 'ПК' : (me.auth_mode === 'dev' ? 'Studio' : 'Telegram');
    $('userLine').textContent = `${me.first_name || 'Creator'} · ${modeTag}`;
    $('statChip').textContent = `${(me.jobs_count || 0) + (me.images_count || 0)} · $${Number(me.spent_usd || 0).toFixed(2)}`;
    $('logoutBtn').style.display = me.auth_mode === 'web' ? '' : 'none';

    $('epHappy').classList.toggle('on', Boolean(me.happywan_enabled));
    $('epKling').classList.toggle('on', Boolean(me.kling_enabled));
    $('epSeedance').classList.toggle('on', Boolean(me.seedance_enabled));
    $('epBanana').classList.toggle('on', Boolean(me.nano_banana_enabled));
    $('epDirector').classList.toggle('on', Boolean(me.director_enabled));
    $('openGeminiKeyInline').textContent = me.director_enabled ? 'Gemini активен' : '+ Ключ Gemini';

    if (me.engines) Object.keys(me.engines).forEach((k) => { state.engines[k] = me.engines[k]; });
    qsa('#engineDeck .eng-card').forEach((card) => {
      const cfg = state.engines[card.dataset.eng];
      card.classList.toggle('ready', Boolean(cfg && cfg.enabled));
    });
    renderGenModes();
    applyGenModeUI();
    updateVideoPrice();
  }

  function renderAll() {
    renderInlineStatus();
    renderActiveQueue();
    renderCinemaStage();
    renderGallery();
  }

  function hasPendingWork() {
    return (
      state.tasks.some((t) => t.status === 'queued' || t.status === 'running' || (t.upscales || []).some((u) => u.status === 'queued' || u.status === 'running')) ||
      state.images.some((i) => i.status === 'queued' || i.status === 'running')
    );
  }

  function startPolling() {
    clearInterval(state.pollTimer);
    clearInterval(state.clockTimer);
    state.pollTimer = setInterval(async () => {
      if (!state.authed || !hasPendingWork()) { clearInterval(state.pollTimer); state.pollTimer = null; return; }
      await refreshAll();
    }, 5500);
    state.clockTimer = setInterval(() => {
      if (!hasPendingWork()) { clearInterval(state.clockTimer); state.clockTimer = null; return; }
      renderInlineStatus();
      renderActiveQueue();
    }, 1000);
  }

  async function refreshAll() {
    try {
      const [me, tasks, images] = await Promise.all([api('/api/me'), api('/api/tasks'), api('/api/images')]);
      state.tasks = Array.isArray(tasks) ? tasks : [];
      state.images = Array.isArray(images) ? images : [];
      applyMe(me);
      renderAll();
      if (hasPendingWork() && !state.pollTimer) startPolling();
    } catch (_) {}
  }

  // ---------------- Event Wiring & Pro Shortcuts ----------------

  function wireEvents() {
    qsa('.top-mode-btn').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.setMode, true)));
    $('dockVideo').addEventListener('click', () => setMode('video', true));
    $('dockImage').addEventListener('click', () => setMode('image', true));
    $('dockMontage').addEventListener('click', () => setMode('montage', true));
    $('dockGallery').addEventListener('click', () => setMobileView('gallery'));

    $('refreshBtn').addEventListener('click', () => { refreshAll(); toast('Галерея обновлена'); });
    $('logoutBtn').addEventListener('click', async () => { await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' }); showLoginGate(); });

    // Settings Modal
    $('settingsBtn').addEventListener('click', openSettingsModal);
    $('epDirector').addEventListener('click', openSettingsModal);
    $('openGeminiKeyInline').addEventListener('click', openSettingsModal);
    $('settingsCloseBtn').addEventListener('click', closeSettingsModal);
    $('settingsModal').addEventListener('click', (e) => { if (e.target === $('settingsModal')) closeSettingsModal(); });
    $('testGeminiBtn').addEventListener('click', testGeminiKey);
    $('saveSettingsBtn').addEventListener('click', saveApiSettings);
    $('clearGeminiBtn').addEventListener('click', async () => {
      try {
        const res = await api('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ gemini_api_key: '__CLEAR__' }) });
        applySettingsStatus(res);
        await refreshAll();
        toast('Сохранённый ключ Gemini сброшен');
      } catch (err) { toast(err.message); }
    });

    // Engine deck
    qsa('#engineDeck .eng-card').forEach((c) => c.addEventListener('click', () => { selectEngine(c.dataset.eng); haptic('light'); }));

    // Media uploads
    $('videoPhotos').addEventListener('change', (e) => { addPhotoFiles('videoPhotos', e.target.files, 8); e.target.value = ''; });
    wireDropZone($('videoPhotoDrop'), (f) => addPhotoFiles('videoPhotos', f, 8));
    wireDropZone($('startFrameDrop'), (f) => addPhotoFiles('videoPhotos', f, 8));
    $('endPhotoInput').addEventListener('change', (e) => { const f = e.target.files[0]; if (!f) return; state.endPhoto = { file: f, url: URL.createObjectURL(f), name: f.name }; renderEndPhoto(); e.target.value = ''; });
    wireDropZone($('endPhotoDrop'), (files) => { const f = files[0]; if (!f) return; state.endPhoto = { file: f, url: URL.createObjectURL(f), name: f.name }; renderEndPhoto(); });
    $('srcVideoInput').addEventListener('change', (e) => { const f = e.target.files[0]; if (!f) return; state.sourceVideo = { file: f, url: URL.createObjectURL(f), name: f.name }; renderSourceVideo(); e.target.value = ''; });
    wireDropZone($('srcVideoDrop'), (files) => { const f = files[0]; if (!f) return; state.sourceVideo = { file: f, url: URL.createObjectURL(f), name: f.name }; renderSourceVideo(); });
    $('videoAudios').addEventListener('change', (e) => { addVideoAudioFiles(e.target.files); e.target.value = ''; });
    wireDropZone($('videoAudioDrop'), (f) => addVideoAudioFiles(f));
    $('nanoPhotos').addEventListener('change', (e) => { addPhotoFiles('nanoPhotos', e.target.files, 6); e.target.value = ''; });
    wireDropZone($('nanoPhotoDrop'), (f) => addPhotoFiles('nanoPhotos', f, 6));

    // Ctrl+V paste
    window.addEventListener('paste', (e) => {
      const items = (e.clipboardData && e.clipboardData.items) || [];
      const imgs = [];
      for (const it of items) if (it.type && it.type.startsWith('image/')) { const f = it.getAsFile(); if (f) imgs.push(f); }
      if (!imgs.length) return;
      if (state.mode === 'image') { addPhotoFiles('nanoPhotos', imgs, 6); toast('Изображение вставлено в Nano Banana'); }
      else if (state.mode === 'video') {
        if (state.genMode === 't2v') { state.genMode = (curEngineCfg().modes || []).some((m) => m.id === 'i2v') ? 'i2v' : 'r2v'; renderGenModes(); applyGenModeUI(); }
        addPhotoFiles('videoPhotos', imgs, 8); toast('Референс вставлен из буфера обмена');
      }
    });

    // Prompts & Director
    $('videoPrompt').addEventListener('input', (e) => { $('videoPromptCount').textContent = e.target.value.length; });
    $('nanoPrompt').addEventListener('input', (e) => { $('nanoPromptCount').textContent = e.target.value.length; });
    $('togglePromptVaultBtn').addEventListener('click', () => $('promptVaultDrawer').classList.toggle('show'));
    $('savePromptBtn').addEventListener('click', saveCurrentPrompt);

    qsa('.style-chips[data-style-group="video"] .chip').forEach((c) => c.addEventListener('click', () => { state.videoStyle = c.dataset.style; qsa('.style-chips[data-style-group="video"] .chip').forEach((x) => x.classList.toggle('active', x === c)); }));
    qsa('.style-chips[data-style-group="image"] .chip').forEach((c) => c.addEventListener('click', () => { state.nanoStyle = c.dataset.style; qsa('.style-chips[data-style-group="image"] .chip').forEach((x) => x.classList.toggle('active', x === c)); }));
    $('aiEnhanceVideo').addEventListener('click', () => runDirector('video', 'video_prompt'));
    $('aiIdeasVideo').addEventListener('click', () => runDirector('video', 'ideas'));
    $('undoVideoPrompt').addEventListener('click', () => { $('videoPrompt').value = state.videoPrevPrompt; $('videoPromptCount').textContent = state.videoPrevPrompt.length; $('undoVideoPrompt').style.display = 'none'; });
    $('aiEnhanceImage').addEventListener('click', () => runDirector('image', 'image_prompt'));
    $('undoImagePrompt').addEventListener('click', () => { $('nanoPrompt').value = state.nanoPrevPrompt; $('nanoPromptCount').textContent = state.nanoPrevPrompt.length; $('undoImagePrompt').style.display = 'none'; });

    // Camera Recipes, 3D Cards & Transitions
    qsa('#camRecipes [data-recipe]').forEach((b) => b.addEventListener('click', () => applyCameraRecipe(b.dataset.recipe)));
    qsa('#cameraGrid .cam-card').forEach((c) => c.addEventListener('click', () => addCameraCue(c.dataset.cam)));
    $('clearCamCuesBtn').addEventListener('click', () => { state.cameraCues = []; renderCameraCues(); });
    $('toggleCamPromptBtn').addEventListener('click', () => $('camAiPreview').classList.toggle('show'));
    $('toggleCamGridBtn').addEventListener('click', (e) => {
      const collapsed = $('cameraGrid').classList.toggle('collapsed');
      e.currentTarget.textContent = collapsed ? 'Показать 3D' : 'Свернуть 3D';
    });

    // Video params & Nano Banana params
    $('duration').addEventListener('input', (e) => { const v = parseInt(e.target.value, 10) || 5; $('durVal').textContent = v; clampCameraCues(v); updateVideoPrice(); });
    qsa('#resPills .seg-pill').forEach((p) => p.addEventListener('click', () => { state.videoRes = p.dataset.res; qsa('#resPills .seg-pill').forEach((x) => x.classList.toggle('active', x === p)); updateVideoPrice(); }));
    qsa('#videoRatioPills .ratio-btn').forEach((b) => b.addEventListener('click', () => { state.videoRatio = b.dataset.vratio; qsa('#videoRatioPills .ratio-btn').forEach((x) => x.classList.toggle('active', x === b)); }));
    $('startVideoBtn').addEventListener('click', submitVideo);
    qsa('#nanoTierPills .seg-pill').forEach((p) => p.addEventListener('click', () => { state.nanoTier = p.dataset.tier; qsa('#nanoTierPills .seg-pill').forEach((x) => x.classList.toggle('active', x === p)); updateNanoPrice(); }));
    qsa('#nanoResPills .seg-pill').forEach((p) => p.addEventListener('click', () => { state.nanoRes = p.dataset.nres; qsa('#nanoResPills .seg-pill').forEach((x) => x.classList.toggle('active', x === p)); updateNanoPrice(); }));
    $('startImageBtn').addEventListener('click', submitImage);

    // CapCut NLE Tool Tabs & Timeline Events
    qsa('#edToolTabs .ed-tab-btn').forEach((b) => b.addEventListener('click', () => setEdTab(b.dataset.edtab)));

    $('edVideoInput').addEventListener('change', (e) => { const f = e.target.files[0]; if (!f) return; loadEditorVideoSource({ url: URL.createObjectURL(f), label: f.name, jobId: null, file: f }); e.target.value = ''; });
    wireDropZone($('edVideoDrop'), (files) => { const f = files[0]; if (f) loadEditorVideoSource({ url: URL.createObjectURL(f), label: f.name, jobId: null, file: f }); });

    const edVid = $('edPreviewVideo');
    edVid.addEventListener('loadedmetadata', () => {
      const d = Math.max(0.5, edVid.duration || 5);
      state.edDuration = Math.round(d * 20) / 20;
      const seg = { id: uidStr('seg'), start: 0, end: state.edDuration };
      state.edSegments = [seg];
      state.edSelectedSegId = seg.id;
      state.edPlayheadTl = 0;
      renderNleTimeline();
      extractVideoFilmstrip(state.edVideoUrl, state.edDuration);
    });

    edVid.addEventListener('timeupdate', () => {
      if (!state.edSegments.length) return;
      if (state.edPlaying) {
        const curSrc = edVid.currentTime;
        // Find which segment we're playing
        let segIdx = state.edSegments.findIndex((s) => curSrc >= s.start - 0.08 && curSrc <= s.end + 0.08);
        if (segIdx < 0) segIdx = 0;
        const seg = state.edSegments[segIdx];
        if (curSrc >= seg.end - 0.04) {
          if (segIdx + 1 < state.edSegments.length) {
            edVid.currentTime = state.edSegments[segIdx + 1].start;
          } else {
            // Loop cleanly to start
            edVid.currentTime = state.edSegments[0].start;
            state.edLastTl = -0.05;
            if (state.edAudioEl && state.edAudVol > 0.01) {
              if (state.edMusicDelay <= 0.05) {
                state.edAudioEl.currentTime = state.edAudioOffset;
                state.edAudioEl.play().catch(() => {});
              } else {
                state.edAudioEl.pause();
              }
            }
          }
        }
        const newTl = sourceToTimeline(edVid.currentTime);
        if (newTl >= state.edLastTl) tickEditorAudioSync(state.edLastTl, newTl);
        state.edLastTl = newTl;
        state.edPlayheadTl = newTl;
        updatePlayheadVisual();
      }
    });
    edVid.addEventListener('ended', () => { if (state.edPlaying) stopEditorPlayback(); });

    // Ruler & Playhead scrubbing (click or drag anywhere on ruler / playhead cap)
    const scrubFromClientX = (clientX) => {
      const rect = $('nleLanes').getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / (rect.width || 1)));
      seekTimeline(ratio * getTotalTimelineDur());
    };
    const wireScrub = (el) => {
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (state.edPlaying) stopEditorPlayback();
        el.setPointerCapture(e.pointerId);
        scrubFromClientX(e.clientX);
        const onMove = (ev) => scrubFromClientX(ev.clientX);
        const onUp = () => { el.removeEventListener('pointermove', onMove); el.removeEventListener('pointerup', onUp); el.removeEventListener('pointercancel', onUp); };
        el.addEventListener('pointermove', onMove);
        el.addEventListener('pointerup', onUp);
        el.addEventListener('pointercancel', onUp);
      });
    };
    wireScrub($('nleRuler'));
    wireScrub($('nlePlayhead').querySelector('.nle-ph-head'));

    $('edPlayBtn').addEventListener('click', toggleEditorPlayback);
    $('edSplitBtn').addEventListener('click', splitAtPlayhead);
    $('edDelSegBtn').addEventListener('click', deleteSelectedSegment);
    $('edResetCutsBtn').addEventListener('click', () => {
      if (!state.edDuration) return;
      const seg = { id: uidStr('seg'), start: 0, end: state.edDuration };
      state.edSegments = [seg];
      state.edSelectedSegId = seg.id;
      seekTimeline(0);
      renderNleTimeline();
      toast('Нарезка сброшена к полному клипу');
    });
    $('edMarkInBtn').addEventListener('click', () => {
      if (!state.edSegments.length) return;
      const { segIdx, srcTime } = timelineToSource(state.edPlayheadTl);
      const seg = state.edSegments[segIdx];
      if (seg && seg.end - srcTime >= 0.3) { seg.start = Math.round(srcTime * 20) / 20; renderNleTimeline(); }
    });
    $('edMarkOutBtn').addEventListener('click', () => {
      if (!state.edSegments.length) return;
      const { segIdx, srcTime } = timelineToSource(state.edPlayheadTl);
      const seg = state.edSegments[segIdx];
      if (seg && srcTime - seg.start >= 0.3) { seg.end = Math.round(srcTime * 20) / 20; renderNleTimeline(); }
    });
    $('edZoom').addEventListener('input', (e) => { state.edZoom = parseFloat(e.target.value) || 1; renderNleTimeline(); });

    qsa('#edSpeedPills .seg-pill').forEach((p) => p.addEventListener('click', () => {
      state.edSpeed = parseFloat(p.dataset.spd) || 1;
      qsa('#edSpeedPills .seg-pill').forEach((x) => x.classList.toggle('active', x === p));
      edVid.playbackRate = state.edSpeed;
      renderNleTimeline();
    }));

    // SFX Upload & Music A1
    $('sfxUploadInput').addEventListener('change', (e) => { if (e.target.files[0]) uploadCustomSfx(e.target.files[0]); e.target.value = ''; });
    $('edAudioInput').addEventListener('change', (e) => { if (e.target.files[0]) setEditorAudioFile(e.target.files[0]); e.target.value = ''; });
    wireDropZone($('edAudioDrop'), (files) => { if (files[0]) setEditorAudioFile(files[0]); });
    $('edClearAudioBtn').addEventListener('click', clearEditorAudio);
    $('edAudioOffset').addEventListener('input', (e) => { state.edAudioOffset = parseFloat(e.target.value) || 0; $('edAudioOffVal').innerHTML = `${state.edAudioOffset.toFixed(1)}<small>с</small>`; renderNleTimeline(); });
    $('edVidVol').addEventListener('input', (e) => { state.edVidVol = parseFloat(e.target.value); $('edVidVolVal').textContent = `${Math.round(state.edVidVol * 100)}%`; edVid.volume = Math.min(1, state.edVidVol); edVid.muted = state.edVidVol <= 0.01; });
    $('edAudVol').addEventListener('input', (e) => { state.edAudVol = parseFloat(e.target.value); $('edAudVolVal').textContent = `${Math.round(state.edAudVol * 100)}%`; if (state.edAudioEl) state.edAudioEl.volume = Math.min(1, state.edAudVol); });

    // Pro Color Grading + Before/After toggle + Double-Click Reset
    const abBtn = $('edCompareOrigBtn');
    abBtn.addEventListener('click', () => {
      state.edCompareOrig = !state.edCompareOrig;
      abBtn.classList.toggle('active', state.edCompareOrig);
      abBtn.textContent = state.edCompareOrig ? 'Показан оригинал' : 'До / После';
      applyEditorColorFilter();
    });

    qsa('#edLutGrid .lut-btn').forEach((b) => b.addEventListener('click', () => {
      state.edLut = b.dataset.lut;
      qsa('#edLutGrid .lut-btn').forEach((x) => x.classList.toggle('active', x === b));
      applyEditorColorFilter();
    }));

    const bindColorSlider = (id, prop, valId, fmt) => {
      const el = $(id);
      const update = () => {
        state[prop] = parseFloat(el.value) || 0;
        $(valId).textContent = fmt(state[prop]);
        applyEditorColorFilter();
      };
      el.addEventListener('input', update);
      el.addEventListener('dblclick', () => { el.value = el.dataset.default || '0'; update(); });
    };
    bindColorSlider('cBright', 'edBright', 'cBrightVal', (v) => v.toFixed(2));
    bindColorSlider('cCont', 'edCont', 'cContVal', (v) => v.toFixed(2));
    bindColorSlider('cSat', 'edSat', 'cSatVal', (v) => v.toFixed(2));
    bindColorSlider('cWarm', 'edWarm', 'cWarmVal', (v) => String(Math.round(v)));
    bindColorSlider('cTint', 'edTint', 'cTintVal', (v) => String(Math.round(v)));
    bindColorSlider('cShadows', 'edShadows', 'cShadowsVal', (v) => v.toFixed(1));
    bindColorSlider('cHighlights', 'edHighlights', 'cHighlightsVal', (v) => v.toFixed(1));
    bindColorSlider('cVig', 'edVig', 'cVigVal', (v) => `${Math.round(v)}%`);
    bindColorSlider('cGrain', 'edGrain', 'cGrainVal', (v) => String(Math.round(v)));
    $('edResetColorBtn').addEventListener('click', resetEditorColor);
    $('edExportBtn').addEventListener('click', exportEditedVideo);

    // Stitcher
    $('stitchClearBtn').addEventListener('click', () => { state.stitchIds = []; renderStitchChips(); renderGallery(); });
    $('stitchMusicInput').addEventListener('change', (e) => { const f = e.target.files[0]; if (!f) return; state.stitchMusic = f; $('stitchMusicLabel').textContent = f.name; });
    $('stitchRunBtn').addEventListener('click', runStitch);

    // Gallery filters & search
    qsa('#filterTabs .ftab').forEach((tab) => tab.addEventListener('click', () => { state.filter = tab.dataset.filter; qsa('#filterTabs .ftab').forEach((t) => t.classList.toggle('active', t === tab)); renderGallery(); }));
    $('searchInput').addEventListener('input', (e) => { state.search = e.target.value; renderGallery(); });

    // Lightbox & Login
    $('lbClose').addEventListener('click', closeLightbox);
    $('lbPrev').addEventListener('click', () => navigateLightbox(-1));
    $('lbNext').addEventListener('click', () => navigateLightbox(1));
    $('lightbox').addEventListener('click', (e) => { if (e.target === $('lightbox')) closeLightbox(); });
    $('loginSubmitBtn').addEventListener('click', submitLoginCode);
    $('loginCodeInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') submitLoginCode(); });

    // Pro Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
      const tag = (document.activeElement && document.activeElement.tagName) || '';
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if (e.key === 'Escape') {
        if ($('settingsModal').classList.contains('open')) { closeSettingsModal(); return; }
        if ($('lightbox').classList.contains('open')) { closeLightbox(); return; }
      }
      if ($('lightbox').classList.contains('open')) {
        if (e.key === 'ArrowLeft') navigateLightbox(-1);
        if (e.key === 'ArrowRight') navigateLightbox(1);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        if (state.mode === 'video') submitVideo();
        else if (state.mode === 'image') submitImage();
        else if (state.mode === 'montage' && state.edTab !== 'stitch') exportEditedVideo();
        return;
      }
      if (!typing && state.mode === 'montage' && state.edTab !== 'stitch') {
        const k = e.key.toLowerCase();
        if (e.code === 'Space') { e.preventDefault(); toggleEditorPlayback(); }
        else if (k === 'b') { splitAtPlayhead(); }
        else if (k === 'i') { $('edMarkInBtn').click(); }
        else if (k === 'o') { $('edMarkOutBtn').click(); }
        else if (e.key === 'Delete' || e.key === 'Backspace') { deleteSelectedSegment(); }
      }
    });
  }

  // ---------------- Bootstrap ----------------

  async function bootstrap() {
    selectEngine('happywan');
    renderCameraCues();
    renderStitchChips();
    updateNanoPrice();
    updateLutThumbnails();
    setEdTab('cut');

    const params = new URLSearchParams(window.location.search);
    if (params.get('auth_error')) {
      toast('Ссылка для входа устарела — запроси новую командой /web', 4000);
      window.history.replaceState({}, '', '/');
    }

    await refreshAll();
    if (state.authed) {
      loadSavedPrompts();
      loadSfxLibrary();
    }
  }

  initSplitter();
  wireEvents();
  bootstrap();
})();
