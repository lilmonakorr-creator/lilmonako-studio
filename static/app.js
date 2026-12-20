(() => {
  const tg = window.Telegram?.WebApp;
  const $ = id => document.getElementById(id);

  try {
    tg?.ready?.();
    tg?.expand?.();
    tg?.setHeaderColor?.('#040509');
    tg?.setBackgroundColor?.('#040509');
  } catch (_) {}

  const initData = tg?.initData || '';
  const api = (path, opts = {}) => {
    const headers = { ...(opts.headers || {}) };
    if (initData) headers['X-Telegram-Init-Data'] = initData;
    return fetch(path, { credentials: 'same-origin', ...opts, headers });
  };

  const DEFAULT_ENGINES = {
    happywan: { name: 'HappyWan', min_duration: 2, max_duration: 45, default_duration: 5, prices: { '480P': 0.068, '720P': 0.14, '1080P': 0.28 }, supports_audio_ref: true, supports_end_frame: false, enabled: false },
    kling:    { name: 'Kling 3.0 Pro', min_duration: 3, max_duration: 15, default_duration: 5, prices: { '480P': 0.12, '720P': 0.14, '1080P': 0.16 }, supports_audio_ref: false, supports_end_frame: true, enabled: false },
    seedance: { name: 'Seedance 2.0', min_duration: 4, max_duration: 12, default_duration: 5, prices: { '480P': 0.06, '720P': 0.10, '1080P': 0.18 }, supports_audio_ref: false, supports_end_frame: true, enabled: false },
  };

  const ENGINE_LABELS = {
    happywan: '🎬 HappyWan',
    kling: '⚡ Kling 3.0',
    seedance: '🌊 Seedance 2',
    stitch: '✂️ Клип',
  };

  const state = {
    me: null,
    mode: 'video',
    engine: 'happywan',
    mobileView: 'create',
    filter: 'all',
    search: '',

    // Video composer
    videoPhotos: [],
    endFrame: null,           // { kind: 'file', file, url } | { kind: 'linked', id, url }
    videoAudios: [],          // Array<{ file, url, durationSec, peaks, audioEl, playing }>
    videoRes: '720P',
    videoRatio: 'adaptive',
    videoCamera: '',
    videoStyle: 'cinematic',
    videoUndoPrompt: null,
    inlineVideoJobId: null,
    inlineVideoUploading: false,

    // Nano Banana composer
    nanoPhotos: [],
    nanoTier: 'standard',
    nanoRes: '1K',
    nanoStyle: 'cinematic',
    nanoUndoPrompt: null,
    inlineImageJobId: null,
    inlineImageUploading: false,

    // Vault, Cinema Stage & Stitcher
    videos: [],
    images: [],
    activeTracked: new Map(),
    stageKey: null,           // 'video:<id>' | 'image:<id>'
    stageVersionUrl: null,
    stageCompareUpId: null,

    stitchMode: false,
    stitchIds: [],
    stitchMusic: null,

    // Lightbox
    lbList: [],
    lbIndex: -1,
    lbVersionUrl: null,
    lbDownloadUrl: null,
    lbCompareUpId: null,
  };

  // ---------------- Helpers ----------------
  function toast(msg, ms = 3200) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove('show'), ms);
  }

  function haptic(kind = 'light') {
    try {
      if (kind === 'success' || kind === 'error' || kind === 'warning') {
        tg?.HapticFeedback?.notificationOccurred?.(kind);
      } else {
        tg?.HapticFeedback?.impactOccurred?.(kind);
      }
    } catch (_) {}
  }

  function escapeHtml(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function fmtDate(ts) {
    return new Date(ts * 1000).toLocaleString('ru-RU', {
      day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'
    });
  }

  function fmtClock(sec) {
    const m = Math.floor(sec / 60);
    const s = Math.max(0, Math.floor(sec % 60));
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function getEngCfg(eng = state.engine) {
    return state.me?.engines?.[eng] || DEFAULT_ENGINES[eng] || DEFAULT_ENGINES.happywan;
  }

  function copyText(text) {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(() => toast('Промпт скопирован')).catch(() => fallbackCopy(text));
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
    try { document.execCommand('copy'); toast('Промпт скопирован'); } catch (_) {}
    ta.remove();
  }

  // ---------------- Mode, Engine & Mobile Navigation ----------------
  function setMode(mode) {
    state.mode = mode;
    document.body.dataset.mode = mode;
    document.querySelectorAll('[data-set-mode]').forEach(b => {
      const on = b.dataset.setMode === mode;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $('paneVideo').classList.toggle('active', mode === 'video');
    $('paneImage').classList.toggle('active', mode === 'image');
    syncMobileDock();
  }

  function setEngine(eng) {
    if (!DEFAULT_ENGINES[eng]) eng = 'happywan';
    state.engine = eng;
    document.body.dataset.engine = eng;

    $('engineDeck').querySelectorAll('.eng-card').forEach(c => {
      c.classList.toggle('active', c.dataset.eng === eng);
    });

    const cfg = getEngCfg(eng);
    const durEl = $('duration');
    durEl.min = cfg.min_duration;
    durEl.max = cfg.max_duration;
    const clamped = Math.max(cfg.min_duration, Math.min(cfg.max_duration, Number(durEl.value) || cfg.default_duration));
    durEl.value = clamped;
    $('durVal').textContent = clamped;

    // Ticks
    const mid1 = Math.round(cfg.min_duration + (cfg.max_duration - cfg.min_duration) * 0.33);
    const mid2 = Math.round(cfg.min_duration + (cfg.max_duration - cfg.min_duration) * 0.66);
    $('durTicks').innerHTML = `<span>${cfg.min_duration}с</span><span>${mid1}с</span><span>${mid2}с</span><span>${cfg.max_duration}с</span>`;

    // Start/End Frame vs HappyWan Audio Reference
    const hasEnd = !!cfg.supports_end_frame;
    const hasAudioRef = !!cfg.supports_audio_ref;
    $('endFrameWrap').classList.toggle('show', hasEnd);
    $('audioRefWrap').style.display = hasAudioRef ? 'block' : 'none';
    $('photoLabelText').textContent = hasEnd ? 'Кадр А (Старт) → Кадр Б (Финал)' : 'Референс-фото и музыка';
    $('photoDropTitle').textContent = hasEnd ? 'Стартовый кадр — Start Frame (опц.)' : 'Добавить фото-кадры';
    $('photoDropSub').textContent = hasEnd
      ? 'Оставь пустым для Text-to-Video или загрузи начальный кадр'
      : 'Перетащи с ПК, Ctrl+V или выбери · JPG, PNG, WEBP';

    $('videoPriceLabel').textContent = `Примерная стоимость (${cfg.name})`;
    $('startVideoText').textContent = `Создать видео (${cfg.name})`;
    recalcVideoPrice();
  }

  function setMobileView(view) {
    state.mobileView = view;
    document.body.dataset.mobileView = view;
    syncMobileDock();
  }

  function syncMobileDock() {
    $('dockVideo').classList.toggle('active', state.mobileView === 'create' && state.mode === 'video');
    $('dockImage').classList.toggle('active', state.mobileView === 'create' && state.mode === 'image');
    $('dockGallery').classList.toggle('active', state.mobileView === 'gallery');
  }

  document.querySelectorAll('[data-set-mode]').forEach(btn => {
    btn.addEventListener('click', () => { haptic('light'); setMode(btn.dataset.setMode); });
  });

  $('engineDeck').addEventListener('click', e => {
    const card = e.target.closest('[data-eng]');
    if (!card) return;
    haptic('light');
    setEngine(card.dataset.eng);
  });

  document.querySelectorAll('[data-dock]').forEach(btn => {
    btn.addEventListener('click', () => {
      haptic('light');
      const target = btn.dataset.dock;
      if (target === 'gallery') {
        setMobileView('gallery');
      } else {
        setMode(target);
        setMobileView('create');
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  // ---------------- Pricing & Controls ----------------
  function recalcVideoPrice() {
    const cfg = getEngCfg();
    const sec = Number($('duration').value) || 5;
    const rate = cfg.prices?.[state.videoRes] ?? 0.14;
    $('videoPriceLine').textContent = '$' + (rate * sec).toFixed(2);
  }

  function recalcNanoPrice() {
    const base = state.me?.nano_prices?.[state.nanoTier] ?? (state.nanoTier === 'pro' ? 0.14 : 0.04);
    const price = (state.nanoTier === 'pro' && state.nanoRes === '4K') ? 0.24 : base;
    $('nanoPriceLine').textContent = '~$' + price.toFixed(2);
  }

  $('duration').addEventListener('input', () => {
    $('durVal').textContent = $('duration').value;
    recalcVideoPrice();
  });

  $('videoPrompt').addEventListener('input', () => {
    $('videoPromptCount').textContent = `${$('videoPrompt').value.length} / ${state.me?.max_prompt || 20000}`;
  });

  $('nanoPrompt').addEventListener('input', () => {
    $('nanoPromptCount').textContent = String($('nanoPrompt').value.length);
  });

  $('resPills').addEventListener('click', e => {
    const btn = e.target.closest('[data-res]');
    if (!btn) return;
    haptic('light');
    state.videoRes = btn.dataset.res;
    $('resPills').querySelectorAll('.seg-pill').forEach(p => p.classList.toggle('active', p === btn));
    recalcVideoPrice();
  });

  $('videoRatioPills').addEventListener('click', e => {
    const btn = e.target.closest('[data-vratio]');
    if (!btn) return;
    haptic('light');
    state.videoRatio = btn.dataset.vratio;
    $('videoRatioPills').querySelectorAll('.ratio-btn').forEach(p => p.classList.toggle('active', p === btn));
  });

  $('cameraDeck').addEventListener('click', e => {
    const btn = e.target.closest('[data-cam]');
    if (!btn) return;
    haptic('light');
    state.videoCamera = btn.dataset.cam;
    $('cameraDeck').querySelectorAll('.cam-btn').forEach(p => p.classList.toggle('active', p === btn));
  });

  $('nanoTierPills').addEventListener('click', e => {
    const btn = e.target.closest('[data-tier]');
    if (!btn) return;
    haptic('light');
    state.nanoTier = btn.dataset.tier;
    $('nanoTierPills').querySelectorAll('.seg-pill').forEach(p => p.classList.toggle('active', p === btn));
    recalcNanoPrice();
  });

  $('nanoResPills').addEventListener('click', e => {
    const btn = e.target.closest('[data-nres]');
    if (!btn) return;
    haptic('light');
    state.nanoRes = btn.dataset.nres;
    $('nanoResPills').querySelectorAll('.seg-pill').forEach(p => p.classList.toggle('active', p === btn));
    recalcNanoPrice();
  });

  document.querySelectorAll('[data-style-group]').forEach(group => {
    group.addEventListener('click', e => {
      const chip = e.target.closest('[data-style]');
      if (!chip) return;
      haptic('light');
      group.querySelectorAll('.chip').forEach(c => c.classList.toggle('active', c === chip));
      if (group.dataset.styleGroup === 'video') state.videoStyle = chip.dataset.style;
      else state.nanoStyle = chip.dataset.style;
    });
  });

  // ---------------- Files, End Frame & Live Audio Waveform ----------------
  const AUDIO_RE = /\.(mp3|wav|m4a|aac|ogg|oga|opus|flac|wma|aiff|aif|webm|mp4|mov|amr)$/i;
  const IMAGE_RE = /\.(jpg|jpeg|png|webp|gif|bmp)$/i;

  function isAudioFile(file) {
    return (file.type && (file.type.startsWith('audio/') || file.type === 'video/mp4' || file.type === 'video/webm'))
      || AUDIO_RE.test(file.name || '');
  }

  function addPhotos(targetList, files, maxCount) {
    let added = 0;
    for (const file of files) {
      if (!file.type.startsWith('image/') && !IMAGE_RE.test(file.name || '')) continue;
      if (targetList.length >= maxCount) { toast(`Максимум ${maxCount} фото`); break; }
      const safeFile = file.name ? file : new File([file], `paste_${Date.now()}.png`, { type: file.type || 'image/png' });
      targetList.push({ kind: 'file', file: safeFile, url: URL.createObjectURL(safeFile) });
      added++;
    }
    return added;
  }

  function setEndFrameFile(file) {
    if (!file) return;
    if (!file.type.startsWith('image/') && !IMAGE_RE.test(file.name || '')) return;
    if (state.endFrame?.kind === 'file') URL.revokeObjectURL(state.endFrame.url);
    state.endFrame = { kind: 'file', file, url: URL.createObjectURL(file) };
    renderEndFrame();
    toast('Кадр Б (End Frame) добавлен');
  }

  function renderEndFrame() {
    const box = $('endFramePreview');
    if (!state.endFrame) { box.innerHTML = ''; return; }
    box.innerHTML = `
      <img src="${state.endFrame.url}" alt="">
      <div style="flex:1;min-width:0">
        <strong style="font-size:12px;display:block">Кадр Б (Финал)</strong>
        <small style="color:var(--hint);font-size:11px">${escapeHtml(state.endFrame.file?.name || 'Связанный кадр')}</small>
      </div>
      <button type="button" class="btn-xs danger" id="rmEndFrameBtn">×</button>
    `;
    $('rmEndFrameBtn')?.addEventListener('click', () => {
      if (state.endFrame?.kind === 'file') URL.revokeObjectURL(state.endFrame.url);
      state.endFrame = null;
      renderEndFrame();
    });
  }

  async function computePeaks(file, barCount = 68) {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      const buf = await file.arrayBuffer();
      const ctx = new AudioCtx();
      const decoded = await ctx.decodeAudioData(buf.slice(0));
      const ch = decoded.getChannelData(0);
      const step = Math.max(1, Math.floor(ch.length / barCount));
      const peaks = [];
      let maxVal = 0.01;
      for (let i = 0; i < barCount; i++) {
        let sum = 0;
        const start = i * step;
        const end = Math.min(ch.length, start + step);
        for (let j = start; j < end; j += Math.max(1, Math.floor((end - start) / 60))) {
          sum = Math.max(sum, Math.abs(ch[j]));
        }
        peaks.push(sum);
        if (sum > maxVal) maxVal = sum;
      }
      ctx.close().catch(() => {});
      return { peaks: peaks.map(v => Math.max(0.12, v / maxVal)), duration: Math.round(decoded.duration) };
    } catch (_) {
      return null;
    }
  }

  function drawWaveform(canvas, peaks, progress = 0) {
    if (!canvas || !peaks?.length) return;
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth || 300;
    const h = canvas.clientHeight || 36;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    const style = getComputedStyle(document.body);
    const accent = style.getPropertyValue('--accent').trim() || '#8b5cf6';
    const accent2 = style.getPropertyValue('--accent-2').trim() || '#38bdf8';
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, accent);
    grad.addColorStop(1, accent2);

    const gap = 2;
    const bw = Math.max(2, (w - gap * (peaks.length - 1)) / peaks.length);
    const splitIdx = Math.floor(peaks.length * progress);

    peaks.forEach((p, i) => {
      const bh = Math.max(4, p * (h - 8));
      const x = i * (bw + gap);
      const y = (h - bh) / 2;
      ctx.fillStyle = i <= splitIdx ? grad : 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.roundRect?.(x, y, bw, bh, 2) || ctx.rect(x, y, bw, bh);
      ctx.fill();
    });
  }

  function addAudios(files, fromAudioPicker = false) {
    let added = 0;
    for (const file of files) {
      const isImg = (file.type && file.type.startsWith('image/')) || IMAGE_RE.test(file.name || '');
      if (isImg) continue;
      if (!fromAudioPicker && !isAudioFile(file)) continue;
      const safeFile = file.name ? file : new File([file], `audio_${Date.now()}.mp3`, { type: file.type || 'audio/mpeg' });
      const url = URL.createObjectURL(safeFile);
      const audioEl = new Audio(url);
      const entry = { file: safeFile, url, durationSec: null, peaks: null, audioEl, playing: false };
      state.videoAudios.push(entry);
      added++;

      audioEl.addEventListener('loadedmetadata', () => {
        if (Number.isFinite(audioEl.duration) && entry.durationSec == null) {
          entry.durationSec = Math.round(audioEl.duration);
          renderAudioList();
        }
      });
      audioEl.addEventListener('ended', () => {
        entry.playing = false;
        renderAudioList();
      });

      computePeaks(safeFile).then(res => {
        if (res) {
          entry.peaks = res.peaks;
          entry.durationSec = res.duration;
          renderAudioList();
        }
      });
    }
    return added;
  }

  function renderAudioList() {
    const el = $('videoAudioList');
    el.innerHTML = state.videoAudios.map((a, idx) => {
      const mb = (a.file.size / (1024 * 1024)).toFixed(1);
      const durTxt = a.durationSec != null ? fmtClock(a.durationSec) : '';
      const over = a.durationSec != null && a.durationSec > 45;
      const meta = over
        ? `<span class="audio-meta-tag warn">${durTxt} · обрежется до 45с</span>`
        : `<span class="audio-meta-tag">${durTxt ? durTxt + ' · ' : ''}${mb} МБ</span>`;
      const playerHtml = a.peaks
        ? `<div class="wave-row"><button type="button" class="wave-play" data-wplay="${idx}">${a.playing ? '❚❚' : '▶'}</button><canvas class="wave-canvas" data-wcan="${idx}"></canvas></div>`
        : `<audio controls preload="metadata" src="${a.url}" style="width:100%;height:30px"></audio>`;
      return `
        <div class="audio-chip">
          <div class="audio-chip-top">
            <span class="audio-chip-name">🎵 ${escapeHtml(a.file.name)}</span>
            ${meta}
            <button type="button" class="btn-xs danger" data-rma="${idx}" style="padding:3px 7px">×</button>
          </div>
          ${playerHtml}
        </div>
      `;
    }).join('');

    el.querySelectorAll('[data-wcan]').forEach(canvas => {
      const a = state.videoAudios[Number(canvas.dataset.wcan)];
      if (!a?.peaks) return;
      const prog = a.audioEl.duration ? (a.audioEl.currentTime / a.audioEl.duration) : 0;
      drawWaveform(canvas, a.peaks, prog);
      canvas.addEventListener('click', e => {
        const rect = canvas.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        if (a.audioEl.duration) a.audioEl.currentTime = ratio * a.audioEl.duration;
        drawWaveform(canvas, a.peaks, ratio);
      });
      a.audioEl.ontimeupdate = () => {
        if (!canvas.isConnected || !a.audioEl.duration) return;
        drawWaveform(canvas, a.peaks, a.audioEl.currentTime / a.audioEl.duration);
      };
    });

    el.querySelectorAll('[data-wplay]').forEach(btn => {
      btn.addEventListener('click', () => {
        const a = state.videoAudios[Number(btn.dataset.wplay)];
        if (!a) return;
        if (a.playing) {
          a.audioEl.pause();
          a.playing = false;
        } else {
          state.videoAudios.forEach(o => { if (o !== a && o.playing) { o.audioEl.pause(); o.playing = false; } });
          a.audioEl.play().catch(() => {});
          a.playing = true;
        }
        renderAudioList();
      });
    });

    el.querySelectorAll('[data-rma]').forEach(b => {
      b.addEventListener('click', () => {
        const i = Number(b.dataset.rma);
        const [rem] = state.videoAudios.splice(i, 1);
        if (rem) { rem.audioEl.pause(); URL.revokeObjectURL(rem.url); }
        renderAudioList();
      });
    });
  }

  function renderPhotoList(list, containerEl) {
    containerEl.innerHTML = list.map((item, idx) => `
      <div class="thumb">
        <img src="${item.url}" alt="">
        <span class="thumb-badge ${item.kind === 'linked' ? 'banana' : ''}">${item.kind === 'linked' ? (item.badge || '🍌') : idx + 1}</span>
        <button type="button" class="thumb-rm" data-rm="${idx}" title="Удалить">×</button>
        ${list.length > 1 ? `
          <div class="thumb-move">
            <button type="button" data-mv="-1" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''}>←</button>
            <button type="button" data-mv="1" data-idx="${idx}" ${idx === list.length - 1 ? 'disabled' : ''}>→</button>
          </div>
        ` : ''}
      </div>
    `).join('');

    containerEl.querySelectorAll('[data-rm]').forEach(b => {
      b.addEventListener('click', () => {
        const i = Number(b.dataset.rm);
        const removed = list.splice(i, 1)[0];
        if (removed?.kind === 'file') URL.revokeObjectURL(removed.url);
        renderPhotoList(list, containerEl);
      });
    });

    containerEl.querySelectorAll('[data-mv]').forEach(b => {
      b.addEventListener('click', () => {
        const i = Number(b.dataset.idx);
        const j = i + Number(b.dataset.mv);
        if (j < 0 || j >= list.length) return;
        [list[i], list[j]] = [list[j], list[i]];
        renderPhotoList(list, containerEl);
      });
    });
  }

  function bindDropZone(zoneEl, onFiles) {
    ['dragenter', 'dragover'].forEach(ev => {
      zoneEl.addEventListener(ev, e => { e.preventDefault(); e.stopPropagation(); zoneEl.classList.add('dragover'); });
    });
    ['dragleave', 'drop'].forEach(ev => {
      zoneEl.addEventListener(ev, e => { e.preventDefault(); e.stopPropagation(); zoneEl.classList.remove('dragover'); });
    });
    zoneEl.addEventListener('drop', e => {
      const files = [...(e.dataTransfer?.files || [])];
      if (files.length) onFiles(files);
    });
  }

  $('videoPhotos').addEventListener('change', e => {
    if (addPhotos(state.videoPhotos, [...(e.target.files || [])], state.me?.max_files || 10)) {
      renderPhotoList(state.videoPhotos, $('videoThumbs'));
    }
    e.target.value = '';
  });

  $('endPhotoInput').addEventListener('change', e => {
    const f = e.target.files?.[0];
    if (f) setEndFrameFile(f);
    e.target.value = '';
  });

  $('videoAudios').addEventListener('change', e => {
    const files = [...(e.target.files || [])];
    const added = addAudios(files, true);
    if (added) { renderAudioList(); haptic('light'); toast(`🎵 Трек добавлен (${added})`); }
    else if (files.length) toast('Выбери музыкальный файл (MP3, WAV, M4A, OGG, FLAC)');
    e.target.value = '';
  });

  $('nanoPhotos').addEventListener('change', e => {
    if (addPhotos(state.nanoPhotos, [...(e.target.files || [])], 6)) {
      renderPhotoList(state.nanoPhotos, $('nanoThumbs'));
    }
    e.target.value = '';
  });

  bindDropZone($('videoPhotoDrop'), files => {
    const imgs = files.filter(f => (f.type && f.type.startsWith('image/')) || IMAGE_RE.test(f.name || ''));
    const auds = files.filter(f => isAudioFile(f));
    if (imgs.length && addPhotos(state.videoPhotos, imgs, state.me?.max_files || 10)) {
      renderPhotoList(state.videoPhotos, $('videoThumbs'));
      toast(`Добавлено фото: ${imgs.length}`);
    }
    if (auds.length && addAudios(auds, false)) {
      renderAudioList();
      toast(`🎵 Добавлено аудио: ${auds.length}`);
    }
  });
  bindDropZone($('endPhotoDrop'), files => { if (files[0]) setEndFrameFile(files[0]); });
  bindDropZone($('videoAudioDrop'), files => {
    if (addAudios(files, true)) { renderAudioList(); toast('🎵 Трек добавлен'); }
    else toast('Перетащи сюда музыкальный файл');
  });
  bindDropZone($('nanoPhotoDrop'), files => {
    if (addPhotos(state.nanoPhotos, files, 6)) {
      renderPhotoList(state.nanoPhotos, $('nanoThumbs'));
      toast('Референс добавлен в Nano Banana');
    }
  });

  window.addEventListener('paste', e => {
    if ($('loginGate').classList.contains('show')) return;
    const imageFiles = [];
    for (const item of [...(e.clipboardData?.items || [])]) {
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const f = item.getAsFile();
        if (f) imageFiles.push(f);
      }
    }
    if (!imageFiles.length) return;
    if (state.mode === 'image') {
      if (addPhotos(state.nanoPhotos, imageFiles, 6)) {
        renderPhotoList(state.nanoPhotos, $('nanoThumbs'));
        toast('Фото вставлено из буфера (Nano Banana)');
      }
    } else {
      if (addPhotos(state.videoPhotos, imageFiles, state.me?.max_files || 10)) {
        renderPhotoList(state.videoPhotos, $('videoThumbs'));
        toast('Фото вставлено из буфера');
      }
    }
  });

  // ---------------- Pipeline Handoff & Extract Last Frame ----------------
  function sendImageToVideo(imgItem, badge = '🍌') {
    if (!imgItem?.image_url) return;
    if (!state.videoPhotos.some(x => x.kind === 'linked' && x.id === imgItem.id)) {
      state.videoPhotos.unshift({ kind: 'linked', id: imgItem.id, url: imgItem.image_url, badge });
      renderPhotoList(state.videoPhotos, $('videoThumbs'));
    }
    if (!$('videoPrompt').value.trim() && imgItem.prompt) {
      $('videoPrompt').value = imgItem.prompt;
      $('videoPrompt').dispatchEvent(new Event('input'));
    }
    closeLightbox();
    setMode('video');
    setMobileView('create');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    haptic('success');
    toast(`${badge} Кадр загружен в генератор видео`);
  }

  function sendImageToBananaEdit(imgItem) {
    if (!imgItem?.image_url) return;
    if (!state.nanoPhotos.some(x => x.kind === 'linked' && x.id === imgItem.id)) {
      state.nanoPhotos.unshift({ kind: 'linked', id: imgItem.id, url: imgItem.image_url, badge: '🍌' });
      renderPhotoList(state.nanoPhotos, $('nanoThumbs'));
    }
    closeLightbox();
    setMode('image');
    setMobileView('create');
    $('nanoPrompt').focus();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    toast('🍌 Кадр загружен для редактирования');
  }

  async function continueSceneFromVideo(jobId, btn) {
    if (btn) btn.disabled = true;
    try {
      const r = await api(`/api/tasks/${jobId}/extract-frame`, { method: 'POST' });
      if (!r.ok) {
        let d = 'Не удалось вытащить кадр';
        try { d = (await r.json()).detail || d; } catch (_) {}
        throw new Error(d);
      }
      const frame = await r.json();
      await loadVault();
      sendImageToVideo(frame, '🎞');
      toast('🎞 Последний кадр вырезан и вставлен как Start Frame!');
    } catch (err) {
      toast(err.message);
      haptic('error');
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function repeatVideoParams(item) {
    if (!item) return;
    const eng = DEFAULT_ENGINES[item.engine] ? item.engine : 'happywan';
    setEngine(eng);
    $('videoPrompt').value = item.prompt || '';
    $('videoPrompt').dispatchEvent(new Event('input'));
    const cfg = getEngCfg(eng);
    const dur = Math.max(cfg.min_duration, Math.min(cfg.max_duration, item.duration || 5));
    $('duration').value = dur;
    $('durVal').textContent = dur;
    state.videoRes = item.resolution || '720P';
    $('resPills').querySelectorAll('.seg-pill').forEach(p => p.classList.toggle('active', p.dataset.res === state.videoRes));
    state.videoRatio = item.ratio || 'adaptive';
    $('videoRatioPills').querySelectorAll('.ratio-btn').forEach(p => p.classList.toggle('active', p.dataset.vratio === state.videoRatio));
    state.videoCamera = item.camera || '';
    $('cameraDeck').querySelectorAll('.cam-btn').forEach(p => p.classList.toggle('active', p.dataset.cam === state.videoCamera));
    recalcVideoPrice();
    closeLightbox();
    setMode('video');
    setMobileView('create');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    toast('Параметры подставлены — можно править и запускать 🎬');
  }

  // ---------------- AI Director (Gemini) ----------------
  async function runDirector(targetMode, directorMode) {
    const isVideo = targetMode === 'video';
    const promptEl = isVideo ? $('videoPrompt') : $('nanoPrompt');
    const tipEl = isVideo ? $('videoDirectorTip') : $('imageDirectorTip');
    const ideasEl = isVideo ? $('videoIdeasList') : null;
    const undoBtn = isVideo ? $('undoVideoPrompt') : $('undoImagePrompt');
    const photoList = isVideo ? state.videoPhotos : state.nanoPhotos;
    const btn = isVideo ? (directorMode === 'ideas' ? $('aiIdeasVideo') : $('aiEnhanceVideo')) : $('aiEnhanceImage');

    if (!state.me?.director_enabled) {
      toast('Для AI-режиссёра добавь GEMINI_API_KEY в Railway Variables');
      return;
    }
    const idea = promptEl.value.trim();
    if (!idea && !photoList.length) {
      toast('Напиши пару слов идеи или добавь фото');
      haptic('error');
      return;
    }

    btn.disabled = true;
    promptEl.classList.add('ai-loading');
    const fd = new FormData();
    fd.append('idea', idea);
    fd.append('mode', directorMode);
    fd.append('style', isVideo ? state.videoStyle : state.nanoStyle);
    fd.append('duration', $('duration').value);
    const linkedIds = photoList.filter(p => p.kind === 'linked').map(p => p.id);
    if (linkedIds.length) fd.append('source_image_ids', JSON.stringify(linkedIds));
    photoList.filter(p => p.kind === 'file').slice(0, 3).forEach(p => fd.append('photos', p.file));

    try {
      const r = await api('/api/ai/director', { method: 'POST', body: fd });
      if (!r.ok) {
        let d = 'Ошибка AI-режиссёра';
        try { d = (await r.json()).detail || d; } catch (_) {}
        throw new Error(d);
      }
      const data = await r.json();
      if (directorMode === 'ideas' && ideasEl) {
        const ideas = data.ideas || [];
        ideasEl.innerHTML = ideas.map((it, i) => `
          <button type="button" class="idea-card" data-idea-idx="${i}">
            <b>${escapeHtml(it.title || `Идея ${i + 1}`)}</b>
            <span>${escapeHtml(it.note || (it.prompt || '').slice(0, 100))}</span>
          </button>
        `).join('');
        ideasEl.querySelectorAll('[data-idea-idx]').forEach(card => {
          card.addEventListener('click', () => {
            const chosen = ideas[Number(card.dataset.ideaIdx)];
            if (!chosen) return;
            state.videoUndoPrompt = promptEl.value;
            undoBtn.style.display = 'inline-flex';
            promptEl.value = chosen.prompt || '';
            promptEl.dispatchEvent(new Event('input'));
            ideasEl.innerHTML = '';
            toast('Сценарий подставлен 🎬');
          });
        });
        haptic('success');
      } else if (data.prompt) {
        if (isVideo) state.videoUndoPrompt = promptEl.value;
        else state.nanoUndoPrompt = promptEl.value;
        undoBtn.style.display = 'inline-flex';
        promptEl.value = data.prompt;
        promptEl.dispatchEvent(new Event('input'));
        if (data.tip) { tipEl.textContent = '🎬 ' + data.tip; tipEl.classList.add('show'); }
        haptic('success');
        toast('Промпт прокачан Gemini ✨');
      }
    } catch (err) {
      toast(err.message);
      haptic('error');
    } finally {
      btn.disabled = false;
      promptEl.classList.remove('ai-loading');
    }
  }

  $('aiEnhanceVideo').addEventListener('click', () => runDirector('video', 'video_prompt'));
  $('aiIdeasVideo').addEventListener('click', () => runDirector('video', 'ideas'));
  $('aiEnhanceImage').addEventListener('click', () => runDirector('image', 'image_prompt'));
  $('undoVideoPrompt').addEventListener('click', () => {
    if (state.videoUndoPrompt !== null) {
      $('videoPrompt').value = state.videoUndoPrompt;
      $('videoPrompt').dispatchEvent(new Event('input'));
      state.videoUndoPrompt = null;
      $('undoVideoPrompt').style.display = 'none';
      $('videoDirectorTip').classList.remove('show');
    }
  });
  $('undoImagePrompt').addEventListener('click', () => {
    if (state.nanoUndoPrompt !== null) {
      $('nanoPrompt').value = state.nanoUndoPrompt;
      $('nanoPrompt').dispatchEvent(new Event('input'));
      state.nanoUndoPrompt = null;
      $('undoImagePrompt').style.display = 'none';
      $('imageDirectorTip').classList.remove('show');
    }
  });

  // ---------------- Inline Status Under Generate Buttons ----------------
  function renderInlineStatus() {
    renderOneInline('video', $('videoInlineStatus'), state.inlineVideoUploading, state.inlineVideoJobId, state.videos, 90);
    renderOneInline('image', $('nanoInlineStatus'), state.inlineImageUploading, state.inlineImageJobId, state.images, 18);
  }

  function renderOneInline(kind, box, isUploading, trackedId, list, estSec) {
    if (!box) return;
    const isVid = kind === 'video';
    box.classList.remove('show', 'done', 'failed');

    if (isUploading) {
      box.classList.add('show');
      box.innerHTML = `
        <div class="inline-gen-head"><span class="spinner"></span><span>${isVid ? 'Загружаем файлы и готовим задачу…' : 'Отправляем в Nano Banana…'}</span></div>
        <div class="live-bar"><div style="width:18%"></div></div>
      `;
      return;
    }

    let item = trackedId ? list.find(x => x.id === trackedId) : null;
    if (!item) {
      item = list.find(x => x.status === 'running' || x.status === 'queued') || null;
      if (item) {
        if (isVid) state.inlineVideoJobId = item.id;
        else state.inlineImageJobId = item.id;
      }
    }
    if (!item) return;

    box.classList.add('show');
    const key = `${isVid ? 'v' : 'i'}:${item.id}`;
    const tr = state.activeTracked.get(key);
    const elapsed = Math.max(0, Math.floor((Date.now() - (tr?.startedAt || item.created_at * 1000)) / 1000));
    const engName = isVid ? (ENGINE_LABELS[item.engine] || '🎬 Видео') : '🍌 Nano Banana';

    if (item.status === 'done') {
      box.classList.add('done');
      box.innerHTML = `
        <div class="inline-gen-head">
          <span>✅ ${engName} — готово!</span>
          <span class="inline-gen-clock">${isVid ? `${item.duration}с · ${item.resolution}` : escapeHtml(item.aspect_ratio)}</span>
        </div>
        <div class="inline-gen-sub">
          <span>Открыто в студии</span>
          <div style="display:flex;gap:6px">
            <button type="button" class="btn-xs accent" data-inline-view="1">▶ Смотреть</button>
            <button type="button" class="btn-xs" data-inline-gal="1">Галерея →</button>
          </div>
        </div>
      `;
    } else if (item.status === 'failed') {
      box.classList.add('failed');
      box.innerHTML = `
        <div class="inline-gen-head"><span>❌ Ошибка (${engName})</span></div>
        <div class="inline-gen-sub"><span style="color:#fda4af">${escapeHtml(item.error || 'Неизвестная ошибка')}</span></div>
      `;
    } else {
      const pct = Math.min(92, Math.max(12, Math.round((elapsed / estSec) * 82) + 12));
      box.innerHTML = `
        <div class="inline-gen-head">
          <span class="spinner"></span>
          <span>${item.status === 'running' ? `Генерация ${engName}…` : `В очереди ${engName}…`}</span>
          <span class="inline-gen-clock">${fmtClock(elapsed)}</span>
        </div>
        <div class="live-bar"><div style="width:${pct}%"></div></div>
        <div class="inline-gen-sub">
          <span>${isVid ? `${item.duration}с · ${item.resolution} · ${item.ratio === 'adaptive' ? 'Авто' : item.ratio}` : `${item.tier === 'pro' ? 'Pro' : 'Flash'} · ${item.aspect_ratio}`} · ≈ $${Number(item.price_usd || 0).toFixed(2)}</span>
          <button type="button" class="btn-xs" data-inline-gal="1">Галерея →</button>
        </div>
      `;
    }

    box.querySelector('[data-inline-view]')?.addEventListener('click', () => {
      const all = getCombinedItems();
      const idx = all.findIndex(x => x.kind === kind && x.id === item.id);
      if (idx >= 0) openLightbox(all, idx);
    });
    box.querySelector('[data-inline-gal]')?.addEventListener('click', () => {
      if (window.innerWidth <= 960) { setMobileView('gallery'); window.scrollTo({ top: 0, behavior: 'smooth' }); }
      else $('activeQueue').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  // ---------------- Submit Video / Image / Upscale ----------------
  $('startVideoBtn').addEventListener('click', async () => {
    const prompt = $('videoPrompt').value.trim();
    if (!state.videoPhotos.length && !prompt) {
      toast('Добавь фото или напиши промпт');
      haptic('error');
      return;
    }

    const btn = $('startVideoBtn');
    btn.disabled = true;
    state.inlineVideoUploading = true;
    renderInlineStatus();

    const fd = new FormData();
    fd.append('engine', state.engine);
    fd.append('prompt', prompt);
    fd.append('duration', $('duration').value);
    fd.append('resolution', state.videoRes);
    fd.append('ratio', state.videoRatio);
    fd.append('camera', state.videoCamera);
    fd.append('audio', $('audioOut').checked ? '1' : '0');

    const linkedIds = state.videoPhotos.filter(p => p.kind === 'linked').map(p => p.id);
    if (linkedIds.length) fd.append('source_image_ids', JSON.stringify(linkedIds));
    state.videoPhotos.filter(p => p.kind === 'file').forEach(p => fd.append('photos', p.file));

    if (getEngCfg().supports_end_frame && state.endFrame) {
      if (state.endFrame.kind === 'file') fd.append('end_photo', state.endFrame.file);
      else fd.append('end_image_id', state.endFrame.id);
    }
    if (getEngCfg().supports_audio_ref) {
      state.videoAudios.forEach(a => fd.append('audios', a.file));
    }

    try {
      const r = await api('/api/tasks', { method: 'POST', body: fd });
      if (!r.ok) {
        let d = 'Ошибка ' + r.status;
        try { d = (await r.json()).detail || d; } catch (_) {}
        throw new Error(d);
      }
      const task = await r.json();
      state.inlineVideoUploading = false;
      state.inlineVideoJobId = task.id;
      state.activeTracked.set(`v:${task.id}`, { startedAt: Date.now() });
      haptic('success');
      toast(`${ENGINE_LABELS[state.engine]} запущен (≈ $${Number(task.price_usd).toFixed(2)})`);
      await loadVault();
      $('videoInlineStatus').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      ensurePolling();
    } catch (err) {
      state.inlineVideoUploading = false;
      renderInlineStatus();
      const box = $('videoInlineStatus');
      box.classList.add('show', 'failed');
      box.innerHTML = `<div class="inline-gen-head"><span>❌ Не удалось запустить</span></div><div class="inline-gen-sub"><span style="color:#fda4af">${escapeHtml(err.message)}</span></div>`;
      toast(err.message);
      haptic('error');
    } finally {
      btn.disabled = false;
    }
  });

  $('startImageBtn').addEventListener('click', async () => {
    const prompt = $('nanoPrompt').value.trim();
    if (!prompt) { toast('Напиши промпт для Nano Banana'); haptic('error'); return; }

    const btn = $('startImageBtn');
    btn.disabled = true;
    state.inlineImageUploading = true;
    renderInlineStatus();

    const fd = new FormData();
    const linkedIds = state.nanoPhotos.filter(p => p.kind === 'linked').map(p => p.id);
    if (linkedIds.length) fd.append('source_image_ids', JSON.stringify(linkedIds));
    state.nanoPhotos.filter(p => p.kind === 'file').forEach(p => fd.append('photos', p.file));
    fd.append('prompt', prompt);
    fd.append('tier', state.nanoTier);
    fd.append('provider', $('nanoProvider').value);
    fd.append('aspect_ratio', $('nanoAspect').value);
    fd.append('resolution', state.nanoRes);

    try {
      const r = await api('/api/images', { method: 'POST', body: fd });
      if (!r.ok) {
        let d = 'Ошибка ' + r.status;
        try { d = (await r.json()).detail || d; } catch (_) {}
        throw new Error(d);
      }
      const job = await r.json();
      state.inlineImageUploading = false;
      state.inlineImageJobId = job.id;
      state.activeTracked.set(`i:${job.id}`, { startedAt: Date.now() });
      haptic('success');
      toast('🍌 Nano Banana запущен');
      await loadVault();
      $('nanoInlineStatus').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      ensurePolling();
    } catch (err) {
      state.inlineImageUploading = false;
      renderInlineStatus();
      const box = $('nanoInlineStatus');
      box.classList.add('show', 'failed');
      box.innerHTML = `<div class="inline-gen-head"><span>❌ Не удалось запустить</span></div><div class="inline-gen-sub"><span style="color:#fda4af">${escapeHtml(err.message)}</span></div>`;
      toast(err.message);
      haptic('error');
    } finally {
      btn.disabled = false;
    }
  });

  async function startUpscale(jobId, target, btn) {
    if (btn) btn.disabled = true;
    try {
      const fd = new FormData();
      fd.append('target', target);
      const r = await api(`/api/tasks/${jobId}/upscale`, { method: 'POST', body: fd });
      if (!r.ok) {
        let d = 'Ошибка ' + r.status;
        try { d = (await r.json()).detail || d; } catch (_) {}
        throw new Error(d);
      }
      const up = await r.json();
      state.activeTracked.set(`u:${up.id}`, { startedAt: Date.now() });
      haptic('success');
      toast(`✨ Апскейл ${target} запущен (≈ $${Number(up.price_usd).toFixed(2)})`);
      await loadVault();
      ensurePolling();
    } catch (err) {
      toast(err.message);
      haptic('error');
      if (btn) btn.disabled = false;
    }
  }

  // ---------------- Mini-Montage Stitcher ----------------
  function setStitchMode(on) {
    state.stitchMode = on;
    if (!on) {
      state.stitchIds = [];
      state.stitchMusic = null;
      $('stitchMusicLabel').textContent = 'Музыка (опц.)';
    }
    $('stitchDrawer').classList.toggle('show', on);
    $('toggleStitchBtn').classList.toggle('accent', on);
    renderStitchChips();
    renderVault();
  }

  function renderStitchChips() {
    const box = $('stitchChips');
    if (!state.stitchIds.length) {
      box.innerHTML = `<span style="font-size:12px;color:var(--hint)">Нажми на 2–10 готовых видео в галерее ниже, чтобы задать порядок сцен</span>`;
      return;
    }
    box.innerHTML = state.stitchIds.map((id, i) => {
      const v = state.videos.find(x => x.id === id);
      return `<span class="stitch-pill">#${i + 1} ${escapeHtml((v?.prompt || id.slice(0, 6)).slice(0, 22))}</span>`;
    }).join('');
  }

  $('toggleStitchBtn').addEventListener('click', () => setStitchMode(!state.stitchMode));
  $('stitchCancelBtn').addEventListener('click', () => setStitchMode(false));
  $('stitchMusicInput').addEventListener('change', e => {
    const f = e.target.files?.[0];
    if (f) {
      state.stitchMusic = f;
      $('stitchMusicLabel').textContent = f.name.slice(0, 18);
    }
    e.target.value = '';
  });

  $('stitchRunBtn').addEventListener('click', async () => {
    if (state.stitchIds.length < 2) {
      toast('Выбери минимум 2 готовых видео в галерее');
      return;
    }
    const btn = $('stitchRunBtn');
    btn.disabled = true;
    btn.textContent = '⏳ Монтируем…';
    const fd = new FormData();
    fd.append('job_ids', JSON.stringify(state.stitchIds));
    fd.append('title', $('stitchTitle').value.trim() || 'Склеенный клип');
    fd.append('ratio', $('stitchRatio').value);
    if (state.stitchMusic) fd.append('audio', state.stitchMusic);

    try {
      const r = await api('/api/stitch', { method: 'POST', body: fd });
      if (!r.ok) {
        let d = 'Ошибка склейки';
        try { d = (await r.json()).detail || d; } catch (_) {}
        throw new Error(d);
      }
      const res = await r.json();
      haptic('success');
      toast('✂️ Клип успешно склеен и добавлен в студию!');
      setStitchMode(false);
      state.stageKey = `video:${res.id}`;
      await loadVault();
    } catch (err) {
      toast(err.message);
      haptic('error');
    } finally {
      btn.disabled = false;
      btn.textContent = '🎬 Склеить MP4 (бесплатно)';
    }
  });

  // ---------------- Cinema Stage (Hero Theater + 4K Compare Slider) ----------------
  function mountCompareSlider(container, origUrl, upUrl, upLabel) {
    container.innerHTML = `
      <div class="compare-wrap">
        <video class="cmp-base" autoplay loop muted playsinline src="${origUrl}"></video>
        <div class="compare-top">
          <video class="cmp-up" autoplay loop muted playsinline src="${upUrl}"></video>
        </div>
        <span class="compare-tag left">✨ ${escapeHtml(upLabel)}</span>
        <span class="compare-tag right">Оригинал</span>
        <div class="compare-handle"><div class="compare-knob">↔</div></div>
        <input type="range" class="compare-range" min="0" max="100" value="50">
      </div>
    `;
    const baseV = container.querySelector('.cmp-base');
    const upV = container.querySelector('.cmp-up');
    const topEl = container.querySelector('.compare-top');
    const handle = container.querySelector('.compare-handle');
    const range = container.querySelector('.compare-range');

    const syncTime = () => {
      if (Math.abs(baseV.currentTime - upV.currentTime) > 0.12) upV.currentTime = baseV.currentTime;
    };
    baseV.addEventListener('timeupdate', syncTime);
    range.addEventListener('input', () => {
      const val = Number(range.value);
      topEl.style.clipPath = `inset(0 ${100 - val}% 0 0)`;
      handle.style.left = `${val}%`;
    });
  }

  function renderCinemaStage() {
    const stage = $('cinemaStage');
    const doneItems = getCombinedItems().filter(x => x.status === 'done');
    if (!doneItems.length) {
      stage.classList.remove('show');
      return;
    }

    let it = doneItems.find(x => `${x.kind}:${x.id}` === state.stageKey) || doneItems[0];
    state.stageKey = `${it.kind}:${it.id}`;
    stage.classList.add('show');

    const isVid = it.kind === 'video';
    const doneUps = isVid ? (it.upscales || []).filter(u => u.status === 'done' && u.video_url) : [];
    const cmpUp = state.stageCompareUpId ? doneUps.find(u => u.id === state.stageCompareUpId) : null;
    const screen = $('stageScreen');

    if (cmpUp && isVid) {
      mountCompareSlider(screen, it.video_url, cmpUp.video_url, cmpUp.target);
    } else if (isVid) {
      const url = state.stageVersionUrl || it.video_url;
      screen.innerHTML = `<video controls playsinline preload="metadata" src="${url}"></video>`;
    } else {
      screen.innerHTML = `<img src="${it.image_url}" alt="">`;
    }

    const engCls = isVid ? (it.engine || 'happywan') : 'banana';
    const engTxt = isVid ? (ENGINE_LABELS[it.engine] || '🎬 HappyWan') : `🍌 Nano Banana ${it.tier === 'pro' ? 'Pro' : 'Flash'}`;
    $('stageBadges').innerHTML = `
      <span class="mbadge ${engCls}">${engTxt}</span>
      ${isVid ? `<span class="mbadge">${it.duration}с · ${it.resolution}${it.ratio && it.ratio !== 'adaptive' ? ' · ' + escapeHtml(it.ratio) : ''}</span>` : `<span class="mbadge">${escapeHtml(it.aspect_ratio)}</span>`}
      ${doneUps.length ? `<span class="mbadge up4k">✨ ${escapeHtml(doneUps[0].target)}</span>` : ''}
    `;

    // Version + Compare pills
    if (doneUps.length) {
      const activeUrl = state.stageVersionUrl || it.video_url;
      $('stageVersions').innerHTML = `
        <button class="chip ${!cmpUp && activeUrl === it.video_url ? 'active' : ''}" data-sv="orig">Оригинал</button>
        ${doneUps.map(u => `<button class="chip ${!cmpUp && activeUrl === u.video_url ? 'active' : ''}" data-sv="${u.id}">✨ ${escapeHtml(u.target)}</button>`).join('')}
        <button class="chip ${cmpUp ? 'active' : ''}" data-scmp="${doneUps[0].id}">↔ До / После</button>
      `;
      $('stageVersions').querySelectorAll('[data-sv]').forEach(b => {
        b.addEventListener('click', () => {
          state.stageCompareUpId = null;
          state.stageVersionUrl = b.dataset.sv === 'orig' ? it.video_url : doneUps.find(u => u.id === b.dataset.sv)?.video_url;
          renderCinemaStage();
        });
      });
      $('stageVersions').querySelector('[data-scmp]')?.addEventListener('click', e => {
        const uid = e.currentTarget.dataset.scmp;
        state.stageCompareUpId = state.stageCompareUpId === uid ? null : uid;
        renderCinemaStage();
      });
    } else {
      $('stageVersions').innerHTML = '';
    }

    $('stagePrompt').textContent = it.prompt || 'Без промпта';

    const dlUrl = cmpUp ? cmpUp.download_url : (doneUps.find(u => u.video_url === state.stageVersionUrl)?.download_url || it.download_url);
    const canUp = !!state.me?.upscale_enabled;
    $('stageActions').innerHTML = `
      ${isVid ? `<button class="btn-xs accent" id="stContinue">🎞 Продолжить сцену</button>` : `<button class="btn-xs accent" id="stToVideo">→ В видео</button><button class="btn-xs gold" id="stToEdit">✏️ Править</button>`}
      ${isVid && canUp ? `<button class="btn-xs gold" id="stUp1080">✨ 1080p</button><button class="btn-xs gold" id="stUp4k">✨ 4K</button>` : ''}
      ${dlUrl ? `<a class="btn-xs" href="${dlUrl}" download>⬇ Скачать</a>` : ''}
      ${isVid ? `<button class="btn-xs" id="stRepeat">🔁 Повторить</button>` : ''}
      <button class="btn-xs" id="stFull">⛶ Полный экран</button>
      <button class="btn-xs ${it.favorite ? 'gold' : ''}" id="stFav">${it.favorite ? '⭐' : '☆'}</button>
    `;

    $('stContinue')?.addEventListener('click', e => continueSceneFromVideo(it.id, e.currentTarget));
    $('stToVideo')?.addEventListener('click', () => sendImageToVideo(it));
    $('stToEdit')?.addEventListener('click', () => sendImageToBananaEdit(it));
    $('stUp1080')?.addEventListener('click', e => startUpscale(it.id, '1080p', e.currentTarget));
    $('stUp4k')?.addEventListener('click', e => startUpscale(it.id, '2160p', e.currentTarget));
    $('stRepeat')?.addEventListener('click', () => repeatVideoParams(it));
    $('stFav')?.addEventListener('click', () => toggleFav(it));
    $('stFull')?.addEventListener('click', () => {
      const filtered = getFilteredItems();
      const idx = filtered.findIndex(x => x.kind === it.kind && x.id === it.id);
      if (idx >= 0) openLightbox(filtered, idx);
    });
  }

  // ---------------- Favorite & Delete ----------------
  async function toggleFav(item) {
    const url = item.kind === 'video' ? `/api/tasks/${item.id}/favorite` : `/api/images/${item.id}/favorite`;
    const r = await api(url, { method: 'PATCH' });
    if (!r.ok) return;
    const data = await r.json();
    item.favorite = !!data.favorite;
    haptic('light');
    toast(item.favorite ? '⭐ В избранном (защищено от автоочистки)' : 'Убрано из избранного');
    renderCinemaStage();
    renderVault();
    if ($('lightbox').classList.contains('open')) renderLightbox();
  }

  async function deleteItem(item, btn) {
    if (!btn.dataset.armed) {
      btn.dataset.armed = '1';
      btn.textContent = 'Точно?';
      setTimeout(() => {
        if (btn && btn.isConnected) {
          delete btn.dataset.armed;
          btn.innerHTML = `<svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>`;
        }
      }, 3000);
      return;
    }
    const url = item.kind === 'video' ? `/api/tasks/${item.id}` : `/api/images/${item.id}`;
    const r = await api(url, { method: 'DELETE' });
    if (!r.ok) { toast('Не удалось удалить'); return; }
    haptic('light');
    toast('Удалено');
    closeLightbox();
    await loadVault();
  }

  // ---------------- Vault & Live Queue ----------------
  function getCombinedItems() {
    const all = [...state.videos, ...state.images];
    all.sort((a, b) => (b.created_at || 0) - (a.created_at || 0));
    return all;
  }

  function getFilteredItems() {
    const q = state.search.trim().toLowerCase();
    return getCombinedItems().filter(it => {
      if (state.filter === 'video' && it.kind !== 'video') return false;
      if (state.filter === 'image' && it.kind !== 'image') return false;
      if (state.filter === 'upscaled' && !(it.kind === 'video' && (it.upscales || []).some(u => u.status === 'done'))) return false;
      if (state.filter === 'fav' && !it.favorite) return false;
      if (q && !(it.prompt || '').toLowerCase().includes(q)) return false;
      return true;
    });
  }

  function renderActiveQueue() {
    const box = $('activeQueue');
    const active = [];

    for (const v of state.videos) {
      if (v.status === 'queued' || v.status === 'running') {
        const key = `v:${v.id}`;
        if (!state.activeTracked.has(key)) state.activeTracked.set(key, { startedAt: v.created_at * 1000 });
        active.push({ key, kind: 'video', label: `${ENGINE_LABELS[v.engine] || '🎬 Видео'} · ${v.status === 'running' ? 'Рендер' : 'Очередь'}`, prompt: v.prompt || 'Видео по фото', badge: `${v.duration}с · ${v.resolution}`, est: 90 });
      }
      for (const u of (v.upscales || [])) {
        if (u.status === 'queued' || u.status === 'running') {
          const key = `u:${u.id}`;
          if (!state.activeTracked.has(key)) state.activeTracked.set(key, { startedAt: u.created_at * 1000 });
          active.push({ key, kind: 'upscale', label: `✨ Апскейл ${u.target}`, prompt: v.prompt || 'Улучшение качества', badge: 'SeedVR2', est: 70 });
        }
      }
    }

    for (const im of state.images) {
      if (im.status === 'queued' || im.status === 'running') {
        const key = `i:${im.id}`;
        if (!state.activeTracked.has(key)) state.activeTracked.set(key, { startedAt: im.created_at * 1000 });
        active.push({ key, kind: 'image', label: im.status === 'running' ? '🍌 Nano Banana рисует' : '🍌 Очередь', prompt: im.prompt, badge: im.tier === 'pro' ? 'Pro' : 'Flash', est: 18 });
      }
    }

    $('dockBadge').textContent = active.length > 0 ? String(active.length) : '';
    if (!active.length) { box.innerHTML = ''; return false; }

    const now = Date.now();
    box.innerHTML = active.map(a => {
      const tr = state.activeTracked.get(a.key);
      const elapsed = Math.max(0, Math.floor((now - (tr?.startedAt || now)) / 1000));
      const pct = Math.min(92, Math.max(10, Math.round((elapsed / a.est) * 85) + 10));
      return `
        <div class="job-live-card">
          <div class="job-live-top">
            <span class="spinner"></span>
            <span>${escapeHtml(a.label)}</span>
            <span class="mbadge">${escapeHtml(a.badge)}</span>
            <span class="job-live-clock">${fmtClock(elapsed)}</span>
          </div>
          <div class="job-live-prompt">${escapeHtml(a.prompt)}</div>
          <div class="live-bar"><div style="width:${pct}%"></div></div>
        </div>
      `;
    }).join('');
    return true;
  }

  function renderVault() {
    const all = getCombinedItems();
    $('cntAll').textContent = all.length;
    $('cntVideo').textContent = state.videos.length;
    $('cntImage').textContent = state.images.length;
    $('cntUp').textContent = state.videos.filter(v => (v.upscales || []).some(u => u.status === 'done')).length;
    $('cntFav').textContent = all.filter(x => x.favorite).length;

    const totalItems = state.videos.length + state.images.length;
    $('statChip').textContent = `${totalItems} · $${Number(state.me?.spent_usd ?? 0).toFixed(2)}`;

    const items = getFilteredItems();
    const grid = $('galleryGrid');

    if (!items.length) {
      grid.innerHTML = `<div class="empty-vault"><h3>${all.length ? 'По фильтру пусто' : 'Киностудия готова к первому рендеру'}</h3><p>${all.length ? 'Смени фильтр или очисти поиск.' : 'Выбери HappyWan, Kling 3.0 или Seedance 2.0 слева и запусти первую сцену.'}</p></div>`;
      return;
    }

    const canUpscale = !!state.me?.upscale_enabled;
    grid.innerHTML = items.map((it, idx) => {
      const isVid = it.kind === 'video';
      const doneUps = isVid ? (it.upscales || []).filter(u => u.status === 'done') : [];
      const bestUp = doneUps[0];
      const stitchIdx = (state.stitchMode && isVid && it.status === 'done') ? state.stitchIds.indexOf(it.id) : -1;
      const isStageSelected = `${it.kind}:${it.id}` === state.stageKey;

      let mediaHtml = '';
      if (it.status === 'done') {
        if (isVid && it.video_url) mediaHtml = `<video muted loop playsinline preload="metadata" src="${it.video_url}"></video>`;
        else if (!isVid && it.image_url) mediaHtml = `<img loading="lazy" src="${it.image_url}" alt="">`;
      } else if (it.status === 'failed') {
        mediaHtml = `<div class="stage-placeholder error"><strong>Ошибка генерации</strong><small>${escapeHtml((it.error || 'Отклонено сервером').slice(0, 170))}</small></div>`;
      } else {
        mediaHtml = `<div class="stage-placeholder"><span class="spinner" style="width:22px;height:22px"></span><small>${it.status === 'running' ? 'Генерация…' : 'В очереди…'}</small></div>`;
      }

      const engCls = isVid ? (it.engine || 'happywan') : 'banana';
      const ratioTag = isVid && it.ratio && it.ratio !== 'adaptive' ? ` · ${escapeHtml(it.ratio)}` : '';
      const badges = isVid
        ? `<span class="mbadge ${engCls}">${ENGINE_LABELS[it.engine] || '🎬'} · ${it.duration}с · ${it.resolution}${ratioTag}</span>${bestUp ? `<span class="mbadge up4k">✨ ${escapeHtml(bestUp.target)}</span>` : ''}`
        : `<span class="mbadge banana">${it.provider === 'frame' ? '🎞 Кадр' : `🍌 ${it.tier === 'pro' ? 'Pro' : 'Flash'}`}</span><span class="mbadge">${escapeHtml(it.aspect_ratio)}</span>`;

      let actions = '';
      if (it.status === 'done') {
        if (isVid) {
          actions = `
            <button class="btn-xs accent" data-continue="${it.id}" title="Вытащить последний кадр и продолжить сцену">🎞 Продолжить</button>
            ${canUpscale ? `<button class="btn-xs gold" data-up="${it.id}" data-target="1080p">✨1080</button><button class="btn-xs gold" data-up="${it.id}" data-target="2160p">4K</button>` : ''}
            <button class="btn-xs" data-repeat="${it.id}">🔁</button>
            ${it.download_url ? `<a class="btn-xs" href="${it.download_url}" download title="Скачать">⬇</a>` : ''}
          `;
        } else {
          actions = `
            <button class="btn-xs accent" data-to-video="${it.id}">→ В видео</button>
            <button class="btn-xs gold" data-to-edit="${it.id}">✏️ Править</button>
            ${it.download_url ? `<a class="btn-xs" href="${it.download_url}" download title="Скачать">⬇</a>` : ''}
          `;
        }
      } else if (it.status === 'failed' && isVid) {
        // Кнопка «Повторить» даже на упавшей карточке!
        actions = `<button class="btn-xs accent" data-repeat="${it.id}">🔁 Исправить и повторить</button>`;
      }

      const upStrip = isVid && (it.upscales || []).length ? `
        <div class="upscale-strip">
          ${it.upscales.map(u => `
            <div class="up-row">
              <strong>✨ ${escapeHtml(u.target)}</strong>
              ${u.status === 'done'
                ? `<div style="display:flex;gap:5px"><button class="btn-xs" style="padding:3px 7px" data-cmp-up="${it.id}" data-up-id="${u.id}">↔ Сравнить</button><a class="btn-xs gold" style="padding:3px 7px" href="${u.download_url}" download>⬇</a></div>`
                : u.status === 'failed'
                  ? `<span style="color:#fda4af">${escapeHtml((u.error || 'ошибка').slice(0, 45))}</span>`
                  : `<span style="display:inline-flex;align-items:center;gap:5px"><span class="spinner" style="width:10px;height:10px"></span>апскейл…</span>`
              }
            </div>
          `).join('')}
        </div>
      ` : '';

      return `
        <article class="media-card ${isStageSelected ? 'selected-stage' : ''} ${stitchIdx >= 0 ? 'stitch-picked' : ''}" style="animation-delay:${Math.min(idx * 30, 200)}ms">
          <div class="media-stage" data-stage-click="${idx}">
            ${mediaHtml}
            ${stitchIdx >= 0 ? `<div class="stitch-order-badge">#${stitchIdx + 1}</div>` : ''}
            <div class="stage-badges">
              <div class="badge-group">${badges}</div>
              <button type="button" class="fav-float ${it.favorite ? 'active' : ''}" data-fav="${idx}" title="Избранное">
                <svg viewBox="0 0 24 24"><path d="M12 3l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.8 6.2 20.9l1.1-6.5-4.7-4.6 6.5-.9z"/></svg>
              </button>
            </div>
          </div>
          <div class="card-body">
            <div class="card-prompt" title="${escapeHtml(it.prompt || '')}">${escapeHtml(it.prompt || 'Без промпта')}</div>
            <div class="card-meta">
              <span>${fmtDate(it.created_at)}</span>
              ${it.status !== 'failed' ? `<span>· $${Number(it.price_usd || 0).toFixed(2)}</span>` : '<span>· не списано</span>'}
              ${!isVid && it.provider && it.provider !== 'frame' ? `<span>· ${escapeHtml(it.provider)}</span>` : ''}
            </div>
            ${upStrip}
            <div class="card-actions">
              ${actions}
              <button class="btn-xs danger" style="margin-left:auto" data-del="${idx}" title="Удалить">
                <svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>
              </button>
            </div>
          </div>
        </article>
      `;
    }).join('');

    grid.querySelectorAll('.media-stage video').forEach(v => {
      v.addEventListener('mouseenter', () => v.play().catch(() => {}));
      v.addEventListener('mouseleave', () => { v.pause(); v.currentTime = 0; });
    });

    grid.querySelectorAll('[data-stage-click]').forEach(el => {
      el.addEventListener('click', e => {
        if (e.target.closest('[data-fav]')) return;
        const idx = Number(el.dataset.stageClick);
        const item = items[idx];
        if (!item || item.status !== 'done') return;

        if (state.stitchMode) {
          if (item.kind !== 'video') { toast('Для склейки выбирай видео'); return; }
          const pos = state.stitchIds.indexOf(item.id);
          if (pos >= 0) state.stitchIds.splice(pos, 1);
          else if (state.stitchIds.length < 10) state.stitchIds.push(item.id);
          renderStitchChips();
          renderVault();
          return;
        }

        if (window.innerWidth > 960) {
          state.stageKey = `${item.kind}:${item.id}`;
          state.stageVersionUrl = null;
          state.stageCompareUpId = null;
          renderCinemaStage();
          renderVault();
          $('cinemaStage').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        } else {
          openLightbox(items, idx);
        }
      });
    });

    grid.querySelectorAll('[data-fav]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); toggleFav(items[Number(b.dataset.fav)]); }));
    grid.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => deleteItem(items[Number(b.dataset.del)], b)));
    grid.querySelectorAll('[data-up]').forEach(b => b.addEventListener('click', () => startUpscale(b.dataset.up, b.dataset.target, b)));
    grid.querySelectorAll('[data-continue]').forEach(b => b.addEventListener('click', () => continueSceneFromVideo(b.dataset.continue, b)));
    grid.querySelectorAll('[data-repeat]').forEach(b => b.addEventListener('click', () => repeatVideoParams(state.videos.find(x => x.id === b.dataset.repeat))));
    grid.querySelectorAll('[data-to-video]').forEach(b => b.addEventListener('click', () => sendImageToVideo(state.images.find(x => x.id === b.dataset.toVideo))));
    grid.querySelectorAll('[data-to-edit]').forEach(b => b.addEventListener('click', () => sendImageToBananaEdit(state.images.find(x => x.id === b.dataset.toEdit))));
    grid.querySelectorAll('[data-cmp-up]').forEach(b => {
      b.addEventListener('click', () => {
        const idx = items.findIndex(x => x.kind === 'video' && x.id === b.dataset.cmpUp);
        if (idx < 0) return;
        if (window.innerWidth > 960) {
          state.stageKey = `video:${b.dataset.cmpUp}`;
          state.stageCompareUpId = b.dataset.upId;
          renderCinemaStage();
          $('cinemaStage').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        } else {
          openLightbox(items, idx, null, null, b.dataset.upId);
        }
      });
    });
  }

  $('filterTabs').addEventListener('click', e => {
    const tab = e.target.closest('[data-filter]');
    if (!tab) return;
    haptic('light');
    state.filter = tab.dataset.filter;
    $('filterTabs').querySelectorAll('.ftab').forEach(t => t.classList.toggle('active', t === tab));
    renderVault();
  });

  $('searchInput').addEventListener('input', e => { state.search = e.target.value; renderVault(); });

  // ---------------- Lightbox (with 4K Before/After Compare) ----------------
  function openLightbox(list, index, overrideUrl = null, overrideDl = null, compareUpId = null) {
    state.lbList = list.filter(x => x.status === 'done');
    const targetItem = list[index];
    state.lbIndex = state.lbList.findIndex(x => x.kind === targetItem.kind && x.id === targetItem.id);
    if (state.lbIndex < 0) return;
    state.lbVersionUrl = overrideUrl;
    state.lbDownloadUrl = overrideDl;
    state.lbCompareUpId = compareUpId;
    $('lightbox').classList.add('open');
    document.body.style.overflow = 'hidden';
    renderLightbox();
  }

  function closeLightbox() {
    $('lightbox').classList.remove('open');
    document.body.style.overflow = '';
    $('lbStage').innerHTML = '';
  }

  function renderLightbox() {
    const it = state.lbList[state.lbIndex];
    if (!it) return;
    const isVid = it.kind === 'video';
    const doneUps = isVid ? (it.upscales || []).filter(u => u.status === 'done' && u.video_url) : [];
    const cmpUp = state.lbCompareUpId ? doneUps.find(u => u.id === state.lbCompareUpId) : null;
    const mediaUrl = state.lbVersionUrl || (isVid ? it.video_url : it.image_url);
    const dlUrl = state.lbDownloadUrl || it.download_url;

    const lbStage = $('lbStage');
    if (cmpUp && isVid) {
      mountCompareSlider(lbStage, it.video_url, cmpUp.video_url, cmpUp.target);
    } else if (isVid) {
      lbStage.innerHTML = `<video controls autoplay playsinline src="${mediaUrl}"></video>`;
    } else {
      lbStage.innerHTML = `<img src="${mediaUrl}" alt="">`;
    }

    const engCls = isVid ? (it.engine || 'happywan') : 'banana';
    $('lbBadges').innerHTML = isVid
      ? `<span class="mbadge ${engCls}">${ENGINE_LABELS[it.engine] || '🎬'} · ${it.duration}с · ${it.resolution}</span>`
      : `<span class="mbadge banana">🍌 Nano Banana ${it.tier === 'pro' ? 'Pro' : 'Flash'}</span><span class="mbadge">${escapeHtml(it.aspect_ratio)}</span>`;

    $('lbMeta').textContent = `${fmtDate(it.created_at)} · $${Number(it.price_usd || 0).toFixed(2)}` + (it.model_used ? ` · ${it.model_used}` : '');
    $('lbPrompt').textContent = it.prompt || 'Без промпта';

    if (doneUps.length) {
      $('lbVersions').innerHTML = `
        <button class="chip ${!cmpUp && mediaUrl === it.video_url ? 'active' : ''}" data-ver="orig">Оригинал</button>
        ${doneUps.map(u => `<button class="chip ${!cmpUp && mediaUrl === u.video_url ? 'active' : ''}" data-ver="${u.id}">✨ ${escapeHtml(u.target)}</button>`).join('')}
        <button class="chip ${cmpUp ? 'active' : ''}" data-lcmp="${doneUps[0].id}">↔ До / После</button>
      `;
      $('lbVersions').querySelectorAll('[data-ver]').forEach(b => {
        b.addEventListener('click', () => {
          state.lbCompareUpId = null;
          if (b.dataset.ver === 'orig') { state.lbVersionUrl = it.video_url; state.lbDownloadUrl = it.download_url; }
          else {
            const u = doneUps.find(x => x.id === b.dataset.ver);
            state.lbVersionUrl = u?.video_url;
            state.lbDownloadUrl = u?.download_url;
          }
          renderLightbox();
        });
      });
      $('lbVersions').querySelector('[data-lcmp]')?.addEventListener('click', e => {
        const uid = e.currentTarget.dataset.lcmp;
        state.lbCompareUpId = state.lbCompareUpId === uid ? null : uid;
        renderLightbox();
      });
    } else {
      $('lbVersions').innerHTML = '';
    }

    const canUpscale = !!state.me?.upscale_enabled;
    $('lbActions').innerHTML = `
      ${dlUrl ? `<a class="btn-primary ${isVid ? '' : 'banana'}" style="margin-top:0;padding:11px;text-decoration:none" href="${dlUrl}" download>⬇ Скачать оригинал</a>` : ''}
      ${isVid ? `<button class="btn-xs accent" style="justify-content:center;padding:10px" id="lbContinue">🎞 Продолжить сцену (последний кадр)</button>` : `<button class="btn-primary" style="margin-top:0;padding:11px" id="lbToVideo">🎬 Отправить кадр в видео</button><button class="btn-xs gold" style="justify-content:center;padding:9px" id="lbToEdit">✏️ Править в Nano Banana</button>`}
      ${isVid && canUpscale ? `<div style="display:flex;gap:6px"><button class="btn-xs gold" style="flex:1;justify-content:center;padding:9px" id="lbUp1080">✨ 1080p</button><button class="btn-xs gold" style="flex:1;justify-content:center;padding:9px" id="lbUp4k">✨ 4K</button></div>` : ''}
      <div style="display:flex;gap:6px">
        <button class="btn-xs" style="flex:1;justify-content:center;padding:8px" id="lbCopy">Копировать</button>
        ${isVid ? `<button class="btn-xs" style="padding:8px 10px" id="lbRepeat">🔁</button>` : ''}
        <button class="btn-xs ${it.favorite ? 'gold' : ''}" style="padding:8px 11px" id="lbFav">${it.favorite ? '⭐' : '☆'}</button>
      </div>
    `;

    $('lbCopy')?.addEventListener('click', () => copyText(it.prompt || ''));
    $('lbFav')?.addEventListener('click', () => toggleFav(it));
    $('lbRepeat')?.addEventListener('click', () => repeatVideoParams(it));
    $('lbContinue')?.addEventListener('click', e => continueSceneFromVideo(it.id, e.currentTarget));
    $('lbToVideo')?.addEventListener('click', () => sendImageToVideo(it));
    $('lbToEdit')?.addEventListener('click', () => sendImageToBananaEdit(it));
    $('lbUp1080')?.addEventListener('click', e => startUpscale(it.id, '1080p', e.currentTarget));
    $('lbUp4k')?.addEventListener('click', e => startUpscale(it.id, '2160p', e.currentTarget));
  }

  $('lbClose').addEventListener('click', closeLightbox);
  $('lightbox').addEventListener('click', e => { if (e.target === $('lightbox')) closeLightbox(); });
  $('lbPrev').addEventListener('click', () => {
    if (!state.lbList.length) return;
    state.lbIndex = (state.lbIndex - 1 + state.lbList.length) % state.lbList.length;
    state.lbVersionUrl = null; state.lbDownloadUrl = null; state.lbCompareUpId = null;
    renderLightbox();
  });
  $('lbNext').addEventListener('click', () => {
    if (!state.lbList.length) return;
    state.lbIndex = (state.lbIndex + 1) % state.lbList.length;
    state.lbVersionUrl = null; state.lbDownloadUrl = null; state.lbCompareUpId = null;
    renderLightbox();
  });
  window.addEventListener('keydown', e => {
    if (!$('lightbox').classList.contains('open')) return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') $('lbPrev').click();
    if (e.key === 'ArrowRight') $('lbNext').click();
  });

  // ---------------- Loading & Live Polling ----------------
  let pollTimer = null;
  let tickTimer = null;

  async function loadVault() {
    const [rV, rI] = await Promise.all([api('/api/tasks'), api('/api/images')]);
    if (rV.ok) state.videos = await rV.json();
    if (rI.ok) state.images = await rI.json();
    const hasActive = renderActiveQueue();
    renderInlineStatus();
    renderCinemaStage();
    renderVault();
    return hasActive;
  }

  function ensurePolling() {
    if (!tickTimer) {
      tickTimer = setInterval(() => {
        const still = renderActiveQueue();
        renderInlineStatus();
        if (!still) { clearInterval(tickTimer); tickTimer = null; }
      }, 1000);
    }
    if (pollTimer) return;
    pollTimer = setInterval(async () => {
      try {
        const hadKeys = new Set(state.activeTracked.keys());
        const stillActive = await loadVault();
        for (const key of hadKeys) {
          const [p, id] = key.split(':');
          if (p === 'v') {
            const v = state.videos.find(x => x.id === id);
            if (v && (v.status === 'done' || v.status === 'failed')) {
              state.activeTracked.delete(key);
              if (v.status === 'done') { state.stageKey = `video:${v.id}`; renderCinemaStage(); }
              haptic(v.status === 'done' ? 'success' : 'error');
              toast(v.status === 'done' ? `${ENGINE_LABELS[v.engine] || '🎬 Видео'} готово!` : '❌ ' + (v.error || 'ошибка'));
            }
          } else if (p === 'i') {
            const im = state.images.find(x => x.id === id);
            if (im && (im.status === 'done' || im.status === 'failed')) {
              state.activeTracked.delete(key);
              if (im.status === 'done') { state.stageKey = `image:${im.id}`; renderCinemaStage(); }
              haptic(im.status === 'done' ? 'success' : 'error');
              toast(im.status === 'done' ? '🍌 Nano Banana готов!' : '❌ ' + (im.error || 'ошибка'));
            }
          } else if (p === 'u') {
            for (const v of state.videos) {
              const u = (v.upscales || []).find(x => x.id === id);
              if (u && (u.status === 'done' || u.status === 'failed')) {
                state.activeTracked.delete(key);
                haptic(u.status === 'done' ? 'success' : 'error');
                toast(u.status === 'done' ? `✨ Апскейл ${u.target} готов!` : '❌ Апскейл: ' + (u.error || 'ошибка'));
              }
            }
          }
        }
        if (!stillActive) {
          clearInterval(pollTimer);
          pollTimer = null;
          const rm = await api('/api/me');
          if (rm.ok) { state.me = await rm.json(); renderVault(); }
        }
      } catch (_) {}
    }, 3500);
  }

  $('refreshBtn').addEventListener('click', async () => { haptic('light'); await loadVault(); toast('Студия обновлена'); });

  // ---------------- Desktop Web Login Gate ----------------
  async function showLoginGate(msg = '') {
    $('loginGate').classList.add('show');
    if (msg) $('loginErr').textContent = msg;
    try {
      const r = await fetch('/api/public-info');
      if (r.ok) {
        const info = await r.json();
        if (info.bot_username) {
          $('loginBotLink').innerHTML = `<a href="https://t.me/${escapeHtml(info.bot_username)}" target="_blank" style="color:#a78bfa;font-weight:700">@${escapeHtml(info.bot_username)}</a>`;
        }
      }
    } catch (_) {}
    $('loginCodeInput').focus();
  }

  async function submitLoginCode() {
    const code = $('loginCodeInput').value.replace(/\D/g, '');
    if (code.length !== 6) { $('loginErr').textContent = 'Нужно ровно 6 цифр кода из /web'; return; }
    $('loginSubmitBtn').disabled = true;
    $('loginErr').textContent = '';
    try {
      const r = await fetch('/api/auth/code', {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      if (!r.ok) {
        let d = 'Неверный код';
        try { d = (await r.json()).detail || d; } catch (_) {}
        throw new Error(d);
      }
      $('loginGate').classList.remove('show');
      toast('Добро пожаловать в Cinema Studio 3.0 ✨');
      await init();
    } catch (err) {
      $('loginErr').textContent = err.message;
    } finally {
      $('loginSubmitBtn').disabled = false;
    }
  }

  $('loginCodeInput').addEventListener('input', e => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
    e.target.value = digits.length > 3 ? digits.slice(0, 3) + ' ' + digits.slice(3) : digits;
    if (digits.length === 6) submitLoginCode();
  });
  $('loginSubmitBtn').addEventListener('click', submitLoginCode);
  $('logoutBtn').addEventListener('click', async () => {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
    location.reload();
  });

  // ---------------- Boot ----------------
  async function init() {
    const urlParams = new URLSearchParams(location.search);
    const authErr = urlParams.get('auth_error');
    if (authErr) history.replaceState({}, '', '/');

    const r = await api('/api/me');
    if (r.status === 401) {
      $('userLine').textContent = 'Требуется вход через бота (/web)';
      const errMsg = authErr === 'expired' ? 'Ссылка устарела — отправь /web снова' : authErr === 'denied' ? 'Доступ закрыт' : '';
      showLoginGate(errMsg);
      return;
    }
    if (r.status === 403) { $('userLine').textContent = 'Доступ закрыт'; return; }
    if (!r.ok) { $('userLine').textContent = 'Ошибка подключения'; return; }

    const me = await r.json();
    state.me = me;

    const modeBadge = me.auth_mode === 'web' ? '💻 ПК' : me.auth_mode === 'dev' ? '🧪 Dev' : '📱 TG';
    $('userLine').textContent = `${me.first_name || 'Creator'} · ${modeBadge}`;
    if (me.auth_mode === 'web') $('logoutBtn').style.display = 'grid';

    $('epHappy').classList.toggle('on', !!me.happywan_enabled);
    $('epKling').classList.toggle('on', !!me.kling_enabled);
    $('epSeedance').classList.toggle('on', !!me.seedance_enabled);
    $('epBanana').classList.toggle('on', !!me.nano_banana_enabled);
    $('epDirector').classList.toggle('on', !!me.director_enabled);

    $('engineDeck').querySelectorAll('.eng-card').forEach(card => {
      const en = me.engines?.[card.dataset.eng]?.enabled;
      card.classList.toggle('ready', !!en);
    });

    if (me.max_prompt) {
      $('videoPrompt').maxLength = me.max_prompt;
      $('videoPromptCount').textContent = `0 / ${me.max_prompt}`;
    }

    setEngine('happywan');
    recalcNanoPrice();

    const hasActive = await loadVault();
    if (hasActive) ensurePolling();
  }

  init().catch(() => { $('userLine').textContent = 'Сервер не отвечает'; });
})();
