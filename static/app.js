(() => {
  'use strict';

  const tg = window.Telegram && window.Telegram.WebApp;
  const initData = tg ? (tg.initData || '') : '';
  if (tg) {
    try {
      tg.ready();
      tg.expand();
      if (tg.setHeaderColor) tg.setHeaderColor('#08090c');
      if (tg.setBackgroundColor) tg.setBackgroundColor('#040406');
    } catch (_) {}
  }

  const $ = (id) => document.getElementById(id);
  const qsa = (sel, root = document) => Array.from(root.querySelectorAll(sel));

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
    layers: '<svg viewBox="0 0 24 24"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12"/></svg>',
    check: '<svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>',
    alert: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
    send: '<svg viewBox="0 0 24 24"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/></svg>',
  };

  const CINEMA_BOOST_PRESETS = {
    off:    { label: 'Выкл',      en: '' },
    subtle: { label: 'Мягко',     en: 'natural cinematic motion blur, smooth highlight roll-off, refined theatrical color depth' },
    arri:   { label: 'ARRI 35mm', en: 'shot on ARRI Alexa Mini LF, wide theatrical dynamic range, delicate 35mm film grain, physically motivated reflections' },
    kodak:  { label: '500T',      en: 'shot on Kodak Vision3 500T 35mm film, organic silver grain, rich shadow separation, subtle tungsten halation' },
    a24:    { label: 'Клип A24',  en: 'A24 independent cinema look, expressive atmospheric lighting, tactile 35mm texture, restrained artistic color grade' },
  };

  const V1_TRANSITIONS = [
    { id: 'cut',       short: 'CUT',  label: 'Склейка (Cut)' },
    { id: 'fade',      short: 'FADE', label: 'Растворение (Crossfade)' },
    { id: 'fadeblack', short: 'BLK',  label: 'Через чёрный (Fade Black)' },
    { id: 'flash',     short: 'FLSH', label: 'Вспышка (White Flash)' },
    { id: 'whip',      short: 'WHIP', label: 'Смаз / Сдвиг (Whip)' },
  ];

  const CELEBRITY_SAFE_MAP = [
    { re: /\b(kanye\s+west|ye\s+west)\b|канье\s+вест[а-я]*/gi, name: 'Kanye West', safe: 'a charismatic avant-garde hip-hop artist in oversized dark leather and sunglasses' },
    { re: /\b(elon\s+musk)\b|илон[а-я]*\s+маск[а-я]*/gi, name: 'Elon Musk', safe: 'a visionary tech billionaire in a minimalist black jacket' },
    { re: /\b(donald\s+trump|trump)\b|трамп[а-я]*/gi, name: 'Trump', safe: 'an older high-profile politician in a tailored navy suit' },
    { re: /\b(travis\s+scott)\b|трэвис[а-я]*\s+скотт[а-я]*/gi, name: 'Travis Scott', safe: 'an energetic streetwear music performer with braided hair' },
    { re: /\b(playboi\s+carti)\b|плейбой\s+карти/gi, name: 'Playboi Carti', safe: 'an avant-garde gothic streetwear vocalist in black leather' },
    { re: /\b(a\$ap\s+rocky|asap\s+rocky)\b/gi, name: 'A$AP Rocky', safe: 'a stylish high-fashion hip-hop artist in tailored streetwear' },
    { re: /\b(drake|taylor\s+swift|kendrick\s+lamar|billie\s+eilish|rihanna|beyonc[eé]|eminem|snoop\s+dogg|keanu\s+reeves|messi|ronaldo|putin)\b/gi, name: null, safe: 'a striking iconic performer with unmistakable stage presence' },
  ];

  const DEFAULT_ENGINES = {
    happywan: {
      name: 'HappyWan Prime',
      min_duration: 2, max_duration: 45, default_duration: 5,
      max_images: 50, max_audios: 10,
      prices: { '480P': 0.068, '720P': 0.14, '1080P': 0.28 },
      enabled: false,
      modes: [
        { id: 'r2v', label: 'Референс → Видео', hint: 'До 50 фото + референс-видео (@Video1) + музыка (@Audio1)' },
        { id: 't2v', label: 'Текст → Видео', hint: 'Генерация с нуля по описанию' },
        { id: 'v2v_edit', label: 'Видео → Редакт', hint: 'Пересборка исходного видео' },
        { id: 'extend', label: 'Продление видео', hint: 'Продолжение загруженного клипа' },
      ],
    },
    kling: {
      name: 'Kling 4.5',
      default_model: 'kling-4.5-preview',
      min_duration: 3, max_duration: 45, default_duration: 5,
      max_images: 4, max_audios: 0,
      prices: { '480P': 0.055, '720P': 0.221, '1080P': 0.221 },
      enabled: false,
      models: [
        {
          id: 'kling-4.5-preview', label: 'Kling 4.5', sub: 'до 45с · 480P/1080P',
          min_duration: 3, max_duration: 45, default_duration: 5, max_images: 4, max_audios: 0,
          resolutions: ['480P', '1080P'], prices: { '480P': 0.055, '720P': 0.221, '1080P': 0.221 },
          modes: [
            { id: 'i2v', label: 'Кадр А → Б', hint: 'Kling 4.5: анимация по стартовому / финальному кадру (3–45с)' },
            { id: 't2v', label: 'Текст → Видео', hint: 'Kling 4.5 Preview: флагманская киногенерация до 45 сек' },
            { id: 'r2v', label: 'Референс → Видео', hint: 'Kling 4.5 с фото-референсами (до 4 фото, 480P/1080P)' },
          ],
        },
        {
          id: 'kling-v4', label: 'Kling 4.0', sub: 'Pro · 720P/1080P',
          min_duration: 3, max_duration: 15, default_duration: 5, max_images: 4, max_audios: 0,
          resolutions: ['720P', '1080P'], prices: { '480P': 0.141, '720P': 0.141, '1080P': 0.212 },
          modes: [
            { id: 'i2v', label: 'Кадр А → Б', hint: 'Kling V4 Pro: плавный переход от кадра А к кадру Б' },
            { id: 't2v', label: 'Текст → Видео', hint: 'Kling V4 Pro: реалистичная физика и звук (3–15с)' },
            { id: 'r2v', label: 'Референс → Видео', hint: 'Kling V4 Pro: фото и видео-референсы' },
            { id: 'v2v_edit', label: 'Видео → Видео', hint: 'Kling V4 Pro: пересборка исходного видео' },
          ],
        },
        {
          id: 'kling-v4-flash', label: 'Kling 4 Flash', sub: 'Быстрый · 720P',
          min_duration: 3, max_duration: 15, default_duration: 5, max_images: 4, max_audios: 0,
          resolutions: ['720P'], prices: { '480P': 0.085, '720P': 0.085, '1080P': 0.085 },
          modes: [
            { id: 'i2v', label: 'Кадр А → Б', hint: 'Kling V4 Flash: быстрый рендер 720P ($0.085/с)' },
            { id: 't2v', label: 'Текст → Видео', hint: 'Kling V4 Flash: быстрая генерация по тексту' },
            { id: 'r2v', label: 'Референс → Видео', hint: 'Kling V4 Flash: фото + видео референсы' },
            { id: 'v2v_edit', label: 'Видео → Видео', hint: 'Kling V4 Flash: редактирование исходного видео' },
          ],
        },
        {
          id: 'kling-v3-omni', label: 'Kling 3 Omni', sub: 'V2V · R2V · Звук',
          min_duration: 3, max_duration: 15, default_duration: 5, max_images: 4, max_audios: 0,
          resolutions: ['720P', '1080P'], prices: { '480P': 0.074, '720P': 0.074, '1080P': 0.099 },
          modes: [
            { id: 'i2v', label: 'Кадр А → Б', hint: 'Kling V3 Omni: стартовый и финальный кадры' },
            { id: 't2v', label: 'Текст → Видео', hint: 'Kling V3 Omni: генерация со звуком' },
            { id: 'v2v_edit', label: 'Видео → Видео', hint: 'Kling V3 Omni Edit по исходному видео' },
            { id: 'r2v', label: 'Референс → Видео', hint: 'Kling V3 Omni: видео + до 4 фото-референсов' },
          ],
        },
        {
          id: 'kling-v3-motion-control', label: 'Kling 3 Motion', sub: 'Перенос движения',
          min_duration: 3, max_duration: 15, default_duration: 5, max_images: 1, max_audios: 0,
          resolutions: ['720P', '1080P'], flat_price: 0.103, prices: { '480P': 0.103, '720P': 0.103, '1080P': 0.103 },
          modes: [
            { id: 'v2v_edit', label: 'Motion Control', hint: 'Загрузи 1 фото персонажа + 1 видео с движением ($0.10 / запрос)' },
          ],
        },
      ],
      modes: [
        { id: 'i2v', label: 'Кадр А → Б', hint: 'Kling 4.5: анимация по стартовому / финальному кадру (3–45с)' },
        { id: 't2v', label: 'Текст → Видео', hint: 'Kling 4.5 Preview: флагманская киногенерация до 45 сек' },
        { id: 'r2v', label: 'Референс → Видео', hint: 'Kling 4.5 с фото-референсами (до 4 фото, 480P/1080P)' },
      ],
    },
    seedance: {
      name: 'Seedance 2.6',
      default_model: 'seedance-2.6',
      min_duration: 4, max_duration: 15, default_duration: 5,
      max_images: 9, max_audios: 3,
      prices: { '480P': 0.208, '720P': 0.208, '1080P': 0.512 },
      enabled: false,
      models: [
        {
          id: 'seedance-2.6', label: 'Seedance 2.6', sub: 'Флагман · 720P/1080P',
          min_duration: 4, max_duration: 15, default_duration: 5, max_images: 9, max_audios: 3,
          resolutions: ['720P', '1080P'], prices: { '480P': 0.208, '720P': 0.208, '1080P': 0.512 },
          modes: [
            { id: 'i2v', label: 'Кадр А → Б', hint: 'Seedance 2.6 Pro: кинематографичный переход А → Б' },
            { id: 't2v', label: 'Текст → Видео', hint: 'Seedance 2.6 Pro: топовая физика и нативный звук (4–15с)' },
            { id: 'r2v', label: 'Референс → Видео', hint: 'Seedance 2.6 Pro: до 9 фото, видео и музыка' },
          ],
        },
        {
          id: 'seedance-2.6-flash', label: '2.6 Flash', sub: 'Быстрый · от $0.04/с',
          min_duration: 4, max_duration: 15, default_duration: 5, max_images: 9, max_audios: 3,
          resolutions: ['480P', '720P', '1080P'], prices: { '480P': 0.041, '720P': 0.082, '1080P': 0.165 },
          modes: [
            { id: 'i2v', label: 'Кадр А → Б', hint: 'Seedance 2.6 Flash: быстрая анимация кадра' },
            { id: 't2v', label: 'Текст → Видео', hint: 'Seedance 2.6 Flash: быстрая и выгодная генерация' },
            { id: 'r2v', label: 'Референс → Видео', hint: 'Seedance 2.6 Flash: мульти-референсы (фото + видео + аудио)' },
          ],
        },
        {
          id: 'seedance-2.5', label: 'Seedance 2.5', sub: 'До 30с · Edit/Extend',
          min_duration: 4, max_duration: 30, default_duration: 5, max_images: 9, max_audios: 3,
          resolutions: ['480P', '720P', '1080P'], prices: { '480P': 0.072, '720P': 0.161, '1080P': 0.396 },
          modes: [
            { id: 'i2v', label: 'Кадр А → Б', hint: 'Seedance 2.5: анимация до 30 сек' },
            { id: 't2v', label: 'Текст → Видео', hint: 'Seedance 2.5: длинные сцены от 4 до 30 сек' },
            { id: 'r2v', label: 'Референс → Видео', hint: 'Seedance 2.5: до 9 фото + видео + аудио' },
            { id: 'v2v_edit', label: 'Видео → Редакт', hint: 'Seedance 2.5: редактирование исходного видео' },
            { id: 'extend', label: 'Продление видео', hint: 'Seedance 2.5: продолжение загруженного клипа' },
          ],
        },
        {
          id: 'seedance-2.5-flash', label: '2.5 Flash', sub: 'Быстрый · 4–15с',
          min_duration: 4, max_duration: 15, default_duration: 5, max_images: 9, max_audios: 3,
          resolutions: ['480P', '720P', '1080P'], prices: { '480P': 0.072, '720P': 0.161, '1080P': 0.32 },
          modes: [
            { id: 'i2v', label: 'Кадр А → Б', hint: 'Seedance 2.5 Flash: быстрая анимация кадра' },
            { id: 't2v', label: 'Текст → Видео', hint: 'Seedance 2.5 Flash: сцена со звуком' },
            { id: 'r2v', label: 'Референс → Видео', hint: 'Seedance 2.5 Flash: фото, видео и аудио референсы' },
          ],
        },
        {
          id: 'seedance-2.0', label: 'Seedance 2.0', sub: 'Классика · 4–15с',
          min_duration: 4, max_duration: 15, default_duration: 5, max_images: 9, max_audios: 3,
          resolutions: ['480P', '720P', '1080P'], prices: { '480P': 0.049, '720P': 0.105, '1080P': 0.261 },
          modes: [
            { id: 'i2v', label: 'Кадр А → Б', hint: 'Seedance 2.0: переход от первого к последнему кадру' },
            { id: 't2v', label: 'Текст → Видео', hint: 'Seedance 2.0: сцена с нативным звуком' },
            { id: 'r2v', label: 'Референс → Видео', hint: 'Seedance 2.0: до 9 фото, видео и музыка' },
          ],
        },
        {
          id: 'seedance-2.0-fast', label: '2.0 Fast', sub: '480P/720P · $0.087/с',
          min_duration: 4, max_duration: 15, default_duration: 5, max_images: 9, max_audios: 3,
          resolutions: ['480P', '720P'], prices: { '480P': 0.045, '720P': 0.087, '1080P': 0.087 },
          modes: [
            { id: 'i2v', label: 'Кадр А → Б', hint: 'Seedance 2.0 Fast: быстрая анимация 480P/720P' },
            { id: 't2v', label: 'Текст → Видео', hint: 'Seedance 2.0 Fast: ускоренная генерация' },
            { id: 'r2v', label: 'Референс → Видео', hint: 'Seedance 2.0 Fast: фото + видео + музыка' },
          ],
        },
        {
          id: 'seedance-2.0-mini', label: '2.0 Mini', sub: 'Бюджет · $0.045/с',
          min_duration: 4, max_duration: 15, default_duration: 5, max_images: 9, max_audios: 3,
          resolutions: ['480P', '720P'], prices: { '480P': 0.035, '720P': 0.045, '1080P': 0.045 },
          modes: [
            { id: 'i2v', label: 'Кадр А → Б', hint: 'Seedance 2.0 Mini: бюджетные черновики' },
            { id: 't2v', label: 'Текст → Видео', hint: 'Seedance 2.0 Mini: быстрые тесты идей' },
            { id: 'r2v', label: 'Референс → Видео', hint: 'Seedance 2.0 Mini: референс-черновики' },
          ],
        },
      ],
      modes: [
        { id: 'i2v', label: 'Кадр А → Б', hint: 'Seedance 2.6 Pro: кинематографичный переход А → Б' },
        { id: 't2v', label: 'Текст → Видео', hint: 'Seedance 2.6 Pro: топовая физика и нативный звук (4–15с)' },
        { id: 'r2v', label: 'Референс → Видео', hint: 'Seedance 2.6 Pro: до 9 фото, видео и музыка' },
      ],
    },
  };

  const CAM_LABELS = {
    dolly_in: 'Dolly In', dolly_out: 'Dolly Out', orbit_360: 'Orbit 360',
    fpv_drone: 'FPV Drone', crash_zoom: 'Crash Zoom', crane_up: 'Crane Up',
    handheld: 'Handheld', bullet_time: 'Bullet Time', tracking_side: 'Side Track',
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

  const CAM_LENS_EN = {
    '': '',
    '24mm': 'Shot on wide 24mm anamorphic cinema lens with dramatic spatial depth',
    '35mm': 'Shot on classic 35mm anamorphic film lens with organic bokeh',
    '50mm': 'Shot on 50mm prime lens with natural human perspective and creamy separation',
    '85mm': 'Shot on 85mm telephoto portrait lens with shallow compressed depth of field',
    'macro': 'Shot on ultra-sharp cinema macro lens revealing tactile micro-textures',
  };

  const CAM_PACE_EN = {
    slow: 'Deliberate, hypnotic, unhurried camera pace',
    cinematic: 'Balanced, fluid theatrical camera rhythm',
    dynamic: 'Energetic, high-momentum music-video camera pace',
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
    whip_clip:    [{ move: 'tracking_side', ratio: 0.44, tr: 'smooth' }, { move: 'handheld', ratio: 0.76, tr: 'whip_pan' }, { move: 'dolly_in', ratio: 1.0, tr: 'light_flash' }],
    match_bullet: [{ move: 'dolly_in', ratio: 0.45, tr: 'smooth' }, { move: 'bullet_time', ratio: 1.0, tr: 'match_cut' }],
    crane_reveal: [{ move: 'handheld', ratio: 0.45, tr: 'smooth' }, { move: 'crane_up', ratio: 1.0, tr: 'smooth' }],
  };

  const OVERLAY_MODES = [
    { id: 'pip',     label: 'Картинка в картинке (PiP)' },
    { id: 'split_v', label: 'Сплит 50/50 Верх / Низ' },
    { id: 'split_h', label: 'Сплит 50/50 Лево / Право' },
    { id: 'full',    label: 'На весь экран' },
    { id: 'screen',  label: 'Screen (Свет / Блики)' },
    { id: 'overlay', label: 'Overlay (Контраст)' },
    { id: 'lighten', label: 'Lighten (Свечение)' },
  ];

  const FX_SPECS = [
    { id: 'shake',  label: 'Impact Shake', dur: 0.35 },
    { id: 'flash',  label: 'White Flash',  dur: 0.22 },
    { id: 'glitch', label: 'RGB Glitch',   dur: 0.35 },
    { id: 'zoom',   label: 'Zoom Punch',   dur: 0.30 },
    { id: 'burn',   label: 'Film Burn',    dur: 0.45 },
  ];

  const TITLE_STYLES = [
    { id: 'editorial',    label: 'Apple Editorial' },
    { id: 'cinema_wide',  label: 'Cinema Wide' },
    { id: 'kinetic_pill', label: 'Kinetic Pill' },
    { id: 'minimal_tag',  label: 'Minimal Tag' },
    { id: 'rec_tc',       label: 'REC Таймкод' },
  ];

  const TITLE_POSITIONS = [
    { id: 'bottom',    label: 'Низ (центр)' },
    { id: 'center',    label: 'Центр' },
    { id: 'top',       label: 'Верх (центр)' },
    { id: 'corner_tl', label: 'Левый верх' },
    { id: 'corner_tr', label: 'Правый верх' },
  ];

  const TITLE_COLORS = {
    white: '#f5f5f7',
    gold: '#f5d08a',
    crimson: '#ff5a6e',
    dark: '#111218',
  };

  const MODE_LABELS = { r2v: 'R2V', t2v: 'T2V', i2v: 'A→B', v2v_edit: 'V2V', extend: 'Extend', edit: 'Монтаж', stitch: 'Склейка' };
  const ENGINE_LABELS = { happywan: 'HappyWan', kling: 'Kling 4.5', seedance: 'Seedance 2.6', edit: 'Монтаж', stitch: 'Склейка' };
  const MODEL_LABELS = {
    'kling-4.5-preview': 'Kling 4.5',
    'kling-v4': 'Kling 4.0',
    'kling-v4-flash': 'Kling 4 Flash',
    'kling-v3-omni': 'Kling 3 Omni',
    'kling-v3-motion-control': 'Kling 3 Motion',
    'seedance-2.6': 'Seedance 2.6',
    'seedance-2.6-flash': 'Seedance 2.6 Flash',
    'seedance-2.5': 'Seedance 2.5',
    'seedance-2.5-flash': 'Seedance 2.5 Flash',
    'seedance-2.0': 'Seedance 2.0',
    'seedance-2.0-fast': 'Seedance 2.0 Fast',
    'seedance-2.0-mini': 'Seedance 2.0 Mini',
  };
  function formatJobEngineLabel(item) {
    if (!item) return 'Видео';
    if (item.model_id && MODEL_LABELS[item.model_id]) return MODEL_LABELS[item.model_id];
    return ENGINE_LABELS[item.engine || 'happywan'] || item.engine || 'Видео';
  }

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

  // Preserve File/URL objects across Undo/Redo snapshots
  const mediaRegistry = new Map();

  const state = {
    mode: 'video',
    mobileView: 'create',
    edTab: 'cut',
    engine: 'happywan',
    engineModels: {
      kling: safeStore.get('klingModel', 'kling-4.5-preview'),
      seedance: safeStore.get('seedanceModel', 'seedance-2.6'),
    },
    genMode: 'r2v',
    engines: JSON.parse(JSON.stringify(DEFAULT_ENGINES)),
    me: null,
    authed: false,

    // Video composer
    videoPhotos: [],
    endPhoto: null,
    sourceVideo: null,
    videoAudios: [],
    cameraCues: [],
    cameraLens: '',
    cameraPace: 'cinematic',
    cinemaBoost: 'off',
    sceneLook: { light: null, lens: null, stock: null, comp: null },
    lookbookCat: 'light',
    lookbookQuery: '',
    lookbookTarget: 'video',
    colorDna: [],
    colorDnaSource: '',
    colorDnaPinned: false,
    mentionOpen: false,
    mentionIdx: 0,
    mentionStart: -1,
    mentionItems: [],
    videoStyle: 'cinematic',
    videoPrevPrompt: '',
    videoRes: '720P',
    videoRatio: 'adaptive',
    lastVideoJobId: null,

    // Auto-Montage Studio
    amItems: [],              // [{ uid, kind:'job'|'file', jobId, file, title, isImage }]
    amMusic: null,
    amPreset: 'reels',
    amRatio: '9:16',
    amDur: 0,

    // Photo Studio (Seedream + Nano Banana) composer
    nanoPhotos: [],
    nanoStyle: 'cinematic',
    nanoPrevPrompt: '',
    nanoTier: 'seedream',
    nanoRes: '2K',
    lastImageJobId: null,

    // Multi-Layer Video + Dynamic Multi-Lane Audio NLE
    edJobId: null,
    edVideoFile: null,
    edVideoUrl: '',
    edActiveSrcUrl: '',
    edSourceLabel: 'Не выбрано',
    edDuration: 0,
    edSegments: [],           // [{ id, start, end, sourceType, jobId, url, title, origDur, transition, thumbs, peaks }]
    edSelectedSegId: null,
    edThumbs: [],
    edV1Peaks: [],
    edOverlays: [],           // [{ uid, sourceType, jobId, url, title, origDur, start, trimStart, trimEnd, mode, x, y, scale, opacity, volume }]
    edSelectedOverlayUid: null,
    edTitles: [],             // [{ uid, style, text, pos, color, size, start, duration }]
    edSelectedTitleUid: null,
    edFxClips: [],            // [{ uid, kind, time, duration }]
    edSelectedFxUid: null,
    titStyle: 'editorial',
    edWatermarkFile: null,
    edWatermarkUrl: '',
    edWatermarkCfg: { corner: 'tr', scale: 0.14, opacity: 0.80 },
    edAudioLanes: [
      { id: 0, name: 'Аудио', muted: false, solo: false },
    ],
    edAudioClips: [],         // [{ uid, kind:'music'|'sfx', sfxId, url, title, lane, time, offset, duration, volume, fade }]
    edSelectedAudioUid: null,
    userLuts: [],             // [{ id, title, preview_css }]
    lutsLoaded: false,
    edBeats: [],              // auto-detected beat timestamps (seconds)
    edSnapBeats: false,
    edSpeed: 1,
    edZoom: 1,
    edPlayheadTl: 0,
    edLastTl: -1,
    edPlaying: false,
    edCompareOrig: false,
    edVidVol: 1,
    edActiveAudioPlayers: new Map(), // clipUid -> Audio
    edActiveOverlayUid: null,
    draggingSfxId: null,

    // Undo / Redo
    edHistory: [],
    edHistoryIdx: -1,

    // Color Grading
    edLut: 'none',
    edBright: 0, edCont: 1, edSat: 1, edWarm: 0, edTint: 0,
    edShadows: 0, edHighlights: 0, edVig: 0, edGrain: 0,

    // SFX Library
    sfxFolders: [],
    sfxItems: [],
    sfxActiveFolder: 'all',
    sfxLoaded: false,
    sfxAudition: null,

    // Stitcher & Vault
    stitchIds: [],
    stitchMusic: null,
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

  // Universal Smart Download (Telegram iOS/Android/Desktop 8.0+ downloadFile, openLink fallback, PC Blob save)
  function dlBtn(url, filename, label = '', cls = 'btn-xs', kind = 'video', itemId = '') {
    if (!url) return '';
    return `<button type="button" class="${cls}" data-dl-url="${esc(url)}" data-dl-name="${esc(filename)}" data-dl-kind="${esc(kind)}" data-dl-id="${esc(itemId)}" title="Скачать файл">${ICO.download}${label ? ` ${esc(label)}` : ''}</button>`;
  }

  function tgSendBtn(kind, itemId, label = 'В TG', cls = 'btn-xs') {
    if (!itemId) return '';
    return `<button type="button" class="${cls}" data-tg-send="1" data-tg-kind="${esc(kind)}" data-tg-id="${esc(itemId)}" title="Отправить файл прямо в чат Telegram">${ICO.send}${label ? ` ${esc(label)}` : ''}</button>`;
  }

  async function triggerSmartDownload(url, filename, btn) {
    if (!url) return;
    const fname = (filename || 'lilmonako_media.mp4').replace(/[^\w.\-()]+/g, '_');
    const absUrl = new URL(url, window.location.origin).href;

    // 1. Inside Telegram Mini App (Mobile iOS/Android & Telegram Desktop)
    if (tg && initData) {
      try {
        if (typeof tg.downloadFile === 'function' && (!tg.isVersionAtLeast || tg.isVersionAtLeast('8.0'))) {
          toast('Запускаю сохранение файла…');
          tg.downloadFile({ url: absUrl, file_name: fname }, (accepted) => {
            if (accepted) { haptic('success'); toast(`Сохранено: ${fname}`); }
          });
          return;
        }
      } catch (_) {}
      try {
        if (typeof tg.openLink === 'function') {
          tg.openLink(absUrl, { try_instant_view: false });
          toast('Открываю загрузку в браузере…');
          return;
        }
      } catch (_) {}
    }

    // 2. Standard Desktop / Mobile Browser (Fetch -> Blob -> forced download!)
    if (btn) btn.disabled = true;
    toast('Подготовка файла к скачиванию…');
    try {
      const res = await fetch(absUrl, { credentials: 'same-origin' });
      if (!res.ok) throw new Error(`Ошибка сервера (${res.status})`);
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = fname;
      a.rel = 'noopener';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(objUrl), 25000);
      haptic('success');
      toast(`Скачивается: ${fname}`);
    } catch (err) {
      try {
        window.location.assign(absUrl);
      } catch (_) {
        toast(`Не удалось скачать: ${err.message || 'сбой сети'}`, 3400);
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function sendMediaToTelegram(kind, itemId, btn) {
    if (!itemId) return;
    if (btn) btn.disabled = true;
    try {
      await api('/api/media/send-telegram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: kind || 'video', item_id: itemId }),
      });
      haptic('success');
      toast('Файл отправлен в чат с ботом Telegram');
    } catch (err) {
      haptic('error');
      toast(err.message || 'Не удалось отправить в Telegram', 3400);
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  // Human-readable Russian error translator (mirrors backend humanize_api_error)
  function humanizeError(raw) {
    const s = String(raw || '').trim();
    if (!s) return 'Неизвестная ошибка генерации.';
    const low = s.toLowerCase();
    if (low.includes('facedetectionsuspect') || low.includes('faceerror') || low.includes('public figure') || low.includes('likeness')) {
      return 'Фильтр безопасности лиц отклонил кадр или текст. Уберите упоминание реальной знаменитости или замените фото-референс.';
    }
    if (low.includes('nsfw') || low.includes('safety') || low.includes('moderation') || low.includes('content_policy') || low.includes('sensitive') || low.includes('prohibited')) {
      return 'Фильтр модерации отклонил запрос. Смягчите формулировки или замените референс-изображение.';
    }
    if (low.includes('429') || low.includes('rate limit') || low.includes('too many requests') || low.includes('quota') || low.includes('exhausted')) {
      return 'Превышен лимит запросов провайдера (429). Подождите минуту и повторите попытку.';
    }
    if (low.includes('insufficient') || low.includes('balance') || low.includes('credit') || low.includes('payment') || low.includes('402')) {
      return 'Недостаточно средств или кредитов на балансе API-провайдера.';
    }
    if (low.includes('401') || low.includes('403') || low.includes('unauthorized') || low.includes('invalid api key') || low.includes('api_key_invalid')) {
      return 'Неверный или истёкший API-ключ. Проверьте ключи в Настройках студии.';
    }
    if (low.includes('timeout') || low.includes('timed out') || low.includes('504') || low.includes('502')) {
      return s.length > 320 ? `${s.slice(0, 317)}…` : s;
    }
    if (s.includes('{') && s.includes('}') && s.includes('"message"')) {
      const m = s.match(/"message"\s*:\s*"([^"]+)"/);
      if (m && m[1]) return `Ошибка нейросети: ${m[1].slice(0, 260)}`;
    }
    return s.length > 320 ? `${s.slice(0, 317)}…` : s;
  }

  // Floating Sheets (Camera, Scene/Lighting, AI Director) + 3D Camera MP4 Observer
  let _camVidObserver = null;
  function syncCameraVideosPlayback() {
    const sheet = $('cameraSheet');
    const isOpen = Boolean(sheet && sheet.classList.contains('open'));
    qsa('#cameraGrid video').forEach((v) => {
      if (!isOpen) {
        try { v.pause(); } catch (_) {}
      } else if (v.dataset.inView !== '0') {
        v.play().catch(() => {});
      }
    });
  }

  function initCameraVideoObserver() {
    const videos = qsa('#cameraGrid video');
    if (!videos.length) return;
    if ('IntersectionObserver' in window) {
      _camVidObserver = new IntersectionObserver((entries) => {
        const sheetOpen = Boolean($('cameraSheet') && $('cameraSheet').classList.contains('open'));
        entries.forEach((en) => {
          const v = en.target;
          v.dataset.inView = en.isIntersecting ? '1' : '0';
          if (en.isIntersecting && sheetOpen) v.play().catch(() => {});
          else { try { v.pause(); } catch (_) {} }
        });
      }, { threshold: 0.12 });
      videos.forEach((v) => {
        v.dataset.inView = '1';
        _camVidObserver.observe(v);
      });
    }
  }

  function openSheet(id) {
    const el = $(id);
    if (!el) return;
    closeAllSheets();
    el.classList.add('open');
    if (id === 'cameraSheet') syncCameraVideosPlayback();
    haptic('light');
  }
  function closeSheet(id) {
    const el = $(id);
    if (el) el.classList.remove('open');
    if (id === 'cameraSheet') syncCameraVideosPlayback();
  }
  function closeAllSheets() {
    qsa('.sheet-backdrop.open').forEach((s) => s.classList.remove('open'));
    syncCameraVideosPlayback();
  }

  function updateCameraTriggerSummary() {
    const sub = $('camTriggerSub');
    const btn = $('openCameraSheetBtn');
    const thumb = $('camTriggerThumb');
    if (!sub || !btn) return;
    const hasCustom = state.cameraCues.length > 0 || Boolean(state.cameraLens) || state.cameraPace !== 'cinematic';
    btn.classList.toggle('has-value', hasCustom);
    if (thumb) {
      if (state.cameraCues.length > 0 && state.cameraCues[0].move) {
        const nextSrc = `/static/media/cam/${state.cameraCues[0].move}.mp4`;
        if (thumb.getAttribute('src') !== nextSrc) {
          thumb.src = nextSrc;
          thumb.play().catch(() => {});
        }
        btn.classList.add('has-thumb');
      } else {
        thumb.pause();
        thumb.removeAttribute('src');
        btn.classList.remove('has-thumb');
      }
    }
    if (state.cameraCues.length === 1) {
      sub.textContent = `${CAM_LABELS[state.cameraCues[0].move] || 'Камера'}${state.cameraLens ? ` · ${state.cameraLens}` : ''}`;
    } else if (state.cameraCues.length > 1) {
      sub.textContent = `${state.cameraCues.length} плана${state.cameraLens ? ` · ${state.cameraLens}` : ''}`;
    } else if (state.cameraLens) {
      sub.textContent = `${state.cameraLens} · ${state.cameraPace === 'slow' ? 'Медленно' : (state.cameraPace === 'dynamic' ? 'Драйв' : 'Кино')}`;
    } else {
      sub.textContent = 'Авто · Кино';
    }
    renderShotRecipeBar();
    updateCinemaBoostBadge();
  }

  function haptic(kind = 'light') {
    let fired = false;
    try {
      const tw = (window.Telegram && window.Telegram.WebApp) || tg;
      if (tw && tw.HapticFeedback && tw.initData) {
        if (kind === 'selection') tw.HapticFeedback.selectionChanged();
        else if (kind === 'success' || kind === 'error' || kind === 'warning') tw.HapticFeedback.notificationOccurred(kind);
        else tw.HapticFeedback.impactOccurred(kind || 'light');
        fired = true;
      }
    } catch (_) {}
    if (!fired && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        if (kind === 'error') navigator.vibrate([18, 30, 18]);
        else if (kind === 'success') navigator.vibrate([12, 24, 16]);
        else if (kind === 'medium' || kind === 'heavy') navigator.vibrate(16);
        else navigator.vibrate(8);
      } catch (_) {}
    }
  }

  let _lastSliderHaptic = 0;
  function wireTactileControls() {
    const startDrag = (el) => {
      if (!el || el.tagName !== 'INPUT' || el.type !== 'range') return;
      el.classList.add('is-dragging');
      const wrap = el.closest('.cslider-row, .slider-wrap');
      if (wrap) wrap.classList.add('is-dragging');
      haptic('light');
    };
    const endDrag = () => {
      qsa('input[type="range"].is-dragging').forEach((el) => el.classList.remove('is-dragging'));
      qsa('.cslider-row.is-dragging, .slider-wrap.is-dragging').forEach((w) => w.classList.remove('is-dragging'));
    };
    document.addEventListener('pointerdown', (e) => {
      const rng = e.target && e.target.closest ? e.target.closest('input[type="range"]') : null;
      if (rng) startDrag(rng);
      const tapBtn = e.target && e.target.closest ? e.target.closest('.btn-primary, .btn-xs, .eng-card, .model-pick-btn, .mode-btn, .tab-btn, .pill-btn, .icon-btn, .chip, .seg-pill, .gmode-btn, .ed-tab-btn, .ratio-btn, .dock-btn, .cam-ins-btn, .lut-btn, .asset-tag-pill, .boost-pill, .lb-card, .cam-card, .drop, .switch') : null;
      if (tapBtn) haptic(tapBtn.classList.contains('btn-primary') ? 'medium' : 'light');
    }, { passive: true });
    window.addEventListener('pointerup', endDrag, { passive: true });
    window.addEventListener('pointercancel', endDrag, { passive: true });
    document.addEventListener('input', (e) => {
      if (e.target && e.target.tagName === 'INPUT' && e.target.type === 'range') {
        const now = performance.now();
        if (now - _lastSliderHaptic > 55) {
          _lastSliderHaptic = now;
          haptic('selection');
        }
      }
    }, { passive: true });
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
    if (res.status === 401) { showLoginGate(); throw new Error('Требуется авторизация'); }
    const ct = res.headers.get('content-type') || '';
    const data = ct.includes('application/json') ? await res.json() : await res.text();
    if (!res.ok) {
      const detail = (data && typeof data === 'object' && data.detail) ? data.detail : (typeof data === 'string' ? data : `HTTP ${res.status}`);
      throw new Error(typeof detail === 'string' ? detail : JSON.stringify(detail));
    }
    return data;
  }

  // ---------------- Undo / Redo History Stack ----------------

  function snapshotEditorState() {
    return JSON.stringify({
      segments: state.edSegments,
      overlays: state.edOverlays.map((o) => ({ ...o })),
      titles: state.edTitles.map((t) => ({ ...t })),
      fxClips: state.edFxClips.map((f) => ({ ...f })),
      audioLanes: state.edAudioLanes.map((l) => ({ ...l })),
      audioClips: state.edAudioClips.map((c) => ({ ...c })),
      speed: state.edSpeed,
    });
  }

  function pushEdHistory() {
    const snap = snapshotEditorState();
    if (state.edHistoryIdx >= 0 && state.edHistory[state.edHistoryIdx] === snap) return;
    state.edHistory = state.edHistory.slice(0, state.edHistoryIdx + 1);
    state.edHistory.push(snap);
    if (state.edHistory.length > 35) state.edHistory.shift();
    state.edHistoryIdx = state.edHistory.length - 1;
    syncUndoRedoBtns();
  }

  function restoreEditorSnapshot(snapStr) {
    try {
      const s = JSON.parse(snapStr);
      state.edSegments = s.segments || [];
      state.edOverlays = s.overlays || [];
      state.edTitles = s.titles || [];
      state.edFxClips = s.fxClips || [];
      state.edAudioLanes = s.audioLanes || state.edAudioLanes;
      state.edAudioClips = s.audioClips || [];
      state.edSpeed = s.speed || 1;
      qsa('#edSpeedPills .seg-pill').forEach((x) => x.classList.toggle('active', parseFloat(x.dataset.spd) === state.edSpeed));
      if (state.edSegments.length && !state.edSegments.some((x) => x.id === state.edSelectedSegId)) {
        state.edSelectedSegId = state.edSegments[0].id;
      }
      renderNleTimeline();
      renderClipInspector();
      syncAllMonitorOverlays(state.edPlayheadTl);
    } catch (_) {}
  }

  function undoEd() {
    if (state.edHistoryIdx <= 0) return;
    state.edHistoryIdx -= 1;
    restoreEditorSnapshot(state.edHistory[state.edHistoryIdx]);
    syncUndoRedoBtns();
    toast('Действие отменено');
  }

  function redoEd() {
    if (state.edHistoryIdx >= state.edHistory.length - 1) return;
    state.edHistoryIdx += 1;
    restoreEditorSnapshot(state.edHistory[state.edHistoryIdx]);
    syncUndoRedoBtns();
    toast('Действие возвращено');
  }

  function syncUndoRedoBtns() {
    if ($('edUndoBtn')) $('edUndoBtn').disabled = state.edHistoryIdx <= 0;
    if ($('edRedoBtn')) $('edRedoBtn').disabled = state.edHistoryIdx >= state.edHistory.length - 1;
  }

  // ---------------- Resizable Splitter & Modes ----------------

  function initSplitter() {
    const savedW = parseInt(safeStore.get('lm_inspector_w', '500'), 10);
    if (!isNaN(savedW) && savedW >= 360 && savedW <= 760) {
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
        const maxW = Math.max(440, Math.min(760, window.innerWidth - 400));
        const w = Math.max(360, Math.min(maxW, Math.round(e.clientX)));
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
        document.documentElement.style.setProperty('--inspector-w', '500px');
        safeStore.set('lm_inspector_w', '500');
        toast('Ширина панелей сброшена');
      });
    }

    $('toggleInspectorBtn').addEventListener('click', () => {
      toggleInspectorCollapse();
    });
  }

  function toggleInspectorCollapse() {
    const collapsed = document.body.classList.toggle('inspector-collapsed');
    $('toggleInspectorBtn').classList.toggle('active', collapsed);
    if ($('edWideTimelineBtn')) {
      $('edWideTimelineBtn').classList.toggle('accent', collapsed);
      $('edWideTimelineBtn').textContent = collapsed ? 'Панель' : 'Шире';
    }
    safeStore.set('lm_inspector_collapsed', collapsed ? '1' : '0');
  }

  function setMode(mode, switchToCreateOnMobile = true) {
    if (!['video', 'image', 'montage', 'auto'].includes(mode)) return;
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
    if ($('paneAuto')) $('paneAuto').classList.toggle('active', mode === 'auto');

    syncDockButtons();
    syncStageVisibility();
    if (mode === 'montage') {
      if (!state.sfxLoaded && state.authed) loadSfxLibrary();
      if (!state.lutsLoaded && state.authed) loadUserLuts();
      renderV1GalleryStrip();
      renderOverlayGalleryStrip();
      renderMontageQuickPicks();
      renderNleTimeline();
      if ($('vaultCol')) $('vaultCol').scrollTop = 0;
    } else {
      if (state.edPlaying) stopEditorPlayback();
      if (mode === 'auto') {
        if (!state.lutsLoaded && state.authed) loadUserLuts();
        renderAutoGalleryStrip();
        syncAutoLutOptions();
      }
    }
  }

  function setMobileView(view) {
    state.mobileView = view;
    document.body.dataset.mobileView = view;
    syncDockButtons();
    if (view === 'gallery' && state.edPlaying) stopEditorPlayback();
  }

  function setEdTab(tab) {
    if (!['cut', 'titles', 'audio', 'color'].includes(tab)) return;
    state.edTab = tab;
    document.body.dataset.edTab = tab;
    qsa('#edToolTabs .ed-tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.edtab === tab));
    $('edPaneCut').classList.toggle('active', tab === 'cut');
    $('edPaneTitles').classList.toggle('active', tab === 'titles');
    $('edPaneAudio').classList.toggle('active', tab === 'audio');
    $('edPaneColor').classList.toggle('active', tab === 'color');
    if (tab === 'audio' && !state.sfxLoaded && state.authed) loadSfxLibrary();
    if (tab === 'color' && !state.lutsLoaded && state.authed) loadUserLuts();
    syncStageVisibility();
  }

  function syncDockButtons() {
    const isGal = state.mobileView === 'gallery';
    $('dockVideo').classList.toggle('active', !isGal && state.mode === 'video');
    $('dockImage').classList.toggle('active', !isGal && state.mode === 'image');
    $('dockMontage').classList.toggle('active', !isGal && state.mode === 'montage');
    if ($('dockAuto')) $('dockAuto').classList.toggle('active', !isGal && state.mode === 'auto');
    $('dockGallery').classList.toggle('active', isGal);
  }

  function syncStageVisibility() {
    const showEd = state.mode === 'montage';
    $('editorMonitor').classList.toggle('show', showEd);
    if (showEd) {
      $('cinemaStage').classList.remove('show');
      if ($('studioWelcomeHero')) $('studioWelcomeHero').classList.remove('show');
      renderMontageQuickPicks();
    } else {
      renderCinemaStage();
    }
  }

  // ---------------- Settings Modal ----------------

  async function openSettingsModal() {
    $('settingsModal').classList.add('open');
    if ($('setPrMsg')) $('setPrMsg').textContent = '';
    if ($('setProRouterInput')) $('setProRouterInput').value = '';
    $('setGemMsg').textContent = '';
    $('setGeminiInput').value = '';
    $('setFalInput').value = '';
    try { applySettingsStatus(await api('/api/settings')); }
    catch (err) { $('setGemMsg').textContent = err.message; }
  }

  function closeSettingsModal() { $('settingsModal').classList.remove('open'); }

  function applySettingsStatus(s) {
    if (!s) return;
    if ($('setPrStatus')) {
      $('setPrStatus').textContent = s.prorouter_configured ? `Активен (${s.prorouter_masked})` : 'Не задан';
      $('setPrStatus').style.color = s.prorouter_configured ? 'var(--green)' : 'var(--text-3)';
    }
    if ($('clearProRouterBtn')) $('clearProRouterBtn').style.display = s.prorouter_source === 'ui' ? '' : 'none';
    $('setGemStatus').textContent = s.gemini_configured ? `Активен (${s.gemini_masked})` : 'Не задан';
    $('setGemStatus').style.color = s.gemini_configured ? 'var(--green)' : 'var(--text-3)';
    $('clearGeminiBtn').style.display = s.gemini_source === 'ui' ? '' : 'none';
    $('setFalStatus').textContent = s.fal_configured ? `Активен (${s.fal_masked})` : 'Не задан';
    $('setFalStatus').style.color = s.fal_configured ? 'var(--green)' : 'var(--text-3)';
  }

  async function testProRouterKey() {
    const key = ($('setProRouterInput') ? $('setProRouterInput').value : '').trim();
    const msg = $('setPrMsg');
    if (msg) { msg.style.color = 'var(--text-2)'; msg.textContent = 'Проверяем подключение к ProRouter…'; }
    if ($('testProRouterBtn')) $('testProRouterBtn').disabled = true;
    try {
      const res = await api('/api/settings/test-prorouter', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prorouter_api_key: key || null }),
      });
      if (msg) { msg.style.color = 'var(--green)'; msg.textContent = res.message || 'Ключ ProRouter подтверждён'; }
    } catch (err) {
      if (msg) { msg.style.color = 'var(--red)'; msg.textContent = err.message; }
    } finally {
      if ($('testProRouterBtn')) $('testProRouterBtn').disabled = false;
    }
  }

  async function testGeminiKey() {
    const key = $('setGeminiInput').value.trim();
    const msg = $('setGemMsg');
    msg.style.color = 'var(--text-2)';
    msg.textContent = 'Проверяем подключение к Gemini…';
    $('testGeminiBtn').disabled = true;
    try {
      const res = await api('/api/settings/test-gemini', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gemini_api_key: key || null }),
      });
      msg.style.color = 'var(--green)';
      msg.textContent = res.message || 'Ключ Gemini подтверждён';
    } catch (err) { msg.style.color = 'var(--red)'; msg.textContent = err.message; }
    finally { $('testGeminiBtn').disabled = false; }
  }

  async function saveApiSettings() {
    const pr = ($('setProRouterInput') ? $('setProRouterInput').value : '').trim();
    const gem = $('setGeminiInput').value.trim();
    const fal = $('setFalInput').value.trim();
    if (!pr && !gem && !fal) { closeSettingsModal(); return; }
    $('saveSettingsBtn').disabled = true;
    try {
      const payload = {};
      if (pr) payload.prorouter_api_key = pr;
      if (gem) payload.gemini_api_key = gem;
      if (fal) payload.fal_key = fal;
      applySettingsStatus(await api('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }));
      await refreshAll();
      toast('API-ключи сохранены и активированы');
      closeSettingsModal();
    } catch (err) { $('setGemMsg').style.color = 'var(--red)'; $('setGemMsg').textContent = err.message; }
    finally { $('saveSettingsBtn').disabled = false; }
  }

  // ---------------- Engine & Dynamic Generation Modes ----------------

  function curEngineCfg() { return state.engines[state.engine] || DEFAULT_ENGINES.happywan; }
  function curModelId() {
    const cfg = curEngineCfg();
    const list = cfg.models || [];
    if (!list.length) return '';
    const saved = state.engineModels[state.engine];
    if (saved && list.some((m) => m.id === saved)) return saved;
    return cfg.default_model || list[0].id;
  }
  function curModelCfg() {
    const cfg = curEngineCfg();
    const list = cfg.models || [];
    if (!list.length) return cfg;
    const mid = curModelId();
    return list.find((m) => m.id === mid) || list[0] || cfg;
  }
  function getMaxVideoPhotos() { return (curModelCfg().max_images) || (curEngineCfg().max_images) || (state.engine === 'happywan' ? 50 : (state.engine === 'seedance' ? 9 : 4)); }
  function getMaxVideoAudios() { const n = curModelCfg().max_audios; return typeof n === 'number' ? n : (state.engine === 'happywan' ? 10 : 2); }

  function updateMediaCountUI() {
    const maxP = getMaxVideoPhotos();
    const mc = curModelCfg();
    const label = mc.label || curEngineCfg().name;
    const pill = $('mediaCountPill');
    if (pill) pill.textContent = `${state.videoPhotos.length} / ${maxP} фото`;
    const hint = $('videoPhotoLimitHint');
    if (hint) hint.textContent = `До ${maxP} фото (${label}) · клик по фото вставляет @Image в промпт`;
  }

  function syncResolutionPills() {
    const mc = curModelCfg();
    const allowed = mc.resolutions || ['480P', '720P', '1080P'];
    if (!allowed.includes(state.videoRes)) {
      state.videoRes = allowed.includes('720P') ? '720P' : (allowed.includes('1080P') ? '1080P' : allowed[0]);
    }
    qsa('#resPills .seg-pill').forEach((p) => {
      const ok = allowed.includes(p.dataset.res);
      p.classList.toggle('is-unavail', !ok);
      p.classList.toggle('active', p.dataset.res === state.videoRes);
    });
  }

  function applyActiveModelLimits() {
    const mc = curModelCfg();
    const durInput = $('duration');
    const minD = mc.min_duration || 3;
    const maxD = mc.max_duration || 15;
    const defD = mc.default_duration || 5;
    durInput.min = minD;
    durInput.max = maxD;
    const curDur = Math.max(minD, Math.min(maxD, parseInt(durInput.value, 10) || defD));
    durInput.value = curDur;
    $('durVal').textContent = curDur;
    const m1 = Math.round(minD + (maxD - minD) / 3);
    const m2 = Math.round(minD + ((maxD - minD) * 2) / 3);
    $('durTicks').innerHTML = `<span>${minD}с</span><span>${m1}с</span><span>${m2}с</span><span>${maxD}с</span>`;
    clampCameraCues(curDur);
    const modes = mc.modes || curEngineCfg().modes || [];
    if (!modes.some((m) => m.id === state.genMode)) state.genMode = (modes[0] && modes[0].id) || 'r2v';
    syncResolutionPills();
    renderGenModes();
    applyGenModeUI();
    updateMediaCountUI();
    updateVideoPrice();
  }

  function renderEngineModels() {
    const bar = $('engineModelBar');
    if (!bar) return;
    const cfg = curEngineCfg();
    const list = cfg.models || [];
    if (!list.length) {
      bar.style.display = 'none';
      bar.innerHTML = '';
      return;
    }
    const activeId = curModelId();
    state.engineModels[state.engine] = activeId;
    bar.style.display = '';
    bar.innerHTML = list.map((m) => (
      `<button type="button" class="model-pick-btn${m.id === activeId ? ' active' : ''}" data-mid="${esc(m.id)}">` +
      `<span class="model-pick-name">${esc(m.label)}</span>` +
      `<span class="model-pick-sub">${esc(m.sub || '')}</span>` +
      `</button>`
    )).join('');
    bar.querySelectorAll('.model-pick-btn').forEach((btn) => btn.addEventListener('click', () => {
      const mid = btn.dataset.mid;
      state.engineModels[state.engine] = mid;
      safeStore.set(state.engine === 'kling' ? 'klingModel' : 'seedanceModel', mid);
      bar.querySelectorAll('.model-pick-btn').forEach((b) => b.classList.toggle('active', b === btn));
      applyActiveModelLimits();
      haptic('light');
    }));
  }

  function selectEngine(engKey) {
    if (!state.engines[engKey]) return;
    state.engine = engKey;
    document.body.dataset.engine = engKey;
    qsa('#engineDeck .eng-card').forEach((c) => c.classList.toggle('active', c.dataset.eng === engKey));
    renderEngineModels();
    applyActiveModelLimits();
  }

  function renderGenModes() {
    const mc = curModelCfg();
    const bar = $('genModeBar');
    const modes = mc.modes || curEngineCfg().modes || [];
    bar.dataset.count = String(modes.length);
    bar.innerHTML = modes.map((m) => `<button type="button" class="gmode-btn${m.id === state.genMode ? ' active' : ''}" data-gmode="${esc(m.id)}">${esc(m.label)}</button>`).join('');
    bar.querySelectorAll('.gmode-btn').forEach((btn) => btn.addEventListener('click', () => {
      state.genMode = btn.dataset.gmode;
      bar.querySelectorAll('.gmode-btn').forEach((b) => b.classList.toggle('active', b === btn));
      applyGenModeUI();
      haptic('light');
    }));
  }

  function applyGenModeUI() {
    const mc = curModelCfg();
    const modes = mc.modes || curEngineCfg().modes || [];
    const modeObj = modes.find((m) => m.id === state.genMode) || modes[0];
    $('genModeHint').textContent = modeObj ? modeObj.hint : '';
    const eng = state.engine;
    const mid = curModelId();
    const gm = state.genMode;
    const mediaCard = $('mediaCard');
    const srcSlot = $('srcVideoSlot');
    const dualSlot = $('dualFrameSlot');
    const multiSlot = $('multiPhotoSlot');
    const audioWrap = $('audioRefWrap');
    const titleEl = $('mediaCardTitle');
    const srcTitleEl = $('srcVideoTitle');
    const srcHintEl = $('srcVideoHint');
    const ctaText = $('startVideoText');

    if (gm === 't2v') { mediaCard.style.display = 'none'; ctaText.textContent = 'Создать видео по тексту'; return; }
    mediaCard.style.display = '';
    if (gm === 'i2v') {
      titleEl.textContent = 'Кадр А (Старт) → Кадр Б (Финал)';
      srcSlot.style.display = 'none'; dualSlot.style.display = ''; multiSlot.style.display = 'none'; audioWrap.style.display = 'none';
      ctaText.textContent = 'Анимировать кадр';
    } else if (gm === 'v2v_edit') {
      if (mid === 'kling-v3-motion-control') {
        titleEl.textContent = 'Motion Control: 1 видео движения + 1 фото персонажа';
        if (srcTitleEl) srcTitleEl.textContent = 'Видео с движением (MP4 / MOV)';
        if (srcHintEl) srcHintEl.textContent = 'Движение из этого ролика перенесётся на фото ниже';
        ctaText.textContent = 'Перенести движение';
      } else {
        titleEl.textContent = eng === 'kling' ? `${mc.label || 'Kling'}: видео + референс-фото` : 'Исходное видео для редактирования';
        if (srcTitleEl) srcTitleEl.textContent = 'Исходное видео (MP4 / MOV)';
        if (srcHintEl) srcHintEl.textContent = 'Загрузи с ПК / телефона или нажми «V2V» в галерее';
        ctaText.textContent = 'Редактировать видео';
      }
      srcSlot.style.display = ''; dualSlot.style.display = 'none'; multiSlot.style.display = ''; audioWrap.style.display = 'none';
    } else if (gm === 'extend') {
      titleEl.textContent = 'Исходное видео для продления';
      if (srcTitleEl) srcTitleEl.textContent = 'Исходное видео для продления (MP4 / MOV)';
      if (srcHintEl) srcHintEl.textContent = 'Модель продолжит сцену после финала этого клипа';
      srcSlot.style.display = ''; dualSlot.style.display = 'none'; multiSlot.style.display = 'none'; audioWrap.style.display = 'none';
      ctaText.textContent = 'Продлить видео';
    } else {
      if (srcTitleEl) srcTitleEl.textContent = 'Референс-видео (MP4 / MOV, опц.)';
      if (srcHintEl) srcHintEl.textContent = 'Движение, камера или персонаж · клик @Video1 вставит в промпт';
      if (eng === 'seedance') { titleEl.textContent = `${mc.label || 'Seedance'} · референсы (@Image1 · @Video1 · @Audio1)`; srcSlot.style.display = ''; dualSlot.style.display = 'none'; multiSlot.style.display = ''; audioWrap.style.display = ''; }
      else if (eng === 'kling') {
        const allowVid = mid !== 'kling-4.5-preview';
        titleEl.textContent = allowVid ? `${mc.label || 'Kling'} · фото и видео-референсы` : `${mc.label || 'Kling 4.5'} · фото-референсы`;
        srcSlot.style.display = allowVid ? '' : 'none'; dualSlot.style.display = 'none'; multiSlot.style.display = ''; audioWrap.style.display = 'none';
      }
      else { titleEl.textContent = 'Мульти-референсы (@Image1 · @Video1 · @Audio1)'; srcSlot.style.display = ''; dualSlot.style.display = 'none'; multiSlot.style.display = ''; audioWrap.style.display = ''; }
      ctaText.textContent = 'Создать видео';
    }
  }

  function updateVideoPrice() {
    const mc = curModelCfg();
    const label = mc.label || curEngineCfg().name;
    const dur = parseInt($('duration').value, 10) || mc.default_duration || 5;
    $('videoPriceLabel').textContent = `Оценка рендера (${label})`;
    if (mc.flat_price) {
      $('videoPriceLine').textContent = `~$${Number(mc.flat_price).toFixed(2)}`;
    } else {
      const rate = (mc.prices && mc.prices[state.videoRes]) || 0.14;
      $('videoPriceLine').textContent = `$${(rate * dur).toFixed(2)}`;
    }
  }

  function updateNanoPrice() {
    let price = 0.04;
    if (state.nanoTier === 'seedream') price = state.nanoRes === '4K' ? 0.08 : 0.05;
    else if (state.nanoTier === 'pro') price = state.nanoRes === '4K' ? 0.24 : 0.14;
    $('nanoPriceLine').textContent = `~$${price.toFixed(2)}`;
  }

  // ---------------- Optical Camera Radar, Lens/Pace & Transitions ----------------

  function getCameraPosForMove(move, u) {
    // Returns normalized (x, y) on radar canvas around center (0, 0)
    switch (move) {
      case 'dolly_in':      return { x: 0, y: 0.78 - 0.56 * u };
      case 'dolly_out':     return { x: 0, y: 0.22 + 0.58 * u };
      case 'orbit_360':     return { x: Math.sin(u * Math.PI * 2) * 0.62, y: Math.cos(u * Math.PI * 2) * 0.56 };
      case 'fpv_drone':     return { x: -0.7 + 1.4 * u, y: 0.65 - 0.85 * Math.sin(u * Math.PI) };
      case 'crash_zoom':    return { x: 0, y: u < 0.6 ? 0.75 : 0.75 - ((u - 0.6) / 0.4) * 0.56 };
      case 'crane_up':      return { x: 0.18 * u, y: 0.68 - 0.52 * u };
      case 'handheld':      return { x: Math.sin(u * 14) * 0.14, y: 0.48 + Math.cos(u * 11) * 0.08 };
      case 'bullet_time':   return { x: Math.sin((u - 0.5) * 2.1) * 0.68, y: Math.cos((u - 0.5) * 2.1) * 0.56 };
      case 'tracking_side': return { x: -0.68 + 1.36 * u, y: 0.52 };
      default:              return { x: 0, y: 0.58 };
    }
  }

  function startCameraRadarLoop() {
    const canvas = $('camVizCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const paceMul = { slow: 0.65, cinematic: 1.0, dynamic: 1.55 };

    const draw = (ts) => {
      requestAnimationFrame(draw);
      const sheet = $('cameraSheet');
      if (!sheet || !sheet.classList.contains('open')) return;
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth || 360;
      const h = canvas.clientHeight || 104;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * 0.48;
      const rx = w * 0.34;
      const ry = h * 0.37;

      // Monochrome ARRI / Sony Cinema Viewfinder Rings & Crosshair
      ctx.strokeStyle = 'rgba(255,255,255,0.07)';
      ctx.lineWidth = 1;
      [0.36, 0.70, 1.0].forEach((r) => {
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx * r, ry * r, 0, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.12, cy); ctx.lineTo(cx + rx * 1.12, cy);
      ctx.moveTo(cx, cy - ry * 1.12); ctx.lineTo(cx, cy + ry * 1.12);
      ctx.stroke();

      // Focal Subject center marker (clean monochrome titanium)
      ctx.fillStyle = '#e5e7eb';
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.32)';
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.arc(cx, cy, 8.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      const dur = Math.max(2, parseInt($('duration').value, 10) || 5);
      const speed = paceMul[state.cameraPace] || 1.0;
      const cycle = ((ts * 0.001 * speed) % Math.max(2.6, Math.min(7, dur))) / Math.max(2.6, Math.min(7, dur));
      const curSec = cycle * dur;

      // Draw dashed monochrome trajectory path for all cues
      const cues = state.cameraCues;
      if (cues.length) {
        ctx.strokeStyle = 'rgba(229,231,235,0.52)';
        ctx.lineWidth = 1.25;
        ctx.setLineDash([4, 4]);
        cues.forEach((c) => {
          ctx.beginPath();
          for (let s = 0; s <= 24; s++) {
            const p = getCameraPosForMove(c.move, s / 24);
            const px = cx + p.x * rx;
            const py = cy + p.y * ry;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        });
        ctx.setLineDash([]);

        let activeCue = cues[cues.length - 1];
        for (const c of cues) {
          if (curSec >= c.start && curSec <= c.end) { activeCue = c; break; }
        }
        const span = Math.max(0.2, activeCue.end - activeCue.start);
        const u = Math.max(0, Math.min(1, (curSec - activeCue.start) / span));
        const pos = getCameraPosForMove(activeCue.move, u);
        const camX = cx + pos.x * rx;
        const camY = cy + pos.y * ry;

        const ang = Math.atan2(cy - camY, cx - camX);
        const fov = state.cameraLens === '24mm' ? 0.56 : (state.cameraLens === '85mm' ? 0.22 : (state.cameraLens === 'macro' ? 0.16 : 0.36));
        ctx.fillStyle = 'rgba(255,255,255,0.11)';
        ctx.beginPath();
        ctx.moveTo(camX, camY);
        ctx.lineTo(camX + Math.cos(ang - fov) * 34, camY + Math.sin(ang - fov) * 34);
        ctx.lineTo(camX + Math.cos(ang + fov) * 34, camY + Math.sin(ang + fov) * 34);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(camX, camY, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        $('camRadarMoveTag').textContent = `${(CAM_LABELS[activeCue.move] || '').toUpperCase()} · ${curSec.toFixed(1)}S`;
      } else {
        $('camRadarMoveTag').textContent = 'AUTO CINEMA';
      }

      const lensLabel = state.cameraLens ? `${state.cameraLens.toUpperCase()} LENS` : 'AUTO LENS';
      const paceLabel = state.cameraPace === 'slow' ? 'SLOW' : (state.cameraPace === 'dynamic' ? 'DYNAMIC' : 'CINEMA');
      $('camRadarLensTag').textContent = `${lensLabel} · ${paceLabel}`;
      ctx.restore();
    };
    requestAnimationFrame(draw);
  }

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

  function insertCameraTagIntoPrompt(move) {
    const label = CAM_LABELS[move];
    if (!label) return;
    const ta = $('videoPrompt');
    if (!ta) return;
    const tag = `[Камера: ${label}]`;
    const val = ta.value || '';
    const start = typeof ta.selectionStart === 'number' ? ta.selectionStart : val.length;
    const end = typeof ta.selectionEnd === 'number' ? ta.selectionEnd : val.length;
    const before = val.slice(0, start);
    const after = val.slice(end);
    const padL = before && !/\s$/.test(before) ? ' ' : '';
    const padR = after && !/^\s/.test(after) ? ' ' : ' ';
    const nextVal = `${before}${padL}${tag}${padR}${after}`;
    ta.value = nextVal.trimEnd() + (after ? '' : ' ');
    $('videoPromptCount').textContent = ta.value.length;
    ta.focus();
    const pos = (before + padL + tag + padR).length;
    try { ta.setSelectionRange(pos, pos); } catch (_) {}
    haptic('light');
    toast(`Вставлено в промпт: ${tag}`);
  }

  function insertAllCameraCuesIntoPrompt() {
    if (!state.cameraCues.length) {
      toast('Сначала выбери движение камеры или нажми «+ В промпт» на карточке');
      return;
    }
    const ta = $('videoPrompt');
    if (!ta) return;
    const parts = state.cameraCues.map((c) => `[Камера: ${CAM_LABELS[c.move] || c.move}]`);
    const snippet = parts.join(' → ');
    const cur = ta.value.trim();
    ta.value = cur ? `${cur}\n${snippet} ` : `${snippet} `;
    $('videoPromptCount').textContent = ta.value.length;
    ta.focus();
    haptic('light');
    toast('Теги камеры вставлены в сценарий');
  }

  function addCameraCue(move) {
    if (!CAM_LABELS[move]) return;
    if (state.cameraCues.length >= 4) { toast('Максимум 4 движения камеры на один ролик'); return; }
    const dur = Math.max(2, parseInt($('duration').value, 10) || 5);
    let start = 0;
    let end = Math.min(dur, Math.max(2, Math.round((dur / 2) * 2) / 2));
    if (state.cameraCues.length > 0) {
      const last = state.cameraCues[state.cameraCues.length - 1];
      if (last.end < dur - 0.5) { start = last.end; end = dur; }
      else {
        const mid = Math.round(((last.start + last.end) / 2) * 2) / 2;
        if (mid > last.start && mid < last.end) { last.end = mid; start = mid; end = dur; }
        else { start = Math.max(0, dur - 2); end = dur; }
      }
    }
    state.cameraCues.push({ move, start: Math.round(start * 10) / 10, end: Math.round(end * 10) / 10, transition: 'smooth' });
    renderCameraCues();
    haptic('light');
  }

  function buildCameraCuesPayload() {
    if (state.cameraCues.length) {
      return state.cameraCues.map((c, idx) => ({
        ...c,
        ...(idx === 0 && state.cameraLens ? { lens: state.cameraLens } : {}),
        ...(idx === 0 && state.cameraPace ? { pace: state.cameraPace } : {}),
      }));
    }
    if (state.cameraLens || state.cameraPace !== 'cinematic') {
      return [{ move: '', start: 0, end: parseInt($('duration').value, 10) || 5, lens: state.cameraLens, pace: state.cameraPace }];
    }
    return [];
  }

  function compileAiCameraPreview() {
    const bits = [];
    if (state.cameraLens && CAM_LENS_EN[state.cameraLens]) bits.push(CAM_LENS_EN[state.cameraLens]);
    if (state.cameraPace && CAM_PACE_EN[state.cameraPace]) bits.push(CAM_PACE_EN[state.cameraPace]);
    const prefix = bits.length ? `${bits.join('. ')}. ` : '';

    if (!state.cameraCues.length) return prefix ? `Cinematography: ${prefix.trim()}` : '';
    if (state.cameraCues.length === 1) {
      const c0 = state.cameraCues[0];
      return `Cinematography (${c0.start}s-${c0.end}s): ${prefix}Execute a ${CAM_PROMPTS_EN[c0.move]}, maintaining natural camera inertia and smooth motion.`;
    }
    const parts = state.cameraCues.map((c, idx) => {
      const span = `(${c.start}s-${c.end}s)`;
      const noteTxt = c.note ? ` [${c.note}]` : '';
      if (idx === 0) return `Start ${span} with a ${CAM_PROMPTS_EN[c.move]}${noteTxt}`;
      const tr = CAM_TRANSITIONS.find((x) => x.id === c.transition) || CAM_TRANSITIONS[0];
      return `${tr.en} ${span} a ${CAM_PROMPTS_EN[c.move]}${noteTxt}`;
    });
    return `Cinematography & camera choreography: ${prefix}${parts.join('; ')}. Maintain coherent subject identity and visual continuity.`;
  }

  function updateCinemaBoostBadge() {
    const badge = $('cinemaBoostBadge');
    if (!badge) return;
    const parts = [];
    if (state.cinemaBoost && state.cinemaBoost !== 'off') {
      parts.push((CINEMA_BOOST_PRESETS[state.cinemaBoost] || {}).label || state.cinemaBoost);
    }
    const lookCnt = ['light', 'lens', 'stock', 'comp'].filter((k) => Boolean(state.sceneLook[k])).length;
    if (lookCnt) parts.push(`${lookCnt} стиль`);
    if (state.cameraCues.length) parts.push(`${state.cameraCues.length} мом.`);
    badge.textContent = parts.length ? parts.join(' · ') : 'Выкл';
    badge.style.color = parts.length ? '#f5f5f7' : 'var(--text-3)';
  }

  function renderQuickCues() {
    const wrap = $('qcChips');
    const clr = $('quickCueClearBtn');
    if (clr) clr.style.display = state.cameraCues.length ? '' : 'none';
    if (!wrap) return;
    if (!state.cameraCues.length) {
      wrap.innerHTML = '';
      updateCinemaBoostBadge();
      return;
    }
    wrap.innerHTML = state.cameraCues.map((c, idx) => `
      <span class="qc-chip">
        <b>${c.start}–${c.end}с</b>
        ${esc(CAM_LABELS[c.move] || c.move)}
        ${c.note ? `<span>· ${esc(c.note)}</span>` : ''}
        <button type="button" data-qcrm="${idx}" title="Убрать">×</button>
      </span>
    `).join('');
    wrap.querySelectorAll('[data-qcrm]').forEach((b) => {
      b.addEventListener('click', () => {
        state.cameraCues.splice(parseInt(b.dataset.qcrm, 10), 1);
        renderCameraCues();
      });
    });
    updateCinemaBoostBadge();
  }

  function addQuickTimedCue() {
    if (state.cameraCues.length >= 4) { toast('Максимум 4 момента на один ролик'); return; }
    const dur = Math.max(2, parseInt($('duration').value, 10) || 5);
    const tIn = $('qcTimeIn');
    const move = ($('qcMoveSel') && $('qcMoveSel').value) || 'dolly_in';
    const note = ($('qcNoteIn') ? $('qcNoteIn').value : '').trim().slice(0, 80);
    const start = Math.round(Math.max(0, Math.min(dur - 0.5, parseFloat(tIn ? tIn.value : '0') || 0)) * 2) / 2;
    state.cameraCues.push({ move, start, end: dur, transition: 'smooth', note });
    state.cameraCues.sort((a, b) => a.start - b.start);
    for (let i = 0; i < state.cameraCues.length; i++) {
      const nextSt = i + 1 < state.cameraCues.length ? state.cameraCues[i + 1].start : dur;
      state.cameraCues[i].end = Math.max(state.cameraCues[i].start + 0.5, Math.min(dur, nextSt));
    }
    if ($('qcNoteIn')) $('qcNoteIn').value = '';
    if (tIn) tIn.value = String(Math.min(dur - 0.5, Math.round((start + Math.max(1.5, dur / 3)) * 2) / 2));
    renderCameraCues();
    haptic('light');
    toast(`Момент добавлен: ${start}с · ${CAM_LABELS[move] || move}`);
  }

  // Quiet Smart Prompt Check (shows ONLY when ratio/duration mismatch, celebrity face-block risk, or unused @Image1)
  function renderPromptAssist() {
    const bar = $('promptAssistBar');
    if (!bar) return;
    const text = ($('videoPrompt') ? $('videoPrompt').value : '').trim();
    if (!text) {
      bar.classList.remove('show');
      bar.innerHTML = '';
      return;
    }

    const chips = [];
    // 1. Detect Ratio & Duration mismatch vs studio controls
    const cfg = curEngineCfg();
    const rMatch = text.match(/\b(16:9|9:16|1:1|3:4|4:3|21:9)\b/);
    const wantRatio = rMatch ? rMatch[1] : null;
    const dMatch = text.match(/(?:duration|длительность)?\s*[:=]?\s*(?:\d{1,2}\s*[–-]\s*)?(\d{1,2})\s*(?:seconds?|secs?|sec|секунд[ы]?|сек\b)/i);
    let wantDur = dMatch ? parseInt(dMatch[1], 10) : null;
    if (wantDur !== null) wantDur = Math.max(cfg.min_duration, Math.min(cfg.max_duration, wantDur));
    const curDur = parseInt($('duration').value, 10) || cfg.default_duration;
    const ratioDiff = wantRatio && wantRatio !== state.videoRatio;
    const durDiff = wantDur !== null && Math.abs(wantDur - curDur) >= 2;
    if (ratioDiff || durDiff) {
      const lblParts = [];
      if (ratioDiff) lblParts.push(wantRatio);
      if (durDiff) lblParts.push(`${wantDur}с`);
      chips.push(`<button type="button" class="pa-chip" data-pa="sync" data-pr="${esc(wantRatio || '')}" data-pd="${wantDur || ''}">Подогнать под текст: ${lblParts.join(' · ')}</button>`);
    }

    // 2. Detect public-figure / celebrity name (prevents FaceDetectionSuspect paid error!)
    for (let i = 0; i < CELEBRITY_SAFE_MAP.length; i++) {
      const rule = CELEBRITY_SAFE_MAP[i];
      rule.re.lastIndex = 0;
      const m = rule.re.exec(text);
      if (m) {
        const foundName = rule.name || m[0];
        chips.push(`<button type="button" class="pa-chip warn" data-pa="safe-celeb" data-cidx="${i}" title="Нейросеть часто блокирует имена реальных людей (FaceDetectionSuspect). Клик — безопасно заменить">Риск блока лиц (${esc(foundName)}) · Заменить</button>`);
        break;
      }
    }

    // 3. Detect uploaded @Image1 not mentioned in prompt (in r2v mode)
    if (state.genMode === 'r2v' && state.videoPhotos.length > 0 && !/@image1\b/i.test(text)) {
      chips.push(`<button type="button" class="pa-chip" data-pa="add-img1">+ Упомянуть @Image1</button>`);
    }

    if (!chips.length) {
      bar.classList.remove('show');
      bar.innerHTML = '';
      return;
    }

    bar.innerHTML = chips.join('');
    bar.classList.add('show');
    bar.querySelectorAll('[data-pa]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.pa;
        if (act === 'sync') {
          if (btn.dataset.pr) {
            state.videoRatio = btn.dataset.pr;
            qsa('#videoRatioPills .ratio-btn').forEach((b) => b.classList.toggle('active', b.dataset.vratio === state.videoRatio));
          }
          if (btn.dataset.pd) {
            const d = parseInt(btn.dataset.pd, 10);
            if (d) { $('duration').value = d; $('durVal').textContent = d; clampCameraCues(d); updateVideoPrice(); }
          }
          haptic('success');
          toast('Параметры студии синхронизированы с текстом');
          renderPromptAssist();
        } else if (act === 'safe-celeb') {
          const rule = CELEBRITY_SAFE_MAP[parseInt(btn.dataset.cidx, 10)];
          if (rule) {
            const ta = $('videoPrompt');
            ta.value = ta.value.replace(rule.re, rule.safe);
            $('videoPromptCount').textContent = ta.value.length;
            haptic('success');
            toast('Имя заменено на безопасное кино-описание');
            renderPromptAssist();
          }
        } else if (act === 'add-img1') {
          insertTokenAtPromptCursor($('videoPrompt'), '@Image1');
          renderPromptAssist();
        }
      });
    });
  }

  function renderCameraCues() {
    updateCameraTriggerSummary();
    renderQuickCues();
    const dur = Math.max(2, parseInt($('duration').value, 10) || 5);
    const activeMoves = new Set(state.cameraCues.map((c) => c.move));
    qsa('#cameraGrid .cam-card').forEach((c) => c.classList.toggle('active', activeMoves.has(c.dataset.cam)));

    const vis = $('camTrackVis');
    const list = $('camCueList');
    const prevEl = $('camAiPreview');

    if (!state.cameraCues.length) {
      vis.innerHTML = '';
      list.innerHTML = '<span style="font-size:11px;color:var(--text-3)">Выбери готовый сценарий выше или кликни по 3D-карточке — между планами появятся переходы и ползунок границы</span>';
      prevEl.textContent = compileAiCameraPreview();
      return;
    }

    let visHtml = state.cameraCues.map((c) => {
      const leftPct = Math.max(0, Math.min(100, (c.start / dur) * 100));
      const widthPct = Math.max(6, Math.min(100 - leftPct, ((c.end - c.start) / dur) * 100));
      return `<div class="cam-seg" style="left:${leftPct.toFixed(1)}%;width:${widthPct.toFixed(1)}%">${esc(CAM_LABELS[c.move] || c.move)} ${c.start}-${c.end}с</div>`;
    }).join('');

    // Draggable divider handles between consecutive camera cues!
    for (let i = 0; i < state.cameraCues.length - 1; i++) {
      const splitPct = Math.max(5, Math.min(95, (state.cameraCues[i].end / dur) * 100));
      visHtml += `<div class="cam-seg-handle" data-splitidx="${i}" style="left:${splitPct.toFixed(1)}%" title="Потяни, чтобы сдвинуть момент перехода"></div>`;
    }
    vis.innerHTML = visHtml;

    vis.querySelectorAll('.cam-seg-handle').forEach((h) => {
      const idx = parseInt(h.dataset.splitidx, 10);
      h.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        h.setPointerCapture(e.pointerId);
        const rect = vis.getBoundingClientRect();
        const onMove = (ev) => {
          const ratio = Math.max(0, Math.min(1, (ev.clientX - rect.left) / (rect.width || 1)));
          const prev = state.cameraCues[idx];
          const next = state.cameraCues[idx + 1];
          const t = Math.round(Math.max(prev.start + 0.5, Math.min(next.end - 0.5, ratio * dur)) * 2) / 2;
          prev.end = t;
          next.start = t;
          renderCameraCues();
        };
        const onUp = () => {
          h.removeEventListener('pointermove', onMove);
          h.removeEventListener('pointerup', onUp);
          h.removeEventListener('pointercancel', onUp);
        };
        h.addEventListener('pointermove', onMove);
        h.addEventListener('pointerup', onUp);
        h.addEventListener('pointercancel', onUp);
      });
    });

    let html = '';
    state.cameraCues.forEach((c, idx) => {
      if (idx > 0) {
        const opts = CAM_TRANSITIONS.map((t) => `<option value="${esc(t.id)}"${t.id === (c.transition || 'smooth') ? ' selected' : ''}>Переход: ${esc(t.label)}</option>`).join('');
        html += `<div class="cam-transition-row" data-tidx="${idx}"><span class="cam-transition-line"></span><select class="cue-tr-sel">${opts}</select></div>`;
      }
      html += `
        <div class="cam-cue-row" data-cidx="${idx}">
          <span class="cam-cue-name">${idx + 1}. ${esc(CAM_LABELS[c.move] || c.move)}</span>
          <div class="cam-cue-time">
            <span>с</span><input type="number" class="cue-st" min="0" max="${dur}" step="0.5" value="${c.start}">
            <span>до</span><input type="number" class="cue-en" min="0.5" max="${dur}" step="0.5" value="${c.end}"><span>с</span>
          </div>
          <button type="button" class="btn-xs danger cue-rm" style="padding:3px 6px" title="Убрать">${ICO.x}</button>
        </div>`;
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
      row.querySelector('.cue-rm').addEventListener('click', () => { state.cameraCues.splice(idx, 1); renderCameraCues(); });
    });
  }

  // ---------------- Media Slots, Audio Waveforms & Beat Detection ----------------

  // Cleanly append modifier text at the END on a new line, NEVER breaking words mid-cursor, and skip duplicates!
  function appendSnippetCleanly(ta, snippet) {
    if (!ta || !snippet) return false;
    const clean = String(snippet).trim();
    if (!clean) return false;
    const cur = (ta.value || '').trim();
    if (cur.toLowerCase().includes(clean.slice(0, Math.min(28, clean.length)).toLowerCase())) {
      return false;
    }
    ta.value = cur ? `${cur}\n${clean}` : clean;
    if (ta.id === 'videoPrompt') $('videoPromptCount').textContent = ta.value.length;
    if (ta.id === 'nanoPrompt') $('nanoPromptCount').textContent = ta.value.length;
    ta.focus();
    const pos = ta.value.length;
    try { ta.setSelectionRange(pos, pos); } catch (_) {}
    return true;
  }

  function insertTokenAtPromptCursor(ta, token, replaceFrom = null) {
    if (!ta || !token) return;
    const val = ta.value || '';
    const end = typeof ta.selectionEnd === 'number' ? ta.selectionEnd : val.length;
    const start = replaceFrom !== null && replaceFrom >= 0 ? replaceFrom : (typeof ta.selectionStart === 'number' ? ta.selectionStart : val.length);
    const before = val.slice(0, start);
    const after = val.slice(end);
    const padL = before && !/\s$/.test(before) ? ' ' : '';
    const padR = after && !/^\s/.test(after) ? ' ' : ' ';
    ta.value = `${before}${padL}${token}${padR}${after}`;
    if (ta.id === 'videoPrompt') $('videoPromptCount').textContent = ta.value.length;
    if (ta.id === 'nanoPrompt') $('nanoPromptCount').textContent = ta.value.length;
    ta.focus();
    const pos = (before + padL + token + padR).length;
    try { ta.setSelectionRange(pos, pos); } catch (_) {}
  }

  function renderPromptAssetTags() {
    const bar = $('promptAssetTags');
    if (!bar) return;
    const pills = [];
    state.videoPhotos.forEach((p, idx) => {
      const tag = `@Image${idx + 1}`;
      pills.push(`<button type="button" class="asset-tag-pill" data-instag="${tag}" title="Вставить ${tag} в промпт"><img src="${esc(p.url)}" alt=""><span>${tag}</span></button>`);
    });
    if (state.endPhoto && state.genMode === 'i2v') {
      pills.push(`<button type="button" class="asset-tag-pill" data-instag="@Image${state.videoPhotos.length + 1}" title="Финальный кадр Б"><img src="${esc(state.endPhoto.url)}" alt=""><span>Кадр Б</span></button>`);
    }
    if (state.sourceVideo) {
      pills.push(`<button type="button" class="asset-tag-pill" data-instag="@Video1" title="Вставить @Video1 в промпт"><span>@Video1</span></button>`);
    }
    state.videoAudios.forEach((a, idx) => {
      const tag = `@Audio${idx + 1}`;
      pills.push(`<button type="button" class="asset-tag-pill" data-instag="${tag}" title="Вставить ${tag} в промпт"><span>${tag}</span></button>`);
    });
    bar.innerHTML = pills.join('');
    bar.querySelectorAll('[data-instag]').forEach((b) => {
      b.addEventListener('click', () => {
        insertTokenAtPromptCursor($('videoPrompt'), b.dataset.instag);
        haptic('light');
        toast(`Вставлено ${b.dataset.instag}`);
      });
    });
  }

  function buildMentionCandidates(query) {
    const q = (query || '').toLowerCase();
    const items = [];
    state.videoPhotos.forEach((p, idx) => {
      items.push({ tag: `@Image${idx + 1}`, sub: p.name || `Фото #${idx + 1}`, thumb: p.url });
    });
    state.videoAudios.forEach((a, idx) => {
      items.push({ tag: `@Audio${idx + 1}`, sub: a.name || `Аудио #${idx + 1}`, thumb: '' });
    });
    if (state.sourceVideo) {
      items.push({ tag: '@Video1', sub: state.sourceVideo.name || 'Исходное видео', thumb: '' });
    }
    ['dolly_in', 'orbit_360', 'crash_zoom', 'crane_up', 'fpv_drone'].forEach((k) => {
      items.push({ tag: `[Камера: ${CAM_LABELS[k]}]`, sub: 'Движение камеры', thumb: '' });
    });
    if (!q) return items;
    return items.filter((it) => it.tag.toLowerCase().includes(q) || it.sub.toLowerCase().includes(q));
  }

  function closeMentionPopup() {
    state.mentionOpen = false;
    state.mentionStart = -1;
    state.mentionItems = [];
    const pop = $('mentionPopup');
    if (pop) { pop.classList.remove('open'); pop.innerHTML = ''; }
  }

  function updateMentionPopup() {
    const ta = $('videoPrompt');
    const pop = $('mentionPopup');
    if (!ta || !pop) return;
    const pos = typeof ta.selectionStart === 'number' ? ta.selectionStart : ta.value.length;
    const before = ta.value.slice(0, pos);
    const m = before.match(/(?:^|\s)(@[a-zA-Zа-яА-Я0-9_]*)$/);
    if (!m) { closeMentionPopup(); return; }
    const tokenTyped = m[1];
    const query = tokenTyped.slice(1);
    const items = buildMentionCandidates(query);
    if (!items.length) { closeMentionPopup(); return; }

    state.mentionOpen = true;
    state.mentionStart = pos - tokenTyped.length;
    state.mentionItems = items.slice(0, 12);
    if (state.mentionIdx >= state.mentionItems.length) state.mentionIdx = 0;

    pop.innerHTML = state.mentionItems.map((it, i) => `
      <button type="button" class="mention-item${i === state.mentionIdx ? ' active' : ''}" data-midx="${i}" role="option">
        ${it.thumb ? `<img src="${esc(it.thumb)}" alt="">` : ''}
        <span class="m-tag">${esc(it.tag)}</span>
        <span class="m-sub">${esc(it.sub)}</span>
      </button>
    `).join('');
    pop.classList.add('open');
    pop.querySelectorAll('.mention-item').forEach((btn) => {
      btn.addEventListener('mousedown', (e) => {
        e.preventDefault();
        pickMentionIndex(parseInt(btn.dataset.midx, 10));
      });
    });
  }

  function pickMentionIndex(idx) {
    const item = state.mentionItems[idx];
    if (!item) { closeMentionPopup(); return; }
    insertTokenAtPromptCursor($('videoPrompt'), item.tag, state.mentionStart);
    closeMentionPopup();
    haptic('light');
  }

  // ShotDeck Cinema Lookbook (26 Real 35mm GPT Image Cards + 5 Curated Film Moods)
  const SHOTDECK_LOOKS = {
    light: [
      { id: 'chiaroscuro', label: 'Chiaroscuro / Low-Key', desc: 'Жёсткий боковой луч и глубокие бархатные тени', tech: 'LOW-KEY · SPLIT', img: '/static/media/lookbook/chiaroscuro.webp', prompt: 'high-contrast chiaroscuro low-key lighting, hard single directional side key light carving dramatic deep velvety shadows across the face' },
      { id: 'neon_noir', label: 'Neon Noir Wet', desc: 'Мокрый асфальт, бирюза + красный неон и галяция', tech: 'NEON · HALATION', img: '/static/media/lookbook/neon_noir.webp', prompt: 'moody neon noir night rain lighting, glossy wet asphalt reflecting cyan-teal and crimson neon signage with subtle red film halation' },
      { id: 'golden_backlit', label: 'Golden Hour Backlit', desc: 'Контровое закатное солнце и золотой контур', tech: '3200K · BACKLIT', img: '/static/media/lookbook/golden_backlit.webp', prompt: 'warm golden hour backlit sunlight, luminous amber rim light glowing along shoulders and hair, floating dust motes, long low shadows' },
      { id: 'sodium_night', label: 'Sodium Vapor Night', desc: 'Ночная улица, янтарные натриевые фонари', tech: '2200K · SODIUM', img: '/static/media/lookbook/sodium_night.webp', prompt: 'gritty urban night street lit by warm 2200K amber sodium-vapor streetlights contrasting against deep slate-blue midnight shadows' },
      { id: 'overcast_soft', label: 'Overcast Soft (Fincher)', desc: 'Холодный рассеянный пасмурный свет и контроль теней', tech: 'SOFT · FINCHER', img: '/static/media/lookbook/overcast_soft.webp', prompt: 'cool desaturated overcast soft diffused daylight, Fincher-style restrained tonal palette, subtle controlled shadows and crisp micro-contrast' },
      { id: 'top_down', label: 'Overhead Top-Down', desc: 'Жёсткий верхний свет, глубокие тени под глазами', tech: 'TOP-DOWN · HARD', img: '/static/media/lookbook/top_down.webp', prompt: 'stark overhead top-down practical pool of light, dramatic sculptural shadows beneath brows and cheekbones, dark atmospheric falloff' },
      { id: 'practical_lights', label: 'Practical / Headlights', desc: 'Фары, лампа, неон и свет прямо внутри кадра', tech: 'PRACTICAL · MOTIVATED', img: '/static/media/lookbook/practical_lights.webp', prompt: 'motivated practical in-frame light sources, glowing car headlights and warm tungsten bedside lamp illuminating misty night air' },
      { id: 'direct_flash', label: 'Direct Flash', desc: 'Жёсткая вспышка в лоб, клиповый и документальный вайб', tech: 'ON-CAM · FLASH', img: '/static/media/lookbook/direct_flash.webp', prompt: 'raw direct on-camera xenon flash photography look, punchy specular highlights, tight crisp shadow behind subject, music-video 35mm energy' },
    ],
    lens: [
      { id: 'lens_16mm', label: '16mm Ultra-Wide', desc: 'Экстремально широкий угол и драматичная глубина', tech: '16MM · ULTRA-WIDE', img: '/static/media/lookbook/lens_16mm.webp', prompt: 'shot on 16mm ultra-wide cinema lens, dramatic exaggerated perspective, towering architectural lines and immersive spatial depth' },
      { id: 'lens_24mm_ana', label: '24mm Anamorphic', desc: 'Овальное боке и синие горизонтальные блики', tech: '24MM · ANAMORPHIC', img: '/static/media/lookbook/lens_24mm_ana.webp', prompt: 'shot on 24mm Panavision anamorphic cinema lens, stretched vertical oval bokeh, organic cyan horizontal lens flare streak, 2.39:1 depth' },
      { id: 'lens_35mm', label: '35mm Classic Cinema', desc: 'Золотой стандарт игрового кино и естественный объём', tech: '35MM · PRIME', img: '/static/media/lookbook/lens_35mm.webp', prompt: 'shot on classic 35mm cinema prime lens, balanced environmental storytelling, natural spatial proportion and silky background falloff' },
      { id: 'lens_50mm', label: '50mm Natural Eye', desc: 'Человеческий взгляд и мягкое отделение от фона', tech: '50MM · T1.4', img: '/static/media/lookbook/lens_50mm.webp', prompt: 'shot on 50mm T1.4 cinema prime lens, true-to-eye human perspective, intimate subject presence and creamy shallow depth of field' },
      { id: 'lens_85mm', label: '85mm Portrait Tele', desc: 'Портретный телевик, компрессия фона и боке', tech: '85MM · TELEPHOTO', img: '/static/media/lookbook/lens_85mm.webp', prompt: 'shot on 85mm telephoto cinema portrait lens, strong background compression, melting bokeh highlights and flattering facial geometry' },
      { id: 'lens_100mm_macro', label: '100mm Macro', desc: 'Сверхкрупная макро-деталь, текстура и рефлексы', tech: '100MM · MACRO', img: '/static/media/lookbook/lens_100mm_macro.webp', prompt: 'shot on 100mm cinema macro lens, razor-thin focal plane revealing tactile skin pores, eye iris reflections and micro-textures' },
      { id: 'lens_snorricam', label: 'SnorriCam / Body Rig', desc: 'Камера закреплена на герое, эффект субъективного транса', tech: 'SNORRI · RIG', img: '/static/media/lookbook/lens_snorricam.webp', prompt: 'shot on chest-mounted SnorriCam body rig with wide 21mm lens, subject locked dead-center while surrounding city blurs dynamically in motion' },
    ],
    stock: [
      { id: 'stock_500t', label: 'Kodak Vision3 500T', desc: 'Киноплёнка 35mm, живое зерно и богатые тени', tech: '35MM · 500T', img: '/static/media/lookbook/stock_500t.webp', prompt: 'shot on Kodak Vision3 500T 35mm motion picture film, fine organic silver grain, rich teal-emerald shadows and smooth highlight roll-off' },
      { id: 'stock_2383', label: 'Kodak 2383 Print', desc: 'Театральная кинопечать, сочный контраст и скинтон', tech: 'PRINT · 2383', img: '/static/media/lookbook/stock_2383.webp', prompt: 'graded on Kodak 2383 theatrical film print stock, deep rich blacks, dense jewel-tone highlights and warm cinematic skin rendition' },
      { id: 'stock_800t', label: 'CineStill 800T Halation', desc: 'Ночная плёнка с фирменным красным ореолом вокруг огней', tech: '800T · HALATION', img: '/static/media/lookbook/stock_800t.webp', prompt: 'shot on CineStill 800T tungsten motion picture film, pronounced glowing red-orange halation blooming around practical night lights' },
      { id: 'stock_16mm', label: '16mm Gritty', desc: 'Зернистая инди-плёнка 16mm, тёплая аналоговая фактура', tech: '16MM · GRITTY', img: '/static/media/lookbook/stock_16mm.webp', prompt: 'shot on gritty 16mm Arriflex analog film stock, coarse tactile film grain, gentle gate weave, raw indie-cinema color character' },
      { id: 'stock_bleach', label: 'Bleach Bypass', desc: 'Серебристый десатурированный контраст (Se7en / Sicario)', tech: 'BLEACH · SILVER', img: '/static/media/lookbook/stock_bleach.webp', prompt: 'silver-retention bleach bypass film process, harshly increased contrast, desaturated muted steel-olive tones and crushed metallic blacks' },
      { id: 'stock_bw', label: 'High-Contrast B&W', desc: 'Классический чёрно-белый серебряный монохром 35mm', tech: 'B&W · MONO', img: '/static/media/lookbook/stock_bw.webp', prompt: 'shot on Kodak Double-X 5222 high-contrast black and white 35mm film, luminous silver-gelatin highlights and deep dramatic monochrome contrast' },
    ],
    comp: [
      { id: 'comp_ews', label: 'Extreme Wide (EWS)', desc: 'Монументальный общий план, герой в масштабе среды', tech: 'EWS · SCALE', img: '/static/media/lookbook/comp_ews.webp', prompt: 'extreme wide establishing shot composition dwarfing the solitary figure inside vast architectural and atmospheric environmental scale' },
      { id: 'comp_twoshot', label: 'Medium Two-Shot', desc: 'Классический диалоговый план на двоих с напряжением', tech: '2-SHOT · BLOCKING', img: '/static/media/lookbook/comp_twoshot.webp', prompt: 'cinematic medium two-shot dialogue framing with deliberate asymmetric blocking, balanced headroom and eye-line tension' },
      { id: 'comp_closeup', label: 'Tight Close-Up', desc: 'Плотный эмоциональный крупный план на глаза и мимику', tech: 'CU · INTIMATE', img: '/static/media/lookbook/comp_closeup.webp', prompt: 'tight intimate close-up composition filling the frame with intense subtle gaze, micro-expression and shallow focus' },
      { id: 'comp_lowhero', label: 'Low-Angle Hero', desc: 'Героический ракурс снизу вверх, мощь силуэта', tech: 'LOW · HERO', img: '/static/media/lookbook/comp_lowhero.webp', prompt: 'commanding low-angle hero framing looking steeply upward at the subject silhouette towering dramatically against the sky' },
      { id: 'comp_dutch', label: 'Dutch Angle', desc: 'Заваленный горизонт, тревожное кинематографическое напряжение', tech: 'DUTCH · TILT', img: '/static/media/lookbook/comp_dutch.webp', prompt: 'unsettling tilted Dutch angle camera framing creating kinetic psychological tension and skewed architectural geometry' },
    ],
  };

  const SHOTDECK_CAT_LABELS = { light: 'Свет', lens: 'Оптика', stock: 'Плёнка', comp: 'Композиция' };

  const SHOTDECK_FILM_PRESETS = {
    br2049:   { label: 'Blade Runner 2049', light: 'sodium_night',   lens: 'lens_24mm_ana', stock: 'stock_2383',   comp: 'comp_ews' },
    batman:   { label: 'The Batman Noir',   light: 'chiaroscuro',    lens: 'lens_35mm',     stock: 'stock_bleach', comp: 'comp_lowhero' },
    dune:     { label: 'Dune Golden',       light: 'golden_backlit', lens: 'lens_16mm',     stock: 'stock_2383',   comp: 'comp_ews' },
    euphoria: { label: 'Neon Night',        light: 'neon_noir',      lens: 'lens_50mm',     stock: 'stock_800t',   comp: 'comp_closeup' },
    fincher:  { label: 'Fincher Overcast',  light: 'overcast_soft',  lens: 'lens_35mm',     stock: 'stock_500t',   comp: 'comp_twoshot' },
  };

  const PHOTO_ROLES = [
    { id: 'character',   label: 'Персонаж',      en: (n) => `keep character identity and facial likeness from @Image${n}` },
    { id: 'location',    label: 'Локация',       en: (n) => `set inside environment and location from @Image${n}` },
    { id: 'lighting',    label: 'Свет/Цвет',     en: (n) => `match lighting, atmosphere and color mood of @Image${n}` },
    { id: 'object',      label: 'Одежда/Объект', en: (n) => `preserve outfit, styling and key object from @Image${n}` },
    { id: 'composition', label: 'Композиция',    en: (n) => `follow framing and camera composition of @Image${n}` },
  ];

  function getPhotoRoleObj(roleId) {
    return PHOTO_ROLES.find((r) => r.id === roleId) || PHOTO_ROLES[0];
  }

  function findLookItem(cat, id) {
    if (!id || !SHOTDECK_LOOKS[cat]) return null;
    return SHOTDECK_LOOKS[cat].find((x) => x.id === id) || null;
  }

  // ShotDeck Color DNA: extract 5 distinct dominant HEX colors via offscreen <canvas>
  function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
  }

  function extractColorDna(imgSrc, sourceLabel = '') {
    if (!imgSrc) return;
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const c = document.createElement('canvas');
          const w = 64, h = 40;
          c.width = w; c.height = h;
          const ctx = c.getContext('2d', { willReadFrequently: true });
          ctx.drawImage(img, 0, 0, w, h);
          const data = ctx.getImageData(0, 0, w, h).data;
          const buckets = new Map();
          for (let i = 0; i < data.length; i += 4) {
            if (data[i + 3] < 128) continue;
            const r = data[i], g = data[i + 1], b = data[i + 2];
            const qr = r >> 4, qg = g >> 4, qb = b >> 4;
            const key = (qr << 8) | (qg << 4) | qb;
            let entry = buckets.get(key);
            if (!entry) { entry = { r: 0, g: 0, b: 0, n: 0 }; buckets.set(key, entry); }
            entry.r += r; entry.g += g; entry.b += b; entry.n += 1;
          }
          const sorted = Array.from(buckets.values())
            .map((e) => ({ r: e.r / e.n, g: e.g / e.n, b: e.b / e.n, n: e.n }))
            .sort((a, b) => b.n - a.n);
          const picked = [];
          const dist2 = (a, b) => (a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2;
          for (const minD of [2600, 1200, 400, 0]) {
            for (const cand of sorted) {
              if (picked.length >= 5) break;
              if (picked.every((p) => dist2(p, cand) >= minD)) picked.push(cand);
            }
            if (picked.length >= 5) break;
          }
          picked.sort((a, b) => (0.299 * a.r + 0.587 * a.g + 0.114 * a.b) - (0.299 * b.r + 0.587 * b.g + 0.114 * b.b));
          state.colorDna = picked.slice(0, 5).map((p) => rgbToHex(p.r, p.g, p.b));
          state.colorDnaSource = sourceLabel || 'Референс';
          renderColorDnaBar();
        } catch (_) {}
      };
      img.src = imgSrc;
    } catch (_) {}
  }

  function renderColorDnaBar() {
    const bar = $('colorDnaBar');
    if (!bar) return;
    if (!state.colorDna.length) {
      bar.classList.remove('show');
      bar.innerHTML = '';
      return;
    }
    bar.classList.add('show');
    bar.innerHTML = `
      <div class="dna-meta">
        <strong>Color DNA</strong>
        <span>${esc(state.colorDnaSource || 'Палитра')}</span>
      </div>
      <div class="dna-swatches">
        ${state.colorDna.map((hex) => `<button type="button" class="dna-swatch" data-hex="${esc(hex)}" style="background:${esc(hex)}" title="Клик — скопировать ${esc(hex)}"><span>${esc(hex)}</span></button>`).join('')}
      </div>
      <button type="button" class="btn-xs${state.colorDnaPinned ? ' accent' : ''}" id="dnaAddPromptBtn" title="Вставить HEX-палитру в сценарий">${state.colorDnaPinned ? 'В промпте' : '+ В промпт'}</button>
    `;
    bar.querySelectorAll('.dna-swatch').forEach((sw) => {
      sw.addEventListener('click', () => {
        copyText(sw.dataset.hex);
        haptic('selection');
      });
    });
    const addBtn = $('dnaAddPromptBtn');
    if (addBtn) {
      addBtn.addEventListener('click', () => {
        const snippet = `Color palette: ${state.colorDna.join(', ')}.`;
        const ta = state.mode === 'image' ? $('nanoPrompt') : $('videoPrompt');
        const added = appendSnippetCleanly(ta, snippet);
        state.colorDnaPinned = true;
        renderColorDnaBar();
        haptic('light');
        toast(added ? `Палитра Color DNA добавлена в конец промпта` : 'Палитра Color DNA уже есть в промпте');
      });
    }
  }

  // 4-Slot Shot Recipe Bar above Prompt: [Свет] [Оптика] [Плёнка] [Камера]
  function renderShotRecipeBar() {
    const bar = $('shotRecipeBar');
    if (!bar) return;
    const sl = state.sceneLook;
    const lightIt = findLookItem('light', sl.light);
    const lensIt = findLookItem('lens', sl.lens);
    const stockIt = findLookItem('stock', sl.stock);
    const camCue = state.cameraCues[0] || null;

    const slots = [
      {
        key: 'light', title: 'Свет', item: lightIt,
        media: lightIt ? `<img src="${esc(lightIt.img)}" alt="">` : '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2"/></svg>',
        val: lightIt ? lightIt.label : 'Выбрать',
      },
      {
        key: 'lens', title: 'Оптика', item: lensIt,
        media: lensIt ? `<img src="${esc(lensIt.img)}" alt="">` : '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/></svg>',
        val: lensIt ? lensIt.label : (state.cameraLens || 'Выбрать'),
      },
      {
        key: 'stock', title: 'Плёнка', item: stockIt,
        media: stockIt ? `<img src="${esc(stockIt.img)}" alt="">` : '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 5v14M17 5v14"/></svg>',
        val: stockIt ? stockIt.label : 'Выбрать',
      },
      {
        key: 'camera', title: 'Камера', item: camCue,
        media: camCue ? `<video src="/static/media/cam/${esc(camCue.move)}.mp4" muted loop playsinline autoplay></video>` : '<svg viewBox="0 0 24 24"><rect x="2" y="6" width="14" height="12" rx="2"/><path d="M16 10l6-3v10l-6-3z"/></svg>',
        val: camCue ? (state.cameraCues.length > 1 ? `${CAM_LABELS[camCue.move]} +${state.cameraCues.length - 1}` : (CAM_LABELS[camCue.move] || camCue.move)) : 'Выбрать',
      },
    ];

    bar.innerHTML = slots.map((s) => `
      <div class="recipe-slot${s.item ? ' filled' : ''}" role="button" tabindex="0" data-rslot="${s.key}" title="Настроить «${s.title}»">
        <div class="recipe-slot-media">${s.media}</div>
        <div class="recipe-slot-txt">
          <span class="recipe-slot-k">${s.title}</span>
          <span class="recipe-slot-v">${esc(s.val)}</span>
        </div>
        ${s.item ? `<button type="button" class="recipe-clear" data-rclear="${s.key}" title="Сбросить">×</button>` : ''}
      </div>
    `).join('');

    bar.querySelectorAll('.recipe-slot').forEach((el) => {
      const key = el.dataset.rslot;
      const openSlot = () => {
        if (key === 'camera') {
          openSheet('cameraSheet');
        } else {
          state.lookbookTarget = 'video';
          state.lookbookCat = key;
          state.lookbookQuery = '';
          if ($('lookbookSearch')) $('lookbookSearch').value = '';
          qsa('#lookbookCatTabs .lb-cat-tab').forEach((x) => x.classList.toggle('active', x.dataset.lbcat === key));
          renderLookbookGrid();
          openSheet('sceneSheet');
        }
      };
      el.addEventListener('click', (e) => {
        if (e.target.closest('.recipe-clear')) return;
        openSlot();
      });
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openSlot(); }
      });
    });

    bar.querySelectorAll('.recipe-clear').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const k = btn.dataset.rclear;
        if (k === 'camera') {
          state.cameraCues = [];
          renderCameraCues();
        } else {
          state.sceneLook[k] = null;
          renderLookbookGrid();
          updateSceneLookUI();
        }
        haptic('light');
      });
    });
  }

  function buildFinalPromptWithRecipe(rawPrompt, forVideo = true) {
    let base = String(rawPrompt || '').trim();
    const extras = [];
    const low = base.toLowerCase();

    // 1. Typed Photo Reference Role Bindings (for video multi-ref mode)
    if (forVideo && state.genMode !== 't2v' && state.videoPhotos.length > 0) {
      const roleBits = state.videoPhotos.map((p, idx) => {
        const r = getPhotoRoleObj(p.role);
        return r.en(idx + 1);
      });
      if (roleBits.length && !low.includes('keep character identity from @image')) {
        extras.push(`References: ${roleBits.join(', ')}`);
      }
    }

    // 1.5 Optional 1-click Cinema Boost (only when explicitly enabled by user)
    if (state.cinemaBoost && state.cinemaBoost !== 'off') {
      const cb = CINEMA_BOOST_PRESETS[state.cinemaBoost];
      if (cb && cb.en && !low.includes(cb.en.slice(0, 22).toLowerCase())) {
        extras.push(cb.en);
      }
    }

    // 2. Shot Recipe Lookbook Modifiers (smart skip when user already pasted a detailed prompt mentioning the same category!)
    const sl = state.sceneLook;
    const catAlreadySpecified = {
      lens: /\b(16mm|21mm|24mm|35mm|50mm|75mm|85mm|100mm|macro|snorricam|anamorphic)\b/i.test(low),
      stock: /\b(kodak|cinestill|vision3|2383|500t|800t|16mm|bleach bypass|double-x|b&w|black and white)\b/i.test(low),
      light: /\b(chiaroscuro|low-key|neon noir|golden hour|sodium|overcast|top-down|headlights|direct flash|lighting progression)\b/i.test(low),
      comp: /\b(extreme wide|two-shot|close-up|low-angle|dutch angle)\b/i.test(low),
    };
    ['comp', 'lens', 'light', 'stock'].forEach((cat) => {
      const item = findLookItem(cat, sl[cat]);
      if (item && item.prompt && !catAlreadySpecified[cat] && !low.includes(item.prompt.slice(0, 26).toLowerCase())) {
        extras.push(item.prompt);
      }
    });

    // 3. Pinned Color DNA (if active and not already in text)
    if (state.colorDnaPinned && state.colorDna.length && !low.includes(state.colorDna[0].toLowerCase())) {
      extras.push(`dominant color palette: ${state.colorDna.join(', ')}`);
    }

    if (!extras.length) return base;
    return base ? `${base}\n\n[Cinema Recipe] ${extras.join('; ')}.` : extras.join('; ') + '.';
  }

  function renderLookbookGrid() {
    const grid = $('lookbookGrid');
    if (!grid) return;
    const q = (state.lookbookQuery || '').trim().toLowerCase();
    let entries = [];
    if (q) {
      ['light', 'lens', 'stock', 'comp'].forEach((cat) => {
        (SHOTDECK_LOOKS[cat] || []).forEach((it) => {
          const hay = `${it.label} ${it.desc} ${it.tech} ${it.prompt} ${SHOTDECK_CAT_LABELS[cat]}`.toLowerCase();
          if (hay.includes(q)) entries.push({ cat, it });
        });
      });
    } else {
      const cat = state.lookbookCat || 'light';
      entries = (SHOTDECK_LOOKS[cat] || []).map((it) => ({ cat, it }));
    }

    if (!entries.length) {
      grid.innerHTML = '<div style="grid-column:1/-1;padding:28px 12px;text-align:center;color:var(--text-3);font-size:12px">По запросу ничего не найдено. Попробуй: неон, 85mm, Kodak, макро, low-key</div>';
      return;
    }

    grid.innerHTML = entries.map(({ cat, it }) => {
      const act = state.sceneLook[cat] === it.id ? ' active' : '';
      const catTag = q ? `${SHOTDECK_CAT_LABELS[cat].toUpperCase()} · ${it.tech}` : it.tech;
      return `
        <button type="button" class="lb-ref-card${act}" data-lbcat="${cat}" data-lbid="${esc(it.id)}">
          <div class="lb-ref-media">
            <img src="${esc(it.img)}" alt="${esc(it.label)}" loading="lazy">
            <span class="lb-ref-tech">${esc(catTag)}</span>
            <span class="lb-ref-check">${ICO.check}</span>
            <div class="lb-ref-hover">
              <div class="lb-ref-hover-ru">${esc(it.desc)}</div>
              <div class="lb-ref-hover-tags">+ ${esc(it.prompt)}</div>
            </div>
          </div>
          <div class="lb-ref-info">
            <strong>${esc(it.label)}</strong>
            <span>${esc(it.desc)}</span>
          </div>
        </button>`;
    }).join('');

    grid.querySelectorAll('.lb-ref-card').forEach((card) => {
      card.addEventListener('click', () => {
        const c = card.dataset.lbcat;
        const id = card.dataset.lbid;
        state.sceneLook[c] = (state.sceneLook[c] === id) ? null : id;
        const picked = findLookItem(c, state.sceneLook[c]);
        if (picked && (c === 'light' || c === 'stock')) {
          extractColorDna(picked.img, picked.label);
        }
        haptic('light');
        renderLookbookGrid();
        updateSceneLookUI();
      });
    });
  }

  function applyFilmLookPreset(presetKey) {
    const p = SHOTDECK_FILM_PRESETS[presetKey];
    if (!p) return;
    state.sceneLook = { light: p.light, lens: p.lens, stock: p.stock, comp: p.comp };
    qsa('#shotdeckPresets [data-film-preset]').forEach((b) => b.classList.toggle('active', b.dataset.filmPreset === presetKey));
    const lightIt = findLookItem('light', p.light);
    if (lightIt) extractColorDna(lightIt.img, p.label);
    renderLookbookGrid();
    updateSceneLookUI();
    haptic('light');
    toast(`Пресет «${p.label}» добавлен в Рецепт кадра`);
  }

  function updateSceneLookUI() {
    const sl = state.sceneLook;
    const picked = ['light', 'lens', 'stock', 'comp'].map((cat) => ({ cat, item: findLookItem(cat, sl[cat]) })).filter((x) => x.item);
    const labels = picked.map((x) => x.item.label);
    const sum = $('sceneLookSummary');
    if (sum) sum.textContent = labels.length ? labels.slice(0, 2).join(' · ').slice(0, 26) : '26 рефов';
    const nanoSum = $('nanoLookSummary');
    if (nanoSum) nanoSum.textContent = labels.length ? labels.join(' · ') : '26 референсов ShotDeck · 1 клик в промпт';

    const trigger = $('openSceneSheetBtn');
    const thumb = $('sceneTriggerThumb');
    if (trigger) trigger.classList.toggle('has-value', picked.length > 0);
    if (thumb && trigger) {
      const hero = findLookItem('light', sl.light) || findLookItem('lens', sl.lens) || findLookItem('stock', sl.stock) || findLookItem('comp', sl.comp);
      if (hero) {
        thumb.src = hero.img;
        trigger.classList.add('has-thumb');
      } else {
        thumb.removeAttribute('src');
        trigger.classList.remove('has-thumb');
      }
    }

    const pills = $('lbSelectedPills');
    if (pills) {
      if (!picked.length) {
        pills.innerHTML = '<span style="font-size:11px;color:var(--text-3)">Выбранные карточки сразу попадают в «Рецепт кадра» и вшиваются в генерацию</span>';
      } else {
        pills.innerHTML = picked.map(({ cat, item }) => `<span class="lb-sel-pill">${esc(item.label)} <button type="button" data-rmlook="${cat}">×</button></span>`).join('');
        pills.querySelectorAll('[data-rmlook]').forEach((b) => {
          b.addEventListener('click', () => {
            state.sceneLook[b.dataset.rmlook] = null;
            renderLookbookGrid();
            updateSceneLookUI();
          });
        });
      }
    }
    renderShotRecipeBar();
    updateCinemaBoostBadge();
  }

  function addPhotoFiles(listKey, files, maxCount = null) {
    const limit = maxCount || (listKey === 'videoPhotos' ? getMaxVideoPhotos() : 6);
    const arr = state[listKey];
    let lastAdded = null;
    for (const f of Array.from(files || [])) {
      if (!f) continue;
      if (arr.length >= limit) { toast(`Максимум ${limit} фото для текущей модели`); break; }
      const defaultRole = PHOTO_ROLES[Math.min(arr.length, PHOTO_ROLES.length - 1)].id;
      const entry = { file: f, url: URL.createObjectURL(f), name: f.name || 'image.png', role: defaultRole };
      arr.push(entry);
      lastAdded = { entry, idx: arr.length };
    }
    if (listKey === 'videoPhotos') {
      renderVideoThumbs();
      if (lastAdded) extractColorDna(lastAdded.entry.url, `@Image${lastAdded.idx}`);
    } else {
      renderNanoThumbs();
    }
  }

  function renderVideoThumbs() {
    const wrap = $('videoThumbs');
    wrap.innerHTML = state.videoPhotos.map((p, idx) => {
      const roleObj = getPhotoRoleObj(p.role);
      const roleBtn = state.genMode !== 'i2v'
        ? `<button type="button" class="thumb-role" data-roleidx="${idx}" title="Нажми, чтобы переключить роль @Image${idx + 1} (Персонаж / Локация / Свет / Объект / Композиция)">${esc(roleObj.label)}</button>`
        : '';
      return `<div class="thumb" data-tidx="${idx}" title="Клик по фото — вставить @Image${idx + 1} в промпт"><img src="${esc(p.url)}" alt=""><span class="thumb-badge">${state.genMode === 'i2v' && idx === 0 ? 'A' : `@Image${idx + 1}`}</span><button type="button" class="thumb-rm" data-rm="${idx}">×</button>${state.videoPhotos.length > 1 ? `<div class="thumb-move"><button type="button" data-mv="${idx}" data-dir="-1">‹</button><button type="button" data-mv="${idx}" data-dir="1">›</button></div>` : ''}${roleBtn}</div>`;
    }).join('');
    wrap.querySelectorAll('.thumb').forEach((card) => {
      const idx = parseInt(card.dataset.tidx, 10);
      card.addEventListener('click', (e) => {
        if (e.target.closest('.thumb-rm') || e.target.closest('.thumb-move') || e.target.closest('.thumb-role')) return;
        const tag = `@Image${idx + 1}`;
        insertTokenAtPromptCursor($('videoPrompt'), tag);
        if (state.videoPhotos[idx]) extractColorDna(state.videoPhotos[idx].url, tag);
        haptic('light');
        toast(`Отмечено в промпте: ${tag}`);
      });
    });
    wrap.querySelectorAll('.thumb-role').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation();
      const i = parseInt(b.dataset.roleidx, 10);
      const item = state.videoPhotos[i];
      if (!item) return;
      const curIdx = PHOTO_ROLES.findIndex((r) => r.id === item.role);
      const next = PHOTO_ROLES[(curIdx + 1) % PHOTO_ROLES.length];
      item.role = next.id;
      renderVideoThumbs();
      haptic('selection');
      toast(`@Image${i + 1} → ${next.label}`);
    }));
    wrap.querySelectorAll('.thumb-rm').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); const i = parseInt(b.dataset.rm, 10); const it = state.videoPhotos[i]; if (it && it.file && it.url) URL.revokeObjectURL(it.url); state.videoPhotos.splice(i, 1); renderVideoThumbs(); }));
    wrap.querySelectorAll('[data-mv]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); const i = parseInt(b.dataset.mv, 10); const ni = i + parseInt(b.dataset.dir, 10); if (ni < 0 || ni >= state.videoPhotos.length) return; const t = state.videoPhotos[i]; state.videoPhotos[i] = state.videoPhotos[ni]; state.videoPhotos[ni] = t; renderVideoThumbs(); }));
    updateMediaCountUI();
    renderPromptAssetTags();
  }

  function renderEndPhoto() {
    const wrap = $('endFramePreview');
    if (!state.endPhoto) { wrap.innerHTML = ''; renderPromptAssetTags(); return; }
    wrap.innerHTML = `<img src="${esc(state.endPhoto.url)}" alt=""><div style="min-width:0;flex:1"><div style="font-size:12px;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Кадр Б: ${esc(state.endPhoto.name)}</div><div style="font-size:10.5px;color:var(--text-3)">Финальный кадр перехода</div></div><button type="button" class="btn-xs danger" id="rmEndPhotoBtn">${ICO.x}</button>`;
    $('rmEndPhotoBtn').addEventListener('click', () => { if (state.endPhoto && state.endPhoto.file && state.endPhoto.url) URL.revokeObjectURL(state.endPhoto.url); state.endPhoto = null; $('endPhotoInput').value = ''; renderEndPhoto(); });
    renderPromptAssetTags();
  }

  function renderSourceVideo() {
    const wrap = $('srcVideoPreview');
    if (!state.sourceVideo) { wrap.innerHTML = ''; renderPromptAssetTags(); return; }
    wrap.innerHTML = `<video src="${esc(state.sourceVideo.url)}" muted playsinline preload="metadata"></video><div style="min-width:0;flex:1"><div style="font-size:12px;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(state.sourceVideo.name)}</div><div style="font-size:10.5px;color:var(--text-3)">${state.sourceVideo.id ? 'Из галереи студии' : 'Локальный файл'}</div></div><button type="button" class="btn-xs danger" id="rmSrcVideoBtn">${ICO.x}</button>`;
    $('rmSrcVideoBtn').addEventListener('click', () => { if (state.sourceVideo && state.sourceVideo.file && state.sourceVideo.url) URL.revokeObjectURL(state.sourceVideo.url); state.sourceVideo = null; $('srcVideoInput').value = ''; renderSourceVideo(); });
    renderPromptAssetTags();
  }

  function renderNanoThumbs() {
    const wrap = $('nanoThumbs');
    wrap.innerHTML = state.nanoPhotos.map((p, idx) => `<div class="thumb"><img src="${esc(p.url)}" alt=""><span class="thumb-badge">#${idx + 1}</span><button type="button" class="thumb-rm" data-rm="${idx}">×</button></div>`).join('');
    wrap.querySelectorAll('.thumb-rm').forEach((b) => b.addEventListener('click', () => { const i = parseInt(b.dataset.rm, 10); const it = state.nanoPhotos[i]; if (it && it.file && it.url) URL.revokeObjectURL(it.url); state.nanoPhotos.splice(i, 1); renderNanoThumbs(); }));
  }

  async function analyzeAudioFile(file, bars = 72) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return { duration: 0, peaks: [], beats: [] };
      const ctx = new AC();
      const buf = await file.arrayBuffer();
      const audioBuf = await ctx.decodeAudioData(buf.slice(0));
      const ch = audioBuf.getChannelData(0);
      const sr = audioBuf.sampleRate;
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

      // Onset energy beat detection (40ms windows, local average flux)
      const win = Math.max(256, Math.floor(sr * 0.04));
      const energies = [];
      for (let i = 0; i + win < ch.length; i += win) {
        let e = 0;
        for (let j = i; j < i + win; j += 4) e += ch[j] * ch[j];
        energies.push(e / (win / 4));
      }
      const beats = [];
      let lastBeat = -1;
      for (let i = 4; i < energies.length - 2; i++) {
        const localAvg = (energies[i - 4] + energies[i - 3] + energies[i - 2] + energies[i - 1]) / 4;
        const t = (i * win) / sr;
        if (energies[i] > localAvg * 1.48 && energies[i] > 0.008 && energies[i] >= energies[i - 1] && energies[i] >= energies[i + 1] && t - lastBeat >= 0.28) {
          beats.push(Math.round(t * 100) / 100);
          lastBeat = t;
          if (beats.length >= 120) break;
        }
      }
      ctx.close().catch(() => {});
      return { duration: audioBuf.duration || 0, peaks, beats };
    } catch (_) {
      return { duration: 0, peaks: [], beats: [] };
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
      ctx.fillStyle = (i / arr.length) <= progress ? accentColor : 'rgba(255,255,255,0.28)';
      ctx.fillRect(i * bw + 1, mid - bh / 2, Math.max(1.5, bw - 2), bh);
    });
  }

  async function addVideoAudioFiles(files) {
    const maxA = Math.max(2, getMaxVideoAudios());
    for (const f of Array.from(files || [])) {
      if (!f) continue;
      if (state.videoAudios.length >= maxA) { toast(`Максимум ${maxA} аудиодорожек`); break; }
      const url = URL.createObjectURL(f);
      const item = { file: f, url, name: f.name || 'audio.mp3', duration: 0, peaks: [] };
      state.videoAudios.push(item);
      renderVideoAudioList();
      analyzeAudioFile(f).then(({ duration, peaks }) => { item.duration = duration; item.peaks = peaks; renderVideoAudioList(); });
    }
  }

  function renderVideoAudioList() {
    const wrap = $('videoAudioList');
    wrap.innerHTML = state.videoAudios.map((a, idx) => {
      const durStr = a.duration ? `${a.duration.toFixed(1)}с` : 'трек';
      return `<div class="audio-chip" data-aidx="${idx}"><div class="audio-chip-top"><span class="audio-chip-name">@Audio${idx + 1} · ${esc(a.name)}</span><span class="audio-meta-tag${a.duration > 45 ? ' warn' : ''}">${durStr}</span><button type="button" class="btn-xs danger audio-rm" style="padding:3px 6px">${ICO.x}</button></div><div class="wave-row"><button type="button" class="wave-play">${ICO.play}</button><canvas class="wave-canvas"></canvas></div></div>`;
    }).join('');
    renderPromptAssetTags();
    const accent = getComputedStyle(document.body).getPropertyValue('--accent').trim() || '#6e7bff';
    wrap.querySelectorAll('.audio-chip').forEach((chip) => {
      const idx = parseInt(chip.dataset.aidx, 10);
      const item = state.videoAudios[idx];
      const canvas = chip.querySelector('canvas');
      const playBtn = chip.querySelector('.wave-play');
      drawWaveform(canvas, item.peaks, 0, accent);
      playBtn.addEventListener('click', () => {
        if (state.activeAudioPreview && state.activeAudioPreview.item === item) { state.activeAudioPreview.audio.pause(); state.activeAudioPreview = null; playBtn.innerHTML = ICO.play; return; }
        if (state.activeAudioPreview) { state.activeAudioPreview.audio.pause(); state.activeAudioPreview.btn.innerHTML = ICO.play; }
        const au = new Audio(item.url);
        state.activeAudioPreview = { item, audio: au, btn: playBtn, canvas };
        playBtn.innerHTML = ICO.pause;
        au.play().catch(() => {});
        au.addEventListener('timeupdate', () => drawWaveform(canvas, item.peaks, au.duration ? au.currentTime / au.duration : 0, accent));
        au.addEventListener('ended', () => { playBtn.innerHTML = ICO.play; drawWaveform(canvas, item.peaks, 0, accent); state.activeAudioPreview = null; });
      });
      chip.querySelector('.audio-rm').addEventListener('click', () => {
        if (state.activeAudioPreview && state.activeAudioPreview.item === item) { state.activeAudioPreview.audio.pause(); state.activeAudioPreview = null; }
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
    try { state.savedPrompts = await api('/api/prompts'); renderSavedPrompts(); } catch (_) {}
  }

  function renderSavedPrompts() {
    const list = $('savedPromptsList');
    if (!state.savedPrompts.length) { list.innerHTML = '<div style="font-size:11.5px;color:var(--text-3);padding:4px 2px">Пока нет сохранённых шаблонов.</div>'; return; }
    list.innerHTML = state.savedPrompts.map((p) => `<div class="saved-p-item" data-pid="${esc(p.id)}"><div style="min-width:0;flex:1"><div style="font-size:12px;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(p.title)}</div><div style="font-size:10.5px;color:var(--text-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(p.prompt)}</div></div><button type="button" class="btn-xs danger sp-del" style="padding:3px 6px">${ICO.x}</button></div>`).join('');
    list.querySelectorAll('.saved-p-item').forEach((row) => {
      const pid = row.dataset.pid;
      const item = state.savedPrompts.find((x) => x.id === pid);
      row.addEventListener('click', (e) => { if (e.target.closest('.sp-del') || !item) return; $('videoPrompt').value = item.prompt; $('videoPromptCount').textContent = item.prompt.length; $('promptVaultDrawer').classList.remove('show'); toast(`Шаблон «${item.title}» вставлен`); });
      row.querySelector('.sp-del').addEventListener('click', async (e) => { e.stopPropagation(); try { await api(`/api/prompts/${pid}`, { method: 'DELETE' }); state.savedPrompts = state.savedPrompts.filter((x) => x.id !== pid); renderSavedPrompts(); } catch (err) { toast(err.message); } });
    });
  }

  async function saveCurrentPrompt() {
    const title = $('savePromptTitle').value.trim();
    const prompt = $('videoPrompt').value.trim();
    if (!prompt) { toast('Сначала напиши сценарий'); return; }
    try {
      const created = await api('/api/prompts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: title || prompt.slice(0, 36), prompt, kind: 'video' }) });
      state.savedPrompts.unshift(created); $('savePromptTitle').value = ''; renderSavedPrompts(); toast('Шаблон сохранён');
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
    fd.append('camera_cues', JSON.stringify(buildCameraCuesPayload()));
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
        ideasEl.innerHTML = ideas.map((it, idx) => `<button type="button" class="idea-card" data-iidx="${idx}"><b>${esc(it.title || `Концепт ${idx + 1}`)}</b><span>${esc(it.note || (it.prompt || '').slice(0, 110))}</span></button>`).join('');
        ideasEl.querySelectorAll('.idea-card').forEach((card) => card.addEventListener('click', () => {
          const ch = ideas[parseInt(card.dataset.iidx, 10)];
          if (!ch) return;
          state.videoPrevPrompt = ta.value; ta.value = ch.prompt || ''; $('videoPromptCount').textContent = ta.value.length;
          undoBtn.style.display = ''; ideasEl.innerHTML = ''; toast('Концепт вставлен');
        }));
      } else if (res.prompt) {
        if (isImg) state.nanoPrevPrompt = ta.value; else state.videoPrevPrompt = ta.value;
        ta.value = res.prompt;
        (isImg ? $('nanoPromptCount') : $('videoPromptCount')).textContent = ta.value.length;
        undoBtn.style.display = '';
        if (res.tip) { tipEl.textContent = res.tip; tipEl.classList.add('show'); }
        toast('Промпт улучшен режиссёром Gemini');
      }
    } catch (err) { toast(err.message); }
    finally { ta.classList.remove('ai-loading'); btns.forEach((b) => (b.disabled = false)); }
  }

  // ---------------- Submit Video / Nano Banana ----------------

  async function submitVideo() {
    const rawPrompt = $('videoPrompt').value.trim();
    const gm = state.genMode;
    const hasSrcVid = Boolean(state.sourceVideo);
    if (curModelId() === 'kling-v3-motion-control' && (!hasSrcVid || !state.videoPhotos.length)) {
      toast('Для Kling 3 Motion Control загрузи 1 видео движения и 1 фото персонажа');
      return;
    }
    if ((gm === 'v2v_edit' || gm === 'extend') && !hasSrcVid) { toast('Загрузи исходное видео или нажми «V2V» в галерее'); return; }
    if (!rawPrompt && !state.videoPhotos.length && !hasSrcVid) { toast('Напиши сценарий, прикрепи фото или видео'); return; }
    const prompt = buildFinalPromptWithRecipe(rawPrompt, true);
    const btn = $('startVideoBtn');
    btn.disabled = true;

    const fd = new FormData();
    fd.append('prompt', prompt);
    fd.append('engine', state.engine);
    if (curModelId()) fd.append('model_id', curModelId());
    fd.append('gen_mode', gm);
    fd.append('duration', String($('duration').value || 5));
    fd.append('resolution', state.videoRes);
    fd.append('ratio', state.videoRatio);
    fd.append('audio', $('audioOut').checked ? '1' : '0');
    fd.append('camera', state.cameraCues[0] ? state.cameraCues[0].move : '');
    fd.append('camera_cues', JSON.stringify(buildCameraCuesPayload()));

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
      haptic('success'); toast(`${curModelCfg().label || curEngineCfg().name}: генерация запущена`);
      await refreshAll(); startPolling();
    } catch (err) { haptic('error'); toast(humanizeError(err.message), 4000); }
    finally { btn.disabled = false; }
  }

  async function submitImage() {
    const rawPrompt = $('nanoPrompt').value.trim();
    if (!rawPrompt) { toast('Напиши промпт для генерации фото'); return; }
    const prompt = buildFinalPromptWithRecipe(rawPrompt, false);
    const btn = $('startImageBtn');
    btn.disabled = true;
    const fd = new FormData();
    fd.append('prompt', prompt);
    fd.append('tier', state.nanoTier);
    const prov = state.nanoTier === 'seedream' ? 'prorouter' : ($('nanoProvider').value || 'auto');
    fd.append('provider', prov);
    fd.append('aspect_ratio', $('nanoAspect').value || 'auto');
    fd.append('resolution', state.nanoRes);
    const srcIds = state.nanoPhotos.filter((p) => p.id).map((p) => p.id);
    if (srcIds.length) fd.append('source_image_ids', JSON.stringify(srcIds));
    state.nanoPhotos.filter((p) => p.file).forEach((p) => fd.append('photos', p.file));
    try {
      const res = await api('/api/images', { method: 'POST', body: fd });
      state.lastImageJobId = res.id;
      const lbl = state.nanoTier === 'seedream' ? 'Seedream' : 'Nano Banana';
      haptic('success'); toast(`${lbl}: генерация запущена`);
      await refreshAll(); startPolling();
    } catch (err) { haptic('error'); toast(humanizeError(err.message), 4000); }
    finally { btn.disabled = false; }
  }

  // ---------------- Categorized SFX Folder Library (Draggable to Timeline!) ----------------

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
    if (state.sfxAudition && state.sfxAudition.id === item.id) { stopSfxAudition(); return; }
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

  function snapToBeatIfEnabled(sec) {
    if (!state.edSnapBeats || !state.edBeats.length) return Math.round(sec * 20) / 20;
    let best = sec;
    let minD = 0.16;
    for (const b of state.edBeats) {
      const d = Math.abs(b - sec);
      if (d < minD) { minD = d; best = b; }
    }
    return Math.round(best * 100) / 100;
  }

  function addSfxClipToLane(item, targetLane = null, targetTime = null) {
    const total = Math.max(0.5, getTotalTimelineDur());
    const rawT = targetTime !== null ? targetTime : state.edPlayheadTl;
    const t = Math.max(0, Math.min(Math.max(0, total - 0.1), snapToBeatIfEnabled(rawT)));
    let lane = targetLane;
    if (lane === null || lane === undefined) {
      const hasMusicOn0 = state.edAudioClips.some((c) => c.lane === 0 && c.kind === 'music');
      if (hasMusicOn0 && state.edAudioLanes.length < 2) {
        state.edAudioLanes.push({ id: 1, name: 'SFX', muted: false, solo: false });
        lane = 1;
      } else if (hasMusicOn0 && state.edAudioLanes.length >= 2) {
        lane = 1;
      } else {
        lane = 0;
      }
    }
    lane = Math.max(0, Math.min(state.edAudioLanes.length - 1, lane));
    const clip = {
      uid: uidStr('aud'),
      kind: 'sfx',
      sfxId: item.id,
      url: item.url,
      title: item.title,
      lane,
      time: t,
      offset: 0,
      duration: item.duration || 1.0,
      volume: 1.0,
      fade: false,
      fadeIn: 0,
      fadeOut: 0,
      peaks: audioPeakCache.get(item.url) || null,
    };
    state.edAudioClips.push(clip);
    selectEdItem('audio', clip.uid);
    pushEdHistory();
    renderNleTimeline();
    renderClipInspector();
    if (!clip.peaks) {
      extractAudioPeaksFromUrl(item.url, 48).then((pks) => {
        clip.peaks = pks;
        renderNleTimeline();
      });
    }
    const au = new Audio(item.url);
    au.volume = 0.7;
    au.play().catch(() => {});
    haptic('light');
    toast(`«${item.title}» на A${lane + 1} (${t.toFixed(2)}с)`);
  }

  function renderSfxLibrary() {
    const fbar = $('sfxFolderBar');
    const folders = [{ id: 'all', label: 'Все' }, ...state.sfxFolders];
    fbar.innerHTML = folders.map((f) => `<button type="button" class="sfx-folder-btn${state.sfxActiveFolder === f.id ? ' active' : ''}" data-sf="${esc(f.id)}">${esc(f.label)}</button>`).join('');
    fbar.querySelectorAll('.sfx-folder-btn').forEach((b) => b.addEventListener('click', () => { state.sfxActiveFolder = b.dataset.sf; renderSfxLibrary(); }));

    const list = $('sfxList');
    const items = state.sfxActiveFolder === 'all' ? state.sfxItems : state.sfxItems.filter((x) => x.folder === state.sfxActiveFolder);
    if (!items.length) {
      list.innerHTML = '<div style="font-size:11.5px;color:var(--text-3);padding:10px 4px">В этой папке пока пусто. Нажми «+ Свой» выше.</div>';
      return;
    }

    list.innerHTML = items.map((it) => `
      <div class="sfx-row${state.sfxAudition && state.sfxAudition.id === it.id ? ' playing' : ''}" data-sid="${esc(it.id)}" draggable="true" title="Перетащи на любую звуковую дорожку таймлайна">
        <button type="button" class="sfx-play" title="Прослушать">${state.sfxAudition && state.sfxAudition.id === it.id ? ICO.pause : ICO.play}</button>
        <div class="sfx-meta">
          <div class="sfx-title">${esc(it.title)}</div>
          <div class="sfx-desc">${esc(it.desc || '')}</div>
        </div>
        <span class="sfx-dur">${Number(it.duration || 1).toFixed(1)}с</span>
        <button type="button" class="btn-xs accent sfx-add" title="Поставить в позицию курсора">${ICO.plus}</button>
        ${!it.builtin ? `<button type="button" class="btn-xs danger sfx-del" style="padding:4px 6px" title="Удалить">${ICO.x}</button>` : ''}
      </div>
    `).join('');

    list.querySelectorAll('.sfx-row').forEach((row) => {
      const item = state.sfxItems.find((x) => x.id === row.dataset.sid);
      if (!item) return;
      row.addEventListener('dragstart', (e) => {
        state.draggingSfxId = item.id;
        try { e.dataTransfer.setData('application/x-lm-sfx', item.id); e.dataTransfer.effectAllowed = 'copy'; } catch (_) {}
      });
      row.addEventListener('dragend', () => {
        state.draggingSfxId = null;
        $('nleDropGuide').classList.remove('show');
        qsa('.nle-lane.drop-hover').forEach((l) => l.classList.remove('drop-hover'));
      });
      row.querySelector('.sfx-play').addEventListener('click', (e) => { e.stopPropagation(); auditionSfx(item, row); });
      row.querySelector('.sfx-add').addEventListener('click', (e) => { e.stopPropagation(); addSfxClipToLane(item, null, null); });
      const del = row.querySelector('.sfx-del');
      if (del) {
        del.addEventListener('click', async (e) => {
          e.stopPropagation();
          try { await api(`/api/sfx/${item.id}`, { method: 'DELETE' }); state.sfxItems = state.sfxItems.filter((x) => x.id !== item.id); renderSfxLibrary(); toast('Звук удалён'); }
          catch (err) { toast(err.message); }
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
      toast(`«${created.title}» добавлен в «Мои звуки»`);
    } catch (err) { toast(err.message); }
  }

  // ---------------- Selection Helper, Kinetic Titles (T1), Brand Watermark, FX Hits & .cube LUTs ----------------

  function selectEdItem(kind, uid) {
    state.edSelectedOverlayUid = kind === 'overlay' ? uid : null;
    state.edSelectedAudioUid = kind === 'audio' ? uid : null;
    state.edSelectedTitleUid = kind === 'title' ? uid : null;
    state.edSelectedFxUid = kind === 'fx' ? uid : null;
  }

  function addTitleClip(opts = {}) {
    const total = Math.max(1, getTotalTimelineDur());
    const style = opts.style || state.titStyle || 'editorial';
    const isRec = style === 'rec_tc';
    const text = isRec ? 'REC 24FPS · 4K' : ((opts.text !== undefined ? opts.text : $('titText').value).trim());
    if (!isRec && !text) {
      toast('Введи текст заголовка сверху');
      if ($('titText')) $('titText').focus();
      return;
    }
    const start = isRec ? 0 : Math.max(0, Math.min(Math.max(0, total - 0.5), snapToBeatIfEnabled(state.edPlayheadTl)));
    const duration = isRec ? total : Math.min(Math.max(1.2, total - start), 3.0);
    const clip = {
      uid: uidStr('tit'),
      style,
      text: text.slice(0, 120),
      pos: opts.pos || (isRec ? 'corner_tl' : ($('titPos') ? $('titPos').value : 'bottom')),
      color: opts.color || ($('titColor') ? $('titColor').value : 'white'),
      size: opts.size || (isRec ? 3.2 : (parseFloat($('titSize') ? $('titSize').value : '5.4') || 5.4)),
      start: Math.round(start * 20) / 20,
      duration: Math.round(duration * 20) / 20,
    };
    state.edTitles.push(clip);
    selectEdItem('title', clip.uid);
    if (!isRec && $('titText')) $('titText').value = '';
    pushEdHistory();
    renderNleTimeline();
    renderClipInspector();
    syncAllMonitorOverlays(state.edPlayheadTl);
    haptic('light');
    toast(isRec ? 'REC Таймкод добавлен на T1' : `Заголовок «${clip.text.slice(0, 22)}» на T1`);
  }

  function fmtRecClock(sec) {
    const s = Math.max(0, Math.floor(sec));
    const hh = String(Math.floor(s / 3600)).padStart(2, '0');
    const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  }

  function syncTitleOverlayPreview(tlSec) {
    const layer = $('edTitleLayer');
    const box = $('edCanvasBox');
    if (!layer || !box) return;
    const active = state.edTitles.filter((t) => tlSec >= t.start - 0.03 && tlSec <= t.start + t.duration + 0.03);
    if (!active.length) {
      layer.innerHTML = '';
      return;
    }
    const boxH = box.clientHeight || 300;
    layer.innerHTML = active.map((t) => {
      const col = TITLE_COLORS[t.color] || '#f5f5f7';
      const px = Math.max(11, Math.round(boxH * ((t.size || 5.4) / 100)));
      if (t.style === 'rec_tc') {
        const recPx = Math.max(10, Math.round(boxH * 0.032));
        return `<div class="ed-title-item st-rec_tc pos-${esc(t.pos || 'corner_tl')}" style="font-size:${recPx}px;color:#f5f5f7"><span class="ed-rec-dot"></span>REC ${fmtRecClock(tlSec)} · 24FPS · 4K</div>`;
      }
      const effPx = t.style === 'minimal_tag' ? Math.max(10, Math.round(px * 0.65)) : px;
      return `<div class="ed-title-item st-${esc(t.style)} pos-${esc(t.pos || 'bottom')}" style="font-size:${effPx}px;color:${col}">${esc(t.text)}</div>`;
    }).join('');
  }

  function setWatermarkFile(file) {
    if (!file) return;
    if (state.edWatermarkUrl) URL.revokeObjectURL(state.edWatermarkUrl);
    state.edWatermarkFile = file;
    state.edWatermarkUrl = URL.createObjectURL(file);
    $('edWmName').textContent = file.name.slice(0, 34);
    $('clearWmBtn').style.display = '';
    $('edWmControls').style.display = '';
    syncWatermarkPreview();
    toast('Логотип-водяной знак добавлен на экран');
  }

  function clearWatermark() {
    if (state.edWatermarkUrl) URL.revokeObjectURL(state.edWatermarkUrl);
    state.edWatermarkFile = null;
    state.edWatermarkUrl = '';
    if ($('edWatermarkInput')) $('edWatermarkInput').value = '';
    $('edWmName').textContent = 'Загрузить PNG-логотип';
    $('clearWmBtn').style.display = 'none';
    $('edWmControls').style.display = 'none';
    syncWatermarkPreview();
    toast('Водяной знак убран');
  }

  function syncWatermarkPreview() {
    const img = $('edWmPreview');
    if (!img) return;
    if (!state.edWatermarkUrl) {
      img.classList.remove('show');
      img.removeAttribute('src');
      return;
    }
    const cfg = state.edWatermarkCfg;
    if (img.src !== state.edWatermarkUrl) img.src = state.edWatermarkUrl;
    img.classList.add('show');
    img.style.width = `${Math.round(cfg.scale * 100)}%`;
    img.style.opacity = String(cfg.opacity);
    img.style.top = cfg.corner.startsWith('t') ? '4%' : 'auto';
    img.style.bottom = cfg.corner.startsWith('b') ? '4%' : 'auto';
    img.style.left = cfg.corner.endsWith('l') ? '3.5%' : 'auto';
    img.style.right = cfg.corner.endsWith('r') ? '3.5%' : 'auto';
  }

  function addFxClip(kind) {
    const spec = FX_SPECS.find((x) => x.id === kind) || FX_SPECS[0];
    const total = Math.max(0.5, getTotalTimelineDur());
    const t = Math.max(0, Math.min(Math.max(0, total - 0.15), snapToBeatIfEnabled(state.edPlayheadTl)));
    const clip = {
      uid: uidStr('fx'),
      kind: spec.id,
      time: Math.round(t * 20) / 20,
      duration: spec.dur,
    };
    state.edFxClips.push(clip);
    selectEdItem('fx', clip.uid);
    pushEdHistory();
    renderNleTimeline();
    renderClipInspector();
    syncFxPreview(state.edPlayheadTl, true);
    haptic('light');
    toast(`FX «${spec.label}» на ${clip.time.toFixed(2)}с`);
  }

  function syncFxPreview(tlSec, forceBurst = false) {
    const box = $('edCanvasBox');
    const flash = $('edFxFlash');
    if (!box || !flash) return;
    const active = state.edFxClips.filter((f) => tlSec >= f.time - 0.03 && tlSec <= f.time + f.duration + 0.03);
    const kinds = new Set(active.map((f) => f.kind));
    box.classList.toggle('fx-shake', kinds.has('shake'));
    box.classList.toggle('fx-zoom', kinds.has('zoom'));
    box.classList.toggle('fx-glitch', kinds.has('glitch'));
    flash.className = 'ed-fx-flash' + (kinds.has('flash') ? ' flash' : (kinds.has('burn') ? ' burn' : ''));
    if (forceBurst && !state.edPlaying && active.length) {
      clearTimeout(syncFxPreview._t);
      syncFxPreview._t = setTimeout(() => {
        if (!state.edPlaying) {
          box.classList.remove('fx-shake', 'fx-zoom', 'fx-glitch');
          flash.className = 'ed-fx-flash';
        }
      }, 420);
    }
  }

  function syncAllMonitorOverlays(tlSec) {
    syncOverlayVideoPreview(tlSec);
    syncTitleOverlayPreview(tlSec);
    syncFxPreview(tlSec, false);
    syncWatermarkPreview();
  }

  async function loadUserLuts() {
    try {
      const list = await api('/api/luts');
      state.userLuts = Array.isArray(list) ? list : [];
      state.lutsLoaded = true;
      renderUserLuts();
    } catch (_) {}
  }

  function renderUserLuts() {
    syncAutoLutOptions();
    const wrap = $('userLutWrap');
    const grid = $('userLutGrid');
    if (!wrap || !grid) return;
    if (!state.userLuts.length) {
      wrap.style.display = 'none';
      grid.innerHTML = '';
      return;
    }
    wrap.style.display = '';
    const frameUrl = state.edThumbs[Math.floor(state.edThumbs.length / 2)] || state.edThumbs[0] || '';
    grid.innerHTML = state.userLuts.map((l) => `
      <div class="lut-btn${state.edLut === l.id ? ' active' : ''}" role="button" tabindex="0" data-lut="${esc(l.id)}">
        <div class="lut-thumb" style="${frameUrl ? `background-image:url('${frameUrl}');` : ''}filter:${esc(l.preview_css || 'none')}"></div>
        <span>${esc(l.title)}</span>
        <button type="button" class="lut-del-btn" data-dlut="${esc(l.id)}" title="Удалить .cube LUT">×</button>
      </div>
    `).join('');

    grid.querySelectorAll('.lut-btn').forEach((btn) => {
      const lid = btn.dataset.lut;
      btn.addEventListener('click', (e) => {
        if (e.target.closest('.lut-del-btn')) return;
        state.edLut = lid;
        qsa('#edLutGrid .lut-btn, #userLutGrid .lut-btn').forEach((x) => x.classList.toggle('active', x.dataset.lut === lid));
        applyEditorColorFilter();
        haptic('light');
      });
      const del = btn.querySelector('.lut-del-btn');
      if (del) {
        del.addEventListener('click', async (e) => {
          e.stopPropagation();
          try {
            await api(`/api/luts/${lid}`, { method: 'DELETE' });
            state.userLuts = state.userLuts.filter((x) => x.id !== lid);
            if (state.edLut === lid) {
              state.edLut = 'none';
              qsa('#edLutGrid .lut-btn').forEach((x) => x.classList.toggle('active', x.dataset.lut === 'none'));
              applyEditorColorFilter();
            }
            renderUserLuts();
            toast('LUT удалён');
          } catch (err) { toast(err.message); }
        });
      }
    });
  }

  async function uploadCubeLut(file) {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.cube')) { toast('Нужен файл формата .cube'); return; }
    const fd = new FormData();
    fd.append('cube', file);
    fd.append('title', file.name.replace(/\.cube$/i, '').slice(0, 60));
    try {
      const created = await api('/api/luts/upload', { method: 'POST', body: fd });
      state.userLuts.unshift(created);
      state.edLut = created.id;
      renderUserLuts();
      qsa('#edLutGrid .lut-btn, #userLutGrid .lut-btn').forEach((x) => x.classList.toggle('active', x.dataset.lut === created.id));
      applyEditorColorFilter();
      haptic('success');
      toast(`3D LUT «${created.title}» импортирован`);
    } catch (err) { toast(err.message, 3500); }
  }

  // ---------------- Multi-Layer Video Overlays (Track V2) ----------------

  function renderV1GalleryStrip() {
    const strip = $('edV1GalleryStrip');
    if (!strip) return;
    const doneVids = state.tasks.filter((t) => t.status === 'done' && t.video_url);
    if (!doneVids.length) {
      strip.innerHTML = '<span style="font-size:11px;color:var(--text-3)">Выбери видео из галереи или загрузи с ПК</span>';
      return;
    }
    strip.innerHTML = doneVids.slice(0, 12).map((j) => `
      <button type="button" class="v2-pick-btn" data-v1job="${esc(j.id)}" title="Добавить клип подряд на дорожку V1">
        ${ICO.plus}
        <span>${esc((j.prompt || 'Видео').slice(0, 22))}</span>
      </button>
    `).join('');
    strip.querySelectorAll('[data-v1job]').forEach((b) => {
      b.addEventListener('click', () => {
        const job = state.tasks.find((t) => t.id === b.dataset.v1job);
        if (job) appendV1ClipFromJob(job);
      });
    });
  }

  async function extractClipThumbsForSeg(seg) {
    if (!seg || !seg.url || !seg.origDur) return;
    extractAudioPeaksFromUrl(seg.url, 64).then((pks) => {
      if (pks && pks.length) { seg.peaks = pks; renderNleTimeline(); }
    });
    try {
      const v = document.createElement('video');
      v.muted = true; v.playsInline = true; v.crossOrigin = 'anonymous'; v.src = seg.url;
      await new Promise((res, rej) => { v.onloadeddata = res; v.onerror = rej; setTimeout(res, 2500); });
      const canvas = document.createElement('canvas');
      canvas.width = 128; canvas.height = 72;
      const ctx = canvas.getContext('2d');
      const thumbs = [];
      const dur = seg.origDur;
      for (let i = 0; i < 6; i++) {
        v.currentTime = Math.min(Math.max(0.05, dur - 0.08), (dur * (i + 0.5)) / 6);
        await new Promise((res) => { v.onseeked = res; setTimeout(res, 400); });
        ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
        thumbs.push(canvas.toDataURL('image/jpeg', 0.6));
      }
      seg.thumbs = thumbs;
      renderNleTimeline();
    } catch (_) {}
  }

  async function appendV1ClipFromJob(job) {
    if (!job || !job.video_url) return;
    if (!state.edSegments.length) { openInEditor(job); return; }
    if (state.edSegments.length >= 12) { toast('Максимум 12 клипов на дорожке V1'); return; }
    const bestUp = (job.upscales || []).find((u) => u.status === 'done' && u.video_url);
    const url = bestUp ? bestUp.video_url : job.video_url;
    const dur = await probeVideoUrlDuration(url);
    const id = uidStr('seg');
    const seg = {
      id, start: 0, end: Math.round(dur * 20) / 20, origDur: Math.round(dur * 20) / 20,
      sourceType: 'job', jobId: job.id, url, title: (job.prompt || 'Видео').slice(0, 26),
      transition: 'cut', thumbs: [], peaks: [],
    };
    mediaRegistry.set(id, { url, file: null });
    state.edSegments.push(seg);
    state.edSelectedSegId = id;
    selectEdItem(null, null);
    pushEdHistory();
    renderNleTimeline();
    renderClipInspector();
    extractClipThumbsForSeg(seg);
    haptic('light');
    toast(`Клип «${seg.title}» добавлен в конец V1`);
  }

  async function appendV1ClipFromFile(file) {
    if (!file) return;
    if (!state.edSegments.length) {
      loadEditorVideoSource({ url: URL.createObjectURL(file), label: file.name, jobId: null, file });
      return;
    }
    if (state.edSegments.length >= 12) { toast('Максимум 12 клипов на дорожке V1'); return; }
    const url = URL.createObjectURL(file);
    const dur = await probeVideoUrlDuration(url);
    const id = uidStr('seg');
    const seg = {
      id, start: 0, end: Math.round(dur * 20) / 20, origDur: Math.round(dur * 20) / 20,
      sourceType: 'upload', jobId: '', url, title: file.name.slice(0, 26),
      transition: 'cut', thumbs: [], peaks: [],
    };
    mediaRegistry.set(id, { url, file });
    state.edSegments.push(seg);
    state.edSelectedSegId = id;
    selectEdItem(null, null);
    pushEdHistory();
    renderNleTimeline();
    renderClipInspector();
    extractClipThumbsForSeg(seg);
    haptic('light');
    toast(`Клип «${seg.title}» добавлен в конец V1`);
  }

  function renderOverlayGalleryStrip() {
    const strip = $('edOverlayGalleryStrip');
    if (!strip) return;
    const doneVids = state.tasks.filter((t) => t.status === 'done' && t.video_url);
    if (!doneVids.length) {
      strip.innerHTML = '<span style="font-size:11px;color:var(--text-3)">Сгенерируй видео или нажми «+ С ПК» сверху</span>';
      return;
    }
    strip.innerHTML = doneVids.slice(0, 12).map((j) => `
      <button type="button" class="v2-pick-btn" data-ovjob="${esc(j.id)}" title="Наложить поверх V1">
        ${ICO.plus}
        <span>${esc((j.prompt || 'Видео').slice(0, 22))}</span>
      </button>
    `).join('');
    strip.querySelectorAll('[data-ovjob]').forEach((b) => {
      b.addEventListener('click', () => {
        const job = state.tasks.find((t) => t.id === b.dataset.ovjob);
        if (job) addOverlayVideoFromJob(job);
      });
    });
  }

  function probeVideoUrlDuration(url) {
    return new Promise((resolve) => {
      const v = document.createElement('video');
      v.preload = 'metadata';
      v.muted = true;
      v.src = url;
      v.onloadedmetadata = () => resolve(Math.max(0.5, v.duration || 4));
      v.onerror = () => resolve(4);
      setTimeout(() => resolve(4), 2000);
    });
  }

  async function addOverlayVideoFromJob(job) {
    const bestUp = (job.upscales || []).find((u) => u.status === 'done' && u.video_url);
    const url = bestUp ? bestUp.video_url : job.video_url;
    const dur = await probeVideoUrlDuration(url);
    const uid = uidStr('ov');
    const total = Math.max(1, getTotalTimelineDur());
    const start = Math.max(0, Math.min(Math.max(0, total - 0.5), snapToBeatIfEnabled(state.edPlayheadTl)));
    const ov = {
      uid, sourceType: 'job', jobId: job.id, url,
      title: (job.prompt || 'Слой V2').slice(0, 26),
      origDur: Math.round(dur * 20) / 20,
      start, trimStart: 0, trimEnd: Math.min(dur, Math.max(1, total - start)),
      mode: 'pip', x: 0.68, y: 0.08, scale: 0.38, opacity: 1.0, volume: 0.0,
    };
    mediaRegistry.set(uid, { url, file: null });
    state.edOverlays.push(ov);
    selectEdItem('overlay', uid);
    pushEdHistory();
    renderNleTimeline();
    renderClipInspector();
    syncAllMonitorOverlays(state.edPlayheadTl);
    toast('Видео-слой добавлен на дорожку V2');
  }

  async function addOverlayVideoFile(file) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const dur = await probeVideoUrlDuration(url);
    const uid = uidStr('ov');
    const total = Math.max(1, getTotalTimelineDur());
    const start = Math.max(0, Math.min(Math.max(0, total - 0.5), snapToBeatIfEnabled(state.edPlayheadTl)));
    const ov = {
      uid, sourceType: 'upload', jobId: '', url,
      title: file.name.slice(0, 26),
      origDur: Math.round(dur * 20) / 20,
      start, trimStart: 0, trimEnd: Math.min(dur, Math.max(1, total - start)),
      mode: 'pip', x: 0.68, y: 0.08, scale: 0.38, opacity: 1.0, volume: 0.0,
    };
    mediaRegistry.set(uid, { url, file });
    state.edOverlays.push(ov);
    selectEdItem('overlay', uid);
    pushEdHistory();
    renderNleTimeline();
    renderClipInspector();
    syncAllMonitorOverlays(state.edPlayheadTl);
    toast(`Слой V2 «${ov.title}» добавлен поверх видео`);
  }

  function syncOverlayVideoPreview(tlSec) {
    const ovEl = $('edOverlayVideo');
    if (!ovEl) return;
    const active = state.edOverlays.find((o) => {
      const span = Math.max(0.2, o.trimEnd - o.trimStart);
      return tlSec >= o.start - 0.03 && tlSec <= o.start + span + 0.03;
    });
    if (!active) {
      ovEl.classList.remove('active');
      if (!ovEl.paused) ovEl.pause();
      state.edActiveOverlayUid = null;
      return;
    }

    const reg = mediaRegistry.get(active.uid);
    const srcUrl = (reg && reg.url) || active.url;
    if (state.edActiveOverlayUid !== active.uid) {
      state.edActiveOverlayUid = active.uid;
      if (ovEl.src !== new URL(srcUrl, window.location.origin).href) {
        ovEl.src = srcUrl;
        ovEl.load();
      }
    }
    ovEl.classList.add('active');
    const targetT = active.trimStart + Math.max(0, tlSec - active.start);
    if (Math.abs((ovEl.currentTime || 0) - targetT) > (state.edPlaying ? 0.28 : 0.04)) {
      try { ovEl.currentTime = targetT; } catch (_) {}
    }
    ovEl.muted = active.volume <= 0.01;
    ovEl.volume = Math.min(1, active.volume);
    if (state.edPlaying && ovEl.paused) ovEl.play().catch(() => {});
    if (!state.edPlaying && !ovEl.paused) ovEl.pause();

    // Live WYSIWYG layout & blend style matching FFmpeg composite
    const m = active.mode || 'pip';
    ovEl.style.opacity = String(active.opacity);
    ovEl.style.mixBlendMode = (m === 'screen' || m === 'overlay' || m === 'lighten') ? m : 'normal';
    if (m === 'full' || m === 'screen' || m === 'overlay' || m === 'lighten') {
      ovEl.style.left = '0%'; ovEl.style.top = '0%'; ovEl.style.width = '100%'; ovEl.style.height = '100%';
    } else if (m === 'split_v') {
      ovEl.style.left = '0%'; ovEl.style.width = '100%'; ovEl.style.height = '50%';
      ovEl.style.top = active.y < 0.5 ? '0%' : '50%';
    } else if (m === 'split_h') {
      ovEl.style.top = '0%'; ovEl.style.height = '100%'; ovEl.style.width = '50%';
      ovEl.style.left = active.x < 0.5 ? '0%' : '50%';
    } else {
      const wPct = Math.round(active.scale * 100);
      const maxX = Math.max(0, 100 - wPct);
      const maxY = Math.max(0, 100 - wPct * 0.85);
      ovEl.style.width = `${wPct}%`;
      ovEl.style.height = 'auto';
      ovEl.style.left = `${(active.x * maxX).toFixed(1)}%`;
      ovEl.style.top = `${(active.y * maxY).toFixed(1)}%`;
    }
  }

  // ---------------- Dynamic Multi-Lane Audio Management ----------------

  function addAudioLane() {
    if (state.edAudioLanes.length >= 6) { toast('Максимум 6 звуковых дорожек'); return; }
    const nextId = state.edAudioLanes.length;
    state.edAudioLanes.push({ id: nextId, name: `Звук ${nextId + 1}`, muted: false, solo: false });
    pushEdHistory();
    renderNleTimeline();
    toast(`Добавлена дорожка A${nextId + 1}`);
  }

  async function addEditorAudioFiles(files) {
    for (const f of Array.from(files || [])) {
      if (!f) continue;
      const url = URL.createObjectURL(f);
      const uid = uidStr('aud');
      mediaRegistry.set(uid, { url, file: f });

      // Pick first empty lane, or auto-create a new lane if lane 0 is occupied
      let targetLane = state.edAudioLanes.findIndex((l) => !state.edAudioClips.some((c) => c.lane === l.id));
      if (targetLane < 0) {
        if (state.edAudioLanes.length < 6) {
          targetLane = state.edAudioLanes.length;
          state.edAudioLanes.push({ id: targetLane, name: `Аудио ${targetLane + 1}`, muted: false, solo: false });
        } else {
          targetLane = 0;
        }
      }

      const clip = {
        uid, kind: 'music', sfxId: '', url,
        title: f.name.replace(/\.[^.]+$/, '').slice(0, 32),
        lane: targetLane, time: 0, offset: 0, duration: Math.max(2, getTotalTimelineDur()),
        volume: 1.0, fade: true, fadeIn: 0.35, fadeOut: 0.5, peaks: null,
      };
      state.edAudioClips.push(clip);
      selectEdItem('audio', uid);
      pushEdHistory();
      renderNleTimeline();
      renderClipInspector();

      analyzeAudioFile(f, 84).then(({ duration, peaks, beats }) => {
        if (duration > 0) clip.duration = Math.round(duration * 20) / 20;
        if (peaks && peaks.length) { clip.peaks = peaks; audioPeakCache.set(url, peaks); }
        if (beats.length) {
          state.edBeats = beats;
          if ($('edSnapBeatBtn')) $('edSnapBeatBtn').style.display = '';
          if ($('edBeatPrevBtn')) $('edBeatPrevBtn').style.display = '';
          if ($('edBeatNextBtn')) $('edBeatNextBtn').style.display = '';
          $('edBeatSummary').textContent = `Найдено битов: ${beats.length} · жми ‹ Бит / Бит › или включи «Бит»`;
        }
        renderNleTimeline();
      });
    }
  }

  function isLaneAudible(laneIdx) {
    const anySolo = state.edAudioLanes.some((l) => l.solo);
    const lane = state.edAudioLanes[laneIdx];
    if (!lane) return true;
    if (anySolo) return Boolean(lane.solo) && !lane.muted;
    return !lane.muted;
  }

  // ---------------- Core NLE Math, Filmstrip & Multi-Track Timeline Render ----------------

  function getTotalTimelineDur() {
    if (!state.edSegments.length) return Math.max(0, state.edDuration / state.edSpeed);
    const raw = state.edSegments.reduce((acc, s) => acc + Math.max(0, s.end - s.start), 0);
    return Math.max(0.1, raw / state.edSpeed);
  }

  function jumpToBeat(dir) {
    if (!state.edBeats.length) return;
    const cur = state.edPlayheadTl;
    const total = getTotalTimelineDur();
    let target = null;
    if (dir > 0) {
      target = state.edBeats.find((b) => b > cur + 0.06 && b <= total);
    } else {
      for (let i = state.edBeats.length - 1; i >= 0; i--) {
        if (state.edBeats[i] < cur - 0.06) { target = state.edBeats[i]; break; }
      }
    }
    if (target === null || target === undefined) {
      toast(dir > 0 ? 'Это последний бит в ролике' : 'Это первый бит в ролике');
      return;
    }
    if (state.edPlaying) stopEditorPlayback();
    seekTimeline(target);
    haptic('selection');
  }

  function ensurePreviewSrcForSeg(seg, seekToSec) {
    const edVid = $('edPreviewVideo');
    if (!edVid || !seg) return;
    const targetUrl = seg.url || state.edVideoUrl;
    if (!targetUrl) return;
    const absTarget = new URL(targetUrl, window.location.origin).href;
    if (state.edActiveSrcUrl !== absTarget) {
      state.edActiveSrcUrl = absTarget;
      edVid.src = targetUrl;
      edVid.load();
      edVid.addEventListener('loadedmetadata', () => {
        try { edVid.currentTime = seekToSec; } catch (_) {}
        edVid.playbackRate = state.edSpeed;
        if (state.edPlaying) edVid.play().catch(() => {});
      }, { once: true });
    } else if (isFinite(seekToSec)) {
      try { edVid.currentTime = seekToSec; } catch (_) {}
    }
  }

  function timelineToSource(tlSec) {
    if (!state.edSegments.length) return { segIdx: 0, seg: null, srcTime: Math.max(0, tlSec * state.edSpeed) };
    let acc = 0;
    for (let i = 0; i < state.edSegments.length; i++) {
      const s = state.edSegments[i];
      const segTl = (s.end - s.start) / state.edSpeed;
      if (tlSec <= acc + segTl || i === state.edSegments.length - 1) {
        const local = Math.max(0, Math.min(segTl, tlSec - acc));
        return { segIdx: i, seg: s, srcTime: s.start + local * state.edSpeed };
      }
      acc += segTl;
    }
    const last = state.edSegments[state.edSegments.length - 1];
    return { segIdx: state.edSegments.length - 1, seg: last, srcTime: last.end };
  }

  function sourceToTimeline(srcSec, hintSegIdx = -1) {
    if (!state.edSegments.length) return Math.max(0, srcSec / state.edSpeed);
    let acc = 0;
    for (let i = 0; i < state.edSegments.length; i++) {
      const s = state.edSegments[i];
      const matchHint = hintSegIdx >= 0 ? (i === hintSegIdx) : (srcSec >= s.start - 0.03 && srcSec <= s.end + 0.03);
      if (matchHint) return acc + Math.max(0, Math.min(s.end - s.start, srcSec - s.start)) / state.edSpeed;
      acc += (s.end - s.start) / state.edSpeed;
    }
    return state.edPlayheadTl;
  }

  let _edRafId = 0;
  let _edPlayingSegIdx = 0;
  let _pendingSeekTime = null;
  let _pendingSeekSeg = null;
  let _seekRafId = 0;

  function seekTimeline(tlSec) {
    const total = getTotalTimelineDur();
    const clamped = Math.max(0, Math.min(total, snapToBeatIfEnabled(tlSec)));
    state.edPlayheadTl = clamped;
    const { segIdx, seg, srcTime } = timelineToSource(clamped);
    _edPlayingSegIdx = segIdx;
    updatePlayheadVisual();
    syncAllMonitorOverlays(clamped);
    if ((seg && seg.url) || state.edVideoUrl) {
      _pendingSeekTime = srcTime;
      _pendingSeekSeg = seg;
      if (!_seekRafId) {
        _seekRafId = requestAnimationFrame(() => {
          _seekRafId = 0;
          if (_pendingSeekTime !== null) {
            ensurePreviewSrcForSeg(_pendingSeekSeg || { url: state.edVideoUrl }, _pendingSeekTime);
            _pendingSeekTime = null;
            _pendingSeekSeg = null;
          }
        });
      }
    }
  }

  function startEdRafLoop() {
    cancelAnimationFrame(_edRafId);
    const edVid = $('edPreviewVideo');
    const step = () => {
      if (!state.edPlaying) return;
      _edRafId = requestAnimationFrame(step);
      if (!state.edSegments.length) return;
      if (_edPlayingSegIdx < 0 || _edPlayingSegIdx >= state.edSegments.length) _edPlayingSegIdx = 0;
      const seg = state.edSegments[_edPlayingSegIdx];
      const curSrc = edVid.currentTime;
      if (curSrc >= seg.end - 0.04 || edVid.ended) {
        if (_edPlayingSegIdx + 1 < state.edSegments.length) {
          _edPlayingSegIdx += 1;
          const nextSeg = state.edSegments[_edPlayingSegIdx];
          ensurePreviewSrcForSeg(nextSeg, nextSeg.start);
        } else {
          _edPlayingSegIdx = 0;
          const firstSeg = state.edSegments[0];
          ensurePreviewSrcForSeg(firstSeg, firstSeg.start);
          state.edLastTl = -0.05;
          state.edActiveAudioPlayers.forEach((a) => { try { a.pause(); } catch (_) {} });
          state.edActiveAudioPlayers.clear();
        }
      }
      const newTl = sourceToTimeline(edVid.currentTime, _edPlayingSegIdx);
      if (newTl >= state.edLastTl) tickEditorAudioSync(state.edLastTl, newTl);
      state.edLastTl = newTl;
      state.edPlayheadTl = newTl;
      syncAllMonitorOverlays(newTl);
      updatePlayheadVisual();
    };
    _edRafId = requestAnimationFrame(step);
  }

  function updatePlayheadVisual() {
    const total = Math.max(0.1, getTotalTimelineDur());
    const pct = Math.max(0, Math.min(100, (state.edPlayheadTl / total) * 100));
    const ph = $('nlePlayhead');
    if (ph) ph.style.left = `${pct.toFixed(3)}%`;
    $('edTimecode').textContent = `${fmtTC(state.edPlayheadTl)} / ${fmtTC(total)}`;
    $('edCutSummary').textContent = `Итог: ${total.toFixed(1)}с`;
    const parts = [`V1: ${state.edSegments.length}`];
    if (state.edOverlays.length) parts.push(`V2: ${state.edOverlays.length}`);
    if (state.edTitles.length) parts.push(`Титры: ${state.edTitles.length}`);
    if (state.edFxClips.length) parts.push(`FX: ${state.edFxClips.length}`);
    if (state.edAudioClips.length) parts.push(`Аудио: ${state.edAudioClips.length}`);
    $('edSegSummary').textContent = parts.join(' · ');
  }

  const audioPeakCache = new Map();

  function fmtRulerMMSS(sec) {
    const s = Math.max(0, Math.round(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function fmtSmpteDur(sec) {
    const s = Math.max(0, Number(sec) || 0);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const ss = Math.floor(s % 60);
    const fr = Math.floor((s - Math.floor(s)) * 24);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}:${String(fr).padStart(2, '0')}`;
  }

  async function extractAudioPeaksFromUrl(url, bars = 64) {
    if (!url) return [];
    if (audioPeakCache.has(url)) return audioPeakCache.get(url);
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return [];
      const res = await fetch(url, { credentials: 'same-origin' });
      if (!res.ok) return [];
      const arr = await res.arrayBuffer();
      const ctx = new AC();
      const audioBuf = await ctx.decodeAudioData(arr.slice(0));
      const ch = audioBuf.getChannelData(0);
      const step = Math.max(1, Math.floor(ch.length / bars));
      const raw = [];
      let peakMax = 0.001;
      for (let i = 0; i < bars; i++) {
        let m = 0;
        const st = i * step;
        const en = Math.min(ch.length, st + step);
        const stride = Math.max(1, Math.floor(step / 90));
        for (let j = st; j < en; j += stride) {
          const v = Math.abs(ch[j]);
          if (v > m) m = v;
        }
        raw.push(m);
        if (m > peakMax) peakMax = m;
      }
      ctx.close().catch(() => {});
      const norm = raw.map((v) => Math.max(0.06, Math.min(1, v / peakMax)));
      audioPeakCache.set(url, norm);
      return norm;
    } catch (_) {
      return [];
    }
  }

  function buildCapCutWaveSvg(peaks, fallbackSeed = 'clip', isV1 = false) {
    let arr = Array.isArray(peaks) && peaks.length ? peaks : null;
    if (!arr) {
      let h = 2166136261;
      for (let i = 0; i < fallbackSeed.length; i++) h = Math.imul(h ^ fallbackSeed.charCodeAt(i), 16777619);
      const n = isV1 ? 84 : 52;
      arr = [];
      for (let i = 0; i < n; i++) {
        const x = Math.sin((i + (h & 31)) * 0.43) * 0.35 + Math.cos(i * 1.17 + (h & 7)) * 0.25 + 0.45;
        arr.push(isV1 ? Math.max(0.14, Math.min(0.68, x * 0.65)) : Math.max(0.12, Math.min(0.92, x)));
      }
    }
    const n = arr.length;
    const vbW = n * 3;
    const vbH = 26;
    const baseCol = isV1 ? '#1fb8c7' : '#3ea8f0';
    const peakCol = '#ff5e2b';
    let rects = '';
    for (let i = 0; i < n; i++) {
      const amp = Math.max(0.08, Math.min(1, arr[i]));
      const bh = Math.max(2, amp * (vbH - 2));
      const y = vbH - bh;
      const x = i * 3;
      rects += `<rect x="${x}" y="${y.toFixed(1)}" width="1.8" height="${bh.toFixed(1)}" fill="${baseCol}"/>`;
      if (!isV1 && amp > 0.84) {
        const capH = Math.min(4.5, bh * 0.28);
        rects += `<rect x="${x}" y="${y.toFixed(1)}" width="1.8" height="${capH.toFixed(1)}" fill="${peakCol}"/>`;
      }
    }
    return `<svg class="ac-wave-svg" viewBox="0 0 ${vbW} ${vbH}" preserveAspectRatio="none" aria-hidden="true">${rects}</svg>`;
  }

  function buildCapCutFadeSvg(fadeInPct, fadeOutPct) {
    const fi = Math.max(0, Math.min(48, Number(fadeInPct) || 0));
    const fo = Math.max(0, Math.min(48, Number(fadeOutPct) || 0));
    if (fi < 0.5 && fo < 0.5) return '';
    let paths = '';
    if (fi >= 0.5) {
      const c1 = (fi * 0.32).toFixed(2);
      const end = fi.toFixed(2);
      paths += `<path d="M 0 0 L ${end} 0 Q ${c1} 2 0 100 Z" fill="rgba(5,7,11,0.72)"/>`
             + `<path d="M 0 100 Q ${c1} 2 ${end} 0" fill="none" stroke="rgba(255,255,255,0.62)" stroke-width="1.4" vector-effect="non-scaling-stroke"/>`;
    }
    if (fo >= 0.5) {
      const start = (100 - fo).toFixed(2);
      const c2 = (100 - fo * 0.32).toFixed(2);
      paths += `<path d="M ${start} 0 L 100 0 L 100 100 Q ${c2} 2 ${start} 0 Z" fill="rgba(5,7,11,0.72)"/>`
             + `<path d="M ${start} 0 Q ${c2} 2 100 100" fill="none" stroke="rgba(255,255,255,0.62)" stroke-width="1.4" vector-effect="non-scaling-stroke"/>`;
    }
    return `<svg class="ac-fade-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${paths}</svg>`;
  }

  async function extractVideoFilmstrip(url, dur) {
    state.edThumbs = [];
    state.edV1Peaks = [];
    if (!url || !dur) return;
    extractAudioPeaksFromUrl(url, 88).then((pks) => {
      if (pks && pks.length) {
        state.edV1Peaks = pks;
        renderNleTimeline();
      }
    });
    try {
      const v = document.createElement('video');
      v.muted = true; v.playsInline = true; v.crossOrigin = 'anonymous'; v.src = url;
      await new Promise((res, rej) => { v.onloadeddata = res; v.onerror = rej; setTimeout(res, 2500); });
      const canvas = document.createElement('canvas');
      canvas.width = 144; canvas.height = 84;
      const ctx = canvas.getContext('2d');
      const thumbs = [];
      for (let i = 0; i < 8; i++) {
        v.currentTime = Math.min(Math.max(0.05, dur - 0.08), (dur * (i + 0.5)) / 8);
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
    if (lutKey && lutKey.startsWith('cube_')) {
      const custom = state.userLuts.find((x) => x.id === lutKey);
      const baseCss = (custom && custom.preview_css) ? custom.preview_css : '';
      if (!fine) return baseCss || 'none';
      const fineCss = buildCssFilterForLut('none', true);
      return `${baseCss} ${fineCss}`.trim();
    }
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
    renderUserLuts();
  }

  function applyEditorColorFilter() {
    const vid = $('edPreviewVideo');
    const vigEl = $('edVignetteOverlay');
    const grainEl = $('edGrainOverlay');
    if (state.edCompareOrig) {
      vid.style.filter = 'none'; vigEl.style.opacity = '0'; grainEl.style.opacity = '0'; return;
    }
    const base = LUT_PREVIEW[state.edLut] || LUT_PREVIEW.none;
    vid.style.filter = buildCssFilterForLut(state.edLut, true);
    vigEl.style.opacity = ((Math.max(0, Math.min(100, base.vig + state.edVig)) / 100) * 0.92).toFixed(2);
    grainEl.style.opacity = Math.min(0.45, state.edGrain / 65).toFixed(2);
  }

  function renderNleTimeline() {
    const headers = $('nleTrackHeaders');
    const lanes = $('nleLanes');
    const ruler = $('nleRuler');
    const titTrack = $('nleTitleTrack');
    const fxTrack = $('nleFxTrack');
    const ovTrack = $('nleOverlayTrack');
    const vTrack = $('nleVideoTrack');
    const aWrap = $('nleAudioLanes');
    if (!lanes || !headers) return;

    const total = Math.max(1, getTotalTimelineDur());
    lanes.style.width = `${Math.round(state.edZoom * 100)}%`;

    const showT1 = state.edTitles.length > 0;
    const showFx = state.edFxClips.length > 0;
    const showV2 = state.edOverlays.length > 0;
    titTrack.style.display = showT1 ? '' : 'none';
    fxTrack.style.display = showFx ? '' : 'none';
    ovTrack.style.display = showV2 ? '' : 'none';

    // 1. CapCut Compact Track Rail Headers (V1 + Active Audio Lanes + optional T1/FX/V2)
    headers.innerHTML = `
      <div class="nle-th-ruler">⋯</div>
      ${showT1 ? '<div class="nle-th t1"><strong>T1</strong></div>' : ''}
      ${showFx ? '<div class="nle-th fx"><strong>FX</strong></div>' : ''}
      ${showV2 ? '<div class="nle-th v2"><strong>V2</strong></div>' : ''}
      <div class="nle-th v1"><strong>V1</strong></div>
      ${state.edAudioLanes.map((l, idx) => `
        <div class="nle-th audio" data-hlane="${idx}">
          <div class="nle-th-top">
            <strong>A${idx + 1}</strong>
            <div class="lane-ms">
              <button type="button" class="${l.muted ? 'muted' : ''}" data-lmute="${idx}" title="Выключить дорожку">M</button>
              <button type="button" class="${l.solo ? 'solo' : ''}" data-lsolo="${idx}" title="Соло дорожки">S</button>
            </div>
          </div>
        </div>
      `).join('')}
    `;
    headers.querySelectorAll('[data-lmute]').forEach((b) => b.addEventListener('click', () => {
      const i = parseInt(b.dataset.lmute, 10);
      state.edAudioLanes[i].muted = !state.edAudioLanes[i].muted;
      renderNleTimeline();
    }));
    headers.querySelectorAll('[data-lsolo]').forEach((b) => b.addEventListener('click', () => {
      const i = parseInt(b.dataset.lsolo, 10);
      state.edAudioLanes[i].solo = !state.edAudioLanes[i].solo;
      renderNleTimeline();
    }));

    // 2. CapCut Exact Ruler (| 00:00  |  |  |  | 00:05) + Gold Auto-Beat Markers
    const step = total <= 5 ? 1 : (total <= 14 ? 2 : (total <= 30 ? 5 : 10));
    const subCount = step >= 5 ? 5 : 4;
    let rHtml = '';
    for (let t = 0; t <= total + 0.001; t += step) {
      const pct = (t / total) * 100;
      if (pct <= 98 || t === 0) {
        rHtml += `<div class="nle-tick" style="left:${pct.toFixed(2)}%">${fmtRulerMMSS(t)}</div>`;
      }
      for (let k = 1; k < subCount; k++) {
        const st = t + (step * k) / subCount;
        if (st < total - 0.05) {
          rHtml += `<div class="nle-subtick" style="left:${((st / total) * 100).toFixed(2)}%"></div>`;
        }
      }
    }
    state.edBeats.forEach((bt) => {
      if (bt <= total) rHtml += `<div class="nle-beat-tick" style="left:${((bt / total) * 100).toFixed(2)}%" title="Бит ${bt.toFixed(2)}с"></div>`;
    });
    ruler.innerHTML = rHtml;

    // 2.5 Track T1 (Kinetic Titles & REC Timecode — auto sub-row packing so overlapping titles never collide!)
    if (showT1) {
      const sortedT = [...state.edTitles].sort((a, b) => a.start - b.start);
      const rowEnds = [];
      const rowMap = new Map();
      sortedT.forEach((t) => {
        const endT = t.start + Math.max(0.5, t.duration);
        let r = rowEnds.findIndex((re) => t.start >= re - 0.02);
        if (r < 0) { r = rowEnds.length; rowEnds.push(endT); }
        else rowEnds[r] = endT;
        rowMap.set(t.uid, r);
      });
      const tRows = Math.max(1, rowEnds.length);
      const tLaneH = 4 + tRows * 30;
      titTrack.style.height = `${tLaneH}px`;
      const tHead = headers.querySelector('.nle-th.t1');
      if (tHead) tHead.style.height = `${tLaneH}px`;

      titTrack.innerHTML = state.edTitles.map((t) => {
        const left = Math.max(0, Math.min(94, (t.start / total) * 100));
        const width = Math.max(8, Math.min(100 - left, (t.duration / total) * 100));
        const sel = t.uid === state.edSelectedTitleUid ? ' selected' : '';
        const lbl = t.style === 'rec_tc' ? 'REC 24FPS · 4K' : t.text;
        const topPx = 4 + (rowMap.get(t.uid) || 0) * 30;
        return `
          <div class="nle-tclip${sel}" data-tuid="${esc(t.uid)}" style="left:${left.toFixed(2)}%;width:${width.toFixed(2)}%;top:${topPx}px">
            <span>${esc(lbl)}</span>
            <button type="button" class="nle-aclip-rm" data-trm="${esc(t.uid)}">×</button>
            <div class="clip-handle right" data-tedge="right"></div>
          </div>`;
      }).join('');

      titTrack.querySelectorAll('.nle-tclip').forEach((el) => {
        const uid = el.dataset.tuid;
        el.querySelector('[data-trm]').addEventListener('click', (e) => {
          e.stopPropagation();
          state.edTitles = state.edTitles.filter((x) => x.uid !== uid);
          if (state.edSelectedTitleUid === uid) state.edSelectedTitleUid = null;
          pushEdHistory(); renderNleTimeline(); renderClipInspector(); syncAllMonitorOverlays(state.edPlayheadTl);
        });
        el.addEventListener('pointerdown', (e) => {
          if (e.target.closest('.nle-aclip-rm')) return;
          e.stopPropagation();
          selectEdItem('title', uid);
          titTrack.querySelectorAll('.nle-tclip').forEach((c) => c.classList.toggle('selected', c.dataset.tuid === uid));
          renderClipInspector();

          const tit = state.edTitles.find((x) => x.uid === uid);
          if (!tit) return;
          const isResize = Boolean(e.target.closest('.clip-handle'));
          const startX = e.clientX;
          const origStart = tit.start;
          const origDur = tit.duration;
          const laneW = lanes.getBoundingClientRect().width || 600;
          el.setPointerCapture(e.pointerId);

          const onMove = (ev) => {
            const dt = ((ev.clientX - startX) / laneW) * total;
            if (isResize) {
              tit.duration = Math.round(Math.max(0.35, Math.min(total - tit.start, origDur + dt)) * 20) / 20;
            } else {
              tit.start = Math.max(0, Math.min(Math.max(0, total - 0.35), snapToBeatIfEnabled(origStart + dt)));
            }
            renderNleTimeline();
            syncTitleOverlayPreview(state.edPlayheadTl);
          };
          const onUp = () => {
            el.removeEventListener('pointermove', onMove);
            el.removeEventListener('pointerup', onUp);
            el.removeEventListener('pointercancel', onUp);
            pushEdHistory(); renderClipInspector();
          };
          el.addEventListener('pointermove', onMove);
          el.addEventListener('pointerup', onUp);
          el.addEventListener('pointercancel', onUp);
        });
      });
    } else {
      titTrack.innerHTML = '';
    }

    // 2.8 Track FX (Visual FX Hits synced to beats)
    if (showFx) {
      fxTrack.innerHTML = state.edFxClips.map((f) => {
        const left = Math.max(0, Math.min(92, (f.time / total) * 100));
        const width = Math.max(7, Math.min(100 - left, (f.duration / total) * 100));
        const sel = f.uid === state.edSelectedFxUid ? ' selected' : '';
        const spec = FX_SPECS.find((s) => s.id === f.kind);
        return `
          <div class="nle-fxclip${sel}" data-fxuid="${esc(f.uid)}" style="left:${left.toFixed(2)}%;width:${width.toFixed(2)}%">
            <span>${esc(spec ? spec.label : f.kind)}</span>
            <button type="button" class="nle-aclip-rm" data-fxrm="${esc(f.uid)}">×</button>
          </div>`;
      }).join('');

      fxTrack.querySelectorAll('.nle-fxclip').forEach((el) => {
        const uid = el.dataset.fxuid;
        el.querySelector('[data-fxrm]').addEventListener('click', (e) => {
          e.stopPropagation();
          state.edFxClips = state.edFxClips.filter((x) => x.uid !== uid);
          if (state.edSelectedFxUid === uid) state.edSelectedFxUid = null;
          pushEdHistory(); renderNleTimeline(); renderClipInspector(); syncFxPreview(state.edPlayheadTl, false);
        });
        el.addEventListener('pointerdown', (e) => {
          if (e.target.closest('.nle-aclip-rm')) return;
          e.stopPropagation();
          selectEdItem('fx', uid);
          fxTrack.querySelectorAll('.nle-fxclip').forEach((c) => c.classList.toggle('selected', c.dataset.fxuid === uid));
          renderClipInspector();

          const fx = state.edFxClips.find((x) => x.uid === uid);
          if (!fx) return;
          const startX = e.clientX;
          const origTime = fx.time;
          const laneW = lanes.getBoundingClientRect().width || 600;
          el.setPointerCapture(e.pointerId);

          const onMove = (ev) => {
            const dt = ((ev.clientX - startX) / laneW) * total;
            fx.time = Math.max(0, Math.min(Math.max(0, total - 0.15), snapToBeatIfEnabled(origTime + dt)));
            el.style.left = `${((fx.time / total) * 100).toFixed(2)}%`;
          };
          const onUp = () => {
            el.removeEventListener('pointermove', onMove);
            el.removeEventListener('pointerup', onUp);
            el.removeEventListener('pointercancel', onUp);
            pushEdHistory(); renderNleTimeline(); renderClipInspector();
          };
          el.addEventListener('pointermove', onMove);
          el.addEventListener('pointerup', onUp);
          el.addEventListener('pointercancel', onUp);
        });
      });
    } else {
      fxTrack.innerHTML = '';
    }

    // 3. Track V2 (Video Overlays on top of V1 — only rendered when populated!)
    if (!showV2) {
      ovTrack.innerHTML = '';
    } else {
      ovTrack.innerHTML = state.edOverlays.map((ov) => {
        const dur = Math.max(0.2, ov.trimEnd - ov.trimStart);
        const left = Math.max(0, Math.min(94, (ov.start / total) * 100));
        const width = Math.max(8, Math.min(100 - left, (dur / total) * 100));
        const sel = ov.uid === state.edSelectedOverlayUid ? ' selected' : '';
        const modeShort = ov.mode === 'split_v' ? '50/50↕' : (ov.mode === 'split_h' ? '50/50↔' : ov.mode.toUpperCase());
        return `
          <div class="nle-ovclip${sel}" data-ovuid="${esc(ov.uid)}" style="left:${left.toFixed(2)}%;width:${width.toFixed(2)}%">
            <div class="clip-handle left" data-oedge="left"></div>
            <span>${esc(modeShort)} · ${esc(ov.title)}</span>
            <button type="button" class="nle-aclip-rm" data-ovrm="${esc(ov.uid)}">×</button>
            <div class="clip-handle right" data-oedge="right"></div>
          </div>`;
      }).join('');

      ovTrack.querySelectorAll('.nle-ovclip').forEach((el) => {
        const uid = el.dataset.ovuid;
        el.querySelector('[data-ovrm]').addEventListener('click', (e) => {
          e.stopPropagation();
          state.edOverlays = state.edOverlays.filter((x) => x.uid !== uid);
          if (state.edSelectedOverlayUid === uid) state.edSelectedOverlayUid = null;
          pushEdHistory(); renderNleTimeline(); renderClipInspector(); syncOverlayVideoPreview(state.edPlayheadTl);
        });
        el.addEventListener('pointerdown', (e) => {
          if (e.target.closest('.nle-aclip-rm')) return;
          e.stopPropagation();
          selectEdItem('overlay', uid);
          ovTrack.querySelectorAll('.nle-ovclip').forEach((c) => c.classList.toggle('selected', c.dataset.ovuid === uid));
          renderClipInspector();

          const ov = state.edOverlays.find((x) => x.uid === uid);
          if (!ov) return;
          const edge = e.target.closest('.clip-handle') ? e.target.closest('.clip-handle').dataset.oedge : 'move';
          const startX = e.clientX;
          const origStart = ov.start;
          const origTs = ov.trimStart;
          const origTe = ov.trimEnd;
          const laneW = lanes.getBoundingClientRect().width || 600;
          el.setPointerCapture(e.pointerId);

          const onMove = (ev) => {
            const dt = ((ev.clientX - startX) / laneW) * total;
            if (edge === 'move') {
              ov.start = Math.max(0, Math.min(Math.max(0, total - 0.3), snapToBeatIfEnabled(origStart + dt)));
            } else if (edge === 'left') {
              const delta = Math.max(-origStart, Math.min(origTe - origTs - 0.25, dt));
              ov.start = Math.round(Math.max(0, origStart + delta) * 20) / 20;
              ov.trimStart = Math.round(Math.max(0, origTs + delta) * 20) / 20;
            } else {
              ov.trimEnd = Math.round(Math.max(origTs + 0.25, Math.min(ov.origDur, origTe + dt)) * 20) / 20;
            }
            renderNleTimeline();
            syncOverlayVideoPreview(state.edPlayheadTl);
          };
          const onUp = () => {
            el.removeEventListener('pointermove', onMove);
            el.removeEventListener('pointerup', onUp);
            el.removeEventListener('pointercancel', onUp);
            pushEdHistory();
            renderClipInspector();
          };
          el.addEventListener('pointermove', onMove);
          el.addEventListener('pointerup', onUp);
          el.addEventListener('pointercancel', onUp);
        });
      });
    }

    // 4. Track V1 (CapCut Exact Teal Header + Multi-Clip Filmstrip + Clickable Cut Transitions!)
    if (!state.edSegments.length) {
      vTrack.innerHTML = '<div class="nle-lane-hint">Загрузи видео, чтобы появилась плёнка кадров V1</div>';
    } else {
      let acc = 0;
      const baseWaveHtml = buildCapCutWaveSvg(state.edV1Peaks, state.edSourceLabel || 'v1', true);
      const baseTitle = (state.edSourceLabel || 'clip.mp4').slice(0, 24);
      let v1Html = '';
      const junctionButtons = [];
      state.edSegments.forEach((seg, idx) => {
        const segTl = (seg.end - seg.start) / state.edSpeed;
        const leftPct = (acc / total) * 100;
        const widthPct = Math.max(4, (segTl / total) * 100);
        acc += segTl;
        const sel = seg.id === state.edSelectedSegId ? ' selected' : '';
        const segThumbs = (seg.thumbs && seg.thumbs.length) ? seg.thumbs : state.edThumbs;
        const stripImgs = segThumbs.length ? segThumbs.map((u) => `<img src="${u}" alt="">`).join('') : '';
        const segWave = (seg.peaks && seg.peaks.length) ? buildCapCutWaveSvg(seg.peaks, seg.title || seg.id, true) : baseWaveHtml;
        const segTitle = seg.title ? seg.title : (state.edSegments.length > 1 ? `${baseTitle} #${idx + 1}` : baseTitle);
        v1Html += `
          <div class="nle-vclip${sel}" data-segid="${esc(seg.id)}" style="left:${leftPct.toFixed(2)}%;width:${widthPct.toFixed(2)}%">
            <div class="nle-vclip-head"><b>${esc(segTitle)}</b><span>${fmtSmpteDur(segTl)}</span></div>
            <div class="nle-filmstrip">${stripImgs}</div>
            <div class="nle-vclip-wave">${segWave}</div>
            <div class="clip-handle left" data-edge="left"></div>
            <div class="clip-handle right" data-edge="right"></div>
          </div>`;
        if (idx < state.edSegments.length - 1) {
          const jPct = Math.min(98, (acc / total) * 100);
          const trObj = V1_TRANSITIONS.find((t) => t.id === (seg.transition || 'cut')) || V1_TRANSITIONS[0];
          const actCls = trObj.id !== 'cut' ? ' active-tr' : '';
          junctionButtons.push(`<button type="button" class="v1-tr-btn${actCls}" data-trseg="${esc(seg.id)}" style="left:${jPct.toFixed(2)}%" title="Переход после клипа: ${esc(trObj.label)} (клик — переключить)">${esc(trObj.short.slice(0, 2))}</button>`);
        }
      });
      vTrack.innerHTML = v1Html + junctionButtons.join('');

      vTrack.querySelectorAll('.v1-tr-btn').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const seg = state.edSegments.find((s) => s.id === btn.dataset.trseg);
          if (!seg) return;
          const curI = V1_TRANSITIONS.findIndex((t) => t.id === (seg.transition || 'cut'));
          const next = V1_TRANSITIONS[(curI + 1) % V1_TRANSITIONS.length];
          seg.transition = next.id;
          state.edSelectedSegId = seg.id;
          selectEdItem(null, null);
          pushEdHistory();
          renderNleTimeline();
          renderClipInspector();
          haptic('selection');
          toast(`Переход на стыке: ${next.label}`);
        });
      });

      vTrack.querySelectorAll('.nle-vclip').forEach((el) => {
        const segId = el.dataset.segid;
        el.addEventListener('pointerdown', (e) => {
          const handle = e.target.closest('.clip-handle');
          state.edSelectedSegId = segId;
          selectEdItem(null, null);
          vTrack.querySelectorAll('.nle-vclip').forEach((c) => c.classList.toggle('selected', c.dataset.segid === segId));
          renderClipInspector();
          if (!handle) return;
          e.stopPropagation();
          const edge = handle.dataset.edge;
          const seg = state.edSegments.find((s) => s.id === segId);
          if (!seg) return;
          const maxDur = seg.origDur || state.edDuration || 5;
          const startX = e.clientX;
          const origStart = seg.start;
          const origEnd = seg.end;
          const laneW = lanes.getBoundingClientRect().width || 600;
          handle.setPointerCapture(e.pointerId);
          const onMove = (ev) => {
            const dxSec = ((ev.clientX - startX) / laneW) * total * state.edSpeed;
            if (edge === 'left') { seg.start = Math.round(Math.max(0, Math.min(origEnd - 0.3, origStart + dxSec)) * 20) / 20; ensurePreviewSrcForSeg(seg, seg.start); }
            else { seg.end = Math.round(Math.max(origStart + 0.3, Math.min(maxDur, origEnd + dxSec)) * 20) / 20; ensurePreviewSrcForSeg(seg, seg.end); }
            renderNleTimeline();
          };
          const onUp = () => {
            handle.removeEventListener('pointermove', onMove);
            handle.removeEventListener('pointerup', onUp);
            handle.removeEventListener('pointercancel', onUp);
            pushEdHistory();
          };
          handle.addEventListener('pointermove', onMove);
          handle.addEventListener('pointerup', onUp);
          handle.addEventListener('pointercancel', onUp);
        });
      });
    }

    // 5. CapCut Exact Multi-Lane Blue Audio Clips with Waveforms, Volume Line & Draggable White Fade Handles!
    aWrap.innerHTML = state.edAudioLanes.map((lane, lIdx) => {
      const clips = state.edAudioClips.filter((c) => c.lane === lIdx);
      const mutedCls = !isLaneAudible(lIdx) ? ' muted' : '';
      const inner = clips.length
        ? clips.map((c) => {
            const left = Math.max(0, Math.min(94, (c.time / total) * 100));
            const avail = Math.max(0.45, (c.duration || 1) - (c.offset || 0));
            const spanVis = Math.min(avail, Math.max(0.45, total - c.time));
            const w = Math.max(8, Math.min(100 - left, (avail / total) * 100));
            const cls = c.kind === 'music' ? 'music' : 'sfx';
            const sel = c.uid === state.edSelectedAudioUid ? ' selected' : '';
            const fiSec = Math.max(0, Number(c.fadeIn) || 0);
            const foSec = Math.max(0, Number(c.fadeOut) || 0);
            const fiPct = Math.min(46, (fiSec / spanVis) * 100);
            const foPct = Math.min(46, (foSec / spanVis) * 100);
            const volPct = Math.max(12, Math.min(88, Math.round(((c.volume || 1) / 1.8) * 100)));
            const waveSvg = buildCapCutWaveSvg(c.peaks, c.title || c.uid, false);
            const fadeSvg = buildCapCutFadeSvg(fiPct, foPct);
            return `
              <div class="nle-aclip ${cls}${sel}" data-auid="${esc(c.uid)}" data-span="${spanVis.toFixed(3)}" style="left:${left.toFixed(2)}%;width:${w.toFixed(2)}%" title="Тяни влево/вправо, на другую дорожку или белые точки для Fade In/Out">
                <div class="nle-aclip-top">
                  <span>${esc(c.title)}</span>
                  <button type="button" class="nle-aclip-rm" data-aurm="${esc(c.uid)}">×</button>
                </div>
                <div class="nle-aclip-wavebox">
                  ${waveSvg}
                  ${fadeSvg}
                  <div class="nle-aclip-vol-line" style="bottom:${volPct}%"></div>
                  <div class="ac-fade-dot" data-fedge="in" style="left:${Math.max(4, fiPct).toFixed(1)}%" title="Fade In: ${fiSec.toFixed(2)}с"></div>
                  <div class="ac-fade-dot" data-fedge="out" style="left:${Math.min(96, 100 - foPct).toFixed(1)}%" title="Fade Out: ${foSec.toFixed(2)}с"></div>
                </div>
              </div>`;
          }).join('')
        : `<div class="nle-lane-hint">Дорожка A${lIdx + 1} (${esc(lane.name)}) — перетащи звук или добавь трек</div>`;
      return `<div class="nle-lane audio${mutedCls}" data-lane="${lIdx}">${clips.length ? '' : `<span class="mob-lane-tag">A${lIdx + 1}</span>`}${inner}</div>`;
    }).join('');

    // Wire HTML5 Drag & Drop from SFX Library onto ANY Audio Lane!
    const dropGuide = $('nleDropGuide');
    const dropTimeLbl = $('nleDropTime');
    aWrap.querySelectorAll('.nle-lane.audio').forEach((laneEl) => {
      const lIdx = parseInt(laneEl.dataset.lane, 10);
      laneEl.addEventListener('dragover', (e) => {
        e.preventDefault();
        laneEl.classList.add('drop-hover');
        const rect = lanes.getBoundingClientRect();
        const rawT = Math.max(0, Math.min(total, ((e.clientX - rect.left) / (rect.width || 1)) * total));
        const snapped = snapToBeatIfEnabled(rawT);
        dropGuide.style.left = `${((snapped / total) * 100).toFixed(2)}%`;
        dropTimeLbl.textContent = `${snapped.toFixed(2)}с · A${lIdx + 1}`;
        dropGuide.classList.add('show');
      });
      laneEl.addEventListener('dragleave', () => laneEl.classList.remove('drop-hover'));
      laneEl.addEventListener('drop', (e) => {
        e.preventDefault();
        laneEl.classList.remove('drop-hover');
        dropGuide.classList.remove('show');
        const sfxId = (e.dataTransfer && e.dataTransfer.getData('application/x-lm-sfx')) || state.draggingSfxId;
        if (!sfxId) return;
        const item = state.sfxItems.find((x) => x.id === sfxId);
        if (!item) return;
        const rect = lanes.getBoundingClientRect();
        const rawT = Math.max(0, Math.min(total, ((e.clientX - rect.left) / (rect.width || 1)) * total));
        addSfxClipToLane(item, lIdx, rawT);
      });
    });

    // Wire Horizontal (time) + Vertical (cross-lane) Dragging of Placed Audio Clips!
    aWrap.querySelectorAll('.nle-aclip').forEach((el) => {
      const uid = el.dataset.auid;
      el.querySelector('[data-aurm]').addEventListener('click', (e) => {
        e.stopPropagation();
        state.edAudioClips = state.edAudioClips.filter((x) => x.uid !== uid);
        if (state.edSelectedAudioUid === uid) state.edSelectedAudioUid = null;
        pushEdHistory(); renderNleTimeline(); renderClipInspector();
      });
      el.addEventListener('pointerdown', (e) => {
        if (e.target.closest('.nle-aclip-rm')) return;
        e.stopPropagation();
        selectEdItem('audio', uid);
        aWrap.querySelectorAll('.nle-aclip').forEach((c) => c.classList.toggle('selected', c.dataset.auid === uid));
        renderClipInspector();

        const clip = state.edAudioClips.find((x) => x.uid === uid);
        if (!clip) return;

        // CapCut Draggable White Circular Fade-In / Fade-Out Handles!
        const fadeDot = e.target.closest('.ac-fade-dot');
        if (fadeDot) {
          e.preventDefault();
          const edge = fadeDot.dataset.fedge;
          const spanVis = Math.max(0.45, parseFloat(el.dataset.span) || clip.duration || 1);
          const boxRect = el.getBoundingClientRect();
          fadeDot.setPointerCapture(e.pointerId);
          const onFadeMove = (ev) => {
            const rel = Math.max(0, Math.min(1, (ev.clientX - boxRect.left) / (boxRect.width || 1)));
            if (edge === 'in') {
              const pct = Math.max(0, Math.min(46, rel * 100));
              clip.fadeIn = Math.round(((pct / 100) * spanVis) * 20) / 20;
              clip.fade = clip.fadeIn > 0 || (clip.fadeOut || 0) > 0;
            } else {
              const pct = Math.max(0, Math.min(46, (1 - rel) * 100));
              clip.fadeOut = Math.round(((pct / 100) * spanVis) * 20) / 20;
              clip.fade = (clip.fadeIn || 0) > 0 || clip.fadeOut > 0;
            }
            const waveBox = el.querySelector('.nle-aclip-wavebox');
            if (waveBox) {
              const fiP = Math.min(46, ((clip.fadeIn || 0) / spanVis) * 100);
              const foP = Math.min(46, ((clip.fadeOut || 0) / spanVis) * 100);
              const oldSvg = waveBox.querySelector('.ac-fade-svg');
              if (oldSvg) oldSvg.remove();
              const newFade = buildCapCutFadeSvg(fiP, foP);
              if (newFade) waveBox.insertAdjacentHTML('beforeend', newFade);
              const inDot = waveBox.querySelector('[data-fedge="in"]');
              const outDot = waveBox.querySelector('[data-fedge="out"]');
              if (inDot) inDot.style.left = `${Math.max(4, fiP).toFixed(1)}%`;
              if (outDot) outDot.style.left = `${Math.min(96, 100 - foP).toFixed(1)}%`;
            }
          };
          const onFadeUp = () => {
            fadeDot.removeEventListener('pointermove', onFadeMove);
            fadeDot.removeEventListener('pointerup', onFadeUp);
            fadeDot.removeEventListener('pointercancel', onFadeUp);
            pushEdHistory();
            renderNleTimeline();
            renderClipInspector();
          };
          fadeDot.addEventListener('pointermove', onFadeMove);
          fadeDot.addEventListener('pointerup', onFadeUp);
          fadeDot.addEventListener('pointercancel', onFadeUp);
          return;
        }

        const startX = e.clientX;
        const origTime = clip.time;
        const laneW = lanes.getBoundingClientRect().width || 600;
        el.setPointerCapture(e.pointerId);

        const onMove = (ev) => {
          const dt = ((ev.clientX - startX) / laneW) * total;
          clip.time = Math.max(0, Math.min(Math.max(0, total - 0.1), snapToBeatIfEnabled(origTime + dt)));
          el.style.left = `${((clip.time / total) * 100).toFixed(2)}%`;

          // Detect vertical lane move!
          const laneRects = qsa('.nle-lane.audio', aWrap);
          for (const lr of laneRects) {
            const b = lr.getBoundingClientRect();
            if (ev.clientY >= b.top && ev.clientY <= b.bottom) {
              const targetL = parseInt(lr.dataset.lane, 10);
              if (targetL !== clip.lane) clip.lane = targetL;
              break;
            }
          }
        };
        const onUp = () => {
          el.removeEventListener('pointermove', onMove);
          el.removeEventListener('pointerup', onUp);
          el.removeEventListener('pointercancel', onUp);
          pushEdHistory();
          renderNleTimeline();
          renderClipInspector();
        };
        el.addEventListener('pointermove', onMove);
        el.addEventListener('pointerup', onUp);
        el.addEventListener('pointercancel', onUp);
      });
    });

    updatePlayheadVisual();
  }

  // ---------------- Context Inspector Strip (T1 Title / FX Hit / V2 Overlay / Audio Clip) ----------------

  function renderClipInspector() {
    const bar = $('nleClipInspector');
    if (!bar) return;

    const tit = state.edTitles.find((x) => x.uid === state.edSelectedTitleUid);
    if (tit) {
      bar.classList.add('show');
      const stOpts = TITLE_STYLES.map((s) => `<option value="${esc(s.id)}"${s.id === tit.style ? ' selected' : ''}>${esc(s.label)}</option>`).join('');
      const posOpts = TITLE_POSITIONS.map((p) => `<option value="${esc(p.id)}"${p.id === tit.pos ? ' selected' : ''}>${esc(p.label)}</option>`).join('');
      const colOpts = [['white', 'Белый'], ['gold', 'Золото'], ['crimson', 'Кармин']].map(([id, lbl]) => `<option value="${id}"${id === tit.color ? ' selected' : ''}>${lbl}</option>`).join('');
      bar.innerHTML = `
        <strong>T1:</strong>
        ${tit.style !== 'rec_tc' ? `<input type="text" id="tInspText" value="${esc(tit.text)}" style="width:140px;padding:4px 7px;font-size:11.5px">` : '<span class="hint-pill">REC 24FPS · 4K</span>'}
        <select id="tInspStyle" style="width:auto;padding:4px 7px;font-size:11px">${stOpts}</select>
        <select id="tInspPos" style="width:auto;padding:4px 7px;font-size:11px">${posOpts}</select>
        ${tit.style !== 'rec_tc' ? `<select id="tInspCol" style="width:auto;padding:4px 7px;font-size:11px">${colOpts}</select><label style="display:inline-flex;align-items:center;gap:4px">Размер <input type="range" id="tInspSz" min="2.5" max="9.5" step="0.2" value="${tit.size}" style="width:60px"></label>` : ''}
        <button type="button" class="btn-xs danger" id="tInspDel" style="margin-left:auto">Удалить T1</button>
      `;
      if ($('tInspText')) $('tInspText').addEventListener('input', (e) => { tit.text = e.target.value; renderNleTimeline(); syncTitleOverlayPreview(state.edPlayheadTl); });
      $('tInspStyle').addEventListener('change', (e) => { tit.style = e.target.value; pushEdHistory(); renderNleTimeline(); renderClipInspector(); syncTitleOverlayPreview(state.edPlayheadTl); });
      $('tInspPos').addEventListener('change', (e) => { tit.pos = e.target.value; pushEdHistory(); syncTitleOverlayPreview(state.edPlayheadTl); });
      if ($('tInspCol')) $('tInspCol').addEventListener('change', (e) => { tit.color = e.target.value; pushEdHistory(); syncTitleOverlayPreview(state.edPlayheadTl); });
      if ($('tInspSz')) $('tInspSz').addEventListener('input', (e) => { tit.size = parseFloat(e.target.value) || 5.4; syncTitleOverlayPreview(state.edPlayheadTl); });
      $('tInspDel').addEventListener('click', () => { state.edTitles = state.edTitles.filter((x) => x.uid !== tit.uid); state.edSelectedTitleUid = null; pushEdHistory(); renderNleTimeline(); renderClipInspector(); syncTitleOverlayPreview(state.edPlayheadTl); });
      return;
    }

    const fx = state.edFxClips.find((x) => x.uid === state.edSelectedFxUid);
    if (fx) {
      bar.classList.add('show');
      const fxOpts = FX_SPECS.map((s) => `<option value="${esc(s.id)}"${s.id === fx.kind ? ' selected' : ''}>${esc(s.label)}</option>`).join('');
      bar.innerHTML = `
        <strong>FX-удар:</strong>
        <span class="hint-pill">${fx.time.toFixed(2)}с</span>
        <select id="fxInspKind" style="width:auto;padding:4px 7px;font-size:11px">${fxOpts}</select>
        <label style="display:inline-flex;align-items:center;gap:5px">Длит. <span id="fxDurLbl">${fx.duration.toFixed(2)}с</span> <input type="range" id="fxInspDur" min="0.15" max="1.2" step="0.05" value="${fx.duration}" style="width:74px"></label>
        <button type="button" class="btn-xs" id="fxTestBtn">Тест FX</button>
        <button type="button" class="btn-xs danger" id="fxInspDel" style="margin-left:auto">Удалить FX</button>
      `;
      $('fxInspKind').addEventListener('change', (e) => { fx.kind = e.target.value; pushEdHistory(); renderNleTimeline(); syncFxPreview(fx.time, true); });
      $('fxInspDur').addEventListener('input', (e) => { fx.duration = parseFloat(e.target.value) || 0.35; $('fxDurLbl').textContent = `${fx.duration.toFixed(2)}с`; renderNleTimeline(); });
      $('fxTestBtn').addEventListener('click', () => { seekTimeline(fx.time); syncFxPreview(fx.time, true); });
      $('fxInspDel').addEventListener('click', () => { state.edFxClips = state.edFxClips.filter((x) => x.uid !== fx.uid); state.edSelectedFxUid = null; pushEdHistory(); renderNleTimeline(); renderClipInspector(); syncFxPreview(state.edPlayheadTl, false); });
      return;
    }

    const ov = state.edOverlays.find((x) => x.uid === state.edSelectedOverlayUid);
    if (ov) {
      bar.classList.add('show');
      const modeOpts = OVERLAY_MODES.map((m) => `<option value="${esc(m.id)}"${m.id === ov.mode ? ' selected' : ''}>${esc(m.label)}</option>`).join('');
      const isPip = ov.mode === 'pip';
      const isSplit = ov.mode === 'split_v' || ov.mode === 'split_h';
      bar.innerHTML = `
        <strong>V2: ${esc(ov.title)}</strong>
        <select id="ovModeSel" style="width:auto;padding:4px 8px;font-size:11px">${modeOpts}</select>
        <label style="display:inline-flex;align-items:center;gap:5px">Прозр. <input type="range" id="ovOpRng" min="0.1" max="1" step="0.05" value="${ov.opacity}" style="width:68px"></label>
        ${isPip ? `
          <label style="display:inline-flex;align-items:center;gap:5px">Размер <input type="range" id="ovScaleRng" min="0.2" max="0.9" step="0.02" value="${ov.scale}" style="width:64px"></label>
          <label style="display:inline-flex;align-items:center;gap:5px">X <input type="range" id="ovXRng" min="0" max="1" step="0.05" value="${ov.x}" style="width:52px"></label>
          <label style="display:inline-flex;align-items:center;gap:5px">Y <input type="range" id="ovYRng" min="0" max="1" step="0.05" value="${ov.y}" style="width:52px"></label>
        ` : ''}
        ${isSplit ? `<button type="button" class="btn-xs" id="ovFlipSplitBtn">Поменять сторону</button>` : ''}
        <label style="display:inline-flex;align-items:center;gap:5px">Звук <input type="range" id="ovVolRng" min="0" max="1.2" step="0.1" value="${ov.volume}" style="width:56px"></label>
        <button type="button" class="btn-xs danger" id="ovDelBtn" style="margin-left:auto">Удалить V2</button>
      `;
      $('ovModeSel').addEventListener('change', (e) => { ov.mode = e.target.value; pushEdHistory(); renderNleTimeline(); renderClipInspector(); syncOverlayVideoPreview(state.edPlayheadTl); });
      $('ovOpRng').addEventListener('input', (e) => { ov.opacity = parseFloat(e.target.value) || 1; syncOverlayVideoPreview(state.edPlayheadTl); });
      $('ovVolRng').addEventListener('input', (e) => { ov.volume = parseFloat(e.target.value) || 0; syncOverlayVideoPreview(state.edPlayheadTl); });
      if ($('ovScaleRng')) $('ovScaleRng').addEventListener('input', (e) => { ov.scale = parseFloat(e.target.value) || 0.38; syncOverlayVideoPreview(state.edPlayheadTl); });
      if ($('ovXRng')) $('ovXRng').addEventListener('input', (e) => { ov.x = parseFloat(e.target.value) || 0; syncOverlayVideoPreview(state.edPlayheadTl); });
      if ($('ovYRng')) $('ovYRng').addEventListener('input', (e) => { ov.y = parseFloat(e.target.value) || 0; syncOverlayVideoPreview(state.edPlayheadTl); });
      if ($('ovFlipSplitBtn')) $('ovFlipSplitBtn').addEventListener('click', () => { if (ov.mode === 'split_v') ov.y = ov.y < 0.5 ? 0.8 : 0.1; else ov.x = ov.x < 0.5 ? 0.8 : 0.1; syncOverlayVideoPreview(state.edPlayheadTl); });
      $('ovDelBtn').addEventListener('click', () => { state.edOverlays = state.edOverlays.filter((x) => x.uid !== ov.uid); state.edSelectedOverlayUid = null; pushEdHistory(); renderNleTimeline(); renderClipInspector(); syncOverlayVideoPreview(state.edPlayheadTl); });
      return;
    }

    const ac = state.edAudioClips.find((x) => x.uid === state.edSelectedAudioUid);
    if (ac) {
      bar.classList.add('show');
      const laneOpts = state.edAudioLanes.map((l, i) => `<option value="${i}"${i === ac.lane ? ' selected' : ''}>Дорожка A${i + 1}</option>`).join('');
      bar.innerHTML = `
        <strong>A${ac.lane + 1}: ${esc(ac.title)}</strong>
        <span class="hint-pill">${ac.time.toFixed(2)}с</span>
        <select id="acLaneSel" style="width:auto;padding:4px 8px;font-size:11px">${laneOpts}</select>
        <label style="display:inline-flex;align-items:center;gap:5px">Громк. ${Math.round(ac.volume * 100)}% <input type="range" id="acVolRng" min="0.05" max="1.8" step="0.05" value="${ac.volume}" style="width:68px"></label>
        <label style="display:inline-flex;align-items:center;gap:4px">Fade In <input type="number" id="acFiIn" min="0" max="8" step="0.1" value="${(Number(ac.fadeIn) || 0).toFixed(1)}" style="width:46px;padding:3px 4px;font-size:11px">с</label>
        <label style="display:inline-flex;align-items:center;gap:4px">Out <input type="number" id="acFoIn" min="0" max="8" step="0.1" value="${(Number(ac.fadeOut) || 0).toFixed(1)}" style="width:46px;padding:3px 4px;font-size:11px">с</label>
        <label style="display:inline-flex;align-items:center;gap:4px">Сдвиг <input type="number" id="acOffIn" min="0" max="120" step="0.5" value="${ac.offset}" style="width:46px;padding:3px 4px;font-size:11px">с</label>
        <button type="button" class="btn-xs" id="acPlayBtn">${ICO.play}</button>
        <button type="button" class="btn-xs danger" id="acDelBtn" style="margin-left:auto">Удалить</button>
      `;
      $('acLaneSel').addEventListener('change', (e) => { ac.lane = parseInt(e.target.value, 10); pushEdHistory(); renderNleTimeline(); renderClipInspector(); });
      $('acVolRng').addEventListener('input', (e) => {
        ac.volume = parseFloat(e.target.value) || 1;
        bar.querySelector('label').childNodes[0].textContent = `Громк. ${Math.round(ac.volume * 100)}% `;
        const clipEl = document.querySelector(`.nle-aclip[data-auid="${ac.uid}"] .nle-aclip-vol-line`);
        if (clipEl) clipEl.style.bottom = `${Math.max(12, Math.min(88, Math.round((ac.volume / 1.8) * 100)))}%`;
      });
      $('acFiIn').addEventListener('change', (e) => { ac.fadeIn = Math.max(0, parseFloat(e.target.value) || 0); ac.fade = ac.fadeIn > 0 || (ac.fadeOut || 0) > 0; pushEdHistory(); renderNleTimeline(); });
      $('acFoIn').addEventListener('change', (e) => { ac.fadeOut = Math.max(0, parseFloat(e.target.value) || 0); ac.fade = (ac.fadeIn || 0) > 0 || ac.fadeOut > 0; pushEdHistory(); renderNleTimeline(); });
      $('acOffIn').addEventListener('change', (e) => { ac.offset = Math.max(0, parseFloat(e.target.value) || 0); pushEdHistory(); renderNleTimeline(); });
      $('acPlayBtn').addEventListener('click', () => { const a = new Audio(ac.url); a.currentTime = ac.offset || 0; a.volume = Math.min(1, ac.volume); a.play().catch(() => {}); });
      $('acDelBtn').addEventListener('click', () => { state.edAudioClips = state.edAudioClips.filter((x) => x.uid !== ac.uid); state.edSelectedAudioUid = null; pushEdHistory(); renderNleTimeline(); renderClipInspector(); });
      return;
    }

    // V1 Multi-Clip Reorder & Cut Transition Inspector (when 2+ clips exist on V1)
    const v1Idx = state.edSegments.findIndex((s) => s.id === state.edSelectedSegId);
    if (v1Idx >= 0 && state.edSegments.length > 1) {
      const seg = state.edSegments[v1Idx];
      bar.classList.add('show');
      const trOpts = V1_TRANSITIONS.map((t) => `<option value="${esc(t.id)}"${t.id === (seg.transition || 'cut') ? ' selected' : ''}>${esc(t.label)}</option>`).join('');
      bar.innerHTML = `
        <strong>V1 #${v1Idx + 1}: ${esc((seg.title || state.edSourceLabel || 'Клип').slice(0, 20))}</strong>
        <span class="hint-pill">${(seg.end - seg.start).toFixed(1)}с</span>
        ${v1Idx < state.edSegments.length - 1 ? `<label style="display:inline-flex;align-items:center;gap:5px">Переход <select id="v1TrSel" style="width:auto;padding:4px 7px;font-size:11px">${trOpts}</select></label>` : ''}
        <button type="button" class="btn-xs" id="v1MoveLeft" ${v1Idx === 0 ? 'disabled' : ''}>← Левее</button>
        <button type="button" class="btn-xs" id="v1MoveRight" ${v1Idx === state.edSegments.length - 1 ? 'disabled' : ''}>Правее →</button>
        <button type="button" class="btn-xs danger" id="v1DelBtn" style="margin-left:auto">Удалить клип</button>
      `;
      if ($('v1TrSel')) $('v1TrSel').addEventListener('change', (e) => { seg.transition = e.target.value; pushEdHistory(); renderNleTimeline(); });
      if ($('v1MoveLeft')) $('v1MoveLeft').addEventListener('click', () => {
        if (v1Idx <= 0) return;
        const tmp = state.edSegments[v1Idx - 1]; state.edSegments[v1Idx - 1] = seg; state.edSegments[v1Idx] = tmp;
        pushEdHistory(); renderNleTimeline(); renderClipInspector();
      });
      if ($('v1MoveRight')) $('v1MoveRight').addEventListener('click', () => {
        if (v1Idx >= state.edSegments.length - 1) return;
        const tmp = state.edSegments[v1Idx + 1]; state.edSegments[v1Idx + 1] = seg; state.edSegments[v1Idx] = tmp;
        pushEdHistory(); renderNleTimeline(); renderClipInspector();
      });
      if ($('v1DelBtn')) $('v1DelBtn').addEventListener('click', deleteSelectedSegment);
      return;
    }

    bar.classList.remove('show');
    bar.innerHTML = '';
  }

  // ---------------- Split, Delete, Load, Synchronized Multi-Track Playback & Export ----------------

  function splitAtPlayhead() {
    if (!state.edSegments.length) return;
    const { segIdx, srcTime } = timelineToSource(state.edPlayheadTl);
    const seg = state.edSegments[segIdx];
    if (!seg || srcTime - seg.start < 0.25 || seg.end - srcTime < 0.25) { toast('Сдвинь курсор ближе к центру клипа для разреза'); return; }
    const splitPt = Math.round(srcTime * 20) / 20;
    const left = { ...seg, end: splitPt, transition: 'cut' };
    const rightId = uidStr('seg');
    const right = { ...seg, id: rightId, start: splitPt };
    const reg = mediaRegistry.get(seg.id);
    if (reg) mediaRegistry.set(rightId, reg);
    state.edSegments.splice(segIdx, 1, left, right);
    state.edSelectedSegId = right.id;
    pushEdHistory();
    renderNleTimeline();
    renderClipInspector();
    haptic('light');
    toast(`Разрез на ${state.edPlayheadTl.toFixed(1)}с`);
  }

  function deleteSelectedSegment() {
    if (state.edSelectedTitleUid) {
      state.edTitles = state.edTitles.filter((x) => x.uid !== state.edSelectedTitleUid);
      state.edSelectedTitleUid = null;
      pushEdHistory(); renderNleTimeline(); renderClipInspector(); syncTitleOverlayPreview(state.edPlayheadTl);
      toast('Заголовок T1 удалён'); return;
    }
    if (state.edSelectedFxUid) {
      state.edFxClips = state.edFxClips.filter((x) => x.uid !== state.edSelectedFxUid);
      state.edSelectedFxUid = null;
      pushEdHistory(); renderNleTimeline(); renderClipInspector(); syncFxPreview(state.edPlayheadTl, false);
      toast('FX-удар удалён'); return;
    }
    if (state.edSelectedOverlayUid) {
      state.edOverlays = state.edOverlays.filter((x) => x.uid !== state.edSelectedOverlayUid);
      state.edSelectedOverlayUid = null;
      pushEdHistory(); renderNleTimeline(); renderClipInspector(); syncOverlayVideoPreview(state.edPlayheadTl);
      toast('Слой V2 удалён'); return;
    }
    if (state.edSelectedAudioUid) {
      state.edAudioClips = state.edAudioClips.filter((x) => x.uid !== state.edSelectedAudioUid);
      state.edSelectedAudioUid = null;
      pushEdHistory(); renderNleTimeline(); renderClipInspector();
      toast('Аудиоклип удалён'); return;
    }
    if (state.edSegments.length <= 1) { toast('Нельзя удалить единственный сегмент V1'); return; }
    const idx = state.edSegments.findIndex((s) => s.id === state.edSelectedSegId);
    const targetIdx = idx >= 0 ? idx : state.edSegments.length - 1;
    state.edSegments.splice(targetIdx, 1);
    state.edSelectedSegId = state.edSegments[Math.max(0, targetIdx - 1)].id;
    pushEdHistory();
    seekTimeline(Math.min(state.edPlayheadTl, getTotalTimelineDur()));
    renderNleTimeline();
    toast('Сегмент V1 удалён');
  }

  function renderMontageQuickPicks() {
    const wrap = $('edQuickPicks');
    if (!wrap) return;
    const doneVids = state.tasks.filter((t) => t.status === 'done' && t.video_url).slice(0, 3);
    if (!doneVids.length) {
      wrap.innerHTML = '';
      return;
    }
    wrap.innerHTML = doneVids.map((j) => `
      <button type="button" class="ed-qp-card" data-edqp="${esc(j.id)}" title="Открыть в монтаже в 1 клик">
        <div class="ed-qp-media">
          <video src="${esc(j.video_url)}" muted playsinline preload="metadata"></video>
          <span class="ed-qp-dur">${j.duration || 5}с · ${esc(j.resolution || '720P')}</span>
        </div>
        <div class="ed-qp-title">${esc((j.prompt || 'Готовое видео').slice(0, 36))}</div>
      </button>
    `).join('');
    wrap.querySelectorAll('[data-edqp]').forEach((card) => {
      const v = card.querySelector('video');
      if (v) {
        card.addEventListener('mouseenter', () => v.play().catch(() => {}));
        card.addEventListener('mouseleave', () => { v.pause(); v.currentTime = 0; });
      }
      card.addEventListener('click', () => {
        const job = state.tasks.find((t) => t.id === card.dataset.edqp);
        if (job) openInEditor(job);
      });
    });
  }

  function loadEditorVideoSource({ url, label, jobId = null, file = null }) {
    stopEditorPlayback();
    if (state.edVideoFile && state.edVideoUrl) URL.revokeObjectURL(state.edVideoUrl);
    state.edJobId = jobId; state.edVideoFile = file; state.edVideoUrl = url;
    state.edActiveSrcUrl = url ? new URL(url, window.location.origin).href : '';
    state.edSourceLabel = label || 'Видео';
    state.edSegments = []; state.edThumbs = []; state.edPlayheadTl = 0;
    state.edHistory = []; state.edHistoryIdx = -1;
    $('edSourceTag').textContent = state.edSourceLabel.slice(0, 28);
    $('edEmptyOverlay').classList.add('hidden');
    if ($('editorMonitor')) $('editorMonitor').classList.add('has-video');
    const vid = $('edPreviewVideo');
    vid.src = url; vid.load();
    applyEditorColorFilter();
  }

  function syncEditorCanvasAspect() {
    const box = $('edCanvasBox');
    const vid = $('edPreviewVideo');
    if (!box) return;
    const r = ($('edRatio') && $('edRatio').value) || 'keep';
    if (r === '9:16') box.style.aspectRatio = '9 / 16';
    else if (r === '1:1') box.style.aspectRatio = '1 / 1';
    else if (r === '16:9') box.style.aspectRatio = '16 / 9';
    else if (vid && vid.videoWidth > 0 && vid.videoHeight > 0) box.style.aspectRatio = `${vid.videoWidth} / ${vid.videoHeight}`;
    else box.style.aspectRatio = '16 / 9';
  }

  function openInEditor(job) {
    if (!job || !job.video_url) return;
    const bestUp = (job.upscales || []).find((u) => u.status === 'done' && u.video_url);
    loadEditorVideoSource({ url: bestUp ? bestUp.video_url : job.video_url, label: (job.prompt || 'Видео').slice(0, 26), jobId: job.id, file: null });
    $('edTitle').value = `Монтаж · ${(job.prompt || 'сцена').slice(0, 32)}`;
    setMode('montage', true);
    setEdTab('cut');
    if ($('vaultCol')) $('vaultCol').scrollTop = 0;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    toast('Видео открыто на монтажном столе Pro');
  }

  function sendVideoToV2V(job) {
    if (!job || !job.video_url) return;
    if (state.sourceVideo && state.sourceVideo.file && state.sourceVideo.url) URL.revokeObjectURL(state.sourceVideo.url);
    state.sourceVideo = { id: job.id, url: job.video_url, name: (job.prompt || 'Видео').slice(0, 34) };
    renderSourceVideo();
    const cfg = curEngineCfg();
    state.genMode = (cfg.modes || []).some((m) => m.id === 'v2v_edit') ? 'v2v_edit' : 'r2v';
    setMode('video', true); renderGenModes(); applyGenModeUI();
    toast('Видео прикреплено для V2V / Edit');
  }

  function stopEditorPlayback() {
    state.edPlaying = false;
    cancelAnimationFrame(_edRafId);
    state.edLastTl = -1;
    if ($('edPreviewVideo')) $('edPreviewVideo').pause();
    if ($('edOverlayVideo')) $('edOverlayVideo').pause();
    state.edActiveAudioPlayers.forEach((a) => { try { a.pause(); } catch (_) {} });
    state.edActiveAudioPlayers.clear();
    if ($('edCanvasBox')) $('edCanvasBox').classList.remove('fx-shake', 'fx-zoom', 'fx-glitch');
    if ($('edFxFlash')) $('edFxFlash').className = 'ed-fx-flash';
    if ($('edPlayBtn')) {
      $('edPlayBtn').classList.remove('playing');
      $('edPlayBtn').innerHTML = ICO.play;
    }
  }

  function toggleEditorPlayback() {
    const vid = $('edPreviewVideo');
    if (!state.edVideoUrl || !state.edSegments.length) { toast('Сначала загрузи видео на монтажный стол'); return; }
    if (state.edPlaying) { stopEditorPlayback(); return; }
    const total = getTotalTimelineDur();
    if (state.edPlayheadTl >= total - 0.08) seekTimeline(0);
    const { segIdx, seg, srcTime } = timelineToSource(state.edPlayheadTl);
    _edPlayingSegIdx = segIdx;
    ensurePreviewSrcForSeg(seg || { url: state.edVideoUrl }, srcTime);
    vid.playbackRate = state.edSpeed;
    vid.volume = Math.min(1, state.edVidVol);
    vid.muted = state.edVidVol <= 0.01;
    state.edPlaying = true;
    state.edLastTl = state.edPlayheadTl - 0.03;
    $('edPlayBtn').classList.add('playing');
    $('edPlayBtn').innerHTML = ICO.pause;
    vid.play().catch(() => {});
    syncAllMonitorOverlays(state.edPlayheadTl);
    startEdRafLoop();

    // Start any audio clip already spanning current playhead
    state.edAudioClips.forEach((c) => {
      if (!isLaneAudible(c.lane)) return;
      const span = Math.max(0.3, (c.duration || 1) - (c.offset || 0));
      if (state.edPlayheadTl >= c.time && state.edPlayheadTl < c.time + span) {
        const a = new Audio(c.url);
        a.currentTime = (c.offset || 0) + (state.edPlayheadTl - c.time);
        a.volume = Math.min(1, c.volume);
        a.play().catch(() => {});
        state.edActiveAudioPlayers.set(c.uid, a);
        a.addEventListener('ended', () => state.edActiveAudioPlayers.delete(c.uid));
      }
    });
  }

  function tickEditorAudioSync(prevTl, curTl) {
    state.edAudioClips.forEach((c) => {
      if (!isLaneAudible(c.lane)) return;
      if (c.time > prevTl && c.time <= curTl + 0.04 && !state.edActiveAudioPlayers.has(c.uid)) {
        const a = new Audio(c.url);
        a.currentTime = c.offset || 0;
        a.volume = Math.min(1, c.volume);
        a.play().catch(() => {});
        state.edActiveAudioPlayers.set(c.uid, a);
        a.addEventListener('ended', () => state.edActiveAudioPlayers.delete(c.uid));
      }
    });
  }

  function resetEditorColor() {
    state.edLut = 'none';
    state.edBright = 0; state.edCont = 1; state.edSat = 1; state.edWarm = 0; state.edTint = 0;
    state.edShadows = 0; state.edHighlights = 0; state.edVig = 0; state.edGrain = 0;
    qsa('#edLutGrid .lut-btn, #userLutGrid .lut-btn').forEach((b) => b.classList.toggle('active', b.dataset.lut === 'none'));
    $('cBright').value = '0'; $('cBrightVal').textContent = '0.00';
    $('cCont').value = '1'; $('cContVal').textContent = '1.00';
    $('cSat').value = '1'; $('cSatVal').textContent = '1.00';
    $('cWarm').value = '0'; $('cWarmVal').textContent = '0';
    $('cTint').value = '0'; $('cTintVal').textContent = '0';
    $('cShadows').value = '0'; $('cShadowsVal').textContent = '0.0';
    $('cHighlights').value = '0'; $('cHighlightsVal').textContent = '0.0';
    $('cVig').value = '0'; $('cVigVal').textContent = '0%';
    $('cGrain').value = '0'; $('cGrainVal').textContent = '0';
    applyEditorColorFilter();
  }

  async function exportEditedVideo() {
    if (!state.edJobId && !state.edVideoFile) { toast('Выбери видео из галереи или загрузи MP4/MOV'); return; }
    stopEditorPlayback();
    const btn = $('edExportBtn');
    const st = $('edExportStatus');
    btn.disabled = true;
    st.className = 'inline-gen show';
    st.innerHTML = `<div class="inline-gen-head"><span class="spinner"></span><span>Рендерим слои V1+V2, цвет и все звуковые дорожки в FFmpeg…</span></div>`;

    const fd = new FormData();
    if (state.edVideoFile) fd.append('video', state.edVideoFile);
    else if (state.edJobId) fd.append('job_id', state.edJobId);

    const segArr = state.edSegments.map((s) => [s.start, s.end]);
    fd.append('title', $('edTitle').value.trim() || 'Мастер-монтаж');
    fd.append('trim_start', String(segArr[0] ? segArr[0][0] : 0));
    fd.append('trim_end', String(segArr[0] ? segArr[0][1] : state.edDuration || 0));
    fd.append('segments', JSON.stringify(segArr));

    // Pack multi-clip V1 sequence + cut transitions!
    let v1UpIdx = 0;
    const v1Payload = [];
    for (const seg of state.edSegments) {
      const stType = seg.sourceType || 'primary';
      if (stType === 'upload') {
        const reg = mediaRegistry.get(seg.id);
        if (reg && reg.file) {
          fd.append('v1_extra_videos', reg.file);
          v1Payload.push({ source_type: 'upload', upload_idx: v1UpIdx++, start: seg.start, end: seg.end, transition: seg.transition || 'cut' });
        }
      } else if (stType === 'job' && seg.jobId) {
        v1Payload.push({ source_type: 'job', job_id: seg.jobId, start: seg.start, end: seg.end, transition: seg.transition || 'cut' });
      } else {
        v1Payload.push({ source_type: 'primary', start: seg.start, end: seg.end, transition: seg.transition || 'cut' });
      }
    }
    if (v1Payload.length) fd.append('v1_clips', JSON.stringify(v1Payload));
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

    // Pack V2 Overlays
    let ovUploadIdx = 0;
    const ovPayload = [];
    for (const ov of state.edOverlays) {
      const reg = mediaRegistry.get(ov.uid);
      if (ov.sourceType === 'upload' && reg && reg.file) {
        fd.append('overlay_videos', reg.file);
        ovPayload.push({
          source_type: 'upload', upload_idx: ovUploadIdx++,
          start: ov.start, trim_start: ov.trimStart, trim_end: ov.trimEnd,
          mode: ov.mode, x: ov.x, y: ov.y, scale: ov.scale, opacity: ov.opacity, volume: ov.volume,
        });
      } else if (ov.jobId) {
        ovPayload.push({
          source_type: 'job', job_id: ov.jobId,
          start: ov.start, trim_start: ov.trimStart, trim_end: ov.trimEnd,
          mode: ov.mode, x: ov.x, y: ov.y, scale: ov.scale, opacity: ov.opacity, volume: ov.volume,
        });
      }
    }
    fd.append('overlay_tracks', JSON.stringify(ovPayload));

    // Pack Dynamic Multi-Lane Audio Clips (honoring Mute/Solo!)
    let audUploadIdx = 0;
    const audPayload = [];
    for (const c of state.edAudioClips) {
      if (!isLaneAudible(c.lane)) continue;
      const reg = mediaRegistry.get(c.uid);
      if (c.kind === 'music' && reg && reg.file) {
        fd.append('extra_audios', reg.file);
        audPayload.push({
          source_type: 'upload', upload_idx: audUploadIdx++,
          time: c.time, offset: c.offset || 0, duration: Math.max(0.2, (c.duration || 0) - (c.offset || 0)),
          volume: c.volume, fade: Boolean(c.fade),
          fade_in: Number(c.fadeIn) || 0, fade_out: Number(c.fadeOut) || 0,
        });
      } else if (c.sfxId) {
        audPayload.push({
          source_type: 'sfx', sfx_id: c.sfxId,
          time: c.time, offset: c.offset || 0, duration: Math.max(0.2, (c.duration || 0) - (c.offset || 0)),
          volume: c.volume, fade: Boolean(c.fade),
          fade_in: Number(c.fadeIn) || 0, fade_out: Number(c.fadeOut) || 0,
        });
      }
    }
    fd.append('audio_tracks', JSON.stringify(audPayload));

    // Pack T1 Kinetic Titles / REC Timecode, FX Hits & Brand PNG Watermark
    fd.append('title_tracks', JSON.stringify(state.edTitles.map((t) => ({
      style: t.style, text: t.text, pos: t.pos, color: t.color, size: t.size, start: t.start, duration: t.duration,
    }))));
    fd.append('fx_tracks', JSON.stringify(state.edFxClips.map((f) => ({
      kind: f.kind, time: f.time, duration: f.duration,
    }))));
    if (state.edWatermarkFile) {
      fd.append('watermark', state.edWatermarkFile);
      fd.append('watermark_cfg', JSON.stringify(state.edWatermarkCfg));
    }

    try {
      const res = await api('/api/editor/render', { method: 'POST', body: fd });
      haptic('success');
      st.className = 'inline-gen show done';
      st.innerHTML = `<div class="inline-gen-head">${ICO.check}<span>Монтаж готов (${res.duration}с) и сохранён в галерею</span></div><div class="inline-gen-sub">${dlBtn(res.download_url, `lilmonako_montage_${res.id.slice(0, 8)}.mp4`, 'Скачать MP4', 'btn-xs accent', 'video', res.id)}${tgSendBtn('video', res.id, 'В Telegram', 'btn-xs')}<button type="button" class="btn-xs" id="edOpenResBtn">В галерею</button></div>`;
      await refreshAll();
      state.stageKey = `video:${res.id}`; state.stageVersion = 'orig';
      if ($('edOpenResBtn')) $('edOpenResBtn').addEventListener('click', () => { setMode('video', false); setMobileView('gallery'); renderCinemaStage(); });
      toast('Монтаж завершён и отправлен в Telegram');
    } catch (err) {
      haptic('error');
      st.className = 'inline-gen show failed';
      st.innerHTML = `<div class="inline-gen-head">${ICO.alert}<span>${esc(err.message)}</span></div>`;
    } finally { btn.disabled = false; }
  }

  // ---------------- AI Auto-Montage Studio Controller ----------------

  function renderAutoQueue() {
    const wrap = $('amQueueList');
    const pill = $('amCountPill');
    if (pill) pill.textContent = `${state.amItems.length} файлов`;
    if (!wrap) return;
    if (!state.amItems.length) { wrap.innerHTML = ''; return; }
    wrap.innerHTML = state.amItems.map((it, idx) => `
      <div class="am-q-chip" data-amidx="${idx}">
        <span class="am-q-num">#${idx + 1}</span>
        <span class="am-q-name">${esc(it.title)}</span>
        <button type="button" data-amrm="${idx}" title="Убрать">×</button>
      </div>
    `).join('');
    wrap.querySelectorAll('[data-amrm]').forEach((b) => {
      b.addEventListener('click', () => {
        state.amItems.splice(parseInt(b.dataset.amrm, 10), 1);
        renderAutoQueue();
      });
    });
  }

  function addAutoMontageFiles(files) {
    for (const f of Array.from(files || [])) {
      if (!f) continue;
      if (state.amItems.length >= 12) { toast('Максимум 12 файлов за один Автомонтаж'); break; }
      const isImg = (f.type || '').startsWith('image/') || /\.(jpg|jpeg|png|webp)$/i.test(f.name || '');
      state.amItems.push({ uid: uidStr('am'), kind: 'file', jobId: '', file: f, title: (f.name || 'Файл').slice(0, 22), isImage: isImg });
    }
    renderAutoQueue();
  }

  function renderAutoGalleryStrip() {
    const strip = $('amGalleryStrip');
    if (!strip) return;
    const doneVids = state.tasks.filter((t) => t.status === 'done' && t.video_url);
    if (!doneVids.length) {
      strip.innerHTML = '<span style="font-size:11px;color:var(--text-3)">Сгенерируй видео или загрузи файлы с ПК/телефона выше</span>';
      return;
    }
    strip.innerHTML = doneVids.slice(0, 12).map((j) => `
      <button type="button" class="v2-pick-btn" data-amjob="${esc(j.id)}" title="Добавить в Автомонтаж">
        ${ICO.plus}
        <span>${esc((j.prompt || 'Видео').slice(0, 22))}</span>
      </button>
    `).join('');
    strip.querySelectorAll('[data-amjob]').forEach((b) => {
      b.addEventListener('click', () => {
        if (state.amItems.length >= 12) { toast('Максимум 12 сцен'); return; }
        const job = state.tasks.find((t) => t.id === b.dataset.amjob);
        if (!job) return;
        state.amItems.push({ uid: uidStr('am'), kind: 'job', jobId: job.id, file: null, title: (job.prompt || 'Видео').slice(0, 22), isImage: false });
        renderAutoQueue();
        haptic('light');
      });
    });
  }

  function syncAutoLutOptions() {
    const sel = $('amLutSelect');
    if (!sel) return;
    const cur = sel.value || 'auto';
    const baseOpts = [
      ['auto', 'Авто под стиль'],
      ['kodak2383', 'Kodak 2383'],
      ['teal_orange', 'Teal & Orange'],
      ['a24_matte', 'A24 Matte'],
      ['golden', 'Golden Hour'],
      ['cyber', 'Cyber Neon'],
      ['noir', 'Noir B&W'],
    ];
    const userOpts = state.userLuts.map((l) => [l.id, `3D LUT: ${l.title}`]);
    sel.innerHTML = [...baseOpts, ...userOpts].map(([v, lbl]) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(lbl)}</option>`).join('');
  }

  function shuffleAutoPreset() {
    const keys = ['reels', 'trailer', 'aesthetic', 'hype'];
    const pick = keys[Math.floor(Math.random() * keys.length)];
    state.amPreset = pick;
    qsa('#amPresetGrid .am-preset').forEach((b) => b.classList.toggle('active', b.dataset.ampreset === pick));
    $('amOptCamera').checked = true;
    $('amOptSfx').checked = true;
    $('amOptColor').checked = true;
    $('amOptFx').checked = pick !== 'aesthetic';
    $('amOptRec').checked = Math.random() > 0.55;
    haptic('light');
    toast('Подобран стиль Автомонтажа');
  }

  async function runAutoMontage() {
    if (!state.amItems.length) { toast('Добавь хотя бы 1 видео/фото или выбери из галереи'); return; }
    const btn = $('startAutoMontageBtn');
    const st = $('amStatus');
    btn.disabled = true;
    st.className = 'inline-gen show';
    st.innerHTML = `<div class="inline-gen-head"><span class="spinner"></span><span>Собираем Автомонтаж: нарезка, камера, FX, звук и цвет…</span></div>`;

    const fd = new FormData();
    const jobIds = state.amItems.filter((x) => x.kind === 'job').map((x) => x.jobId);
    fd.append('job_ids', JSON.stringify(jobIds));
    state.amItems.filter((x) => x.kind === 'file' && x.file).forEach((x) => fd.append('files', x.file));
    if (state.amMusic) fd.append('music', state.amMusic);

    fd.append('title', 'Автомонтаж');
    fd.append('preset', state.amPreset);
    fd.append('ratio', state.amRatio);
    fd.append('target_duration', String(state.amDur || 0));
    fd.append('opt_beat_sync', $('amOptBeat').checked ? '1' : '0');
    fd.append('opt_camera', $('amOptCamera').checked ? '1' : '0');
    fd.append('opt_sfx', $('amOptSfx').checked ? '1' : '0');
    fd.append('opt_fx', $('amOptFx').checked ? '1' : '0');
    fd.append('opt_color', $('amOptColor').checked ? '1' : '0');
    fd.append('opt_subs', $('amOptSubs').checked ? '1' : '0');
    fd.append('opt_rec_tc', $('amOptRec').checked ? '1' : '0');
    fd.append('sub_text', ($('amSubText') ? $('amSubText').value : '').trim());
    fd.append('lut', $('amLutSelect') ? $('amLutSelect').value : 'auto');

    try {
      const res = await api('/api/automontage', { method: 'POST', body: fd });
      haptic('success');
      await refreshAll();
      state.stageKey = `video:${res.id}`;
      state.stageVersion = 'orig';
      renderCinemaStage();
      const beatTxt = res.beats_found ? ` · ${res.beats_found} битов` : '';
      st.className = 'inline-gen show done';
      st.innerHTML = `
        <div class="inline-gen-head">${ICO.check}<span>Готово: ${res.cuts} сцен · ${res.duration}с${beatTxt}</span></div>
        <div class="inline-gen-sub">
          ${dlBtn(res.download_url, `lilmonako_auto_${res.id.slice(0, 8)}.mp4`, 'Скачать MP4', 'btn-xs accent', 'video', res.id)}
          ${tgSendBtn('video', res.id, 'В Telegram', 'btn-xs')}
          <button type="button" class="btn-xs" id="amOpenEditBtn">${ICO.sliders} Докрутить в Монтаж</button>
        </div>`;
      const createdJob = state.tasks.find((t) => t.id === res.id);
      if ($('amOpenEditBtn') && createdJob) {
        $('amOpenEditBtn').addEventListener('click', () => openInEditor(createdJob));
      }
      toast('Автомонтаж готов и отправлен в Telegram');
    } catch (err) {
      haptic('error');
      st.className = 'inline-gen show failed';
      st.innerHTML = `<div class="inline-gen-head">${ICO.alert}<span>${esc(err.message)}</span></div>`;
    } finally {
      btn.disabled = false;
    }
  }

  // ---------------- Vault, Cinema Stage, Gallery, Lightbox ----------------

  function allItems() {
    const items = [...state.tasks.map((t) => ({ ...t, _key: `video:${t.id}` })), ...state.images.map((im) => ({ ...im, _key: `image:${im.id}` }))];
    items.sort((a, b) => (b.created_at || 0) - (a.created_at || 0));
    return items;
  }

  function findItem(key) {
    if (!key) return null;
    const [kind, id] = key.split(':');
    const arr = kind === 'video' ? state.tasks : state.images;
    const f = arr.find((x) => x.id === id);
    return f ? { ...f, _key: key } : null;
  }

  function renderInlineStatus() {
    const now = Math.floor(Date.now() / 1000);
    const vBox = $('videoInlineStatus');
    const activeV = state.tasks.find((t) => t.status === 'queued' || t.status === 'running') || (state.lastVideoJobId && state.tasks.find((t) => t.id === state.lastVideoJobId));
    if (activeV && (activeV.status === 'queued' || activeV.status === 'running' || activeV.id === state.lastVideoJobId)) {
      const elapsed = Math.max(0, now - (activeV.created_at || now));
      const engName = formatJobEngineLabel(activeV);
      if (activeV.status === 'done') {
        vBox.className = 'inline-gen show done';
        vBox.innerHTML = `<div class="inline-gen-head">${ICO.check}<span>${esc(engName)} — видео готово</span></div><div class="inline-gen-sub"><span>${esc((activeV.prompt || '').slice(0, 56))}</span><div style="display:flex;gap:5px"><button type="button" class="btn-xs accent" id="inlOpenVid">Смотреть</button><button type="button" class="btn-xs" id="inlEditVid">Монтаж</button></div></div>`;
        $('inlOpenVid').addEventListener('click', () => { state.stageKey = `video:${activeV.id}`; state.stageVersion = 'orig'; renderCinemaStage(); if (window.innerWidth <= 960) openLightbox(`video:${activeV.id}`); });
        $('inlEditVid').addEventListener('click', () => openInEditor(activeV));
      } else if (activeV.status === 'failed') {
        vBox.className = 'inline-gen show failed';
        vBox.innerHTML = `<div class="inline-gen-head">${ICO.alert}<span>Ошибка (${esc(engName)})</span></div><div class="inline-gen-sub"><span>${esc(humanizeError(activeV.error))}</span></div>`;
      } else {
        vBox.className = 'inline-gen show';
        vBox.innerHTML = `<div class="inline-gen-head"><span class="spinner"></span><span>${esc(engName)} · ${activeV.status === 'queued' ? 'в очереди' : 'идёт рендер'} (статус в галерее)</span><span class="inline-gen-clock">${fmtClock(elapsed)}</span></div>`;
      }
    } else { vBox.className = 'inline-gen'; vBox.innerHTML = ''; }

    const nBox = $('nanoInlineStatus');
    const activeI = state.images.find((im) => im.status === 'queued' || im.status === 'running') || (state.lastImageJobId && state.images.find((im) => im.id === state.lastImageJobId));
    if (activeI && (activeI.status === 'queued' || activeI.status === 'running' || activeI.id === state.lastImageJobId)) {
      const elapsed = Math.max(0, now - (activeI.created_at || now));
      if (activeI.status === 'done') {
        nBox.className = 'inline-gen show done';
        nBox.innerHTML = `<div class="inline-gen-head">${ICO.check}<span>Nano Banana — кадр готов</span></div><div class="inline-gen-sub"><button type="button" class="btn-xs accent" id="inlImgToVid">Оживить в видео</button><button type="button" class="btn-xs" id="inlImgOpen">Открыть</button></div>`;
        $('inlImgToVid').addEventListener('click', () => sendImageToVideo(activeI));
        $('inlImgOpen').addEventListener('click', () => openLightbox(`image:${activeI.id}`));
      } else if (activeI.status === 'failed') {
        nBox.className = 'inline-gen show failed';
        nBox.innerHTML = `<div class="inline-gen-head">${ICO.alert}<span>${esc(humanizeError(activeI.error))}</span></div>`;
      } else {
        nBox.className = 'inline-gen show';
        nBox.innerHTML = `<div class="inline-gen-head"><span class="spinner"></span><span>Nano Banana · ${activeI.status === 'queued' ? 'в очереди' : 'рисует'}</span><span class="inline-gen-clock">${fmtClock(elapsed)}</span></div>`;
      }
    } else { nBox.className = 'inline-gen'; nBox.innerHTML = ''; }
  }

  function renderActiveQueue() {
    const now = Math.floor(Date.now() / 1000);
    let totalActiveCount = 0;
    const upsOnly = [];
    state.tasks.forEach((t) => {
      if (t.status === 'queued' || t.status === 'running') totalActiveCount += 1;
      (t.upscales || []).forEach((u) => {
        if (u.status === 'queued' || u.status === 'running') {
          totalActiveCount += 1;
          upsOnly.push({ label: `SeedVR2 Апскейл ${u.target.toUpperCase()}`, prompt: t.prompt, created: u.created_at, est: 90 });
        }
      });
    });
    state.images.forEach((im) => { if (im.status === 'queued' || im.status === 'running') totalActiveCount += 1; });
    $('dockBadge').textContent = totalActiveCount ? String(totalActiveCount) : '';
    // Only render upscales in top queue bar — regular jobs display live progress cleanly in their gallery card (zero triple duplication!)
    $('activeQueue').innerHTML = upsOnly.map((a) => {
      const el = Math.max(0, now - (a.created || now));
      return `<div class="job-live-card"><div class="job-live-top"><span class="spinner"></span><span>${esc(a.label)}</span><span class="job-live-clock">${fmtClock(el)}</span></div><div class="job-live-prompt">${esc(a.prompt || 'Без описания')}</div><div class="live-bar"><div style="width:${Math.min(95, 12 + Math.round((el / a.est) * 82))}%"></div></div></div>`;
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
    range.addEventListener('input', () => { const val = Number(range.value); top.style.clipPath = `inset(0 ${100 - val}% 0 0)`; handle.style.left = `${val}%`; });
    if (v1 && v2) v1.addEventListener('timeupdate', () => { if (Math.abs(v1.currentTime - v2.currentTime) > 0.25) v2.currentTime = v1.currentTime; });
  }

  function renderCinemaStage() {
    const stage = $('cinemaStage');
    const hero = $('studioWelcomeHero');
    if (state.mode === 'montage' && state.edTab !== 'stitch') {
      stage.classList.remove('show');
      if (hero) hero.classList.remove('show');
      return;
    }
    const doneItems = allItems().filter((x) => x.status === 'done');
    if (!doneItems.length) {
      stage.classList.remove('show');
      if (hero) hero.classList.add('show');
      return;
    }
    if (hero) hero.classList.remove('show');
    let item = findItem(state.stageKey);
    if (!item || item.status !== 'done') { item = doneItems[0]; state.stageKey = item._key; state.stageVersion = 'orig'; }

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
      badges.innerHTML = `<span class="mbadge ${esc(engCls)}">${esc(formatJobEngineLabel(item))}</span>${modeLbl ? `<span class="mbadge">${esc(modeLbl)}</span>` : ''}<span class="mbadge">${item.duration}с · ${esc(item.resolution)}</span>${bestUp ? `<span class="mbadge up4k">${esc(bestUp.target.toUpperCase())}</span>` : ''}`;
      let activeUrl = item.video_url; let activeDl = item.download_url;
      if (bestUp && state.stageVersion !== 'orig' && state.stageVersion !== 'compare') {
        const picked = doneUps.find((u) => u.id === state.stageVersion);
        if (picked) { activeUrl = picked.video_url; activeDl = picked.download_url; } else state.stageVersion = 'orig';
      }
      vers.innerHTML = doneUps.length ? `<button type="button" class="btn-xs${state.stageVersion === 'orig' ? ' accent' : ''}" data-sver="orig">Оригинал</button>${doneUps.map((u) => `<button type="button" class="btn-xs${state.stageVersion === u.id ? ' gold' : ''}" data-sver="${esc(u.id)}">${esc(u.target.toUpperCase())}</button>`).join('')}<button type="button" class="btn-xs${state.stageVersion === 'compare' ? ' gold' : ''}" data-sver="compare">Сравнить До/После</button>` : '';
      vers.querySelectorAll('[data-sver]').forEach((b) => b.addEventListener('click', () => { state.stageVersion = b.dataset.sver; renderCinemaStage(); }));
      if (state.stageVersion === 'compare' && bestUp) { screen.innerHTML = buildCompareHTML(item.video_url, bestUp.video_url, bestUp.target.toUpperCase()); wireCompareSlider(screen); }
      else screen.innerHTML = `<video src="${esc(activeUrl)}" controls playsinline preload="metadata"></video>`;
      const stageDlKind = (state.stageVersion !== 'orig' && state.stageVersion !== 'compare') ? 'upscale' : 'video';
      const stageDlId = stageDlKind === 'upscale' ? state.stageVersion : item.id;
      actions.innerHTML = `<button type="button" class="btn-xs accent" id="stEditBtn">${ICO.sliders} Монтаж и слои</button><button type="button" class="btn-xs" id="stV2vBtn">${ICO.repeat} В V2V</button><button type="button" class="btn-xs" id="stFrameBtn">${ICO.frame} Последний кадр</button>${state.me && state.me.upscale_enabled ? `<button type="button" class="btn-xs gold" id="stUpBtn">${ICO.up} Апскейл 4K</button>` : ''}${dlBtn(activeDl, `lilmonako_${item.id.slice(0, 8)}.mp4`, 'Скачать', 'btn-xs', stageDlKind, stageDlId)}${tgSendBtn(stageDlKind, stageDlId, 'В TG', 'btn-xs')}<button type="button" class="btn-xs" id="stCopyBtn">${ICO.copy} Промпт</button>`;
      $('stEditBtn').addEventListener('click', () => openInEditor(item));
      $('stV2vBtn').addEventListener('click', () => sendVideoToV2V(item));
      $('stFrameBtn').addEventListener('click', () => extractLastFrame(item.id, $('stFrameBtn')));
      if ($('stUpBtn')) $('stUpBtn').addEventListener('click', () => triggerUpscale(item.id, '2160p', $('stUpBtn')));
      $('stCopyBtn').addEventListener('click', () => copyText(item.prompt || ''));
    } else {
      const imgLbl = (item.tier === 'seedream' || item.provider === 'prorouter') ? 'Seedream' : `Nano Banana ${item.tier === 'pro' ? 'Pro' : 'Flash'}`;
      badges.innerHTML = `<span class="mbadge banana">${imgLbl}</span><span class="mbadge">${esc(item.resolution || '2K')}</span>`;
      vers.innerHTML = '';
      screen.innerHTML = `<img src="${esc(item.image_url)}" alt="" style="cursor:zoom-in">`;
      screen.querySelector('img').addEventListener('click', () => openLightbox(item._key));
      actions.innerHTML = `<button type="button" class="btn-xs accent" id="stImgVidBtn">${ICO.film} Оживить в видео</button><button type="button" class="btn-xs" id="stImgEditBtn">${ICO.sparkles} Редактировать</button>${dlBtn(item.download_url, `lilmonako_img_${item.id.slice(0, 8)}.png`, 'Скачать', 'btn-xs', 'image', item.id)}${tgSendBtn('image', item.id, 'В TG', 'btn-xs')}<button type="button" class="btn-xs" id="stCopyBtn">${ICO.copy} Промпт</button>`;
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
    renderV1GalleryStrip();
    renderOverlayGalleryStrip();
    renderAutoGalleryStrip();
    renderMontageQuickPicks();
    const grid = $('galleryGrid');
    const q = state.search.trim().toLowerCase();
    const stitchMode = false;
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
      const engName = isVid ? formatJobEngineLabel(item) : ((item.tier === 'seedream' || item.provider === 'prorouter') ? 'Seedream' : `Banana ${item.tier === 'pro' ? 'Pro' : 'Flash'}`);

      let stageHTML = '';
      if (item.status === 'done') stageHTML = isVid ? `<video src="${esc(item.video_url)}" muted playsinline preload="metadata"></video>` : `<img src="${esc(item.image_url)}" loading="lazy" alt="">`;
      else if (item.status === 'failed') stageHTML = `<div class="stage-placeholder error">${ICO.alert}<strong style="font-size:12px">Ошибка генерации</strong><span style="font-size:11px;opacity:0.9;line-height:1.4">${esc(humanizeError(item.error))}</span></div>`;
      else {
        const elSec = Math.max(0, Math.floor(Date.now() / 1000) - (item.created_at || Math.floor(Date.now() / 1000)));
        const est = isVid ? Math.max(45, (item.duration || 5) * 14) : 25;
        const pct = Math.min(95, 12 + Math.round((elSec / est) * 82));
        stageHTML = `<div class="stage-placeholder"><span class="spinner" style="width:20px;height:20px"></span><strong style="font-size:12px">${item.status === 'queued' ? 'В очереди' : 'Рендерится…'} · <span data-live-clock="${item.created_at || ''}">${fmtClock(elSec)}</span></strong><div class="live-bar" style="width:72%;margin-top:4px"><div style="width:${pct}%"></div></div></div>`;
      }

      const modeTag = isVid && item.gen_mode && MODE_LABELS[item.gen_mode] ? `<span class="mbadge">${esc(MODE_LABELS[item.gen_mode])}</span>` : '';
      const metaParts = [fmtDate(item.created_at)];
      if (isVid && item.ratio && item.ratio !== 'adaptive') metaParts.push(item.ratio);
      if (item.price_usd > 0 && item.status !== 'failed') metaParts.push(`$${Number(item.price_usd).toFixed(2)}`);

      let actionsHTML = '';
      if (stitchMode) actionsHTML = `<button type="button" class="btn-xs ${pickIdx >= 0 ? 'accent' : ''}" data-act="stitch">${pickIdx >= 0 ? `Сцена #${pickIdx + 1} (убрать)` : 'Добавить в склейку'}</button>`;
      else if (item.status === 'done' && isVid) actionsHTML = `<button type="button" class="btn-xs accent" data-act="edit">${ICO.sliders} Монтаж</button><button type="button" class="btn-xs" data-act="add-v2" title="Добавить вторым слоем V2 поверх текущего монтажа">${ICO.layers} V2</button><button type="button" class="btn-xs" data-act="v2v">${ICO.repeat} V2V</button><button type="button" class="btn-xs" data-act="frame">${ICO.frame} Кадр</button>${state.me && state.me.upscale_enabled ? `<button type="button" class="btn-xs gold" data-act="up1080">${ICO.up} 4K</button>` : ''}${dlBtn(bestUp ? bestUp.download_url : item.download_url, `lilmonako_${item.id.slice(0, 8)}.mp4`, '', 'btn-xs', bestUp ? 'upscale' : 'video', bestUp ? bestUp.id : item.id)}<button type="button" class="btn-xs danger" data-act="del" title="Удалить">${ICO.trash}</button>`;
      else if (item.status === 'done' && !isVid) actionsHTML = `<button type="button" class="btn-xs accent" data-act="to-vid">${ICO.film} В видео</button><button type="button" class="btn-xs" data-act="to-nano">${ICO.sparkles} Редакт</button>${dlBtn(item.download_url, `lilmonako_img_${item.id.slice(0, 8)}.png`, '', 'btn-xs', 'image', item.id)}<button type="button" class="btn-xs danger" data-act="del" title="Удалить">${ICO.trash}</button>`;
      else if (item.status === 'failed') actionsHTML = `<button type="button" class="btn-xs accent" data-act="retry">${ICO.repeat} Исправить и повторить</button><button type="button" class="btn-xs danger" data-act="del">${ICO.trash}</button>`;
      else actionsHTML = `<button type="button" class="btn-xs danger" data-act="del">${ICO.trash} Отменить</button>`;

      const upsRows = isVid && (item.upscales || []).length ? `<div class="upscale-strip">${item.upscales.slice(0, 2).map((u) => `<div class="up-row"><strong>${esc(u.target.toUpperCase())}</strong><span>${u.status === 'done' ? 'Готово' : (u.status === 'failed' ? 'Ошибка' : 'Апскейл…')}</span>${u.status === 'done' && u.download_url ? dlBtn(u.download_url, `lilmonako_${u.target}_${u.id.slice(0, 8)}.mp4`, '', 'btn-xs gold', 'upscale', u.id) : ''}</div>`).join('')}</div>` : '';

      return `<article class="media-card${isStage ? ' selected-stage' : ''}${pickIdx >= 0 ? ' stitch-picked' : ''}" data-key="${esc(item._key)}"><div class="media-stage">${stageHTML}<div class="stage-badges"><div class="badge-group"><span class="mbadge ${esc(engCls)}">${esc(engName)}</span>${isVid ? `<span class="mbadge">${item.duration}с · ${esc(item.resolution)}</span>` : `<span class="mbadge">${esc(item.resolution || '1K')}</span>`}${modeTag}${bestUp ? `<span class="mbadge up4k">${esc(bestUp.target.toUpperCase())}</span>` : ''}</div><button type="button" class="fav-float${item.favorite ? ' active' : ''}" data-act="fav">${ICO.star}</button></div>${pickIdx >= 0 ? `<div class="stitch-order-badge">#${pickIdx + 1}</div>` : ''}</div><div class="card-body"><div class="card-prompt">${esc(item.prompt || 'Без описания')}</div><div class="card-meta">${metaParts.map((m) => `<span>${esc(m)}</span>`).join(' · ')}</div>${upsRows}<div class="card-actions">${actionsHTML}</div></div></article>`;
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
        if (window.innerWidth > 960 && state.mode !== 'montage') { state.stageKey = key; state.stageVersion = 'orig'; renderCinemaStage(); grid.querySelectorAll('.media-card').forEach((c) => c.classList.toggle('selected-stage', c.dataset.key === key)); }
        else openLightbox(key);
      });
      card.querySelectorAll('[data-act]').forEach((btn) => btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const act = btn.dataset.act;
        if (act === 'fav') toggleFavorite(item);
        else if (act === 'edit') openInEditor(item);
        else if (act === 'add-v2') {
          if (!state.edVideoUrl) { openInEditor(item); }
          else { setMode('montage', true); setEdTab('cut'); addOverlayVideoFromJob(item); }
        }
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
    else if (state.stitchIds.length >= 10) toast('Максимум 10 сцен');
    else state.stitchIds.push(id);
    renderStitchChips(); renderGallery();
  }

  function sendImageToVideo(img) {
    if (!img || !img.image_url) return;
    if (!state.videoPhotos.some((p) => p.id === img.id)) {
      const defaultRole = PHOTO_ROLES[Math.min(state.videoPhotos.length, PHOTO_ROLES.length - 1)].id;
      state.videoPhotos.push({ id: img.id, url: img.image_url, name: (img.prompt || 'Кадр').slice(0, 24), role: defaultRole });
      extractColorDna(img.image_url, `@Image${state.videoPhotos.length}`);
    }
    if (state.genMode === 't2v' || state.genMode === 'extend') state.genMode = (curEngineCfg().modes || []).some((m) => m.id === 'i2v') ? 'i2v' : 'r2v';
    setMode('video', true); renderGenModes(); applyGenModeUI(); renderVideoThumbs();
    toast('Кадр добавлен в видеостудию');
  }

  function sendImageToNano(img) {
    if (!img || !img.image_url) return;
    if (!state.nanoPhotos.some((p) => p.id === img.id)) state.nanoPhotos.push({ id: img.id, url: img.image_url, name: (img.prompt || 'Кадр').slice(0, 24) });
    setMode('image', true); renderNanoThumbs(); toast('Кадр добавлен в Nano Banana');
  }

  function retryFailedItem(item) {
    if (item.kind === 'video') {
      if (item.model_id && (item.engine === 'kling' || item.engine === 'seedance')) {
        state.engineModels[item.engine] = item.model_id;
      }
      selectEngine(state.engines[item.engine] ? item.engine : 'happywan');
      if (item.gen_mode && (curModelCfg().modes || []).some((m) => m.id === item.gen_mode)) { state.genMode = item.gen_mode; renderGenModes(); applyGenModeUI(); }
      $('videoPrompt').value = item.prompt || ''; $('videoPromptCount').textContent = (item.prompt || '').length;
      if (item.duration) { $('duration').value = item.duration; $('durVal').textContent = item.duration; }
      if (item.resolution) { state.videoRes = item.resolution; qsa('#resPills .seg-pill').forEach((p) => p.classList.toggle('active', p.dataset.res === state.videoRes)); }
      if (item.ratio) { state.videoRatio = item.ratio; qsa('#videoRatioPills .ratio-btn').forEach((b) => b.classList.toggle('active', b.dataset.vratio === state.videoRatio)); }
      if (Array.isArray(item.camera_cues)) { state.cameraCues = item.camera_cues.filter((x) => x.move).slice(0, 4); renderCameraCues(); }
      updateVideoPrice(); setMode('video', true); $('videoPrompt').focus(); toast('Параметры восстановлены');
    } else {
      $('nanoPrompt').value = item.prompt || ''; $('nanoPromptCount').textContent = (item.prompt || '').length;
      setMode('image', true); $('nanoPrompt').focus(); toast('Промпт восстановлен');
    }
  }

  async function toggleFavorite(item) {
    try {
      const res = await api(item.kind === 'video' ? `/api/tasks/${item.id}/favorite` : `/api/images/${item.id}/favorite`, { method: 'PATCH' });
      const found = (item.kind === 'video' ? state.tasks : state.images).find((x) => x.id === item.id);
      if (found) found.favorite = res.favorite;
      renderGallery(); haptic('light');
    } catch (err) { toast(err.message); }
  }

  async function deleteItem(item) {
    try {
      await api(item.kind === 'video' ? `/api/tasks/${item.id}` : `/api/images/${item.id}`, { method: 'DELETE' });
      if (item.kind === 'video') state.tasks = state.tasks.filter((x) => x.id !== item.id);
      else state.images = state.images.filter((x) => x.id !== item.id);
      if (state.stageKey === item._key) state.stageKey = null;
      if (state.lbKey === item._key) closeLightbox();
      renderAll(); toast('Удалено');
    } catch (err) { toast(err.message); }
  }

  async function extractLastFrame(jobId, btn) {
    if (btn) btn.disabled = true;
    try { const res = await api(`/api/tasks/${jobId}/extract-frame`, { method: 'POST' }); await refreshAll(); sendImageToVideo({ id: res.id, image_url: res.image_url, prompt: res.prompt }); toast('Последний кадр загружен'); }
    catch (err) { toast(err.message); } finally { if (btn) btn.disabled = false; }
  }

  async function triggerUpscale(jobId, target, btn) {
    if (btn) btn.disabled = true;
    const fd = new FormData(); fd.append('target', target);
    try { await api(`/api/tasks/${jobId}/upscale`, { method: 'POST', body: fd }); toast(`Апскейл ${target.toUpperCase()} запущен`); await refreshAll(); startPolling(); }
    catch (err) { toast(err.message); } finally { if (btn) btn.disabled = false; }
  }

  function copyText(text) {
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => toast('Скопировано')).catch(() => fallbackCopy(text));
    else fallbackCopy(text);
  }

  function fallbackCopy(text) {
    const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast('Скопировано'); } catch (_) {}
    document.body.removeChild(ta);
  }

  function openLightbox(key) { const item = findItem(key); if (!item || item.status !== 'done') return; state.lbKey = key; state.lbVersion = 'orig'; renderLightbox(); $('lightbox').classList.add('open'); }
  function closeLightbox() { $('lightbox').classList.remove('open'); $('lbStage').innerHTML = ''; state.lbKey = null; }
  function navigateLightbox(dir) { const done = allItems().filter((x) => x.status === 'done'); const idx = done.findIndex((x) => x._key === state.lbKey); if (idx < 0 || done.length < 2) return; state.lbKey = done[(idx + dir + done.length) % done.length]._key; state.lbVersion = 'orig'; renderLightbox(); }

  function renderLightbox() {
    const item = findItem(state.lbKey);
    if (!item) return;
    const stage = $('lbStage'); const badges = $('lbBadges'); const vers = $('lbVersions'); const actions = $('lbActions');
    $('lbPrompt').textContent = item.prompt || 'Без описания';
    $('lbMeta').textContent = `${fmtDate(item.created_at)}${item.price_usd > 0 ? ` · $${Number(item.price_usd).toFixed(2)}` : ''}`;
    if (item.kind === 'video') {
      const doneUps = (item.upscales || []).filter((u) => u.status === 'done' && u.video_url);
      const bestUp = doneUps[0] || null;
      badges.innerHTML = `<span class="mbadge ${esc(item.engine || 'happywan')}">${esc(formatJobEngineLabel(item))}</span><span class="mbadge">${item.duration}с · ${esc(item.resolution)}</span>`;
      let url = item.video_url; let dl = item.download_url;
      if (state.lbVersion !== 'orig' && state.lbVersion !== 'compare') { const u = doneUps.find((x) => x.id === state.lbVersion); if (u) { url = u.video_url; dl = u.download_url; } }
      vers.innerHTML = doneUps.length ? `<button type="button" class="btn-xs${state.lbVersion === 'orig' ? ' accent' : ''}" data-lv="orig">Оригинал</button>${doneUps.map((u) => `<button type="button" class="btn-xs${state.lbVersion === u.id ? ' gold' : ''}" data-lv="${esc(u.id)}">${esc(u.target.toUpperCase())}</button>`).join('')}<button type="button" class="btn-xs${state.lbVersion === 'compare' ? ' gold' : ''}" data-lv="compare">До / После</button>` : '';
      vers.querySelectorAll('[data-lv]').forEach((b) => b.addEventListener('click', () => { state.lbVersion = b.dataset.lv; renderLightbox(); }));
      if (state.lbVersion === 'compare' && bestUp) { stage.innerHTML = buildCompareHTML(item.video_url, bestUp.video_url, bestUp.target.toUpperCase()); wireCompareSlider(stage); }
      else stage.innerHTML = `<video src="${esc(url)}" controls autoplay playsinline></video>`;
      const lbDlKind = (state.lbVersion !== 'orig' && state.lbVersion !== 'compare') ? 'upscale' : 'video';
      const lbDlId = lbDlKind === 'upscale' ? state.lbVersion : item.id;
      actions.innerHTML = `<button type="button" class="btn-primary tinted" id="lbEditBtn" style="margin-top:0">${ICO.sliders} Открыть в монтаже</button><div style="display:flex;gap:6px">${dlBtn(dl, `lilmonako_${item.id.slice(0, 8)}.mp4`, 'Скачать MP4', 'btn-xs accent', lbDlKind, lbDlId)}${tgSendBtn(lbDlKind, lbDlId, 'В Telegram', 'btn-xs')}</div><div style="display:flex;gap:6px"><button type="button" class="btn-xs" id="lbV2vBtn" style="flex:1;justify-content:center">${ICO.repeat} В V2V</button><button type="button" class="btn-xs" id="lbCopyBtn" style="flex:1;justify-content:center">${ICO.copy} Промпт</button></div>`;
      $('lbEditBtn').addEventListener('click', () => { closeLightbox(); openInEditor(item); });
      $('lbV2vBtn').addEventListener('click', () => { closeLightbox(); sendVideoToV2V(item); });
      $('lbCopyBtn').addEventListener('click', () => copyText(item.prompt || ''));
    } else {
      const imgLbl = (item.tier === 'seedream' || item.provider === 'prorouter') ? 'Seedream' : `Nano Banana ${item.tier === 'pro' ? 'Pro' : 'Flash'}`;
      badges.innerHTML = `<span class="mbadge banana">${imgLbl}</span><span class="mbadge">${esc(item.resolution || '2K')}</span>`;
      vers.innerHTML = ''; stage.innerHTML = `<img src="${esc(item.image_url)}" alt="">`;
      actions.innerHTML = `<button type="button" class="btn-primary tinted" id="lbToVidBtn" style="margin-top:0">${ICO.film} Оживить в видео</button><div style="display:flex;gap:6px">${dlBtn(item.download_url, `lilmonako_img_${item.id.slice(0, 8)}.png`, 'Скачать файл', 'btn-xs accent', 'image', item.id)}${tgSendBtn('image', item.id, 'В Telegram', 'btn-xs')}</div><button type="button" class="btn-xs" id="lbCopyBtn" style="justify-content:center;padding:8px">${ICO.copy} Промпт</button>`;
      $('lbToVidBtn').addEventListener('click', () => { closeLightbox(); sendImageToVideo(item); });
      $('lbCopyBtn').addEventListener('click', () => copyText(item.prompt || ''));
    }
  }

  // ---------------- Auth & Refresh ----------------

  async function showLoginGate() {
    state.authed = false; $('loginGate').classList.add('show');
    try { const info = await fetch('/api/public-info').then((r) => r.json()); if (info && info.bot_username) $('loginBotLink').innerHTML = `<a href="https://t.me/${esc(info.bot_username)}" target="_blank" rel="noopener" style="color:var(--accent-2)">@${esc(info.bot_username)}</a>`; } catch (_) {}
  }

  async function submitLoginCode() {
    const code = $('loginCodeInput').value.replace(/\D/g, '');
    $('loginErr').textContent = '';
    if (code.length !== 6) { $('loginErr').textContent = 'Введи 6 цифр кода из команды /web'; return; }
    $('loginSubmitBtn').disabled = true;
    try {
      const r = await fetch('/api/auth/code', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) });
      if (!r.ok) { const d = await r.json().catch(() => ({})); throw new Error(d.detail || 'Неверный код'); }
      $('loginGate').classList.remove('show'); await bootstrap();
    } catch (err) { $('loginErr').textContent = err.message; }
    finally { $('loginSubmitBtn').disabled = false; }
  }

  function applyMe(me) {
    state.me = me; state.authed = true;
    $('userLine').textContent = `${me.first_name || 'Creator'} · ${me.auth_mode === 'web' ? 'ПК' : (me.auth_mode === 'dev' ? 'Studio' : 'Telegram')}`;
    $('statChip').textContent = `${(me.jobs_count || 0) + (me.images_count || 0)} · $${Number(me.spent_usd || 0).toFixed(2)}`;
    $('logoutBtn').style.display = me.auth_mode === 'web' ? '' : 'none';
    $('epHappy').classList.toggle('on', Boolean(me.happywan_enabled));
    $('epKling').classList.toggle('on', Boolean(me.kling_enabled));
    $('epSeedance').classList.toggle('on', Boolean(me.seedance_enabled));
    $('epBanana').classList.toggle('on', Boolean(me.nano_banana_enabled));
    $('epDirector').classList.toggle('on', Boolean(me.director_enabled));
    $('openGeminiKeyInline').textContent = me.director_enabled ? 'Gemini активен' : '+ Ключ Gemini';
    if (me.engines) Object.keys(me.engines).forEach((k) => { state.engines[k] = me.engines[k]; });
    qsa('#engineDeck .eng-card').forEach((card) => card.classList.toggle('ready', Boolean(state.engines[card.dataset.eng] && state.engines[card.dataset.eng].enabled)));
    renderEngineModels(); applyActiveModelLimits();
  }

  function renderAll() { renderInlineStatus(); renderActiveQueue(); renderCinemaStage(); renderGallery(); }

  function hasPendingWork() {
    return state.tasks.some((t) => t.status === 'queued' || t.status === 'running' || (t.upscales || []).some((u) => u.status === 'queued' || u.status === 'running')) || state.images.some((i) => i.status === 'queued' || i.status === 'running');
  }

  function startPolling() {
    clearInterval(state.pollTimer); clearInterval(state.clockTimer);
    state.pollTimer = setInterval(async () => { if (!state.authed || !hasPendingWork()) { clearInterval(state.pollTimer); state.pollTimer = null; return; } await refreshAll(); }, 5500);
    state.clockTimer = setInterval(() => {
      if (!hasPendingWork()) { clearInterval(state.clockTimer); state.clockTimer = null; return; }
      renderInlineStatus();
      renderActiveQueue();
      const nowS = Math.floor(Date.now() / 1000);
      qsa('[data-live-clock]').forEach((el) => {
        const cr = parseInt(el.dataset.liveClock, 10);
        if (cr) el.textContent = fmtClock(Math.max(0, nowS - cr));
      });
    }, 1000);
  }

  async function refreshAll() {
    try {
      const [me, tasks, images] = await Promise.all([api('/api/me'), api('/api/tasks'), api('/api/images')]);
      state.tasks = Array.isArray(tasks) ? tasks : []; state.images = Array.isArray(images) ? images : [];
      applyMe(me); renderAll();
      if (hasPendingWork() && !state.pollTimer) startPolling();
    } catch (_) {}
  }

  // ---------------- Event Wiring ----------------

  function wireEvents() {
    qsa('.top-mode-btn').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.setMode, true)));
    $('dockVideo').addEventListener('click', () => setMode('video', true));
    $('dockImage').addEventListener('click', () => setMode('image', true));
    $('dockMontage').addEventListener('click', () => setMode('montage', true));
    if ($('dockAuto')) $('dockAuto').addEventListener('click', () => setMode('auto', true));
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
    if ($('testProRouterBtn')) $('testProRouterBtn').addEventListener('click', testProRouterKey);
    if ($('clearProRouterBtn')) {
      $('clearProRouterBtn').addEventListener('click', async () => {
        try { applySettingsStatus(await api('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prorouter_api_key: '__CLEAR__' }) })); await refreshAll(); toast('Ключ ProRouter сброшен'); }
        catch (err) { toast(err.message); }
      });
    }
    $('saveSettingsBtn').addEventListener('click', saveApiSettings);
    $('clearGeminiBtn').addEventListener('click', async () => {
      try { applySettingsStatus(await api('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ gemini_api_key: '__CLEAR__' }) })); await refreshAll(); toast('Ключ сброшен'); }
      catch (err) { toast(err.message); }
    });

    // Engine & Media (Dynamic up to 50 photos in HappyWan!)
    qsa('#engineDeck .eng-card').forEach((c) => c.addEventListener('click', () => { selectEngine(c.dataset.eng); haptic('light'); }));
    $('videoPhotos').addEventListener('change', (e) => { addPhotoFiles('videoPhotos', e.target.files); e.target.value = ''; });
    wireDropZone($('videoPhotoDrop'), (f) => addPhotoFiles('videoPhotos', f));
    wireDropZone($('startFrameDrop'), (f) => addPhotoFiles('videoPhotos', f));
    $('endPhotoInput').addEventListener('change', (e) => { const f = e.target.files[0]; if (!f) return; state.endPhoto = { file: f, url: URL.createObjectURL(f), name: f.name }; renderEndPhoto(); e.target.value = ''; });
    wireDropZone($('endPhotoDrop'), (files) => { const f = files[0]; if (f) { state.endPhoto = { file: f, url: URL.createObjectURL(f), name: f.name }; renderEndPhoto(); } });
    $('srcVideoInput').addEventListener('change', (e) => { const f = e.target.files[0]; if (!f) return; state.sourceVideo = { file: f, url: URL.createObjectURL(f), name: f.name }; renderSourceVideo(); e.target.value = ''; });
    wireDropZone($('srcVideoDrop'), (files) => { const f = files[0]; if (f) { state.sourceVideo = { file: f, url: URL.createObjectURL(f), name: f.name }; renderSourceVideo(); } });
    $('videoAudios').addEventListener('change', (e) => { addVideoAudioFiles(e.target.files); e.target.value = ''; });
    wireDropZone($('videoAudioDrop'), (f) => addVideoAudioFiles(f));
    $('nanoPhotos').addEventListener('change', (e) => { addPhotoFiles('nanoPhotos', e.target.files, 6); e.target.value = ''; });
    wireDropZone($('nanoPhotoDrop'), (f) => addPhotoFiles('nanoPhotos', f, 6));

    window.addEventListener('paste', (e) => {
      const items = (e.clipboardData && e.clipboardData.items) || [];
      const imgs = [];
      for (const it of items) if (it.type && it.type.startsWith('image/')) { const f = it.getAsFile(); if (f) imgs.push(f); }
      if (!imgs.length) return;
      if (state.mode === 'image') { addPhotoFiles('nanoPhotos', imgs, 6); toast('Изображение вставлено в Nano Banana'); }
      else if (state.mode === 'video') {
        if (state.genMode === 't2v') { state.genMode = (curEngineCfg().modes || []).some((m) => m.id === 'i2v') ? 'i2v' : 'r2v'; renderGenModes(); applyGenModeUI(); }
        addPhotoFiles('videoPhotos', imgs); toast('Референс вставлен');
      }
    });

    // Prompts, @Mention Liquid Glass Autocomplete, Quiet Prompt Assist & Cinema Boost
    let _paTimer = null;
    const schedulePromptAssist = () => { clearTimeout(_paTimer); _paTimer = setTimeout(renderPromptAssist, 220); };
    $('videoPrompt').addEventListener('input', (e) => {
      $('videoPromptCount').textContent = e.target.value.length;
      updateMentionPopup();
      schedulePromptAssist();
    });
    qsa('#cinemaBoostPills .seg-pill').forEach((p) => p.addEventListener('click', () => {
      state.cinemaBoost = p.dataset.cboost || 'off';
      qsa('#cinemaBoostPills .seg-pill').forEach((x) => x.classList.toggle('active', x === p));
      updateCinemaBoostBadge();
      haptic('selection');
    }));
    if ($('qcAddBtn')) $('qcAddBtn').addEventListener('click', addQuickTimedCue);
    if ($('quickCueClearBtn')) $('quickCueClearBtn').addEventListener('click', () => { state.cameraCues = []; renderCameraCues(); });
    $('videoPrompt').addEventListener('click', updateMentionPopup);
    $('videoPrompt').addEventListener('blur', () => setTimeout(closeMentionPopup, 140));
    $('videoPrompt').addEventListener('keydown', (e) => {
      if (!state.mentionOpen) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        state.mentionIdx = (state.mentionIdx + 1) % state.mentionItems.length;
        updateMentionPopup();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        state.mentionIdx = (state.mentionIdx - 1 + state.mentionItems.length) % state.mentionItems.length;
        updateMentionPopup();
      } else if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        pickMentionIndex(state.mentionIdx);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        closeMentionPopup();
      }
    });

    // ShotDeck Cinema Lookbook Events (Video + Nano Banana Photo + Live Search!)
    qsa('#lookbookCatTabs .lb-cat-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        state.lookbookCat = tab.dataset.lbcat;
        state.lookbookQuery = '';
        if ($('lookbookSearch')) $('lookbookSearch').value = '';
        qsa('#lookbookCatTabs .lb-cat-tab').forEach((x) => x.classList.toggle('active', x === tab));
        renderLookbookGrid();
      });
    });
    if ($('lookbookSearch')) {
      $('lookbookSearch').addEventListener('input', (e) => {
        state.lookbookQuery = e.target.value || '';
        renderLookbookGrid();
      });
    }
    qsa('#shotdeckPresets [data-film-preset]').forEach((btn) => {
      btn.addEventListener('click', () => applyFilmLookPreset(btn.dataset.filmPreset));
    });
    if ($('openNanoSceneSheetBtn')) {
      $('openNanoSceneSheetBtn').addEventListener('click', () => {
        state.lookbookTarget = 'image';
        renderLookbookGrid();
        openSheet('sceneSheet');
      });
    }
    $('insertSceneLookBtn').addEventListener('click', () => {
      const sl = state.sceneLook;
      const items = ['comp', 'lens', 'light', 'stock'].map((c) => findLookItem(c, sl[c])).filter(Boolean);
      if (!items.length) { toast('Сначала выбери хотя бы 1 карточку Lookbook'); return; }
      const targetTa = (state.lookbookTarget === 'image' || state.mode === 'image') ? $('nanoPrompt') : $('videoPrompt');
      const curLow = (targetTa.value || '').toLowerCase();
      const fresh = items.map((x) => x.prompt).filter((p) => !curLow.includes(p.slice(0, 26).toLowerCase()));
      closeSheet('sceneSheet');
      if (!fresh.length) { toast('Выбранные теги Lookbook уже есть в сценарии'); return; }
      appendSnippetCleanly(targetTa, fresh.join(', ') + '.');
      haptic('success');
      toast(`Добавлено в конец промпта (${fresh.length})`);
    });
    $('clearSceneLookBtn').addEventListener('click', () => {
      state.sceneLook = { light: null, lens: null, stock: null, comp: null };
      qsa('#shotdeckPresets [data-film-preset]').forEach((b) => b.classList.remove('active'));
      renderLookbookGrid();
      updateSceneLookUI();
    });

    // Wide Script Editor Modal («Развернуть» on Prompt)
    const openExpandPrompt = () => {
      const modal = $('promptExpandModal');
      const expTa = $('expandPromptTextarea');
      const srcTa = $('videoPrompt');
      if (!modal || !expTa || !srcTa) return;
      expTa.value = srcTa.value;
      if ($('expandPromptCount')) $('expandPromptCount').textContent = `${expTa.value.length} / 20000`;
      if ($('expandPromptTags')) {
        $('expandPromptTags').innerHTML = state.videoPhotos.map((p, idx) => `<button type="button" class="asset-tag-pill" data-exptag="@Image${idx + 1}"><img src="${esc(p.url)}" alt=""><span>@Image${idx + 1} · ${esc(getPhotoRoleObj(p.role).label)}</span></button>`).join('');
        $('expandPromptTags').querySelectorAll('[data-exptag]').forEach((b) => b.addEventListener('click', () => {
          insertTokenAtPromptCursor(expTa, b.dataset.exptag);
          srcTa.value = expTa.value;
          $('videoPromptCount').textContent = srcTa.value.length;
          if ($('expandPromptCount')) $('expandPromptCount').textContent = `${expTa.value.length} / 20000`;
        }));
      }
      modal.classList.add('open');
      expTa.focus();
    };
    const closeExpandPrompt = () => {
      if ($('promptExpandModal')) $('promptExpandModal').classList.remove('open');
    };
    if ($('expandPromptBtn')) $('expandPromptBtn').addEventListener('click', openExpandPrompt);
    if ($('expandPromptCloseBtn')) $('expandPromptCloseBtn').addEventListener('click', closeExpandPrompt);
    if ($('expandPromptDoneBtn')) $('expandPromptDoneBtn').addEventListener('click', closeExpandPrompt);
    if ($('promptExpandModal')) $('promptExpandModal').addEventListener('click', (e) => { if (e.target === $('promptExpandModal')) closeExpandPrompt(); });
    if ($('expandPromptTextarea')) {
      $('expandPromptTextarea').addEventListener('input', (e) => {
        $('videoPrompt').value = e.target.value;
        $('videoPromptCount').textContent = e.target.value.length;
        if ($('expandPromptCount')) $('expandPromptCount').textContent = `${e.target.value.length} / 20000`;
      });
    }

    // Studio Welcome Hero Quick Actions
    if ($('swhLookbookBtn')) $('swhLookbookBtn').addEventListener('click', () => { state.lookbookTarget = 'video'; renderLookbookGrid(); openSheet('sceneSheet'); });
    if ($('swhCameraBtn')) $('swhCameraBtn').addEventListener('click', () => openSheet('cameraSheet'));
    if ($('swhMontageBtn')) $('swhMontageBtn').addEventListener('click', () => setMode('montage', true));

    // AI Auto-Montage Studio Events
    $('amFilesInput').addEventListener('change', (e) => { addAutoMontageFiles(e.target.files); e.target.value = ''; });
    wireDropZone($('amFilesDrop'), (files) => addAutoMontageFiles(files));
    $('amClearBtn').addEventListener('click', () => { state.amItems = []; renderAutoQueue(); toast('Очередь очищена'); });
    $('amMusicInput').addEventListener('change', (e) => {
      const f = e.target.files[0];
      if (!f) return;
      state.amMusic = f;
      $('amMusicLabel').textContent = f.name.slice(0, 34);
      $('amClearMusicBtn').style.display = '';
      e.target.value = '';
    });
    wireDropZone($('amMusicDrop'), (files) => {
      const f = files[0];
      if (!f) return;
      state.amMusic = f;
      $('amMusicLabel').textContent = f.name.slice(0, 34);
      $('amClearMusicBtn').style.display = '';
    });
    $('amClearMusicBtn').addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      state.amMusic = null;
      $('amMusicLabel').textContent = 'Музыка под ритм (опционально)';
      $('amClearMusicBtn').style.display = 'none';
    });
    qsa('#amPresetGrid .am-preset').forEach((b) => b.addEventListener('click', () => {
      state.amPreset = b.dataset.ampreset;
      qsa('#amPresetGrid .am-preset').forEach((x) => x.classList.toggle('active', x === b));
      haptic('light');
    }));
    $('amShuffleBtn').addEventListener('click', shuffleAutoPreset);
    $('amOptSubs').addEventListener('change', (e) => { $('amSubsBox').style.display = e.target.checked ? '' : 'none'; });
    qsa('#amRatioPills .seg-pill').forEach((p) => p.addEventListener('click', () => {
      state.amRatio = p.dataset.amratio;
      qsa('#amRatioPills .seg-pill').forEach((x) => x.classList.toggle('active', x === p));
    }));
    qsa('#amDurPills .seg-pill').forEach((p) => p.addEventListener('click', () => {
      state.amDur = parseInt(p.dataset.amdur, 10) || 0;
      qsa('#amDurPills .seg-pill').forEach((x) => x.classList.toggle('active', x === p));
    }));
    $('startAutoMontageBtn').addEventListener('click', runAutoMontage);
    if ($('amOpenInMontageBtn')) {
      $('amOpenInMontageBtn').addEventListener('click', async () => {
        const vids = state.amItems.filter((x) => !x.isImage);
        if (!vids.length) { toast('Сначала добавь хотя бы 1 видео-клип в очередь Автомонтажа'); return; }
        setMode('montage', true);
        setEdTab('cut');
        const first = vids[0];
        if (first.kind === 'job') {
          const j = state.tasks.find((t) => t.id === first.jobId);
          if (j) openInEditor(j);
        } else if (first.file) {
          loadEditorVideoSource({ url: URL.createObjectURL(first.file), label: first.title, jobId: null, file: first.file });
        }
        setTimeout(async () => {
          for (const it of vids.slice(1)) {
            if (it.kind === 'job') {
              const j = state.tasks.find((t) => t.id === it.jobId);
              if (j) await appendV1ClipFromJob(j);
            } else if (it.file) {
              await appendV1ClipFromFile(it.file);
            }
          }
          if (state.amMusic) await addEditorAudioFiles([state.amMusic]);
          toast(`В Монтаж (V1) перенесено клипов: ${vids.length}`);
        }, 450);
      });
    }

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

    // Global Smart Download & Direct Telegram Send delegation
    document.addEventListener('click', (e) => {
      const dl = e.target.closest('[data-dl-url]');
      if (dl) {
        e.preventDefault();
        e.stopPropagation();
        triggerSmartDownload(dl.dataset.dlUrl, dl.dataset.dlName, dl);
        return;
      }
      const tgs = e.target.closest('[data-tg-send]');
      if (tgs) {
        e.preventDefault();
        e.stopPropagation();
        sendMediaToTelegram(tgs.dataset.tgKind, tgs.dataset.tgId, tgs);
        return;
      }
      const clsBtn = e.target.closest('[data-close-sheet]');
      if (clsBtn) {
        closeSheet(clsBtn.dataset.closeSheet);
        return;
      }
    });

    // Floating Drawer Triggers & Backdrop Close
    if ($('openCameraSheetBtn')) $('openCameraSheetBtn').addEventListener('click', () => openSheet('cameraSheet'));
    if ($('openSceneSheetBtn')) $('openSceneSheetBtn').addEventListener('click', () => { state.lookbookTarget = 'video'; renderLookbookGrid(); openSheet('sceneSheet'); });
    if ($('openDirectorSheetBtn')) $('openDirectorSheetBtn').addEventListener('click', () => openSheet('directorSheet'));
    qsa('.sheet-backdrop').forEach((bd) => {
      bd.addEventListener('click', (e) => { if (e.target === bd) bd.classList.remove('open'); });
    });

    // Camera Lens, Pace, Recipes, Monochrome ARRI Cards
    qsa('#camLensPills .seg-pill').forEach((p) => p.addEventListener('click', () => {
      state.cameraLens = p.dataset.lens;
      qsa('#camLensPills .seg-pill').forEach((x) => x.classList.toggle('active', x === p));
      $('camAiPreview').textContent = compileAiCameraPreview();
      updateCameraTriggerSummary();
    }));
    qsa('#camPacePills .seg-pill').forEach((p) => p.addEventListener('click', () => {
      state.cameraPace = p.dataset.pace;
      qsa('#camPacePills .seg-pill').forEach((x) => x.classList.toggle('active', x === p));
      $('camAiPreview').textContent = compileAiCameraPreview();
      updateCameraTriggerSummary();
    }));
    qsa('#camRecipes [data-recipe]').forEach((b) => b.addEventListener('click', () => applyCameraRecipe(b.dataset.recipe)));
    qsa('#cameraGrid .cam-card').forEach((c) => {
      c.addEventListener('click', (e) => {
        if (e.target.closest('.cam-ins-btn')) return;
        addCameraCue(c.dataset.cam);
      });
      c.addEventListener('keydown', (e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('.cam-ins-btn')) {
          e.preventDefault();
          addCameraCue(c.dataset.cam);
        }
      });
    });
    qsa('#cameraGrid .cam-ins-btn').forEach((btn) => btn.addEventListener('click', (e) => {
      e.stopPropagation();
      insertCameraTagIntoPrompt(btn.dataset.inscam);
    }));
    $('insertCuesToPromptBtn').addEventListener('click', () => { insertAllCameraCuesIntoPrompt(); closeSheet('cameraSheet'); });
    $('clearCamCuesBtn').addEventListener('click', () => { state.cameraCues = []; renderCameraCues(); });
    $('toggleCamPromptBtn').addEventListener('click', () => $('camAiPreview').classList.toggle('show'));
    if ($('toggleCamGridBtn')) {
      $('toggleCamGridBtn').addEventListener('click', (e) => {
        const collapsed = $('cameraGrid').classList.toggle('collapsed');
        e.currentTarget.textContent = collapsed ? 'Показать схемы' : 'Скрыть схемы';
      });
    }

    // Video & Nano Render Controls
    $('duration').addEventListener('input', (e) => { const v = parseInt(e.target.value, 10) || 5; $('durVal').textContent = v; clampCameraCues(v); updateVideoPrice(); });
    qsa('#resPills .seg-pill').forEach((p) => p.addEventListener('click', () => {
      if (p.classList.contains('is-unavail')) return;
      state.videoRes = p.dataset.res;
      qsa('#resPills .seg-pill').forEach((x) => x.classList.toggle('active', x === p));
      updateVideoPrice();
    }));
    qsa('#videoRatioPills .ratio-btn').forEach((b) => b.addEventListener('click', () => { state.videoRatio = b.dataset.vratio; qsa('#videoRatioPills .ratio-btn').forEach((x) => x.classList.toggle('active', x === b)); }));
    $('startVideoBtn').addEventListener('click', submitVideo);
    qsa('#nanoTierPills .seg-pill').forEach((p) => p.addEventListener('click', () => {
      state.nanoTier = p.dataset.tier;
      qsa('#nanoTierPills .seg-pill').forEach((x) => x.classList.toggle('active', x === p));
      if ($('nanoProvider')) $('nanoProvider').value = state.nanoTier === 'seedream' ? 'prorouter' : 'auto';
      updateNanoPrice();
    }));
    qsa('#nanoResPills .seg-pill').forEach((p) => p.addEventListener('click', () => { state.nanoRes = p.dataset.nres; qsa('#nanoResPills .seg-pill').forEach((x) => x.classList.toggle('active', x === p)); updateNanoPrice(); }));
    $('startImageBtn').addEventListener('click', submitImage);

    // NLE Tabs, V1/V2 Uploads, Multi-Lane Audio, Undo/Redo, Beat Snap
    qsa('#edToolTabs .ed-tab-btn').forEach((b) => b.addEventListener('click', () => setEdTab(b.dataset.edtab)));
    $('edVideoInput').addEventListener('change', (e) => { if (e.target.files[0]) loadEditorVideoSource({ url: URL.createObjectURL(e.target.files[0]), label: e.target.files[0].name, jobId: null, file: e.target.files[0] }); e.target.value = ''; });
    wireDropZone($('edVideoDrop'), (files) => { if (files[0]) loadEditorVideoSource({ url: URL.createObjectURL(files[0]), label: files[0].name, jobId: null, file: files[0] }); });
    if ($('edV1AddInput')) {
      $('edV1AddInput').addEventListener('change', async (e) => {
        for (const f of Array.from(e.target.files || [])) await appendV1ClipFromFile(f);
        e.target.value = '';
      });
    }
    $('edOverlayInput').addEventListener('change', (e) => { if (e.target.files[0]) addOverlayVideoFile(e.target.files[0]); e.target.value = ''; });
    $('addAudioLaneSideBtn').addEventListener('click', addAudioLane);

    const edVid = $('edPreviewVideo');
    edVid.addEventListener('loadedmetadata', () => {
      // Only initialize primary V1 segment when edSegments is empty (prevents clobbering multi-clip V1 on source switch!)
      if (state.edSegments.length) return;
      const d = Math.max(0.5, edVid.duration || 5);
      state.edDuration = Math.round(d * 20) / 20;
      const seg = {
        id: uidStr('seg'), start: 0, end: state.edDuration, origDur: state.edDuration,
        sourceType: 'primary', jobId: state.edJobId || '', url: state.edVideoUrl,
        title: state.edSourceLabel || 'Видео', transition: 'cut', thumbs: [], peaks: [],
      };
      state.edSegments = [seg];
      state.edSelectedSegId = seg.id;
      state.edPlayheadTl = 0;
      syncEditorCanvasAspect();
      pushEdHistory();
      renderNleTimeline();
      extractVideoFilmstrip(state.edVideoUrl, state.edDuration);
    });

    edVid.addEventListener('ended', () => { if (state.edPlaying) stopEditorPlayback(); });

    const scrubFromClientX = (clientX) => {
      const rect = $('nleLanes').getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / (rect.width || 1)));
      seekTimeline(ratio * getTotalTimelineDur());
    };
    const startScrubGesture = (e, captureEl) => {
      e.preventDefault();
      if (state.edPlaying) stopEditorPlayback();
      try { captureEl.setPointerCapture(e.pointerId); } catch (_) {}
      $('nlePlayhead').classList.add('scrubbing');
      haptic('light');
      scrubFromClientX(e.clientX);
      const onMove = (ev) => scrubFromClientX(ev.clientX);
      const onUp = () => {
        $('nlePlayhead').classList.remove('scrubbing');
        captureEl.removeEventListener('pointermove', onMove);
        captureEl.removeEventListener('pointerup', onUp);
        captureEl.removeEventListener('pointercancel', onUp);
      };
      captureEl.addEventListener('pointermove', onMove);
      captureEl.addEventListener('pointerup', onUp);
      captureEl.addEventListener('pointercancel', onUp);
    };

    // Scrub playhead smoothly FROM ANYWHERE on the timeline + CapCut Yellow Hover Skim Line!
    $('nleLanes').addEventListener('pointerdown', (e) => {
      if (e.target.closest('.clip-handle, .nle-aclip, .nle-ovclip, .nle-tclip, .nle-fxclip, .nle-aclip-rm, .ac-fade-dot, button')) return;
      startScrubGesture(e, $('nleLanes'));
    });
    $('nleLanes').addEventListener('pointermove', (e) => {
      const hl = $('nleHoverLine');
      if (!hl || e.pointerType === 'touch') return;
      const rect = $('nleLanes').getBoundingClientRect();
      const pct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / (rect.width || 1)) * 100));
      hl.style.left = `${pct.toFixed(2)}%`;
      hl.classList.add('show');
    });
    $('nleLanes').addEventListener('pointerleave', () => {
      const hl = $('nleHoverLine');
      if (hl) hl.classList.remove('show');
    });
    $('nlePlayhead').querySelector('.nle-ph-head').addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      startScrubGesture(e, e.currentTarget);
    });

    // Ctrl+Wheel smooth horizontal timeline zoom (1x..6x)
    $('nleScroll').addEventListener('wheel', (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const next = Math.max(1, Math.min(6, Math.round((state.edZoom + (e.deltaY < 0 ? 0.5 : -0.5)) * 4) / 4));
      if (next !== state.edZoom) {
        state.edZoom = next;
        $('edZoom').value = String(next);
        renderNleTimeline();
      }
    }, { passive: false });

    // Draggable Vertical Monitor / Timeline Resizer
    const vSplit = $('edVertSplitter');
    if (vSplit) {
      vSplit.addEventListener('pointerdown', (e) => {
        if (window.innerWidth <= 960) return;
        e.preventDefault();
        vSplit.classList.add('resizing');
        vSplit.setPointerCapture(e.pointerId);
        const startY = e.clientY;
        const startH = $('edScreenWrap').getBoundingClientRect().height || 340;
        const onMove = (ev) => {
          const h = Math.max(180, Math.min(540, Math.round(startH + (ev.clientY - startY))));
          document.documentElement.style.setProperty('--ed-monitor-h', `${h}px`);
        };
        const onUp = () => {
          vSplit.classList.remove('resizing');
          vSplit.removeEventListener('pointermove', onMove);
          vSplit.removeEventListener('pointerup', onUp);
          vSplit.removeEventListener('pointercancel', onUp);
        };
        vSplit.addEventListener('pointermove', onMove);
        vSplit.addEventListener('pointerup', onUp);
        vSplit.addEventListener('pointercancel', onUp);
      });
    }

    if ($('edWideTimelineBtn')) $('edWideTimelineBtn').addEventListener('click', toggleInspectorCollapse);

    $('edPlayBtn').addEventListener('click', toggleEditorPlayback);
    $('edUndoBtn').addEventListener('click', undoEd);
    $('edRedoBtn').addEventListener('click', redoEd);
    $('edSplitBtn').addEventListener('click', splitAtPlayhead);
    $('edDelSegBtn').addEventListener('click', deleteSelectedSegment);
    if ($('edBeatPrevBtn')) $('edBeatPrevBtn').addEventListener('click', () => jumpToBeat(-1));
    if ($('edBeatNextBtn')) $('edBeatNextBtn').addEventListener('click', () => jumpToBeat(1));
    $('edSnapBeatBtn').addEventListener('click', () => {
      state.edSnapBeats = !state.edSnapBeats;
      $('edSnapBeatBtn').classList.toggle('accent', state.edSnapBeats);
      toast(state.edSnapBeats ? 'Магнитное прилипание к битам включено' : 'Прилипание выключено');
    });
    $('edResetCutsBtn').addEventListener('click', () => {
      if (!state.edDuration) return;
      const seg = { id: uidStr('seg'), start: 0, end: state.edDuration };
      state.edSegments = [seg]; state.edSelectedSegId = seg.id;
      pushEdHistory(); seekTimeline(0); renderNleTimeline(); toast('Нарезка V1 сброшена');
    });
    $('edZoom').addEventListener('input', (e) => { state.edZoom = parseFloat(e.target.value) || 1; renderNleTimeline(); });
    $('edRatio').addEventListener('change', () => {
      syncEditorCanvasAspect();
      const b = $('edRatioBadge');
      if (b) b.textContent = $('edRatio').value === 'keep' ? 'Оригинал' : $('edRatio').value;
    });
    qsa('#edSpeedPills .seg-pill').forEach((p) => p.addEventListener('click', () => {
      state.edSpeed = parseFloat(p.dataset.spd) || 1;
      qsa('#edSpeedPills .seg-pill').forEach((x) => x.classList.toggle('active', x === p));
      edVid.playbackRate = state.edSpeed;
      pushEdHistory(); renderNleTimeline();
    }));

    $('sfxUploadInput').addEventListener('change', (e) => { if (e.target.files[0]) uploadCustomSfx(e.target.files[0]); e.target.value = ''; });
    $('edAudioInput').addEventListener('change', (e) => { if (e.target.files.length) addEditorAudioFiles(e.target.files); e.target.value = ''; });
    wireDropZone($('edAudioDrop'), (files) => addEditorAudioFiles(files));
    $('edVidVol').addEventListener('input', (e) => { state.edVidVol = parseFloat(e.target.value); $('edVidVolVal').textContent = `${Math.round(state.edVidVol * 100)}%`; edVid.volume = Math.min(1, state.edVidVol); edVid.muted = state.edVidVol <= 0.01; });

    // Quick-Add Layer Bar, FX Hits, Kinetic Titles, Brand Watermark & .cube 3D LUTs
    $('quickAddTitleBtn').addEventListener('click', () => { setEdTab('titles'); if ($('titText')) $('titText').focus(); });
    $('quickAddFxBtn').addEventListener('click', () => { addFxClip('shake'); });
    $('quickAddV2Btn').addEventListener('click', () => {
      setEdTab('cut');
      const f = $('v2Fold');
      if (f) f.open = true;
      toast('Выбери видео в блоке V2 или нажми «+ С ПК»');
    });
    $('quickAddAudioBtn').addEventListener('click', () => {
      if (state.edTab === 'audio' && state.edAudioClips.length) addAudioLane();
      else setEdTab('audio');
    });

    qsa('#fxHitBar [data-fx]').forEach((b) => {
      const kind = b.dataset.fx;
      b.addEventListener('click', () => addFxClip(kind));
      // Live CSS preview directly on Montage video on hover!
      b.addEventListener('mouseenter', () => {
        if (!state.edVideoUrl || state.edPlaying) return;
        const box = $('edCanvasBox');
        const flash = $('edFxFlash');
        if (!box || !flash) return;
        box.classList.toggle('fx-shake', kind === 'shake');
        box.classList.toggle('fx-zoom', kind === 'zoom');
        box.classList.toggle('fx-glitch', kind === 'glitch');
        flash.className = 'ed-fx-flash' + (kind === 'flash' ? ' flash' : (kind === 'burn' ? ' burn' : ''));
      });
      b.addEventListener('mouseleave', () => {
        if (state.edPlaying) return;
        syncFxPreview(state.edPlayheadTl, false);
      });
    });
    qsa('#titStylePills .chip').forEach((c) => c.addEventListener('click', () => {
      state.titStyle = c.dataset.tstyle;
      qsa('#titStylePills .chip').forEach((x) => x.classList.toggle('active', x === c));
    }));
    $('titSize').addEventListener('input', (e) => { $('titSizeVal').textContent = `${parseFloat(e.target.value).toFixed(1)}%`; });
    $('addTitleBtn').addEventListener('click', () => addTitleClip());
    $('addRecTcBtn').addEventListener('click', () => addTitleClip({ style: 'rec_tc', pos: 'corner_tl', size: 3.2 }));

    $('edWatermarkInput').addEventListener('change', (e) => { if (e.target.files[0]) setWatermarkFile(e.target.files[0]); e.target.value = ''; });
    wireDropZone($('edWatermarkDrop'), (files) => { if (files[0]) setWatermarkFile(files[0]); });
    $('clearWmBtn').addEventListener('click', clearWatermark);
    qsa('#wmCornerPills .seg-pill').forEach((p) => p.addEventListener('click', () => {
      state.edWatermarkCfg.corner = p.dataset.wmc;
      qsa('#wmCornerPills .seg-pill').forEach((x) => x.classList.toggle('active', x === p));
      syncWatermarkPreview();
    }));
    $('wmScale').addEventListener('input', (e) => {
      const pct = parseInt(e.target.value, 10) || 14;
      state.edWatermarkCfg.scale = pct / 100;
      $('wmScaleVal').textContent = `${pct}%`;
      syncWatermarkPreview();
    });
    $('wmOpacity').addEventListener('input', (e) => {
      const pct = parseInt(e.target.value, 10) || 80;
      state.edWatermarkCfg.opacity = pct / 100;
      $('wmOpacityVal').textContent = `${pct}%`;
      syncWatermarkPreview();
    });

    $('cubeLutInput').addEventListener('change', (e) => { if (e.target.files[0]) uploadCubeLut(e.target.files[0]); e.target.value = ''; });

    // Color Grading
    const abBtn = $('edCompareOrigBtn');
    abBtn.addEventListener('click', () => {
      state.edCompareOrig = !state.edCompareOrig;
      abBtn.classList.toggle('active', state.edCompareOrig);
      abBtn.textContent = state.edCompareOrig ? 'Показан оригинал' : 'До / После';
      applyEditorColorFilter();
    });
    qsa('#edLutGrid .lut-btn').forEach((b) => b.addEventListener('click', () => {
      state.edLut = b.dataset.lut;
      qsa('#edLutGrid .lut-btn, #userLutGrid .lut-btn').forEach((x) => x.classList.toggle('active', x.dataset.lut === state.edLut));
      applyEditorColorFilter();
    }));
    const bindColorSlider = (id, prop, valId, fmt) => {
      const el = $(id);
      const update = () => { state[prop] = parseFloat(el.value) || 0; $(valId).textContent = fmt(state[prop]); applyEditorColorFilter(); };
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
    if ($('edMobExportBtn')) $('edMobExportBtn').addEventListener('click', exportEditedVideo);

    // Filters, Lightbox, Login
    qsa('#filterTabs .ftab').forEach((tab) => tab.addEventListener('click', () => { state.filter = tab.dataset.filter; qsa('#filterTabs .ftab').forEach((t) => t.classList.toggle('active', t === tab)); renderGallery(); }));
    $('searchInput').addEventListener('input', (e) => { state.search = e.target.value; renderGallery(); });
    $('lbClose').addEventListener('click', closeLightbox);
    $('lbPrev').addEventListener('click', () => navigateLightbox(-1));
    $('lbNext').addEventListener('click', () => navigateLightbox(1));
    $('lightbox').addEventListener('click', (e) => { if (e.target === $('lightbox')) closeLightbox(); });
    $('loginSubmitBtn').addEventListener('click', submitLoginCode);
    $('loginCodeInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') submitLoginCode(); });

    // Pro Shortcuts (Ctrl+Z, Ctrl+Shift+Z, Ctrl+Enter, Space, B, Delete, Esc)
    window.addEventListener('keydown', (e) => {
      const tag = (document.activeElement && document.activeElement.tagName) || '';
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if (e.key === 'Escape') {
        if ($('promptExpandModal') && $('promptExpandModal').classList.contains('open')) { $('promptExpandModal').classList.remove('open'); return; }
        if (qsa('.sheet-backdrop.open').length) { closeAllSheets(); return; }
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
        else if (state.mode === 'montage') exportEditedVideo();
        else if (state.mode === 'auto') runAutoMontage();
        return;
      }
      if (!typing && state.mode === 'montage') {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
          e.preventDefault();
          if (e.shiftKey) redoEd(); else undoEd();
          return;
        }
        const k = e.key.toLowerCase();
        if (e.code === 'Space') { e.preventDefault(); toggleEditorPlayback(); }
        else if (k === 'b') splitAtPlayhead();
        else if (e.key === 'Delete' || e.key === 'Backspace') deleteSelectedSegment();
      }
    });
  }

  async function bootstrap() {
    selectEngine('happywan');
    initCameraVideoObserver();
    renderCameraCues();
    renderAutoQueue();
    renderLookbookGrid();
    updateSceneLookUI();
    renderShotRecipeBar();
    updateNanoPrice();
    updateLutThumbnails();
    setEdTab('cut');
    startCameraRadarLoop();

    const params = new URLSearchParams(window.location.search);
    if (params.get('auth_error')) {
      toast('Ссылка устарела — запроси новую командой /web', 4000);
      window.history.replaceState({}, '', '/');
    }
    await refreshAll();
    if (state.authed) {
      loadSavedPrompts();
      loadSfxLibrary();
      loadUserLuts();
    }
  }

  initSplitter();
  wireTactileControls();
  wireEvents();
  bootstrap();
})();
