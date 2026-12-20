# Lilmonako AI Studio 2.0 — Web & Telegram Studio

Полноценная AI-студия для создания видео и фото с телефона (Telegram Mini App) и с компьютера (прямой вход в браузере с Drag & Drop и `Ctrl+V`):

- **🎬 Видео (Alibaba HappyWan):** фото + музыка + промпт → видео (480P / 720P / 1080P, 2–45 сек).
- **🍌 Фото-студия (Nano Banana):** генерация с нуля и редактирование фото по референсам через **Google Gemini API** (`gemini-2.5-flash-image` / `gemini-3-pro-image-preview`) и/или **fal.ai** (`fal-ai/nano-banana` / `fal-ai/nano-banana-pro`) + отправка готового кадра в HappyWan в 1 клик.
- **🧠 AI-режиссёр (Gemini):** улучшает идею и фото в кинематографичный промпт или генерирует 3 готовых сценария.
- **✨ Апскейл до 4K (fal.ai SeedVR2):** улучшение видео до 1080p / 1440p / 2160p с переключением версий прямо в плеере.
- **💻 Доступ с компьютера:** команда `/web` в боте выдаёт одноразовую ссылку и 6-значный код (сессия на 30 дней, доступ строго по `ALLOWED_TELEGRAM_IDS`).
- **⭐ Медиатека:** фильтры (Видео / Фото / 4K / Избранное), поиск по промпту, скачивание оригиналов, защита избранного от автоочистки.

---

## Переменные окружения (Railway → Variables)

| Имя | Обязательно | Значение |
|---|---|---|
| `BOT_TOKEN` | Да | Токен бота из BotFather |
| `ALLOWED_TELEGRAM_IDS` | Да | Telegram ID через запятую: `111111111,222222222` |
| `PUBLIC_URL` | Да | `https://твой-домен.up.railway.app` |
| `DASHSCOPE_API_KEY` | Для видео | Ключ Alibaba Model Studio (HappyWan) |
| `ALIBABA_WORKSPACE_ID` | Для видео | Workspace ID из Alibaba |
| `ALIBABA_REGION` | Нет | `ap-southeast-1` (по умолчанию) |
| `HAPPYWAN_MODEL` | Нет | `happywan-prime` (по умолчанию) |
| `GEMINI_API_KEY` | Для Banana + AI | Ключ Google AI Studio — включает **Nano Banana** (прямой Google API) и **AI-режиссёра промптов** |
| `FAL_KEY` | Для 4K / Banana | Ключ `fal.ai` — включает **SeedVR2 4K-апскейл** и работает как резерв/провайдер для **Nano Banana** |
| `GEMINI_IMAGE_MODEL` | Нет | `gemini-2.5-flash-image` (Nano Banana Flash) |
| `GEMINI_IMAGE_PRO_MODEL` | Нет | `gemini-3-pro-image-preview` (Nano Banana Pro) |
| `GEMINI_TEXT_MODEL` | Нет | `gemini-2.5-flash` (AI-режиссёр) |
| `CLEANUP_AGE_DAYS` | Нет | `7` (неизбранные файлы удаляются через N дней; избранное со ⭐ хранится вечно) |

---

## Как зайти с компьютера

1. Открой бота в Telegram и отправь команду `/web`.
2. Перейди по ссылке из сообщения на ПК **или** открой `PUBLIC_URL` в браузере и введи 6-значный код.
3. Перетаскивай фото и MP3/WAV прямо из Проводника, вставляй скриншоты через `Ctrl+V` и скачивай готовые ролики в 1 клик.

---

## Деплой на Railway

1. New Project → Deploy from GitHub repo → этот репозиторий (`main` ветка).
2. Settings → Networking → Generate Domain.
3. Settings → Deploy → Healthcheck Path: `/health`.
4. Volumes → Add Volume → Mount path: `/data`.
5. Variables → добавить нужные ключи из таблицы выше (`GEMINI_API_KEY` и/или `FAL_KEY` для Nano Banana).
6. Telegram → бот → `/start` (телефон) или `/web` (компьютер).
