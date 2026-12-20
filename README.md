# Lilmonako Cinema Studio 3.0 — Web & Telegram AI Production Suite

Личная AI-киностудия для телефона (Telegram Mini App) и компьютера (вход через `/web` с Drag & Drop, `Ctrl+V` и Cinema Stage):

- **🎬 Мульти-движок видео:**
  - **Alibaba HappyWan Prime** — до 45 сек, референс-фото + музыка любых форматов (авто-конвертация `ffmpeg`), 7 соотношений сторон.
  - **Kling 3.0 Pro** *(через `FAL_KEY`)* — 3–15 сек, встроенный звук, **Start Frame + End Frame (Кадр А → Б)**.
  - **ByteDance Seedance 2.0** *(через `FAL_KEY`)* — 4–12 сек, динамика, звук, **Start Frame + End Frame**.
- **🎥 Конструктор камеры:** `Dolly In`, `Orbit 360°`, `FPV Drone`, `Crash Zoom`, `Crane Up`, `Handheld`, `Bullet Time`, `Side Track`.
- **🍌 Фото-студия Nano Banana:** генерация и редактирование фото через `GEMINI_API_KEY` и/или `FAL_KEY` + перенос в видео в 1 клик.
- **🧠 AI-режиссёр (Gemini):** улучшает идею и фото в режиссёрский промпт или выдаёт 3 сценария.
- **✂️ Кино-монтаж (`ffmpeg`, бесплатно на сервере):**
  - **«Продолжить сцену»** — вырезает последний кадр готового видео и сразу вставляет его как Start Frame следующей сцены.
  - **«Склеить клип»** — монтирует 2–10 готовых роликов + музыку в единый MP4.
- **✨ 4K Апскейл (fal.ai SeedVR2):** улучшение до 1080p / 1440p / 4K + интерактивный слайдер сравнения **До / После** прямо в плеере.
- **💻 Вход с ПК (`/web`):** одноразовая ссылка и 6-значный код в боте (сессия 30 дней, доступ строго по `ALLOWED_TELEGRAM_IDS`).

---

## Переменные окружения (Railway → Variables)

| Имя | Для чего нужно |
|---|---|
| `BOT_TOKEN` | Токен бота из BotFather |
| `ALLOWED_TELEGRAM_IDS` | Telegram ID через запятую |
| `PUBLIC_URL` | `https://твой-домен.up.railway.app` |
| `DASHSCOPE_API_KEY` | Alibaba HappyWan (видео до 45с + музыка) |
| `ALIBABA_WORKSPACE_ID` | Workspace ID в Alibaba Model Studio |
| `FAL_KEY` | **Единый ключ** для **Kling 3.0 Pro**, **Seedance 2.0**, **Nano Banana** и **SeedVR2 4K** |
| `GEMINI_API_KEY` | Ключ Google AI Studio — включает **AI-режиссёра Gemini** и прямой **Google Nano Banana** |
| `KLING_T2V_MODEL` / `KLING_I2V_MODEL` | *(опц.)* Переопределить модель Kling на fal.ai |
| `SEEDANCE_T2V_MODEL` / `SEEDANCE_I2V_MODEL` | *(опц.)* Переопределить модель Seedance на fal.ai |
| `CLEANUP_AGE_DAYS` | `7` (избранное со ⭐ защищено от удаления) |
