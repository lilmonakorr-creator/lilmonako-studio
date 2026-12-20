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

  // Safe localStorage wrapper (works cleanly inside restricted WebViews)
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

  const MODE_LABELS = {
    r2v: 'R2V',
    t2v: 'T2V',
    i2v: 'A→B',
    v2v_edit: 'V2V',
    extend: 'Extend',
    edit: 'Монтаж',
    stitch: 'Склейка',
  };

  const ENGINE_LABELS = {
    happywan: 'HappyWan',
    kling: 'Kling 3.0',
    seedance: 'Seedance 2',
    edit: 'Монтаж',
    stitch: 'Склейка',
  };

  // Mirrors COLOR_LUTS from main.py for live CSS preview
  const LUT_PREVIEW = {
    none:        { b: 0.00, c: 1.00, s: 1.00, warm: 0,   vig: 0,  hue: 0,   sepia: 0.00 },
    kodak2383:   { b: 0.02, c: 1.14, s: 1.08, warm: 14,  vig: 22, hue: -3,  sepia: 0.12 },
    teal_orange: { b: 0.00, c: 1.18, s: 1.18, warm: 10,  vig: 25, hue: -8,  sepia: 0.16 },
    noir:        { b: -0.02,c: 1.32, s: 0.00, warm: 0,   vig: 42, hue: 0,   sepia: 0.00 },
    cyber:       { b: 0.00, c: 1.16, s: 1.30, warm: -18, vig: 20, hue: 14,  sepia: 0.00 },
    golden:      { b: 0.03, c: 1.08, s: 1.15, warm: 32,  vig: 28, hue: -6,  sepia: 0.24 },
  };

  const state = {
    mode: 'video',            // 'video' | 'image' | 'montage'
    mobileView: 'create',     // 'create' | 'gallery'
    montageSub: 'clip',       // 'clip' | 'stitch'
    engine: 'happywan',       // 'happywan' | 'kling' | 'seedance'
    genMode: 'r2v',           // 'r2v' | 't2v' | 'i2v' | 'v2v_edit' | 'extend'
    engines: JSON.parse(JSON.stringify(DEFAULT_ENGINES)),
    me: null,
    authed: false,

    // Video composer
    videoPhotos: [],          // [{ file?, id?, url, name }]
    endPhoto: null,           // { file?, id?, url, name }
    sourceVideo: null,        // { file?, id?, url, name }
    videoAudios: [],          // [{ file, url, name, duration, peaks }]
    cameraCues: [],           // [{ move, start, end }]
    videoStyle: 'cinematic',
    videoPrevPrompt: '',
    videoRes: '720P',
    videoRatio: 'adaptive',
    lastVideoJobId: null,

    // Nano Banana composer
    nanoPhotos: [],           // [{ file?, id?, url, name }]
    nanoStyle: 'cinematic',
    nanoPrevPrompt: '',
    nanoTier: 'standard',
    nanoRes: '1K',
    lastImageJobId: null,

    // Direct Video Editor
    edJobId: null,
    edVideoFile: null,
    edVideoUrl: '',
    edSourceLabel: 'Не выбрано',
    edDuration: 0,
    edTrimStart: 0,
    edTrimEnd: 0,
    edSpeed: 1,
    edLut: 'none',
    edBright: 0,
    edCont: 1,
    edSat: 1,
    edWarm: 0,
    edVig: 0,
    edVidVol: 1,
    edAudVol: 1,
    edAudioFile: null,
    edAudioUrl: '',
    edAudioDuration: 0,
    edAudioOffset: 0,
    edAudioEl: null,
    edPlaying: false,

    // Stitcher
    stitchIds: [],
    stitchMusic: null,

    // Vault & UI
    tasks: [],
    images: [],
    savedPrompts: [],
    filter: 'all',
    search: '',
    stageKey: null,           // 'video:<id>' | 'image:<id>'
    stageVersion: 'orig',     // 'orig' | 'compare' | upscaleId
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
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${String(r).padStart(2, '0')}`;
  }

  function fmtTC(sec) {
    const s = Math.max(0, Number(sec) || 0);
    const m = Math.floor(s / 60);
    const r = (s % 60).toFixed(1).padStart(4, '0');
    return `${String(m).padStart(2, '0')}:${r}`;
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

  // ---------------- Mode, Mobile Dock & Subtabs ----------------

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
    if (mode === 'montage' && state.montageSub === 'stitch') renderGallery();
    if (mode !== 'montage' && state.edPlaying) stopEditorPlayback();
  }

  function setMobileView(view) {
    state.mobileView = view;
    document.body.dataset.mobileView = view;
    syncDockButtons();
    if (view === 'gallery' && state.edPlaying) stopEditorPlayback();
  }

  function setMontageSub(sub) {
    state.montageSub = sub === 'stitch' ? 'stitch' : 'clip';
    document.body.dataset.montageSub = state.montageSub;
    $('subTabClip').classList.toggle('active', state.montageSub === 'clip');
    $('subTabStitch').classList.toggle('active', state.montageSub === 'stitch');
    $('montageClipControls').style.display = state.montageSub === 'clip' ? 'flex' : 'none';
    $('montageStitchControls').style.display = state.montageSub === 'stitch' ? 'flex' : 'none';
    if (state.montageSub !== 'clip' && state.edPlaying) stopEditorPlayback();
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
    const showEd = state.mode === 'montage' && state.montageSub === 'clip';
    $('editorMonitor').classList.toggle('show', showEd);
    if (showEd) {
      $('cinemaStage').classList.remove('show');
    } else {
      renderCinemaStage();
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
      // r2v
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

  // ---------------- Live 3D Camera Motion Deck + Timed Cue Timeline ----------------

  function clampCameraCues(maxDur) {
    state.cameraCues = state.cameraCues
      .map((c) => {
        const st = Math.max(0, Math.min(maxDur - 0.5, Number(c.start) || 0));
        const en = Math.max(st + 0.5, Math.min(maxDur, Number(c.end) || maxDur));
        return { move: c.move, start: Math.round(st * 10) / 10, end: Math.round(en * 10) / 10 };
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
      const sorted = [...state.cameraCues].sort((a, b) => a.end - b.end);
      const last = sorted[sorted.length - 1];
      if (last.end < dur - 0.5) {
        start = last.end;
        end = dur;
      } else {
        // Split the last segment neatly to make room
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
    state.cameraCues.push({ move, start: Math.round(start * 10) / 10, end: Math.round(end * 10) / 10 });
    renderCameraCues();
    haptic('light');
  }

  function renderCameraCues() {
    const dur = Math.max(2, parseInt($('duration').value, 10) || 5);
    const activeMoves = new Set(state.cameraCues.map((c) => c.move));
    qsa('#cameraGrid .cam-card').forEach((c) => c.classList.toggle('active', activeMoves.has(c.dataset.cam)));

    const vis = $('camTrackVis');
    const list = $('camCueList');

    if (!state.cameraCues.length) {
      vis.innerHTML = '';
      list.innerHTML = '<span style="font-size:11px;color:var(--text-3)">Нажми на любую карточку выше, чтобы задать движение камеры в нужный момент ролика</span>';
      return;
    }

    vis.innerHTML = state.cameraCues.map((c) => {
      const leftPct = Math.max(0, Math.min(100, (c.start / dur) * 100));
      const widthPct = Math.max(6, Math.min(100 - leftPct, ((c.end - c.start) / dur) * 100));
      const label = CAM_LABELS[c.move] || c.move;
      return `<div class="cam-seg" style="left:${leftPct.toFixed(1)}%;width:${widthPct.toFixed(1)}%" title="${esc(label)} ${c.start}-${c.end}с">${esc(label)} ${c.start}-${c.end}с</div>`;
    }).join('');

    list.innerHTML = state.cameraCues.map((c, idx) => `
      <div class="cam-cue-row" data-cidx="${idx}">
        <span class="cam-cue-name">${esc(CAM_LABELS[c.move] || c.move)}</span>
        <div class="cam-cue-time">
          <span>с</span>
          <input type="number" class="cue-st" min="0" max="${dur}" step="0.5" value="${c.start}">
          <span>до</span>
          <input type="number" class="cue-en" min="0.5" max="${dur}" step="0.5" value="${c.end}">
          <span>сек</span>
        </div>
        <button type="button" class="btn-xs danger cue-rm" style="padding:3px 6px" title="Убрать">${ICO.x}</button>
      </div>
    `).join('');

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

  // ---------------- Media Slots (Photos, End Frame, Source Video, Audio) ----------------

  function addPhotoFiles(listKey, files, maxCount = 8) {
    const arr = state[listKey];
    for (const f of Array.from(files || [])) {
      if (!f) continue;
      if (arr.length >= maxCount) {
        toast(`Максимум ${maxCount} фото`);
        break;
      }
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

    wrap.querySelectorAll('.thumb-rm').forEach((b) => {
      b.addEventListener('click', () => {
        const i = parseInt(b.dataset.rm, 10);
        const item = state.videoPhotos[i];
        if (item && item.file && item.url) URL.revokeObjectURL(item.url);
        state.videoPhotos.splice(i, 1);
        renderVideoThumbs();
      });
    });
    wrap.querySelectorAll('[data-mv]').forEach((b) => {
      b.addEventListener('click', () => {
        const i = parseInt(b.dataset.mv, 10);
        const dir = parseInt(b.dataset.dir, 10);
        const ni = i + dir;
        if (ni < 0 || ni >= state.videoPhotos.length) return;
        const tmp = state.videoPhotos[i];
        state.videoPhotos[i] = state.videoPhotos[ni];
        state.videoPhotos[ni] = tmp;
        renderVideoThumbs();
      });
    });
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
    wrap.querySelectorAll('.thumb-rm').forEach((b) => {
      b.addEventListener('click', () => {
        const i = parseInt(b.dataset.rm, 10);
        const item = state.nanoPhotos[i];
        if (item && item.file && item.url) URL.revokeObjectURL(item.url);
        state.nanoPhotos.splice(i, 1);
        renderNanoThumbs();
      });
    });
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
      if (state.videoAudios.length >= 2) {
        toast('Максимум 2 аудиодорожки');
        break;
      }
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
        au.addEventListener('timeupdate', () => {
          const prog = au.duration ? au.currentTime / au.duration : 0;
          drawWaveform(canvas, item.peaks, prog, accent);
        });
        au.addEventListener('ended', () => {
          playBtn.innerHTML = ICO.play;
          drawWaveform(canvas, item.peaks, 0, accent);
          state.activeAudioPreview = null;
        });
      });

      canvas.addEventListener('click', (e) => {
        if (!state.activeAudioPreview || state.activeAudioPreview.item !== item) return;
        const rect = canvas.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        if (state.activeAudioPreview.audio.duration) {
          state.activeAudioPreview.audio.currentTime = ratio * state.activeAudioPreview.audio.duration;
        }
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
    ['dragenter', 'dragover'].forEach((ev) => {
      el.addEventListener(ev, (e) => { e.preventDefault(); el.classList.add('dragover'); });
    });
    ['dragleave', 'drop'].forEach((ev) => {
      el.addEventListener(ev, (e) => { e.preventDefault(); el.classList.remove('dragover'); });
    });
    el.addEventListener('drop', (e) => {
      const files = e.dataTransfer && e.dataTransfer.files;
      if (files && files.length) onFiles(files);
    });
  }

  // ---------------- Saved Prompt Vault ----------------

  async function loadSavedPrompts() {
    try {
      state.savedPrompts = await api('/api/prompts');
      renderSavedPrompts();
    } catch (_) {}
  }

  function renderSavedPrompts() {
    const list = $('savedPromptsList');
    if (!state.savedPrompts.length) {
      list.innerHTML = '<div style="font-size:11.5px;color:var(--text-3);padding:4px 2px">Пока нет сохранённых шаблонов. Введи сценарий и сохрани его здесь.</div>';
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
        if (e.target.closest('.sp-del')) return;
        if (!item) return;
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
    const finalTitle = title || prompt.slice(0, 36);
    try {
      const created = await api('/api/prompts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: finalTitle, prompt, kind: 'video' }),
      });
      state.savedPrompts.unshift(created);
      $('savePromptTitle').value = '';
      renderSavedPrompts();
      toast('Шаблон сохранён в облако');
    } catch (err) { toast(err.message); }
  }

  // ---------------- AI Director (Gemini) ----------------

  async function runDirector(kind, mode) {
    const isImg = kind === 'image';
    const ta = isImg ? $('nanoPrompt') : $('videoPrompt');
    const tipEl = isImg ? $('imageDirectorTip') : $('videoDirectorTip');
    const undoBtn = isImg ? $('undoImagePrompt') : $('undoVideoPrompt');
    const ideasEl = isImg ? null : $('videoIdeasList');
    const photos = isImg ? state.nanoPhotos : state.videoPhotos;
    const style = isImg ? state.nanoStyle : state.videoStyle;

    const idea = ta.value.trim();
    if (!idea && !photos.length) {
      toast('Напиши идею или прикрепи фото-референс');
      return;
    }

    const fd = new FormData();
    fd.append('idea', idea);
    fd.append('mode', mode);
    fd.append('style', style);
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
        if (res.tip) {
          tipEl.textContent = res.tip;
          tipEl.classList.add('show');
        }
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
      toast('Загрузи исходное видео или нажми «В V2V» в галерее');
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
    if (!prompt) {
      toast('Напиши промпт для Nano Banana');
      return;
    }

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

  // ---------------- Direct Video Montage & Color Grading Studio ----------------

  function loadEditorVideoSource({ url, label, jobId = null, file = null }) {
    stopEditorPlayback();
    if (state.edVideoFile && state.edVideoUrl) URL.revokeObjectURL(state.edVideoUrl);

    state.edJobId = jobId;
    state.edVideoFile = file;
    state.edVideoUrl = url;
    state.edSourceLabel = label || 'Видео';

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
    loadEditorVideoSource({
      url,
      label: (job.prompt || 'Видео').slice(0, 26),
      jobId: job.id,
      file: null,
    });
    $('edTitle').value = `Монтаж · ${(job.prompt || 'сцена').slice(0, 32)}`;
    state.montageSub = 'clip';
    setMode('montage', true);
    setMontageSub('clip');
    toast('Видео загружено в монтажный монитор');
  }

  function sendVideoToV2V(job) {
    if (!job || !job.video_url) return;
    if (state.sourceVideo && state.sourceVideo.file && state.sourceVideo.url) {
      URL.revokeObjectURL(state.sourceVideo.url);
    }
    state.sourceVideo = { id: job.id, url: job.video_url, name: (job.prompt || 'Видео').slice(0, 34) };
    renderSourceVideo();

    const cfg = curEngineCfg();
    const targetMode = (cfg.modes || []).some((m) => m.id === 'v2v_edit') ? 'v2v_edit' : 'r2v';
    state.genMode = targetMode;
    setMode('video', true);
    renderGenModes();
    applyGenModeUI();
    toast('Видео прикреплено как исходник для V2V / Edit');
  }

  function applyEditorColorFilter() {
    const vid = $('edPreviewVideo');
    const vigEl = $('edVignetteOverlay');
    const base = LUT_PREVIEW[state.edLut] || LUT_PREVIEW.none;

    const b = Math.max(0.55, Math.min(1.5, 1 + base.b + state.edBright));
    const c = Math.max(0.5, Math.min(1.85, base.c * state.edCont));
    const s = base.s === 0 ? 0 : Math.max(0, Math.min(2.4, base.s * state.edSat));
    const warmTotal = Math.max(-100, Math.min(100, base.warm + state.edWarm));
    const sepia = Math.max(0, Math.min(0.6, base.sepia + (warmTotal > 0 ? warmTotal * 0.004 : 0)));
    const hue = base.hue + (warmTotal < 0 ? Math.abs(warmTotal) * 0.28 : -warmTotal * 0.08);
    const vigTotal = Math.max(0, Math.min(100, base.vig + state.edVig));

    vid.style.filter = `brightness(${b.toFixed(2)}) contrast(${c.toFixed(2)}) saturate(${s.toFixed(2)}) sepia(${sepia.toFixed(2)}) hue-rotate(${hue.toFixed(1)}deg)`;
    vigEl.style.opacity = (vigTotal / 100 * 0.92).toFixed(2);
  }

  function updateEditorTrimUI() {
    const dur = Math.max(0.1, state.edDuration || 10);
    const st = Math.max(0, Math.min(state.edTrimStart, dur - 0.2));
    const en = Math.max(st + 0.2, Math.min(state.edTrimEnd || dur, dur));
    state.edTrimStart = Math.round(st * 10) / 10;
    state.edTrimEnd = Math.round(en * 10) / 10;

    $('edTrimStart').value = state.edTrimStart;
    $('edTrimEnd').value = state.edTrimEnd;
    $('edInVal').textContent = `${state.edTrimStart.toFixed(1)}с`;
    $('edOutVal').textContent = `${state.edTrimEnd.toFixed(1)}с`;

    const clipDur = Math.max(0.1, (state.edTrimEnd - state.edTrimStart) / state.edSpeed);
    $('edCutSummary').textContent = `Отрезок: ${clipDur.toFixed(1)}с`;

    const leftPct = (state.edTrimStart / dur) * 100;
    const rightPct = (state.edTrimEnd / dur) * 100;
    const fill = $('edTrimFill');
    fill.style.left = `${leftPct.toFixed(2)}%`;
    fill.style.width = `${Math.max(1, rightPct - leftPct).toFixed(2)}%`;

    updateEditorPlayhead();
  }

  function updateEditorPlayhead() {
    const vid = $('edPreviewVideo');
    const dur = Math.max(0.1, state.edDuration || vid.duration || 10);
    const cur = vid.currentTime || 0;
    const pct = Math.max(0, Math.min(100, (cur / dur) * 100));
    $('edPlayhead').style.left = `${pct.toFixed(2)}%`;
    $('edTimecode').textContent = `${fmtTC(cur)} / ${fmtTC(state.edDuration || 0)}`;
  }

  function stopEditorPlayback() {
    state.edPlaying = false;
    const vid = $('edPreviewVideo');
    if (vid) vid.pause();
    if (state.edAudioEl) state.edAudioEl.pause();
    const btn = $('edPlayBtn');
    if (btn) btn.textContent = 'Воспроизвести';
  }

  function toggleEditorPlayback() {
    const vid = $('edPreviewVideo');
    if (!state.edVideoUrl) {
      toast('Сначала загрузи видео в монтажный монитор');
      return;
    }
    if (state.edPlaying) {
      stopEditorPlayback();
      return;
    }
    if (vid.currentTime < state.edTrimStart || vid.currentTime >= state.edTrimEnd - 0.05) {
      vid.currentTime = state.edTrimStart;
    }
    vid.playbackRate = state.edSpeed;
    vid.volume = Math.min(1, state.edVidVol);
    vid.muted = state.edVidVol <= 0.01;
    state.edPlaying = true;
    $('edPlayBtn').textContent = 'Пауза';
    vid.play().catch(() => {});

    if (state.edAudioEl && state.edAudVol > 0.01) {
      const elapsed = Math.max(0, (vid.currentTime - state.edTrimStart) / state.edSpeed);
      state.edAudioEl.currentTime = Math.min(Math.max(0, state.edAudioDuration - 0.1), state.edAudioOffset + elapsed);
      state.edAudioEl.volume = Math.min(1, state.edAudVol);
      state.edAudioEl.play().catch(() => {});
    }
  }

  async function setEditorAudioFile(file) {
    if (!file) return;
    if (state.edAudioEl) state.edAudioEl.pause();
    if (state.edAudioUrl) URL.revokeObjectURL(state.edAudioUrl);

    state.edAudioFile = file;
    state.edAudioUrl = URL.createObjectURL(file);
    state.edAudioEl = new Audio(state.edAudioUrl);
    state.edAudioOffset = 0;

    $('edAudioName').textContent = file.name;
    $('edClearAudioBtn').style.display = '';
    $('edWaveBox').style.display = '';
    $('edAudioOffset').value = '0';
    $('edAudioOffVal').innerHTML = '0.0<small>с</small>';

    const { duration, peaks } = await decodeWaveformPeaks(file, 84);
    state.edAudioDuration = duration || 60;
    $('edAudioOffset').max = Math.max(5, Math.floor(state.edAudioDuration));
    drawWaveform($('edWaveCanvas'), peaks, 0, '#f43f5e');
  }

  function clearEditorAudio() {
    if (state.edAudioEl) state.edAudioEl.pause();
    if (state.edAudioUrl) URL.revokeObjectURL(state.edAudioUrl);
    state.edAudioFile = null;
    state.edAudioUrl = '';
    state.edAudioEl = null;
    state.edAudioDuration = 0;
    state.edAudioOffset = 0;
    $('edAudioInput').value = '';
    $('edAudioName').textContent = 'Добавить музыку / SFX на дорожку A2';
    $('edClearAudioBtn').style.display = 'none';
    $('edWaveBox').style.display = 'none';
  }

  function resetEditorColor() {
    state.edLut = 'none';
    state.edBright = 0;
    state.edCont = 1;
    state.edSat = 1;
    state.edWarm = 0;
    state.edVig = 0;
    qsa('#edLutGrid .lut-btn').forEach((b) => b.classList.toggle('active', b.dataset.lut === 'none'));
    $('cBright').value = '0'; $('cBrightVal').textContent = '0';
    $('cCont').value = '1';   $('cContVal').textContent = '1.0';
    $('cSat').value = '1';    $('cSatVal').textContent = '1.0';
    $('cWarm').value = '0';   $('cWarmVal').textContent = '0';
    $('cVig').value = '0';    $('cVigVal').innerHTML = '0<small>%</small>';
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
    st.innerHTML = `<div class="inline-gen-head"><span class="spinner"></span><span>Рендерим монтаж, цвет и аудио в FFmpeg…</span></div>`;

    const fd = new FormData();
    if (state.edVideoFile) fd.append('video', state.edVideoFile);
    else if (state.edJobId) fd.append('job_id', state.edJobId);
    fd.append('title', $('edTitle').value.trim() || 'Мастер-монтаж');
    fd.append('trim_start', String(state.edTrimStart));
    fd.append('trim_end', String(state.edTrimEnd || state.edDuration || 0));
    fd.append('speed', String(state.edSpeed));
    fd.append('ratio', $('edRatio').value || 'keep');
    fd.append('lut', state.edLut);
    fd.append('brightness', String(state.edBright));
    fd.append('contrast', String(state.edCont));
    fd.append('saturation', String(state.edSat));
    fd.append('warmth', String(state.edWarm));
    fd.append('vignette', String(state.edVig));
    fd.append('video_volume', String(state.edVidVol));
    fd.append('audio_offset', String(state.edAudioOffset));
    fd.append('audio_volume', String(state.edAudVol));
    fd.append('audio_fade', $('edAudioFade').checked ? '1' : '0');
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
    if (state.stitchIds.length < 2) {
      toast('Выбери минимум 2 готовых видео из галереи');
      return;
    }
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

  // ---------------- Vault, Inline Status & Active Queue ----------------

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

    // Video inline status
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
          state.stageKey = `video:${activeV.id}`;
          state.stageVersion = 'orig';
          renderCinemaStage();
          if (window.innerWidth <= 960) openLightbox(`video:${activeV.id}`);
        });
        $('inlEditVid').addEventListener('click', () => openInEditor(activeV));
      } else if (activeV.status === 'failed') {
        vBox.className = 'inline-gen show failed';
        vBox.innerHTML = `
          <div class="inline-gen-head">${ICO.alert}<span>Ошибка рендера (${esc(engName)})</span></div>
          <div class="inline-gen-sub"><span>${esc((activeV.error || 'Сбой генерации').slice(0, 140))}</span></div>`;
      } else {
        const pct = Math.min(94, 12 + Math.round((elapsed / Math.max(45, activeV.duration * 14)) * 80));
        vBox.className = 'inline-gen show';
        vBox.innerHTML = `
          <div class="inline-gen-head"><span class="spinner"></span><span>${esc(engName)} · ${activeV.status === 'queued' ? 'в очереди' : 'рендерится'}</span><span class="inline-gen-clock">${fmtClock(elapsed)}</span></div>
          <div class="live-bar"><div style="width:${pct}%"></div></div>
          <div class="inline-gen-sub"><span>${activeV.duration}с · ${esc(activeV.resolution)} · ${esc(MODE_LABELS[activeV.gen_mode] || '')}</span></div>`;
      }
    } else {
      vBox.className = 'inline-gen';
      vBox.innerHTML = '';
    }

    // Nano Banana inline status
    const nBox = $('nanoInlineStatus');
    const activeI = state.images.find((im) => im.status === 'queued' || im.status === 'running')
      || (state.lastImageJobId && state.images.find((im) => im.id === state.lastImageJobId));
    if (activeI && (activeI.status === 'queued' || activeI.status === 'running' || activeI.id === state.lastImageJobId)) {
      const elapsed = Math.max(0, now - (activeI.created_at || now));
      if (activeI.status === 'done') {
        nBox.className = 'inline-gen show done';
        nBox.innerHTML = `
          <div class="inline-gen-head">${ICO.check}<span>Nano Banana — кадр готов</span></div>
          <div class="inline-gen-sub">
            <button type="button" class="btn-xs accent" id="inlImgToVid">Оживить в видео</button>
            <button type="button" class="btn-xs" id="inlImgOpen">Открыть</button>
          </div>`;
        $('inlImgToVid').addEventListener('click', () => sendImageToVideo(activeI));
        $('inlImgOpen').addEventListener('click', () => openLightbox(`image:${activeI.id}`));
      } else if (activeI.status === 'failed') {
        nBox.className = 'inline-gen show failed';
        nBox.innerHTML = `<div class="inline-gen-head">${ICO.alert}<span>${esc((activeI.error || 'Ошибка').slice(0, 140))}</span></div>`;
      } else {
        const pct = Math.min(92, 16 + Math.round((elapsed / 25) * 76));
        nBox.className = 'inline-gen show';
        nBox.innerHTML = `
          <div class="inline-gen-head"><span class="spinner"></span><span>Nano Banana · ${activeI.status === 'queued' ? 'в очереди' : 'рисует'}</span><span class="inline-gen-clock">${fmtClock(elapsed)}</span></div>
          <div class="live-bar"><div style="width:${pct}%"></div></div>`;
      }
    } else {
      nBox.className = 'inline-gen';
      nBox.innerHTML = '';
    }
  }

  function renderActiveQueue() {
    const now = Math.floor(Date.now() / 1000);
    const active = [];
    state.tasks.forEach((t) => {
      if (t.status === 'queued' || t.status === 'running') {
        active.push({ label: `${ENGINE_LABELS[t.engine] || 'Видео'} · ${t.duration}с ${t.resolution}`, prompt: t.prompt, created: t.created_at, est: Math.max(45, t.duration * 14) });
      }
      (t.upscales || []).forEach((u) => {
        if (u.status === 'queued' || u.status === 'running') {
          active.push({ label: `SeedVR2 Апскейл ${u.target.toUpperCase()}`, prompt: t.prompt, created: u.created_at, est: 90 });
        }
      });
    });
    state.images.forEach((im) => {
      if (im.status === 'queued' || im.status === 'running') {
        active.push({ label: `Nano Banana ${im.tier === 'pro' ? 'Pro' : 'Flash'}`, prompt: im.prompt, created: im.created_at, est: 24 });
      }
    });

    $('dockBadge').textContent = active.length ? String(active.length) : '';
    const q = $('activeQueue');
    q.innerHTML = active.map((a) => {
      const el = Math.max(0, now - (a.created || now));
      const pct = Math.min(95, 12 + Math.round((el / a.est) * 82));
      return `
        <div class="job-live-card">
          <div class="job-live-top">
            <span class="spinner"></span>
            <span>${esc(a.label)}</span>
            <span class="job-live-clock">${fmtClock(el)}</span>
          </div>
          <div class="job-live-prompt">${esc(a.prompt || 'Без описания')}</div>
          <div class="live-bar"><div style="width:${pct}%"></div></div>
        </div>
      `;
    }).join('');
  }

  // ---------------- Cinema Stage (Desktop Theater + 4K Compare) ----------------

  function renderCinemaStage() {
    const stage = $('cinemaStage');
    if (state.mode === 'montage' && state.montageSub === 'clip') {
      stage.classList.remove('show');
      return;
    }

    const doneItems = allItems().filter((x) => x.status === 'done');
    if (!doneItems.length) {
      stage.classList.remove('show');
      return;
    }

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
    const promptEl = $('stagePrompt');
    const actions = $('stageActions');

    promptEl.textContent = item.prompt || 'Без сценария';

    if (item.kind === 'video') {
      const doneUps = (item.upscales || []).filter((u) => u.status === 'done' && u.video_url);
      const bestUp = doneUps[0] || null;
      const engCls = item.engine || 'happywan';
      const modeLbl = MODE_LABELS[item.gen_mode] || '';
      badges.innerHTML = `
        <span class="mbadge ${esc(engCls)}">${esc(ENGINE_LABELS[engCls] || engCls)}</span>
        ${modeLbl ? `<span class="mbadge">${esc(modeLbl)}</span>` : ''}
        <span class="mbadge">${item.duration}с · ${esc(item.resolution)}</span>
        ${item.ratio && item.ratio !== 'adaptive' ? `<span class="mbadge">${esc(item.ratio)}</span>` : ''}
        ${bestUp ? `<span class="mbadge up4k">${esc(bestUp.target.toUpperCase())}</span>` : ''}
      `;

      // Version switcher (Original | 4K | Compare)
      let activeUrl = item.video_url;
      let activeDl = item.download_url;
      if (bestUp && state.stageVersion !== 'orig' && state.stageVersion !== 'compare') {
        const picked = doneUps.find((u) => u.id === state.stageVersion);
        if (picked) { activeUrl = picked.video_url; activeDl = picked.download_url; }
        else state.stageVersion = 'orig';
      }

      if (doneUps.length) {
        vers.innerHTML = `
          <button type="button" class="btn-xs${state.stageVersion === 'orig' ? ' accent' : ''}" data-sver="orig">Оригинал</button>
          ${doneUps.map((u) => `<button type="button" class="btn-xs${state.stageVersion === u.id ? ' gold' : ''}" data-sver="${esc(u.id)}">${esc(u.target.toUpperCase())}</button>`).join('')}
          <button type="button" class="btn-xs${state.stageVersion === 'compare' ? ' gold' : ''}" data-sver="compare">Сравнить До/После</button>
        `;
        vers.querySelectorAll('[data-sver]').forEach((b) => {
          b.addEventListener('click', () => { state.stageVersion = b.dataset.sver; renderCinemaStage(); });
        });
      } else {
        vers.innerHTML = '';
      }

      if (state.stageVersion === 'compare' && bestUp) {
        screen.innerHTML = buildCompareHTML(item.video_url, bestUp.video_url, bestUp.target.toUpperCase());
        wireCompareSlider(screen);
      } else {
        screen.innerHTML = `<video src="${esc(activeUrl)}" controls playsinline preload="metadata"></video>`;
      }

      actions.innerHTML = `
        <button type="button" class="btn-xs accent" id="stEditBtn">${ICO.sliders} Монтаж и цвет</button>
        <button type="button" class="btn-xs" id="stV2vBtn">${ICO.repeat} В V2V / Редакт</button>
        <button type="button" class="btn-xs" id="stFrameBtn">${ICO.frame} Последний кадр</button>
        ${state.me && state.me.upscale_enabled ? `<button type="button" class="btn-xs gold" id="stUpBtn">${ICO.up} Апскейл 4K</button>` : ''}
        <a class="btn-xs" href="${esc(activeDl)}" download>${ICO.download} Скачать</a>
        <button type="button" class="btn-xs" id="stCopyBtn">${ICO.copy} Промпт</button>
      `;
      $('stEditBtn').addEventListener('click', () => openInEditor(item));
      $('stV2vBtn').addEventListener('click', () => sendVideoToV2V(item));
      $('stFrameBtn').addEventListener('click', () => extractLastFrame(item.id, $('stFrameBtn')));
      const upBtn = $('stUpBtn');
      if (upBtn) upBtn.addEventListener('click', () => triggerUpscale(item.id, '2160p', upBtn));
      $('stCopyBtn').addEventListener('click', () => copyText(item.prompt || ''));
    } else {
      badges.innerHTML = `
        <span class="mbadge banana">Nano Banana ${item.tier === 'pro' ? 'Pro' : 'Flash'}</span>
        <span class="mbadge">${esc(item.resolution || '1K')}</span>
        ${item.aspect_ratio && item.aspect_ratio !== 'auto' ? `<span class="mbadge">${esc(item.aspect_ratio)}</span>` : ''}
      `;
      vers.innerHTML = '';
      screen.innerHTML = `<img src="${esc(item.image_url)}" alt="" style="cursor:zoom-in">`;
      screen.querySelector('img').addEventListener('click', () => openLightbox(item._key));

      actions.innerHTML = `
        <button type="button" class="btn-xs accent" id="stImgVidBtn">${ICO.film} Оживить в видео</button>
        <button type="button" class="btn-xs" id="stImgEditBtn">${ICO.sparkles} Редактировать</button>
        <a class="btn-xs" href="${esc(item.download_url)}" download>${ICO.download} Скачать</a>
        <button type="button" class="btn-xs" id="stCopyBtn">${ICO.copy} Промпт</button>
      `;
      $('stImgVidBtn').addEventListener('click', () => sendImageToVideo(item));
      $('stImgEditBtn').addEventListener('click', () => sendImageToNano(item));
      $('stCopyBtn').addEventListener('click', () => copyText(item.prompt || ''));
    }
  }

  function buildCompareHTML(origUrl, upUrl, label) {
    return `
      <div class="compare-wrap">
        <video class="cmp-base" src="${esc(origUrl)}" muted loop autoplay playsinline></video>
        <div class="compare-top">
          <video class="cmp-top" src="${esc(upUrl)}" muted loop autoplay playsinline></video>
        </div>
        <div class="compare-handle"><div class="compare-knob">↔</div></div>
        <span class="compare-tag left">${esc(label)}</span>
        <span class="compare-tag right">Оригинал</span>
        <input type="range" class="compare-range" min="0" max="100" value="50">
      </div>
    `;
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
    if (v1 && v2) {
      v1.addEventListener('timeupdate', () => {
        if (Math.abs(v1.currentTime - v2.currentTime) > 0.25) v2.currentTime = v1.currentTime;
      });
    }
  }

  // ---------------- Gallery Grid ----------------

  function renderCounts() {
    const items = allItems();
    const videos = items.filter((x) => x.kind === 'video');
    const images = items.filter((x) => x.kind === 'image');
    const ups = videos.filter((x) => (x.upscales || []).some((u) => u.status === 'done'));
    const favs = items.filter((x) => x.favorite);

    $('cntAll').textContent = items.length;
    $('cntVideo').textContent = videos.length;
    $('cntImage').textContent = images.length;
    $('cntUp').textContent = ups.length;
    $('cntFav').textContent = favs.length;
  }

  function renderGallery() {
    renderCounts();
    const grid = $('galleryGrid');
    const q = state.search.trim().toLowerCase();
    const stitchMode = state.mode === 'montage' && state.montageSub === 'stitch';

    let items = allItems();
    if (stitchMode) {
      items = items.filter((x) => x.kind === 'video' && x.status === 'done');
    } else if (state.filter === 'video') {
      items = items.filter((x) => x.kind === 'video');
    } else if (state.filter === 'image') {
      items = items.filter((x) => x.kind === 'image');
    } else if (state.filter === 'upscaled') {
      items = items.filter((x) => x.kind === 'video' && (x.upscales || []).some((u) => u.status === 'done'));
    } else if (state.filter === 'fav') {
      items = items.filter((x) => x.favorite);
    }

    if (q) {
      items = items.filter((x) => (x.prompt || '').toLowerCase().includes(q) || (x.engine || '').toLowerCase().includes(q));
    }

    if (!items.length) {
      grid.innerHTML = `
        <div class="empty-vault">
          <h3>${stitchMode ? 'Нет готовых видео для склейки' : 'Медиатека пуста'}</h3>
          <p>${stitchMode ? 'Сначала сгенерируй 2 или больше видео — они появятся здесь.' : 'Создай видео, кадр Nano Banana или экспортируй монтаж — всё появится здесь.'}</p>
        </div>`;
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
        stageHTML = isVid
          ? `<video src="${esc(item.video_url)}" muted playsinline preload="metadata"></video>`
          : `<img src="${esc(item.image_url)}" loading="lazy" alt="">`;
      } else if (item.status === 'failed') {
        stageHTML = `
          <div class="stage-placeholder error">
            ${ICO.alert}
            <strong style="font-size:12px">Ошибка генерации</strong>
            <span style="font-size:11px;opacity:0.88">${esc((item.error || 'Сбой задачи').slice(0, 110))}</span>
          </div>`;
      } else {
        stageHTML = `
          <div class="stage-placeholder">
            <span class="spinner" style="width:20px;height:20px"></span>
            <strong style="font-size:12px">${item.status === 'queued' ? 'В очереди' : 'Рендерится…'}</strong>
          </div>`;
      }

      const modeTag = isVid && item.gen_mode && MODE_LABELS[item.gen_mode] ? `<span class="mbadge">${esc(MODE_LABELS[item.gen_mode])}</span>` : '';
      const metaParts = [fmtDate(item.created_at)];
      if (isVid && item.ratio && item.ratio !== 'adaptive') metaParts.push(item.ratio);
      if (item.price_usd > 0 && item.status !== 'failed') metaParts.push(`$${Number(item.price_usd).toFixed(2)}`);

      let actionsHTML = '';
      if (stitchMode) {
        actionsHTML = `<button type="button" class="btn-xs ${pickIdx >= 0 ? 'accent' : ''}" data-act="stitch">${pickIdx >= 0 ? `Сцена #${pickIdx + 1} (убрать)` : 'Добавить в склейку'}</button>`;
      } else if (item.status === 'done' && isVid) {
        actionsHTML = `
          <button type="button" class="btn-xs accent" data-act="edit">${ICO.sliders} Монтаж</button>
          <button type="button" class="btn-xs" data-act="v2v">${ICO.repeat} V2V</button>
          <button type="button" class="btn-xs" data-act="frame">${ICO.frame} Кадр</button>
          ${state.me && state.me.upscale_enabled ? `<button type="button" class="btn-xs gold" data-act="up1080">${ICO.up} 4K</button>` : ''}
          <a class="btn-xs" href="${esc(bestUp ? bestUp.download_url : item.download_url)}" download title="Скачать">${ICO.download}</a>
          <button type="button" class="btn-xs danger" data-act="del" title="Удалить">${ICO.trash}</button>
        `;
      } else if (item.status === 'done' && !isVid) {
        actionsHTML = `
          <button type="button" class="btn-xs accent" data-act="to-vid">${ICO.film} В видео</button>
          <button type="button" class="btn-xs" data-act="to-nano">${ICO.sparkles} Редакт</button>
          <a class="btn-xs" href="${esc(item.download_url)}" download title="Скачать">${ICO.download}</a>
          <button type="button" class="btn-xs danger" data-act="del" title="Удалить">${ICO.trash}</button>
        `;
      } else if (item.status === 'failed') {
        actionsHTML = `
          <button type="button" class="btn-xs accent" data-act="retry">${ICO.repeat} Исправить и повторить</button>
          <button type="button" class="btn-xs danger" data-act="del" title="Удалить">${ICO.trash}</button>
        `;
      } else {
        actionsHTML = `<button type="button" class="btn-xs danger" data-act="del" title="Удалить">${ICO.trash} Отменить</button>`;
      }

      const upsRows = isVid && (item.upscales || []).length ? `
        <div class="upscale-strip">
          ${item.upscales.slice(0, 2).map((u) => `
            <div class="up-row">
              <strong>${esc(u.target.toUpperCase())}</strong>
              <span>${u.status === 'done' ? 'Готово' : (u.status === 'failed' ? 'Ошибка' : 'Апскейл…')}</span>
              ${u.status === 'done' && u.download_url ? `<a class="btn-xs gold" href="${esc(u.download_url)}" download style="padding:2px 6px">${ICO.download}</a>` : ''}
            </div>`).join('')}
        </div>` : '';

      return `
        <article class="media-card${isStage ? ' selected-stage' : ''}${pickIdx >= 0 ? ' stitch-picked' : ''}" data-key="${esc(item._key)}">
          <div class="media-stage">
            ${stageHTML}
            <div class="stage-badges">
              <div class="badge-group">
                <span class="mbadge ${esc(engCls)}">${esc(engName)}</span>
                ${isVid ? `<span class="mbadge">${item.duration}с · ${esc(item.resolution)}</span>` : `<span class="mbadge">${esc(item.resolution || '1K')}</span>`}
                ${modeTag}
                ${bestUp ? `<span class="mbadge up4k">${esc(bestUp.target.toUpperCase())}</span>` : ''}
              </div>
              <button type="button" class="fav-float${item.favorite ? ' active' : ''}" data-act="fav" title="В избранное">${ICO.star}</button>
            </div>
            ${pickIdx >= 0 ? `<div class="stitch-order-badge">#${pickIdx + 1}</div>` : ''}
          </div>
          <div class="card-body">
            <div class="card-prompt">${esc(item.prompt || 'Без описания')}</div>
            <div class="card-meta">${metaParts.map((m) => `<span>${esc(m)}</span>`).join(' · ')}</div>
            ${upsRows}
            <div class="card-actions">${actionsHTML}</div>
          </div>
        </article>
      `;
    }).join('');

    // Wire events on rendered cards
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
        if (stitchMode && item.kind === 'video') {
          toggleStitchPick(item.id);
          return;
        }
        if (item.status !== 'done') return;
        if (window.innerWidth > 960 && state.mode !== 'montage') {
          state.stageKey = key;
          state.stageVersion = 'orig';
          renderCinemaStage();
          grid.querySelectorAll('.media-card').forEach((c) => c.classList.toggle('selected-stage', c.dataset.key === key));
        } else {
          openLightbox(key);
        }
      });

      card.querySelectorAll('[data-act]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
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
        });
      });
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

  // ---------------- Item Actions ----------------

  function sendImageToVideo(img) {
    if (!img || !img.image_url) return;
    if (!state.videoPhotos.some((p) => p.id === img.id)) {
      state.videoPhotos.push({ id: img.id, url: img.image_url, name: (img.prompt || 'Кадр').slice(0, 24) });
    }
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
    if (!state.nanoPhotos.some((p) => p.id === img.id)) {
      state.nanoPhotos.push({ id: img.id, url: img.image_url, name: (img.prompt || 'Кадр').slice(0, 24) });
    }
    setMode('image', true);
    renderNanoThumbs();
    toast('Кадр добавлен как референс в Nano Banana');
  }

  function retryFailedItem(item) {
    if (item.kind === 'video') {
      const eng = state.engines[item.engine] ? item.engine : 'happywan';
      selectEngine(eng);
      if (item.gen_mode && (curEngineCfg().modes || []).some((m) => m.id === item.gen_mode)) {
        state.genMode = item.gen_mode;
        renderGenModes();
        applyGenModeUI();
      }
      $('videoPrompt').value = item.prompt || '';
      $('videoPromptCount').textContent = (item.prompt || '').length;
      if (item.duration) {
        $('duration').value = item.duration;
        $('durVal').textContent = item.duration;
      }
      if (item.resolution) {
        state.videoRes = item.resolution;
        qsa('#resPills .seg-pill').forEach((p) => p.classList.toggle('active', p.dataset.res === state.videoRes));
      }
      if (item.ratio) {
        state.videoRatio = item.ratio;
        qsa('#videoRatioPills .ratio-btn').forEach((b) => b.classList.toggle('active', b.dataset.vratio === state.videoRatio));
      }
      if (Array.isArray(item.camera_cues)) {
        state.cameraCues = item.camera_cues.slice(0, 4);
        renderCameraCues();
      }
      updateVideoPrice();
      setMode('video', true);
      $('videoPrompt').focus();
      toast('Параметры восстановлены — исправь сценарий и запусти снова');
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
      item.favorite = res.favorite;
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
      toast('Последний кадр извлечён и загружен в видеостудию');
    } catch (err) {
      toast(err.message);
    } finally {
      if (btn) btn.disabled = false;
    }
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
    } catch (err) {
      toast(err.message);
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function copyText(text) {
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => toast('Скопировано в буфер')).catch(() => fallbackCopy(text));
    } else {
      fallbackCopy(text);
    }
  }

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); toast('Скопировано в буфер'); } catch (_) {}
    document.body.removeChild(ta);
  }

  // ---------------- Lightbox ----------------

  function openLightbox(key) {
    const item = findItem(key);
    if (!item || item.status !== 'done') return;
    state.lbKey = key;
    state.lbVersion = 'orig';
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
    const next = done[(idx + dir + done.length) % done.length];
    state.lbKey = next._key;
    state.lbVersion = 'orig';
    renderLightbox();
  }

  function renderLightbox() {
    const item = findItem(state.lbKey);
    if (!item) return;
    const stage = $('lbStage');
    const badges = $('lbBadges');
    const meta = $('lbMeta');
    const vers = $('lbVersions');
    const promptEl = $('lbPrompt');
    const actions = $('lbActions');

    promptEl.textContent = item.prompt || 'Без описания';
    meta.textContent = `${fmtDate(item.created_at)}${item.price_usd > 0 ? ` · $${Number(item.price_usd).toFixed(2)}` : ''}`;

    if (item.kind === 'video') {
      const doneUps = (item.upscales || []).filter((u) => u.status === 'done' && u.video_url);
      const bestUp = doneUps[0] || null;
      badges.innerHTML = `
        <span class="mbadge ${esc(item.engine || 'happywan')}">${esc(ENGINE_LABELS[item.engine] || 'Видео')}</span>
        <span class="mbadge">${item.duration}с · ${esc(item.resolution)}</span>
      `;
      let url = item.video_url;
      let dl = item.download_url;
      if (state.lbVersion !== 'orig' && state.lbVersion !== 'compare') {
        const u = doneUps.find((x) => x.id === state.lbVersion);
        if (u) { url = u.video_url; dl = u.download_url; }
      }

      vers.innerHTML = doneUps.length ? `
        <button type="button" class="btn-xs${state.lbVersion === 'orig' ? ' accent' : ''}" data-lv="orig">Оригинал</button>
        ${doneUps.map((u) => `<button type="button" class="btn-xs${state.lbVersion === u.id ? ' gold' : ''}" data-lv="${esc(u.id)}">${esc(u.target.toUpperCase())}</button>`).join('')}
        <button type="button" class="btn-xs${state.lbVersion === 'compare' ? ' gold' : ''}" data-lv="compare">До / После</button>
      ` : '';
      vers.querySelectorAll('[data-lv]').forEach((b) => b.addEventListener('click', () => { state.lbVersion = b.dataset.lv; renderLightbox(); }));

      if (state.lbVersion === 'compare' && bestUp) {
        stage.innerHTML = buildCompareHTML(item.video_url, bestUp.video_url, bestUp.target.toUpperCase());
        wireCompareSlider(stage);
      } else {
        stage.innerHTML = `<video src="${esc(url)}" controls autoplay playsinline></video>`;
      }

      actions.innerHTML = `
        <button type="button" class="btn-primary tinted" id="lbEditBtn" style="margin-top:0">${ICO.sliders} Открыть в монтаже</button>
        <a class="btn-xs" href="${esc(dl)}" download style="justify-content:center;padding:8px">${ICO.download} Скачать MP4</a>
        <div style="display:flex;gap:6px">
          <button type="button" class="btn-xs" id="lbV2vBtn" style="flex:1;justify-content:center">${ICO.repeat} В V2V</button>
          <button type="button" class="btn-xs" id="lbCopyBtn" style="flex:1;justify-content:center">${ICO.copy} Промпт</button>
        </div>
      `;
      $('lbEditBtn').addEventListener('click', () => { closeLightbox(); openInEditor(item); });
      $('lbV2vBtn').addEventListener('click', () => { closeLightbox(); sendVideoToV2V(item); });
      $('lbCopyBtn').addEventListener('click', () => copyText(item.prompt || ''));
    } else {
      badges.innerHTML = `<span class="mbadge banana">Nano Banana ${item.tier === 'pro' ? 'Pro' : 'Flash'}</span><span class="mbadge">${esc(item.resolution || '1K')}</span>`;
      vers.innerHTML = '';
      stage.innerHTML = `<img src="${esc(item.image_url)}" alt="">`;
      actions.innerHTML = `
        <button type="button" class="btn-primary tinted" id="lbToVidBtn" style="margin-top:0">${ICO.film} Оживить в видео</button>
        <a class="btn-xs" href="${esc(item.download_url)}" download style="justify-content:center;padding:8px">${ICO.download} Скачать файл</a>
        <button type="button" class="btn-xs" id="lbCopyBtn" style="justify-content:center;padding:8px">${ICO.copy} Скопировать промпт</button>
      `;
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
      if (info && info.bot_username) {
        $('loginBotLink').innerHTML = `<a href="https://t.me/${esc(info.bot_username)}" target="_blank" rel="noopener" style="color:var(--accent-2)">@${esc(info.bot_username)}</a>`;
      }
    } catch (_) {}
  }

  async function submitLoginCode() {
    const code = $('loginCodeInput').value.replace(/\D/g, '');
    $('loginErr').textContent = '';
    if (code.length !== 6) {
      $('loginErr').textContent = 'Введи 6 цифр кода из команды /web';
      return;
    }
    $('loginSubmitBtn').disabled = true;
    try {
      await fetch('/api/auth/code', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      }).then(async (r) => {
        if (!r.ok) {
          const d = await r.json().catch(() => ({}));
          throw new Error(d.detail || 'Неверный код');
        }
      });
      $('loginGate').classList.remove('show');
      await bootstrap();
    } catch (err) {
      $('loginErr').textContent = err.message;
    } finally {
      $('loginSubmitBtn').disabled = false;
    }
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

    if (me.engines) {
      Object.keys(me.engines).forEach((k) => {
        state.engines[k] = me.engines[k];
      });
    }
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
      if (!state.authed) return;
      if (!hasPendingWork()) {
        clearInterval(state.pollTimer);
        state.pollTimer = null;
        return;
      }
      await refreshAll();
    }, 5500);
    state.clockTimer = setInterval(() => {
      if (!hasPendingWork()) {
        clearInterval(state.clockTimer);
        state.clockTimer = null;
        return;
      }
      renderInlineStatus();
      renderActiveQueue();
    }, 1000);
  }

  async function refreshAll() {
    try {
      const [me, tasks, images] = await Promise.all([
        api('/api/me'),
        api('/api/tasks'),
        api('/api/images'),
      ]);
      state.tasks = Array.isArray(tasks) ? tasks : [];
      state.images = Array.isArray(images) ? images : [];
      applyMe(me);
      renderAll();
      if (hasPendingWork() && !state.pollTimer) startPolling();
    } catch (_) {}
  }

  // ---------------- Event Wiring & Keyboard Shortcuts ----------------

  function wireEvents() {
    // Top mode switch + mobile dock
    qsa('.top-mode-btn').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.setMode, true)));
    $('dockVideo').addEventListener('click', () => setMode('video', true));
    $('dockImage').addEventListener('click', () => setMode('image', true));
    $('dockMontage').addEventListener('click', () => setMode('montage', true));
    $('dockGallery').addEventListener('click', () => setMobileView('gallery'));

    // Refresh & Logout
    $('refreshBtn').addEventListener('click', () => { refreshAll(); toast('Галерея обновлена'); });
    $('logoutBtn').addEventListener('click', async () => {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
      showLoginGate();
    });

    // Engine selector
    qsa('#engineDeck .eng-card').forEach((card) => {
      card.addEventListener('click', () => { selectEngine(card.dataset.eng); haptic('light'); });
    });

    // Media inputs & drops
    $('videoPhotos').addEventListener('change', (e) => { addPhotoFiles('videoPhotos', e.target.files, 8); e.target.value = ''; });
    wireDropZone($('videoPhotoDrop'), (f) => addPhotoFiles('videoPhotos', f, 8));
    wireDropZone($('startFrameDrop'), (f) => addPhotoFiles('videoPhotos', f, 8));

    $('endPhotoInput').addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      if (state.endPhoto && state.endPhoto.file && state.endPhoto.url) URL.revokeObjectURL(state.endPhoto.url);
      state.endPhoto = { file: f, url: URL.createObjectURL(f), name: f.name };
      renderEndPhoto();
      e.target.value = '';
    });
    wireDropZone($('endPhotoDrop'), (files) => {
      const f = files[0];
      if (!f) return;
      state.endPhoto = { file: f, url: URL.createObjectURL(f), name: f.name };
      renderEndPhoto();
    });

    $('srcVideoInput').addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      if (state.sourceVideo && state.sourceVideo.file && state.sourceVideo.url) URL.revokeObjectURL(state.sourceVideo.url);
      state.sourceVideo = { file: f, url: URL.createObjectURL(f), name: f.name };
      renderSourceVideo();
      e.target.value = '';
    });
    wireDropZone($('srcVideoDrop'), (files) => {
      const f = files[0];
      if (!f) return;
      state.sourceVideo = { file: f, url: URL.createObjectURL(f), name: f.name };
      renderSourceVideo();
    });

    $('videoAudios').addEventListener('change', (e) => { addVideoAudioFiles(e.target.files); e.target.value = ''; });
    wireDropZone($('videoAudioDrop'), (f) => addVideoAudioFiles(f));

    $('nanoPhotos').addEventListener('change', (e) => { addPhotoFiles('nanoPhotos', e.target.files, 6); e.target.value = ''; });
    wireDropZone($('nanoPhotoDrop'), (f) => addPhotoFiles('nanoPhotos', f, 6));

    // Ctrl+V clipboard image paste into active studio
    window.addEventListener('paste', (e) => {
      const items = (e.clipboardData && e.clipboardData.items) || [];
      const imgs = [];
      for (const it of items) {
        if (it.type && it.type.startsWith('image/')) {
          const f = it.getAsFile();
          if (f) imgs.push(f);
        }
      }
      if (!imgs.length) return;
      if (state.mode === 'image') {
        addPhotoFiles('nanoPhotos', imgs, 6);
        toast('Изображение вставлено в Nano Banana');
      } else if (state.mode === 'video') {
        if (state.genMode === 't2v') {
          state.genMode = (curEngineCfg().modes || []).some((m) => m.id === 'i2v') ? 'i2v' : 'r2v';
          renderGenModes();
          applyGenModeUI();
        }
        addPhotoFiles('videoPhotos', imgs, 8);
        toast('Референс вставлен из буфера обмена');
      }
    });

    // Prompt counters & Prompt Vault
    $('videoPrompt').addEventListener('input', (e) => { $('videoPromptCount').textContent = e.target.value.length; });
    $('nanoPrompt').addEventListener('input', (e) => { $('nanoPromptCount').textContent = e.target.value.length; });
    $('togglePromptVaultBtn').addEventListener('click', () => { $('promptVaultDrawer').classList.toggle('show'); });
    $('savePromptBtn').addEventListener('click', saveCurrentPrompt);

    // AI Director style chips & actions
    qsa('.style-chips[data-style-group="video"] .chip').forEach((c) => {
      c.addEventListener('click', () => {
        state.videoStyle = c.dataset.style;
        qsa('.style-chips[data-style-group="video"] .chip').forEach((x) => x.classList.toggle('active', x === c));
      });
    });
    qsa('.style-chips[data-style-group="image"] .chip').forEach((c) => {
      c.addEventListener('click', () => {
        state.nanoStyle = c.dataset.style;
        qsa('.style-chips[data-style-group="image"] .chip').forEach((x) => x.classList.toggle('active', x === c));
      });
    });
    $('aiEnhanceVideo').addEventListener('click', () => runDirector('video', 'video_prompt'));
    $('aiIdeasVideo').addEventListener('click', () => runDirector('video', 'ideas'));
    $('undoVideoPrompt').addEventListener('click', () => {
      $('videoPrompt').value = state.videoPrevPrompt;
      $('videoPromptCount').textContent = state.videoPrevPrompt.length;
      $('undoVideoPrompt').style.display = 'none';
    });
    $('aiEnhanceImage').addEventListener('click', () => runDirector('image', 'image_prompt'));
    $('undoImagePrompt').addEventListener('click', () => {
      $('nanoPrompt').value = state.nanoPrevPrompt;
      $('nanoPromptCount').textContent = state.nanoPrevPrompt.length;
      $('undoImagePrompt').style.display = 'none';
    });

    // Live 3D Camera Motion Deck
    qsa('#cameraGrid .cam-card').forEach((card) => {
      card.addEventListener('click', () => addCameraCue(card.dataset.cam));
    });
    $('clearCamCuesBtn').addEventListener('click', () => {
      state.cameraCues = [];
      renderCameraCues();
    });

    // Video render controls
    $('duration').addEventListener('input', (e) => {
      const v = parseInt(e.target.value, 10) || 5;
      $('durVal').textContent = v;
      clampCameraCues(v);
      updateVideoPrice();
    });
    qsa('#resPills .seg-pill').forEach((p) => {
      p.addEventListener('click', () => {
        state.videoRes = p.dataset.res;
        qsa('#resPills .seg-pill').forEach((x) => x.classList.toggle('active', x === p));
        updateVideoPrice();
      });
    });
    qsa('#videoRatioPills .ratio-btn').forEach((b) => {
      b.addEventListener('click', () => {
        state.videoRatio = b.dataset.vratio;
        qsa('#videoRatioPills .ratio-btn').forEach((x) => x.classList.toggle('active', x === b));
      });
    });
    $('startVideoBtn').addEventListener('click', submitVideo);

    // Nano Banana controls
    qsa('#nanoTierPills .seg-pill').forEach((p) => {
      p.addEventListener('click', () => {
        state.nanoTier = p.dataset.tier;
        qsa('#nanoTierPills .seg-pill').forEach((x) => x.classList.toggle('active', x === p));
        updateNanoPrice();
      });
    });
    qsa('#nanoResPills .seg-pill').forEach((p) => {
      p.addEventListener('click', () => {
        state.nanoRes = p.dataset.nres;
        qsa('#nanoResPills .seg-pill').forEach((x) => x.classList.toggle('active', x === p));
        updateNanoPrice();
      });
    });
    $('startImageBtn').addEventListener('click', submitImage);

    // Montage subtabs & Direct Video Editor controls
    $('subTabClip').addEventListener('click', () => setMontageSub('clip'));
    $('subTabStitch').addEventListener('click', () => setMontageSub('stitch'));

    $('edVideoInput').addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      loadEditorVideoSource({ url: URL.createObjectURL(f), label: f.name, jobId: null, file: f });
      e.target.value = '';
    });
    wireDropZone($('edVideoDrop'), (files) => {
      const f = files[0];
      if (!f) return;
      loadEditorVideoSource({ url: URL.createObjectURL(f), label: f.name, jobId: null, file: f });
    });

    const edVid = $('edPreviewVideo');
    edVid.addEventListener('loadedmetadata', () => {
      const d = Math.max(0.5, edVid.duration || 5);
      state.edDuration = Math.round(d * 10) / 10;
      state.edTrimStart = 0;
      state.edTrimEnd = state.edDuration;
      $('edTrimStart').max = state.edDuration;
      $('edTrimEnd').max = state.edDuration;
      updateEditorTrimUI();
    });
    edVid.addEventListener('timeupdate', () => {
      if (state.edPlaying && state.edTrimEnd > 0 && edVid.currentTime >= state.edTrimEnd - 0.04) {
        edVid.currentTime = state.edTrimStart;
        if (state.edAudioEl && state.edAudVol > 0.01) {
          state.edAudioEl.currentTime = state.edAudioOffset;
        }
      }
      updateEditorPlayhead();
    });
    edVid.addEventListener('ended', () => { if (state.edPlaying) stopEditorPlayback(); });

    $('edPlayBtn').addEventListener('click', toggleEditorPlayback);
    $('edMarkInBtn').addEventListener('click', () => {
      if (!state.edDuration) return;
      state.edTrimStart = Math.min(edVid.currentTime, Math.max(0, state.edTrimEnd - 0.3));
      updateEditorTrimUI();
    });
    $('edMarkOutBtn').addEventListener('click', () => {
      if (!state.edDuration) return;
      state.edTrimEnd = Math.max(edVid.currentTime, state.edTrimStart + 0.3);
      updateEditorTrimUI();
    });

    $('edTrimStart').addEventListener('input', (e) => {
      state.edTrimStart = Math.min(parseFloat(e.target.value) || 0, Math.max(0, state.edTrimEnd - 0.3));
      edVid.currentTime = state.edTrimStart;
      updateEditorTrimUI();
    });
    $('edTrimEnd').addEventListener('input', (e) => {
      state.edTrimEnd = Math.max(parseFloat(e.target.value) || 0, state.edTrimStart + 0.3);
      edVid.currentTime = state.edTrimEnd;
      updateEditorTrimUI();
    });

    $('edTrimTrack').addEventListener('click', (e) => {
      if (!state.edDuration) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      edVid.currentTime = ratio * state.edDuration;
      updateEditorPlayhead();
    });

    qsa('#edSpeedPills .seg-pill').forEach((p) => {
      p.addEventListener('click', () => {
        state.edSpeed = parseFloat(p.dataset.spd) || 1;
        qsa('#edSpeedPills .seg-pill').forEach((x) => x.classList.toggle('active', x === p));
        edVid.playbackRate = state.edSpeed;
        updateEditorTrimUI();
      });
    });

    $('edAudioInput').addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      if (f) setEditorAudioFile(f);
      e.target.value = '';
    });
    wireDropZone($('edAudioDrop'), (files) => { if (files[0]) setEditorAudioFile(files[0]); });
    $('edClearAudioBtn').addEventListener('click', clearEditorAudio);
    $('edAudioOffset').addEventListener('input', (e) => {
      state.edAudioOffset = parseFloat(e.target.value) || 0;
      $('edAudioOffVal').innerHTML = `${state.edAudioOffset.toFixed(1)}<small>с</small>`;
    });
    $('edVidVol').addEventListener('input', (e) => {
      state.edVidVol = parseFloat(e.target.value);
      $('edVidVolVal').textContent = `${Math.round(state.edVidVol * 100)}%`;
      edVid.volume = Math.min(1, state.edVidVol);
      edVid.muted = state.edVidVol <= 0.01;
    });
    $('edAudVol').addEventListener('input', (e) => {
      state.edAudVol = parseFloat(e.target.value);
      $('edAudVolVal').textContent = `${Math.round(state.edAudVol * 100)}%`;
      if (state.edAudioEl) state.edAudioEl.volume = Math.min(1, state.edAudVol);
    });

    // Color LUTs & Sliders
    qsa('#edLutGrid .lut-btn').forEach((b) => {
      b.addEventListener('click', () => {
        state.edLut = b.dataset.lut;
        qsa('#edLutGrid .lut-btn').forEach((x) => x.classList.toggle('active', x === b));
        applyEditorColorFilter();
      });
    });
    $('cBright').addEventListener('input', (e) => { state.edBright = parseFloat(e.target.value) || 0; $('cBrightVal').textContent = state.edBright.toFixed(2); applyEditorColorFilter(); });
    $('cCont').addEventListener('input', (e) => { state.edCont = parseFloat(e.target.value) || 1; $('cContVal').textContent = state.edCont.toFixed(2); applyEditorColorFilter(); });
    $('cSat').addEventListener('input', (e) => { state.edSat = parseFloat(e.target.value) || 1; $('cSatVal').textContent = state.edSat.toFixed(2); applyEditorColorFilter(); });
    $('cWarm').addEventListener('input', (e) => { state.edWarm = parseFloat(e.target.value) || 0; $('cWarmVal').textContent = String(Math.round(state.edWarm)); applyEditorColorFilter(); });
    $('cVig').addEventListener('input', (e) => { state.edVig = parseFloat(e.target.value) || 0; $('cVigVal').innerHTML = `${Math.round(state.edVig)}<small>%</small>`; applyEditorColorFilter(); });
    $('edResetColorBtn').addEventListener('click', resetEditorColor);
    $('edExportBtn').addEventListener('click', exportEditedVideo);

    // Stitcher
    $('stitchClearBtn').addEventListener('click', () => { state.stitchIds = []; renderStitchChips(); renderGallery(); });
    $('stitchMusicInput').addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      state.stitchMusic = f;
      $('stitchMusicLabel').textContent = f.name;
    });
    $('stitchRunBtn').addEventListener('click', runStitch);

    // Gallery filters & search
    qsa('#filterTabs .ftab').forEach((tab) => {
      tab.addEventListener('click', () => {
        state.filter = tab.dataset.filter;
        qsa('#filterTabs .ftab').forEach((t) => t.classList.toggle('active', t === tab));
        renderGallery();
      });
    });
    $('searchInput').addEventListener('input', (e) => {
      state.search = e.target.value;
      renderGallery();
    });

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

      if (e.key === 'Escape' && $('lightbox').classList.contains('open')) {
        closeLightbox();
        return;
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
        else if (state.mode === 'montage' && state.montageSub === 'clip') exportEditedVideo();
        return;
      }
      if (!typing && state.mode === 'montage' && state.montageSub === 'clip') {
        if (e.code === 'Space') { e.preventDefault(); toggleEditorPlayback(); }
        else if (e.key.toLowerCase() === 'i') { $('edMarkInBtn').click(); }
        else if (e.key.toLowerCase() === 'o') { $('edMarkOutBtn').click(); }
      }
    });
  }

  // ---------------- Bootstrap ----------------

  async function bootstrap() {
    selectEngine('happywan');
    renderCameraCues();
    renderStitchChips();
    updateNanoPrice();
    setMontageSub('clip');

    const params = new URLSearchParams(window.location.search);
    if (params.get('auth_error')) {
      toast('Ссылка для входа устарела — запроси новую командой /web', 4000);
      window.history.replaceState({}, '', '/');
    }

    await refreshAll();
    if (state.authed) loadSavedPrompts();
  }

  initSplitter();
  wireEvents();
  bootstrap();
})();
