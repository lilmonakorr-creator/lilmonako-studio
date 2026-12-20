# Lilmonako AI Studio — Telegram Mini App

Видео-генератор в Telegram: фото + музыка + промпт → видео (Alibaba HappyWan).
Доступ — только для ID из списка ALLOWED_TELEGRAM_IDS.

## Переменные окружения (Railway → Variables)

| Имя                  | Значение                                   |
|----------------------|--------------------------------------------|
| BOT_TOKEN            | токен бота из BotFather                    |
| ALLOWED_TELEGRAM_IDS | ID через запятую: 111111111,222222222      |
| PUBLIC_URL           | https://твой-домен.up.railway.app          |
| DASHSCOPE_API_KEY    | ключ Alibaba Model Studio (когда будет)    |
| ALIBABA_WORKSPACE_ID | Workspace ID из Alibaba (когда будет)      |
| ALIBABA_REGION       | ap-southeast-1                             |
| HAPPYWAN_MODEL       | happywan-prime                             |

## Railway

1. New Project → Deploy from GitHub repo → этот репозиторий
2. Settings → Networking → Generate Domain
3. Settings → Deploy → Healthcheck Path: /health
4. Volumes → Add Volume → Mount path: /data
5. Variables → добавить все переменные выше
6. Telegram → бот → кнопка «🎬 Студия» или /start