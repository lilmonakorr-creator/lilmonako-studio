(() => {
  const tg = window.Telegram?.WebApp;
  const $ = id => document.getElementById(id);

  // Telegram Mini App initialization
  try {
    tg?.ready?.();
    tg?.expand?.();
    tg?.setHeaderColor?.('#07080d');
    tg?.setBackgroundColor?.('#07080d');
  } catch (_) {}

  const initData = tg?.initData || '';

  const api = (path, opts = {}) => {
    const headers = { ...(opts.headers || {}) };
    if (initData) headers['X-Telegram-Init-Data'] = initData;
    return fetch(path, {
      credentials: 'same-origin',
      ...opts,
      headers,
    });
  };

  // ---------------- State ----------------
  const state = {
    me: null,
    mode: 'video',          // 'video' | 'image'
    mobileView: 'create',   // 'create' | 'gallery'
    filter: 'all',          // 'all' | 'video' | 'image' | 'upscaled' | 'fav'
    search: '',

    // Video composer
    videoPhotos: [],        // Array<{ kind: 'file', file, url } | { kind: 'linked', id, url, label }>
    videoAudios: [],        // Array<{ file, url }>
    videoRes: '720P',
    videoStyle: 'cinematic',
    videoUndoPrompt: null,

    // Nano Banana composer
    nanoPhotos: [],         // Array<{ kind: 'file', file, url } | { kind: 'linked', id, url, label }>
    nanoTier: 'standard',
    nanoRes: '1K',
    nanoStyle: 'cinematic',
    nanoUndoPrompt: null,

    // Gallery data
    videos: [],
    images: [],
    activeTracked: new Map(), // id -> { startedAt }

    // Lightbox
    lbList: [],
    lbIndex: -1,
    lbVersionUrl: null,
    lbDownloadUrl: null,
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
    const s = Math.max(0, sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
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

  // ---------------- Mode & Mobile Navigation ----------------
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
    btn.addEventListener('click', () => {
      haptic('light');
      setMode(btn.dataset.setMode);
    });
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

  // ---------------- Pricing ----------------
  function recalcVideoPrice() {
    const prices = state.me?.prices || { '480P': 0.068, '720P': 0.14, '1080P': 0.28 };
    const sec = Number($('duration').value) || 5;
    const val = (prices[state.videoRes] ?? 0) * sec;
    $('videoPriceLine').textContent = '$' + val.toFixed(2);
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
    const max = state.me?.max_prompt || 20000;
    $('videoPromptCount').textContent = `${$('videoPrompt').value.length} / ${max}`;
  });

  $('nanoPrompt').addEventListener('input', () => {
    $('nanoPromptCount').textContent = String($('nanoPrompt').value.length);
  });

  // Resolution pills (Video)
  $('resPills').addEventListener('click', e => {
    const btn = e.target.closest('[data-res]');
    if (!btn) return;
    haptic('light');
    state.videoRes = btn.dataset.res;
    $('resPills').querySelectorAll('.seg-pill').forEach(p => p.classList.toggle('active', p === btn));
    recalcVideoPrice();
  });

  // Nano tier & res pills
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

  // Director style chips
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

  // ---------------- Pro File Upload: Additive, Drag & Drop, Ctrl+V, Reorder ----------------
  function addPhotos(targetList, files, maxCount) {
    let added = 0;
    for (const file of files) {
      if (!file.type.startsWith('image/') && !/\.(jpg|jpeg|png|webp|gif|bmp)$/i.test(file.name)) continue;
      if (targetList.length >= maxCount) {
        toast(`Максимум ${maxCount} фото`);
        break;
      }
      // Если вставили из буфера без имени — дадим расширение
      const safeFile = file.name ? file : new File([file], `paste_${Date.now()}.png`, { type: file.type || 'image/png' });
      targetList.push({ kind: 'file', file: safeFile, url: URL.createObjectURL(safeFile) });
      added++;
    }
    return added;
  }

  function addAudios(files) {
    let added = 0;
    for (const file of files) {
      if (!file.type.startsWith('audio/') && !/\.(mp3|wav)$/i.test(file.name)) continue;
      state.videoAudios.push({ file, url: URL.createObjectURL(file) });
      added++;
    }
    return added;
  }

  function renderPhotoList(list, containerEl) {
    containerEl.innerHTML = list.map((item, idx) => `
      <div class="thumb">
        <img src="${item.url}" alt="">
        <span class="thumb-badge ${item.kind === 'linked' ? 'banana' : ''}">${item.kind === 'linked' ? '🍌' : idx + 1}</span>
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
        const dir = Number(b.dataset.mv);
        const j = i + dir;
        if (j < 0 || j >= list.length) return;
        [list[i], list[j]] = [list[j], list[i]];
        renderPhotoList(list, containerEl);
      });
    });
  }

  function renderAudioList() {
    const el = $('videoAudioList');
    el.innerHTML = state.videoAudios.map((a, idx) => `
      <div class="audio-chip">
        <div class="audio-chip-top">
          <span class="audio-chip-name">🎵 ${escapeHtml(a.file.name)}</span>
          <button type="button" class="btn-xs danger" data-rma="${idx}" style="padding:3px 7px">×</button>
        </div>
        <audio controls preload="metadata" src="${a.url}"></audio>
      </div>
    `).join('');

    el.querySelectorAll('[data-rma]').forEach(b => {
      b.addEventListener('click', () => {
        const i = Number(b.dataset.rma);
        const [rem] = state.videoAudios.splice(i, 1);
        if (rem) URL.revokeObjectURL(rem.url);
        renderAudioList();
      });
    });
  }

  function bindDropZone(zoneEl, onFiles) {
    ['dragenter', 'dragover'].forEach(ev => {
      zoneEl.addEventListener(ev, e => {
        e.preventDefault();
        e.stopPropagation();
        zoneEl.classList.add('dragover');
      });
    });
    ['dragleave', 'drop'].forEach(ev => {
      zoneEl.addEventListener(ev, e => {
        e.preventDefault();
        e.stopPropagation();
        zoneEl.classList.remove('dragover');
      });
    });
    zoneEl.addEventListener('drop', e => {
      const files = [...(e.dataTransfer?.files || [])];
      if (files.length) onFiles(files);
    });
  }

  $('videoPhotos').addEventListener('change', e => {
    const added = addPhotos(state.videoPhotos, [...(e.target.files || [])], state.me?.max_files || 10);
    if (added) renderPhotoList(state.videoPhotos, $('videoThumbs'));
    e.target.value = '';
  });

  $('videoAudios').addEventListener('change', e => {
    const added = addAudios([...(e.target.files || [])]);
    if (added) renderAudioList();
    e.target.value = '';
  });

  $('nanoPhotos').addEventListener('change', e => {
    const added = addPhotos(state.nanoPhotos, [...(e.target.files || [])], 6);
    if (added) renderPhotoList(state.nanoPhotos, $('nanoThumbs'));
    e.target.value = '';
  });

  bindDropZone($('videoPhotoDrop'), files => {
    const imgs = files.filter(f => f.type.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif|bmp)$/i.test(f.name));
    const auds = files.filter(f => f.type.startsWith('audio/') || /\.(mp3|wav)$/i.test(f.name));
    if (imgs.length && addPhotos(state.videoPhotos, imgs, state.me?.max_files || 10)) {
      renderPhotoList(state.videoPhotos, $('videoThumbs'));
      toast(`Добавлено фото: ${imgs.length}`);
    }
    if (auds.length && addAudios(auds)) {
      renderAudioList();
      toast(`Добавлено аудио: ${auds.length}`);
    }
  });

  bindDropZone($('videoAudioDrop'), files => {
    if (addAudios(files)) {
      renderAudioList();
      toast(`Трек добавлен`);
    }
  });

  bindDropZone($('nanoPhotoDrop'), files => {
    if (addPhotos(state.nanoPhotos, files, 6)) {
      renderPhotoList(state.nanoPhotos, $('nanoThumbs'));
      toast(`Референс добавлен в Nano Banana`);
    }
  });

  // Global Ctrl+V clipboard image paste (Desktop Pro!)
  window.addEventListener('paste', e => {
    if ($('loginGate').classList.contains('show')) return;
    const items = [...(e.clipboardData?.items || [])];
    const imageFiles = [];
    for (const item of items) {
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
        toast('Фото вставлено из буфера (HappyWan)');
      }
    }
  });

  // ---------------- Pipeline Handoff: Nano Banana <-> HappyWan ----------------
  function sendImageToVideo(imgItem) {
    if (!imgItem?.image_url) return;
    if (!state.videoPhotos.some(x => x.kind === 'linked' && x.id === imgItem.id)) {
      state.videoPhotos.unshift({
        kind: 'linked',
        id: imgItem.id,
        url: imgItem.image_url,
        label: 'Nano Banana',
      });
      renderPhotoList(state.videoPhotos, $('videoThumbs'));
    }
    if (!$('videoPrompt').value.trim() && imgItem.prompt) {
      $('videoPrompt').value = imgItem.prompt;
      $('videoPromptCount').textContent = `${imgItem.prompt.length} / ${state.me?.max_prompt || 20000}`;
    }
    closeLightbox();
    setMode('video');
    setMobileView('create');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    haptic('success');
    toast('🍌 Кадр добавлен в HappyWan — нажми «Создать видео»');
  }

  function sendImageToBananaEdit(imgItem) {
    if (!imgItem?.image_url) return;
    if (!state.nanoPhotos.some(x => x.kind === 'linked' && x.id === imgItem.id)) {
      state.nanoPhotos.unshift({
        kind: 'linked',
        id: imgItem.id,
        url: imgItem.image_url,
        label: 'Референс',
      });
      renderPhotoList(state.nanoPhotos, $('nanoThumbs'));
    }
    closeLightbox();
    setMode('image');
    setMobileView('create');
    $('nanoPrompt').focus();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    toast('🍌 Кадр загружен для редактирования в Nano Banana');
  }

  // ---------------- AI Director (Gemini) ----------------
  async function runDirector(targetMode, directorMode) {
    const isVideo = targetMode === 'video';
    const promptEl = isVideo ? $('videoPrompt') : $('nanoPrompt');
    const tipEl = isVideo ? $('videoDirectorTip') : $('imageDirectorTip');
    const ideasEl = isVideo ? $('videoIdeasList') : null;
    const undoBtn = isVideo ? $('undoVideoPrompt') : $('undoImagePrompt');
    const photoList = isVideo ? state.videoPhotos : state.nanoPhotos;

    const btn = isVideo
      ? (directorMode === 'ideas' ? $('aiIdeasVideo') : $('aiEnhanceVideo'))
      : $('aiEnhanceImage');

    if (!state.me?.director_enabled) {
      toast('Добавь GEMINI_API_KEY в Railway Variables для AI-режиссёра');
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
            $('videoPromptCount').textContent = `${promptEl.value.length} / ${state.me?.max_prompt || 20000}`;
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
        if (data.tip) {
          tipEl.textContent = '🎬 ' + data.tip;
          tipEl.classList.add('show');
        }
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

  // ---------------- Submit Video (HappyWan) ----------------
  $('startVideoBtn').addEventListener('click', async () => {
    const prompt = $('videoPrompt').value.trim();
    if (!state.videoPhotos.length && !prompt) {
      toast('Добавь фото или напиши промпт');
      haptic('error');
      return;
    }

    const btn = $('startVideoBtn');
    btn.disabled = true;

    const fd = new FormData();
    const linkedIds = state.videoPhotos.filter(p => p.kind === 'linked').map(p => p.id);
    if (linkedIds.length) fd.append('source_image_ids', JSON.stringify(linkedIds));
    state.videoPhotos.filter(p => p.kind === 'file').forEach(p => fd.append('photos', p.file));
    state.videoAudios.forEach(a => fd.append('audios', a.file));
    fd.append('prompt', prompt);
    fd.append('duration', $('duration').value);
    fd.append('resolution', state.videoRes);
    fd.append('audio', $('audioOut').checked ? '1' : '0');

    try {
      const r = await api('/api/tasks', { method: 'POST', body: fd });
      if (!r.ok) {
        let d = 'Ошибка ' + r.status;
        try { d = (await r.json()).detail || d; } catch (_) {}
        throw new Error(d);
      }
      const task = await r.json();
      state.activeTracked.set(`v:${task.id}`, { startedAt: Date.now() });
      haptic('success');
      toast(`🎬 Видео в очереди (≈ $${Number(task.price_usd).toFixed(2)})`);
      await loadVault();
      if (window.innerWidth <= 960) setMobileView('gallery');
      ensurePolling();
    } catch (err) {
      toast(err.message);
      haptic('error');
    } finally {
      btn.disabled = false;
    }
  });

  // ---------------- Submit Image (Nano Banana) ----------------
  $('startImageBtn').addEventListener('click', async () => {
    const prompt = $('nanoPrompt').value.trim();
    if (!prompt) {
      toast('Напиши промпт для Nano Banana');
      haptic('error');
      return;
    }

    const btn = $('startImageBtn');
    btn.disabled = true;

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
      state.activeTracked.set(`i:${job.id}`, { startedAt: Date.now() });
      haptic('success');
      toast(`🍌 Nano Banana запущен`);
      await loadVault();
      if (window.innerWidth <= 960) setMobileView('gallery');
      ensurePolling();
    } catch (err) {
      toast(err.message);
      haptic('error');
    } finally {
      btn.disabled = false;
    }
  });

  // ---------------- Upscale ----------------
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

  // ---------------- Favorite & Delete ----------------
  async function toggleFav(item) {
    const url = item.kind === 'video'
      ? `/api/tasks/${item.id}/favorite`
      : `/api/images/${item.id}/favorite`;
    const r = await api(url, { method: 'PATCH' });
    if (!r.ok) return;
    const data = await r.json();
    item.favorite = !!data.favorite;
    haptic('light');
    toast(item.favorite ? '⭐ В избранном (защищено от автоочистки)' : 'Убрано из избранного');
    renderVault();
    if ($('lightbox').classList.contains('open')) renderLightbox();
  }

  async function deleteItem(item, btn) {
    // 2-клик защита от случайного удаления без confirm()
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
    if (!r.ok) {
      toast('Не удалось удалить');
      return;
    }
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
        active.push({ key, kind: 'video', label: v.status === 'running' ? 'Рендер HappyWan' : 'В очереди HappyWan', prompt: v.prompt || 'Видео по фото', badge: `${v.duration}с · ${v.resolution}`, est: 90 });
      }
      for (const u of (v.upscales || [])) {
        if (u.status === 'queued' || u.status === 'running') {
          const key = `u:${u.id}`;
          if (!state.activeTracked.has(key)) state.activeTracked.set(key, { startedAt: u.created_at * 1000 });
          active.push({ key, kind: 'upscale', label: `Апскейл ${u.target}`, prompt: v.prompt || 'Улучшение качества', badge: 'SeedVR2', est: 70 });
        }
      }
    }

    for (const im of state.images) {
      if (im.status === 'queued' || im.status === 'running') {
        const key = `i:${im.id}`;
        if (!state.activeTracked.has(key)) state.activeTracked.set(key, { startedAt: im.created_at * 1000 });
        active.push({ key, kind: 'image', label: im.status === 'running' ? 'Рисует Nano Banana' : 'Очередь Nano Banana', prompt: im.prompt, badge: im.tier === 'pro' ? 'Pro' : 'Flash', est: 18 });
      }
    }

    const totalActive = active.length;
    $('dockBadge').textContent = totalActive > 0 ? String(totalActive) : '';

    if (!totalActive) {
      box.innerHTML = '';
      return false;
    }

    const now = Date.now();
    box.innerHTML = active.map(a => {
      const tr = state.activeTracked.get(a.key);
      const elapsed = Math.max(0, Math.floor((now - (tr?.startedAt || now)) / 1000));
      const pct = Math.min(92, Math.max(10, Math.round((elapsed / a.est) * 85) + 10));
      return `
        <div class="job-live-card ${a.kind === 'image' ? 'banana' : ''}">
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
    const upscaledCnt = state.videos.filter(v => (v.upscales || []).some(u => u.status === 'done')).length;
    const favCnt = all.filter(x => x.favorite).length;

    $('cntAll').textContent = all.length;
    $('cntVideo').textContent = state.videos.length;
    $('cntImage').textContent = state.images.length;
    $('cntUp').textContent = upscaledCnt;
    $('cntFav').textContent = favCnt;

    const totalItems = state.videos.length + state.images.length;
    const spent = state.me?.spent_usd ?? 0;
    $('statChip').textContent = `${totalItems} · $${Number(spent).toFixed(2)}`;

    const items = getFilteredItems();
    const grid = $('galleryGrid');

    if (!items.length) {
      grid.innerHTML = `
        <div class="empty-vault">
          <h3>${all.length ? 'Ничего не найдено по фильтру' : 'Медиатека пока пуста'}</h3>
          <p>${all.length ? 'Попробуй другой фильтр или очисти поиск.' : 'Сгенерируй кадр в 🍌 Nano Banana или запусти первое видео в 🎬 HappyWan слева.'}</p>
        </div>
      `;
      return;
    }

    const canUpscale = !!state.me?.upscale_enabled;

    grid.innerHTML = items.map((it, idx) => {
      const isVid = it.kind === 'video';
      const doneUps = isVid ? (it.upscales || []).filter(u => u.status === 'done') : [];
      const bestUp = doneUps[0];

      let mediaHtml = '';
      if (it.status === 'done') {
        if (isVid && it.video_url) {
          mediaHtml = `<video muted loop playsinline preload="metadata" src="${it.video_url}"></video>`;
        } else if (!isVid && it.image_url) {
          mediaHtml = `<img loading="lazy" src="${it.image_url}" alt="">`;
        }
      } else if (it.status === 'failed') {
        mediaHtml = `<div class="stage-placeholder error"><strong>Ошибка</strong><small>${escapeHtml((it.error || '').slice(0, 120))}</small></div>`;
      } else {
        mediaHtml = `<div class="stage-placeholder"><span class="spinner" style="width:24px;height:24px"></span><small>${it.status === 'running' ? 'Генерация…' : 'В очереди…'}</small></div>`;
      }

      const badges = isVid
        ? `<span class="mbadge video">🎬 ${it.duration}с · ${it.resolution}</span>${bestUp ? `<span class="mbadge up4k">✨ ${escapeHtml(bestUp.target)}</span>` : ''}`
        : `<span class="mbadge banana">🍌 ${it.tier === 'pro' ? 'Pro' : 'Flash'}</span><span class="mbadge">${escapeHtml(it.aspect_ratio)}</span>`;

      let actions = '';
      if (it.status === 'done') {
        if (isVid) {
          actions = `
            ${it.download_url ? `<a class="btn-xs" href="${it.download_url}" download><svg viewBox="0 0 24 24"><path d="M12 3v12m0 0l-4-4m4 4l4-4M4 19h16"/></svg>Скачать</a>` : ''}
            ${canUpscale ? `<button class="btn-xs gold" data-up="${it.id}" data-target="1080p">✨ 1080p</button><button class="btn-xs gold" data-up="${it.id}" data-target="2160p">4K</button>` : ''}
            <button class="btn-xs" data-repeat="${it.id}">Повторить</button>
          `;
        } else {
          actions = `
            <button class="btn-xs accent" data-to-video="${it.id}">→ В видео</button>
            <button class="btn-xs gold" data-to-edit="${it.id}">✏️ Править</button>
            ${it.download_url ? `<a class="btn-xs" href="${it.download_url}" download><svg viewBox="0 0 24 24"><path d="M12 3v12m0 0l-4-4m4 4l4-4M4 19h16"/></svg></a>` : ''}
          `;
        }
      }

      const upStrip = isVid && (it.upscales || []).length ? `
        <div class="upscale-strip">
          ${it.upscales.map(u => `
            <div class="up-row">
              <strong>✨ ${escapeHtml(u.target)}</strong>
              ${u.status === 'done'
                ? `<div style="display:flex;gap:6px"><button class="btn-xs" style="padding:3px 8px" data-open-up="${it.id}" data-up-id="${u.id}">Смотреть</button><a class="btn-xs gold" style="padding:3px 8px" href="${u.download_url}" download>Скачать</a></div>`
                : u.status === 'failed'
                  ? `<span style="color:#fda4af">${escapeHtml((u.error || 'ошибка').slice(0, 50))}</span>`
                  : `<span style="display:inline-flex;align-items:center;gap:5px"><span class="spinner" style="width:11px;height:11px"></span>улучшаем…</span>`
              }
            </div>
          `).join('')}
        </div>
      ` : '';

      return `
        <article class="media-card" style="animation-delay:${Math.min(idx * 35, 220)}ms" data-card-kind="${it.kind}" data-card-id="${it.id}">
          <div class="media-stage" data-open-lb="${idx}">
            ${mediaHtml}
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
              <span>·</span>
              <span>$${Number(it.price_usd || 0).toFixed(2)}</span>
              ${!isVid && it.provider ? `<span>· ${escapeHtml(it.provider)}</span>` : ''}
            </div>
            ${it.status === 'failed' && it.error ? `<div class="card-err">${escapeHtml(it.error)}</div>` : ''}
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

    // Hover preview play for videos on desktop
    grid.querySelectorAll('.media-stage video').forEach(v => {
      v.addEventListener('mouseenter', () => v.play().catch(() => {}));
      v.addEventListener('mouseleave', () => { v.pause(); v.currentTime = 0; });
    });

    // Bind events
    grid.querySelectorAll('[data-open-lb]').forEach(el => {
      el.addEventListener('click', e => {
        if (e.target.closest('[data-fav]')) return;
        const item = items[Number(el.dataset.openLb)];
        if (item?.status === 'done') openLightbox(items, Number(el.dataset.openLb));
      });
    });

    grid.querySelectorAll('[data-fav]').forEach(b => {
      b.addEventListener('click', e => {
        e.stopPropagation();
        toggleFav(items[Number(b.dataset.fav)]);
      });
    });

    grid.querySelectorAll('[data-del]').forEach(b => {
      b.addEventListener('click', () => deleteItem(items[Number(b.dataset.del)], b));
    });

    grid.querySelectorAll('[data-up]').forEach(b => {
      b.addEventListener('click', () => startUpscale(b.dataset.up, b.dataset.target, b));
    });

    grid.querySelectorAll('[data-open-up]').forEach(b => {
      b.addEventListener('click', () => {
        const idx = items.findIndex(x => x.kind === 'video' && x.id === b.dataset.openUp);
        if (idx >= 0) {
          const up = (items[idx].upscales || []).find(u => u.id === b.dataset.upId);
          openLightbox(items, idx, up?.video_url, up?.download_url);
        }
      });
    });

    grid.querySelectorAll('[data-repeat]').forEach(b => {
      b.addEventListener('click', () => {
        const item = state.videos.find(x => x.id === b.dataset.repeat);
        if (!item) return;
        $('videoPrompt').value = item.prompt || '';
        $('videoPrompt').dispatchEvent(new Event('input'));
        $('duration').value = item.duration;
        $('durVal').textContent = item.duration;
        state.videoRes = item.resolution;
        $('resPills').querySelectorAll('.seg-pill').forEach(p => p.classList.toggle('active', p.dataset.res === item.resolution));
        recalcVideoPrice();
        setMode('video');
        setMobileView('create');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        toast('Параметры подставлены 🎬');
      });
    });

    grid.querySelectorAll('[data-to-video]').forEach(b => {
      b.addEventListener('click', () => {
        const img = state.images.find(x => x.id === b.dataset.toVideo);
        if (img) sendImageToVideo(img);
      });
    });

    grid.querySelectorAll('[data-to-edit]').forEach(b => {
      b.addEventListener('click', () => {
        const img = state.images.find(x => x.id === b.dataset.toEdit);
        if (img) sendImageToBananaEdit(img);
      });
    });
  }

  // Filter tabs & search
  $('filterTabs').addEventListener('click', e => {
    const tab = e.target.closest('[data-filter]');
    if (!tab) return;
    haptic('light');
    state.filter = tab.dataset.filter;
    $('filterTabs').querySelectorAll('.ftab').forEach(t => t.classList.toggle('active', t === tab));
    renderVault();
  });

  $('searchInput').addEventListener('input', e => {
    state.search = e.target.value;
    renderVault();
  });

  // ---------------- Lightbox ----------------
  function openLightbox(list, index, overrideUrl = null, overrideDl = null) {
    state.lbList = list.filter(x => x.status === 'done');
    const targetItem = list[index];
    state.lbIndex = state.lbList.findIndex(x => x.kind === targetItem.kind && x.id === targetItem.id);
    if (state.lbIndex < 0) return;
    state.lbVersionUrl = overrideUrl;
    state.lbDownloadUrl = overrideDl;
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
    const mediaUrl = state.lbVersionUrl || (isVid ? it.video_url : it.image_url);
    const dlUrl = state.lbDownloadUrl || it.download_url;

    $('lbStage').innerHTML = isVid
      ? `<video controls autoplay playsinline src="${mediaUrl}"></video>`
      : `<img src="${mediaUrl}" alt="">`;

    $('lbBadges').innerHTML = isVid
      ? `<span class="mbadge video">🎬 HappyWan · ${it.duration}с · ${it.resolution}</span>`
      : `<span class="mbadge banana">🍌 Nano Banana ${it.tier === 'pro' ? 'Pro' : 'Flash'}</span><span class="mbadge">${escapeHtml(it.aspect_ratio)}</span>`;

    $('lbMeta').textContent = `${fmtDate(it.created_at)} · $${Number(it.price_usd || 0).toFixed(2)}` + (it.model_used ? ` · ${it.model_used}` : '');
    $('lbPrompt').textContent = it.prompt || 'Без промпта';

    // Version switcher (Original vs Upscales)
    const doneUps = isVid ? (it.upscales || []).filter(u => u.status === 'done' && u.video_url) : [];
    if (doneUps.length) {
      $('lbVersions').innerHTML = `
        <button class="chip ${mediaUrl === it.video_url ? 'active' : ''}" data-ver-url="${it.video_url}" data-ver-dl="${it.download_url}">Оригинал ${it.resolution}</button>
        ${doneUps.map(u => `<button class="chip ${mediaUrl === u.video_url ? 'active' : ''}" data-ver-url="${u.video_url}" data-ver-dl="${u.download_url}">✨ ${escapeHtml(u.target)}</button>`).join('')}
      `;
      $('lbVersions').querySelectorAll('[data-ver-url]').forEach(b => {
        b.addEventListener('click', () => {
          state.lbVersionUrl = b.dataset.verUrl;
          state.lbDownloadUrl = b.dataset.verDl;
          renderLightbox();
        });
      });
    } else {
      $('lbVersions').innerHTML = '';
    }

    const canUpscale = !!state.me?.upscale_enabled;
    $('lbActions').innerHTML = `
      ${dlUrl ? `<a class="btn-primary ${isVid ? '' : 'banana'}" style="margin-top:0;padding:12px;text-decoration:none" href="${dlUrl}" download>⬇ Скачать оригинал</a>` : ''}
      ${!isVid ? `<button class="btn-primary" style="margin-top:0;padding:12px" id="lbToVideo">🎬 Отправить кадр в видео HappyWan</button>` : ''}
      ${!isVid ? `<button class="btn-xs gold" style="justify-content:center;padding:10px" id="lbToEdit">✏️ Редактировать в Nano Banana</button>` : ''}
      ${isVid && canUpscale ? `<div style="display:flex;gap:6px"><button class="btn-xs gold" style="flex:1;justify-content:center;padding:10px" id="lbUp1080">✨ Апскейл 1080p</button><button class="btn-xs gold" style="flex:1;justify-content:center;padding:10px" id="lbUp4k">✨ Апскейл 4K</button></div>` : ''}
      <div style="display:flex;gap:6px">
        <button class="btn-xs" style="flex:1;justify-content:center;padding:9px" id="lbCopy">Копировать промпт</button>
        <button class="btn-xs ${it.favorite ? 'gold' : ''}" style="justify-content:center;padding:9px 12px" id="lbFav">${it.favorite ? '⭐ В избранном' : '☆ Избранное'}</button>
      </div>
    `;

    $('lbCopy')?.addEventListener('click', () => copyText(it.prompt || ''));
    $('lbFav')?.addEventListener('click', () => toggleFav(it));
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
    state.lbVersionUrl = null;
    state.lbDownloadUrl = null;
    renderLightbox();
  });
  $('lbNext').addEventListener('click', () => {
    if (!state.lbList.length) return;
    state.lbIndex = (state.lbIndex + 1) % state.lbList.length;
    state.lbVersionUrl = null;
    state.lbDownloadUrl = null;
    renderLightbox();
  });

  window.addEventListener('keydown', e => {
    if (!$('lightbox').classList.contains('open')) return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') $('lbPrev').click();
    if (e.key === 'ArrowRight') $('lbNext').click();
  });

  // ---------------- Data Loading & Live Polling ----------------
  let pollTimer = null;
  let tickTimer = null;

  async function loadVault() {
    const [rV, rI] = await Promise.all([api('/api/tasks'), api('/api/images')]);
    if (rV.ok) state.videos = await rV.json();
    if (rI.ok) state.images = await rI.json();
    const hasActive = renderActiveQueue();
    renderVault();
    return hasActive;
  }

  function ensurePolling() {
    if (!tickTimer) {
      tickTimer = setInterval(() => {
        if (!renderActiveQueue()) {
          clearInterval(tickTimer);
          tickTimer = null;
        }
      }, 1000);
    }
    if (pollTimer) return;
    pollTimer = setInterval(async () => {
      try {
        const hadKeys = new Set(state.activeTracked.keys());
        const stillActive = await loadVault();
        // Проверим завершившиеся для тоста
        for (const key of hadKeys) {
          const [p, id] = key.split(':');
          if (p === 'v') {
            const v = state.videos.find(x => x.id === id);
            if (v && (v.status === 'done' || v.status === 'failed')) {
              state.activeTracked.delete(key);
              haptic(v.status === 'done' ? 'success' : 'error');
              toast(v.status === 'done' ? '🎬 Видео готово!' : '❌ Видео: ' + (v.error || 'ошибка'));
            }
          } else if (p === 'i') {
            const im = state.images.find(x => x.id === id);
            if (im && (im.status === 'done' || im.status === 'failed')) {
              state.activeTracked.delete(key);
              haptic(im.status === 'done' ? 'success' : 'error');
              toast(im.status === 'done' ? '🍌 Фото Nano Banana готово!' : '❌ Nano Banana: ' + (im.error || 'ошибка'));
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
          // Обновим статистику расходов
          const rm = await api('/api/me');
          if (rm.ok) {
            state.me = await rm.json();
            renderVault();
          }
        }
      } catch (_) {}
    }, 3500);
  }

  $('refreshBtn').addEventListener('click', async () => {
    haptic('light');
    await loadVault();
    toast('Галерея обновлена');
  });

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
    if (code.length !== 6) {
      $('loginErr').textContent = 'Нужно ровно 6 цифр кода из /web';
      return;
    }
    $('loginSubmitBtn').disabled = true;
    $('loginErr').textContent = '';
    try {
      const r = await fetch('/api/auth/code', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      if (!r.ok) {
        let d = 'Неверный код';
        try { d = (await r.json()).detail || d; } catch (_) {}
        throw new Error(d);
      }
      $('loginGate').classList.remove('show');
      toast('Добро пожаловать в студию ✨');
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
      const errMsg = authErr === 'expired'
        ? 'Ссылка для входа устарела — запроси новую командой /web'
        : authErr === 'denied'
          ? 'Нет доступа (ID не в списке ALLOWED_TELEGRAM_IDS)'
          : '';
      showLoginGate(errMsg);
      return;
    }
    if (r.status === 403) {
      $('userLine').textContent = 'Доступ закрыт — попроси добавить твой Telegram ID';
      return;
    }
    if (!r.ok) {
      $('userLine').textContent = 'Ошибка подключения к серверу';
      return;
    }

    const me = await r.json();
    state.me = me;

    const modeBadge = me.auth_mode === 'web' ? '💻 ПК-сессия' : me.auth_mode === 'dev' ? '🧪 Локальный тест' : '📱 Telegram';
    $('userLine').textContent = `${me.first_name || 'Creator'} · ${modeBadge}`;
    if (me.auth_mode === 'web') $('logoutBtn').style.display = 'grid';

    // Engine status pills
    $('epHappy').classList.toggle('on', !!me.happywan_enabled);
    $('epBanana').classList.toggle('on', !!me.nano_banana_enabled);
    $('epDirector').classList.toggle('on', !!me.director_enabled);
    $('epUpscale').classList.toggle('on', !!me.upscale_enabled);

    if (me.min_duration) $('duration').min = me.min_duration;
    if (me.max_duration) $('duration').max = me.max_duration;
    $('duration').value = Math.min(5, Number($('duration').max) || 45);
    $('durVal').textContent = $('duration').value;

    if (me.max_prompt) {
      $('videoPrompt').maxLength = me.max_prompt;
      $('videoPromptCount').textContent = `0 / ${me.max_prompt}`;
    }

    recalcVideoPrice();
    recalcNanoPrice();

    const hasActive = await loadVault();
    if (hasActive) ensurePolling();
  }

  init().catch(() => {
    $('userLine').textContent = 'Сервер не отвечает';
  });
})();
