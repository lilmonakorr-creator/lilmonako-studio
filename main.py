import asyncio
import base64
import hashlib
import hmac
import json
import math
import os
import random
import re
import secrets
import shutil
import sqlite3
import struct
import subprocess
import threading
import time
import wave
from array import array
from contextlib import asynccontextmanager, suppress
from pathlib import Path
from urllib.parse import parse_qsl

import httpx
from aiogram import Bot, Dispatcher, F
from aiogram.client.default import DefaultBotProperties
from aiogram.enums import ParseMode
from aiogram.types import (
    BufferedInputFile,
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    MenuButtonWebApp,
    Message,
    WebAppInfo,
)
from fastapi import (
    Cookie,
    Depends,
    FastAPI,
    File,
    Form,
    Header,
    HTTPException,
    Query,
    Request,
    Response,
    UploadFile,
)
from fastapi.responses import FileResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

# ---------------------------------------------------------------- настройки

BASE_DIR = Path(__file__).resolve().parent

# Load local .env if present (gitignored; env vars set on Railway take precedence)
_env_file = BASE_DIR / ".env"
if _env_file.is_file():
    for _raw_ln in _env_file.read_text(encoding="utf-8", errors="ignore").splitlines():
        _ln = _raw_ln.strip()
        if not _ln or _ln.startswith("#") or "=" not in _ln:
            continue
        _ek, _ev = _ln.split("=", 1)
        _ek = _ek.strip()
        _ev = _ev.strip().strip('"').strip("'")
        if _ek and _ek not in os.environ:
            os.environ[_ek] = _ev

DATA_DIR = Path(os.getenv("DATA_DIR", str(BASE_DIR / "data"))).resolve()
UPLOAD_DIR = DATA_DIR / "uploads"
VIDEO_DIR = DATA_DIR / "videos"
IMAGE_DIR = DATA_DIR / "images"
SFX_PACK_DIR = DATA_DIR / "sfx_pack"
CUSTOM_SFX_DIR = DATA_DIR / "custom_sfx"
LUT_DIR = DATA_DIR / "luts"
DB_PATH = DATA_DIR / "app.sqlite3"
STATIC_DIR = BASE_DIR / "static"

BOT_TOKEN = os.getenv("BOT_TOKEN", "").strip()
DASHSCOPE_API_KEY = os.getenv("DASHSCOPE_API_KEY", "").strip()
WORKSPACE_ID = os.getenv("ALIBABA_WORKSPACE_ID", "").strip()
REGION = os.getenv("ALIBABA_REGION", "ap-southeast-1").strip()
MODEL = os.getenv("HAPPYWAN_MODEL", "happywan-prime").strip()

# ProRouter (HappyWan Prime + ByteDance Seedream via ProRouter gateway)
PROROUTER_API_KEY = os.getenv("PROROUTER_API_KEY", "").strip()
PROROUTER_BASE_URL = os.getenv("PROROUTER_BASE_URL", "https://prorouter.ai/api").strip().rstrip("/")
PROROUTER_HAPPYWAN_MODEL = os.getenv("PROROUTER_HAPPYWAN_MODEL", "happywan-prime").strip()
PROROUTER_SEEDREAM_MODEL = os.getenv("PROROUTER_SEEDREAM_MODEL", "doubao-seedream-5-5-261028").strip()

# fal.ai (SeedVR2 + Nano Banana + Kling 3.0/O1 + ByteDance Seedance 2.0)
FAL_KEY = os.getenv("FAL_KEY", "").strip()
FAL_QUEUE = "https://queue.fal.run"
FAL_MODEL = "fal-ai/seedvr/upscale/video"
FAL_STORAGE_INITIATE = "https://rest.alpha.fal.ai/storage/upload/initiate"
FAL_NANO_MODELS = {
    "standard": "fal-ai/nano-banana",
    "pro": "fal-ai/nano-banana-pro",
}

KLING_T2V_MODEL = os.getenv("KLING_T2V_MODEL", "fal-ai/kling-video/v3/pro/text-to-video").strip()
KLING_I2V_MODEL = os.getenv("KLING_I2V_MODEL", "fal-ai/kling-video/v3/pro/image-to-video").strip()
KLING_V2V_MODEL = os.getenv("KLING_V2V_MODEL", "fal-ai/kling-video/o1/video-to-video/edit").strip()
KLING_R2V_MODEL = os.getenv("KLING_R2V_MODEL", "fal-ai/kling-video/o1/video-to-video/reference").strip()
KLING_FALLBACK_T2V = "fal-ai/kling-video/v2.6/pro/text-to-video"
KLING_FALLBACK_I2V = "fal-ai/kling-video/v2.6/pro/image-to-video"

SEEDANCE_T2V_MODEL = os.getenv("SEEDANCE_T2V_MODEL", "bytedance/seedance-2.0/text-to-video").strip()
SEEDANCE_I2V_MODEL = os.getenv("SEEDANCE_I2V_MODEL", "bytedance/seedance-2.0/image-to-video").strip()
SEEDANCE_R2V_MODEL = os.getenv("SEEDANCE_R2V_MODEL", "bytedance/seedance-2.0/reference-to-video").strip()
SEEDANCE_FALLBACK_T2V = "fal-ai/bytedance/seedance/v1.5/pro/text-to-video"
SEEDANCE_FALLBACK_I2V = "fal-ai/bytedance/seedance/v1.5/pro/image-to-video"
SEEDANCE_FALLBACK_R2V = "bytedance/seedance-2.5/reference-to-video"

# Google Gemini (Nano Banana + AI Director)
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta"
GEMINI_TEXT_MODEL = os.getenv("GEMINI_TEXT_MODEL", "gemini-2.5-flash").strip()
GEMINI_IMAGE_MODELS = {
    "standard": os.getenv("GEMINI_IMAGE_MODEL", "gemini-2.5-flash-image").strip(),
    "pro": os.getenv("GEMINI_IMAGE_PRO_MODEL", "gemini-3-pro-image-preview").strip(),
}

PUBLIC_URL = (
    os.getenv("PUBLIC_URL", "").strip().rstrip("/")
    or (f"https://{os.environ['RAILWAY_PUBLIC_DOMAIN']}"
        if os.getenv("RAILWAY_PUBLIC_DOMAIN") else "")
    or "http://localhost:8000"
)
_RUNTIME_PUBLIC_URL = ""


def get_effective_public_url() -> str:
    if _RUNTIME_PUBLIC_URL.startswith("https://"):
        return _RUNTIME_PUBLIC_URL
    if PUBLIC_URL.startswith("https://"):
        return PUBLIC_URL
    return PUBLIC_URL

ALLOWED_IDS = {
    int(x.strip())
    for x in os.getenv("ALLOWED_TELEGRAM_IDS", "").split(",")
    if x.strip().lstrip("-").isdigit()
}

MEDIA_SECRET = (
    os.getenv("MEDIA_SECRET", "").strip() or BOT_TOKEN or "lilmonako-secret"
).encode()

SESSION_COOKIE = "lilmonako_session"
WEB_SESSION_DAYS = int(os.getenv("WEB_SESSION_DAYS", "30"))
WEB_LOGIN_TTL = 10 * 60
DEV_BYPASS_USER_ID = os.getenv("DEV_BYPASS_USER_ID", "").strip()

MAX_FILE_BYTES = int(os.getenv("MAX_FILE_BYTES", str(45 * 1024 * 1024)))
MAX_TOTAL_BYTES = int(os.getenv("MAX_TOTAL_BYTES", str(180 * 1024 * 1024)))
MAX_FILES = int(os.getenv("MAX_FILES", "70"))
MAX_AUTH_AGE = 24 * 60 * 60

MIN_DURATION = 2
MAX_DURATION = 45
MAX_PROMPT_CHARS = int(os.getenv("MAX_PROMPT_CHARS", "20000"))

POLL_SECONDS = 12
POLL_ATTEMPTS = 240
FAL_VIDEO_POLL_SECONDS = 5
FAL_VIDEO_POLL_ATTEMPTS = 220

UPSCALE_POLL_SECONDS = 10
UPSCALE_POLL_ATTEMPTS = 180
UPSCALE_TARGETS = {"1080p": "1080p", "1440p": "1440p", "2160p": "2160p"}
UPSCALE_MP_PRICE = 0.001
UPSCALE_DEFAULT_FPS = 24

NANO_ASPECT_RATIOS = [
    "auto", "16:9", "9:16", "1:1", "4:3", "3:4", "3:2", "2:3", "4:5", "21:9"
]
NANO_RESOLUTIONS = ["1K", "2K", "4K"]
NANO_PRICES = {"standard": 0.04, "pro": 0.14, "seedream": 0.05}
NANO_FAL_POLL_SECONDS = 3
NANO_FAL_POLL_ATTEMPTS = 90

CLEANUP_AGE_DAYS = int(os.getenv("CLEANUP_AGE_DAYS", "7"))
CLEANUP_INTERVAL_SECONDS = 3600

RESOLUTIONS = ["480P", "720P", "1080P"]
VIDEO_RATIOS = ["adaptive", "9:16", "16:9", "1:1", "3:4", "4:3", "21:9"]

KLING_PRO_MODELS = [
    {
        "id": "kling-4.5-preview",
        "label": "Kling 4.5",
        "sub": "до 45с · 480P/1080P",
        "min_duration": 3,
        "max_duration": 45,
        "default_duration": 5,
        "max_images": 4,
        "max_audios": 0,
        "resolutions": ["480P", "1080P"],
        "prices": {"480P": 0.055, "720P": 0.221, "1080P": 0.221},
        "modes": [
            {"id": "i2v", "label": "Кадр А → Б", "hint": "Kling 4.5: анимация по стартовому / финальному кадру (3–45с)"},
            {"id": "t2v", "label": "Текст → Видео", "hint": "Kling 4.5 Preview: флагманская киногенерация до 45 сек"},
            {"id": "r2v", "label": "Референс → Видео", "hint": "Kling 4.5 с фото-референсами (до 4 фото, 480P/1080P)"},
        ],
    },
    {
        "id": "kling-v4",
        "label": "Kling 4.0",
        "sub": "Pro · 720P/1080P",
        "min_duration": 3,
        "max_duration": 15,
        "default_duration": 5,
        "max_images": 4,
        "max_audios": 0,
        "resolutions": ["720P", "1080P"],
        "prices": {"480P": 0.141, "720P": 0.141, "1080P": 0.212},
        "modes": [
            {"id": "i2v", "label": "Кадр А → Б", "hint": "Kling V4 Pro: плавный переход от кадра А к кадру Б"},
            {"id": "t2v", "label": "Текст → Видео", "hint": "Kling V4 Pro: реалистичная физика и звук (3–15с)"},
            {"id": "r2v", "label": "Референс → Видео", "hint": "Kling V4 Pro: фото и видео-референсы"},
            {"id": "v2v_edit", "label": "Видео → Видео", "hint": "Kling V4 Pro: пересборка исходного видео"},
        ],
    },
    {
        "id": "kling-v4-flash",
        "label": "Kling 4 Flash",
        "sub": "Быстрый · 720P",
        "min_duration": 3,
        "max_duration": 15,
        "default_duration": 5,
        "max_images": 4,
        "max_audios": 0,
        "resolutions": ["720P"],
        "prices": {"480P": 0.085, "720P": 0.085, "1080P": 0.085},
        "modes": [
            {"id": "i2v", "label": "Кадр А → Б", "hint": "Kling V4 Flash: быстрый рендер 720P ($0.085/с)"},
            {"id": "t2v", "label": "Текст → Видео", "hint": "Kling V4 Flash: быстрая генерация по тексту"},
            {"id": "r2v", "label": "Референс → Видео", "hint": "Kling V4 Flash: фото + видео референсы"},
            {"id": "v2v_edit", "label": "Видео → Видео", "hint": "Kling V4 Flash: редактирование исходного видео"},
        ],
    },
    {
        "id": "kling-v3-omni",
        "label": "Kling 3 Omni",
        "sub": "V2V · R2V · Звук",
        "min_duration": 3,
        "max_duration": 15,
        "default_duration": 5,
        "max_images": 4,
        "max_audios": 0,
        "resolutions": ["720P", "1080P"],
        "prices": {"480P": 0.074, "720P": 0.074, "1080P": 0.099},
        "modes": [
            {"id": "i2v", "label": "Кадр А → Б", "hint": "Kling V3 Omni: стартовый и финальный кадры"},
            {"id": "t2v", "label": "Текст → Видео", "hint": "Kling V3 Omni: генерация со звуком"},
            {"id": "v2v_edit", "label": "Видео → Видео", "hint": "Kling V3 Omni Edit по исходному видео"},
            {"id": "r2v", "label": "Референс → Видео", "hint": "Kling V3 Omni: видео + до 4 фото-референсов"},
        ],
    },
    {
        "id": "kling-v3-motion-control",
        "label": "Kling 3 Motion",
        "sub": "Перенос движения",
        "min_duration": 3,
        "max_duration": 15,
        "default_duration": 5,
        "max_images": 1,
        "max_audios": 0,
        "resolutions": ["720P", "1080P"],
        "flat_price": 0.103,
        "prices": {"480P": 0.103, "720P": 0.103, "1080P": 0.103},
        "modes": [
            {"id": "v2v_edit", "label": "Motion Control", "hint": "Загрузи 1 фото персонажа + 1 видео с движением ($0.10 / запрос)"},
        ],
    },
]

SEEDANCE_PRO_MODELS = [
    {
        "id": "seedance-2.6",
        "label": "Seedance 2.6",
        "sub": "Флагман · 720P/1080P",
        "min_duration": 4,
        "max_duration": 15,
        "default_duration": 5,
        "max_images": 9,
        "max_audios": 3,
        "resolutions": ["720P", "1080P"],
        "prices": {"480P": 0.208, "720P": 0.208, "1080P": 0.512},
        "modes": [
            {"id": "i2v", "label": "Кадр А → Б", "hint": "Seedance 2.6 Pro: кинематографичный переход А → Б"},
            {"id": "t2v", "label": "Текст → Видео", "hint": "Seedance 2.6 Pro: топовая физика и нативный звук (4–15с)"},
            {"id": "r2v", "label": "Референс → Видео", "hint": "Seedance 2.6 Pro: до 9 фото, видео и музыка"},
        ],
    },
    {
        "id": "seedance-2.6-flash",
        "label": "2.6 Flash",
        "sub": "Быстрый · от $0.04/с",
        "min_duration": 4,
        "max_duration": 15,
        "default_duration": 5,
        "max_images": 9,
        "max_audios": 3,
        "resolutions": ["480P", "720P", "1080P"],
        "prices": {"480P": 0.041, "720P": 0.082, "1080P": 0.165},
        "modes": [
            {"id": "i2v", "label": "Кадр А → Б", "hint": "Seedance 2.6 Flash: быстрая анимация кадра"},
            {"id": "t2v", "label": "Текст → Видео", "hint": "Seedance 2.6 Flash: быстрая и выгодная генерация"},
            {"id": "r2v", "label": "Референс → Видео", "hint": "Seedance 2.6 Flash: мульти-референсы (фото + видео + аудио)"},
        ],
    },
    {
        "id": "seedance-2.5",
        "label": "Seedance 2.5",
        "sub": "До 30с · Edit/Extend",
        "min_duration": 4,
        "max_duration": 30,
        "default_duration": 5,
        "max_images": 9,
        "max_audios": 3,
        "resolutions": ["480P", "720P", "1080P"],
        "prices": {"480P": 0.072, "720P": 0.161, "1080P": 0.396},
        "modes": [
            {"id": "i2v", "label": "Кадр А → Б", "hint": "Seedance 2.5: анимация до 30 сек"},
            {"id": "t2v", "label": "Текст → Видео", "hint": "Seedance 2.5: длинные сцены от 4 до 30 сек"},
            {"id": "r2v", "label": "Референс → Видео", "hint": "Seedance 2.5: до 9 фото + видео + аудио"},
            {"id": "v2v_edit", "label": "Видео → Редакт", "hint": "Seedance 2.5: редактирование исходного видео"},
            {"id": "extend", "label": "Продление видео", "hint": "Seedance 2.5: продолжение загруженного клипа"},
        ],
    },
    {
        "id": "seedance-2.5-flash",
        "label": "2.5 Flash",
        "sub": "Быстрый · 4–15с",
        "min_duration": 4,
        "max_duration": 15,
        "default_duration": 5,
        "max_images": 9,
        "max_audios": 3,
        "resolutions": ["480P", "720P", "1080P"],
        "prices": {"480P": 0.072, "720P": 0.161, "1080P": 0.32},
        "modes": [
            {"id": "i2v", "label": "Кадр А → Б", "hint": "Seedance 2.5 Flash: быстрая анимация кадра"},
            {"id": "t2v", "label": "Текст → Видео", "hint": "Seedance 2.5 Flash: сцена со звуком"},
            {"id": "r2v", "label": "Референс → Видео", "hint": "Seedance 2.5 Flash: фото, видео и аудио референсы"},
        ],
    },
    {
        "id": "seedance-2.0",
        "label": "Seedance 2.0",
        "sub": "Классика · 4–15с",
        "min_duration": 4,
        "max_duration": 15,
        "default_duration": 5,
        "max_images": 9,
        "max_audios": 3,
        "resolutions": ["480P", "720P", "1080P"],
        "prices": {"480P": 0.049, "720P": 0.105, "1080P": 0.261},
        "modes": [
            {"id": "i2v", "label": "Кадр А → Б", "hint": "Seedance 2.0: переход от первого к последнему кадру"},
            {"id": "t2v", "label": "Текст → Видео", "hint": "Seedance 2.0: сцена с нативным звуком"},
            {"id": "r2v", "label": "Референс → Видео", "hint": "Seedance 2.0: до 9 фото, видео и музыка"},
        ],
    },
    {
        "id": "seedance-2.0-fast",
        "label": "2.0 Fast",
        "sub": "480P/720P · $0.087/с",
        "min_duration": 4,
        "max_duration": 15,
        "default_duration": 5,
        "max_images": 9,
        "max_audios": 3,
        "resolutions": ["480P", "720P"],
        "prices": {"480P": 0.045, "720P": 0.087, "1080P": 0.087},
        "modes": [
            {"id": "i2v", "label": "Кадр А → Б", "hint": "Seedance 2.0 Fast: быстрая анимация 480P/720P"},
            {"id": "t2v", "label": "Текст → Видео", "hint": "Seedance 2.0 Fast: ускоренная генерация"},
            {"id": "r2v", "label": "Референс → Видео", "hint": "Seedance 2.0 Fast: фото + видео + музыка"},
        ],
    },
    {
        "id": "seedance-2.0-mini",
        "label": "2.0 Mini",
        "sub": "Бюджет · $0.045/с",
        "min_duration": 4,
        "max_duration": 15,
        "default_duration": 5,
        "max_images": 9,
        "max_audios": 3,
        "resolutions": ["480P", "720P"],
        "prices": {"480P": 0.035, "720P": 0.045, "1080P": 0.045},
        "modes": [
            {"id": "i2v", "label": "Кадр А → Б", "hint": "Seedance 2.0 Mini: бюджетные черновики"},
            {"id": "t2v", "label": "Текст → Видео", "hint": "Seedance 2.0 Mini: быстрые тесты идей"},
            {"id": "r2v", "label": "Референс → Видео", "hint": "Seedance 2.0 Mini: референс-черновики"},
        ],
    },
]

KLING_MODELS_BY_ID = {m["id"]: m for m in KLING_PRO_MODELS}
SEEDANCE_MODELS_BY_ID = {m["id"]: m for m in SEEDANCE_PRO_MODELS}


def resolve_engine_model_cfg(engine: str, model_id: str | None) -> tuple[str, dict]:
    eng = (engine or "happywan").lower()
    mid = (model_id or "").strip()
    if eng == "kling":
        if mid not in KLING_MODELS_BY_ID:
            mid = KLING_PRO_MODELS[0]["id"]
        return mid, KLING_MODELS_BY_ID[mid]
    if eng == "seedance":
        if mid not in SEEDANCE_MODELS_BY_ID:
            mid = SEEDANCE_PRO_MODELS[0]["id"]
        return mid, SEEDANCE_MODELS_BY_ID[mid]
    return "", VIDEO_ENGINES["happywan"]


VIDEO_ENGINES = {
    "happywan": {
        "name": "HappyWan Prime",
        "min_duration": 2,
        "max_duration": 45,
        "default_duration": 5,
        "max_images": 50,
        "max_audios": 10,
        "prices": {"480P": 0.068, "720P": 0.14, "1080P": 0.28},
        "modes": [
            {"id": "r2v", "label": "Референс → Видео", "hint": "До 50 фото + референс-видео (@Video1) + музыка (@Audio1)"},
            {"id": "t2v", "label": "Текст → Видео", "hint": "Генерация с нуля по описанию"},
            {"id": "v2v_edit", "label": "Видео → Редакт", "hint": "Пересборка исходного видео"},
            {"id": "extend", "label": "Продление видео", "hint": "Продолжение загруженного клипа"},
        ],
    },
    "kling": {
        "name": "Kling 4.5",
        "default_model": "kling-4.5-preview",
        "models": KLING_PRO_MODELS,
        "min_duration": 3,
        "max_duration": 45,
        "default_duration": 5,
        "max_images": 4,
        "max_audios": 0,
        "prices": KLING_PRO_MODELS[0]["prices"],
        "modes": KLING_PRO_MODELS[0]["modes"],
    },
    "seedance": {
        "name": "Seedance 2.6",
        "default_model": "seedance-2.6",
        "models": SEEDANCE_PRO_MODELS,
        "min_duration": 4,
        "max_duration": 30,
        "default_duration": 5,
        "max_images": 9,
        "max_audios": 3,
        "prices": SEEDANCE_PRO_MODELS[0]["prices"],
        "modes": SEEDANCE_PRO_MODELS[0]["modes"],
    },
}
PRICE_PER_SECOND = VIDEO_ENGINES["happywan"]["prices"]
VALID_GEN_MODES = {"t2v", "i2v", "r2v", "v2v_edit", "extend"}

CAMERA_PRESETS = {
    "": "",
    "dolly_in": "smooth cinematic dolly-in gliding closer to the subject with shallow depth of field",
    "dolly_out": "measured cinematic pull-back dolly-out revealing the surrounding space",
    "orbit_360": "fluid 360-degree orbital arc sweeping smoothly around the subject",
    "fpv_drone": "dynamic high-speed FPV cinema drone fly-through with banking turns and deep parallax",
    "crash_zoom": "sudden crisp cinema crash-zoom snapping tightly onto the focal subject",
    "crane_up": "sweeping jib crane ascent rising high to reveal environmental scale",
    "handheld": "intimate naturalistic handheld 35mm documentary camera with subtle organic motion",
    "bullet_time": "ultra-slow-motion bullet-time arc gliding smoothly around suspended action",
    "tracking_side": "crisp lateral Steadicam tracking shot moving parallel alongside the subject",
}

CAMERA_TRANSITIONS = {
    "smooth": "seamlessly flowing without a cut into",
    "whip_pan": "followed by a rapid horizontal whip-pan motion-blur transition into",
    "match_cut": "cutting via a precision match-cut preserving subject silhouette into",
    "crash_cut": "snapping via an energetic crash-zoom push transition into",
    "hard_cut": "then making a crisp cinematic hard cut to a new camera angle with",
    "light_flash": "bridged by a warm film light-leak flash transition into",
    "fade": "briefly dipping through shadow before revealing",
}

CAMERA_LENSES = {
    "": "",
    "24mm": "shot on wide 24mm anamorphic cinema lens with dramatic spatial depth",
    "35mm": "shot on classic 35mm anamorphic film lens with organic bokeh",
    "50mm": "shot on 50mm prime lens with natural human perspective and creamy separation",
    "85mm": "shot on 85mm telephoto portrait lens with shallow compressed depth of field",
    "macro": "shot on ultra-sharp cinema macro lens revealing tactile micro-textures",
}

CAMERA_PACES = {
    "slow": "deliberate, hypnotic, unhurried camera pace",
    "cinematic": "balanced, fluid theatrical camera rhythm",
    "dynamic": "energetic, high-momentum music-video camera pace",
}

COLOR_LUTS = {
    "none":        {"b": 0.0,   "c": 1.0,  "s": 1.0,  "warm": 0,   "tint": 0,   "vig": 0,  "rs": 0.0,  "bs": 0.0,  "rh": 0.0,  "bh": 0.0,  "gm": 0.0},
    "kodak2383":   {"b": 0.01,  "c": 1.14, "s": 1.08, "warm": 14,  "tint": 4,   "vig": 22, "rs": -0.04,"bs": 0.06, "rh": 0.08, "bh": -0.04,"gm": 0.02},
    "teal_orange": {"b": 0.0,   "c": 1.18, "s": 1.18, "warm": 10,  "tint": -4,  "vig": 25, "rs": -0.10,"bs": 0.14, "rh": 0.12, "bh": -0.08,"gm": -0.02},
    "noir":        {"b": -0.02, "c": 1.32, "s": 0.0,  "warm": 0,   "tint": 0,   "vig": 42, "rs": 0.0,  "bs": 0.0,  "rh": 0.0,  "bh": 0.0,  "gm": 0.0},
    "cyber":       {"b": 0.0,   "c": 1.16, "s": 1.30, "warm": -18, "tint": 14,  "vig": 20, "rs": -0.06,"bs": 0.14, "rh": 0.06, "bh": 0.12, "gm": -0.05},
    "golden":      {"b": 0.03,  "c": 1.08, "s": 1.15, "warm": 32,  "tint": 6,   "vig": 28, "rs": 0.06, "bs": -0.05,"rh": 0.14, "bh": -0.10,"gm": 0.01},
    "a24_matte":   {"b": 0.04,  "c": 0.94, "s": 0.86, "warm": 8,   "tint": -6,  "vig": 18, "rs": 0.02, "bs": 0.04, "rh": 0.05, "bh": -0.02,"gm": 0.03},
    "bleach":      {"b": -0.02, "c": 1.38, "s": 0.45, "warm": -8,  "tint": -4,  "vig": 34, "rs": -0.04,"bs": 0.05, "rh": 0.02, "bh": 0.04, "gm": 0.0},
}

SFX_FOLDERS = [
    {"id": "whoosh",  "label": "Свуши"},
    {"id": "bass",    "label": "Бас и удары"},
    {"id": "riser",   "label": "Райзеры"},
    {"id": "tech",    "label": "Глитч / Камера"},
    {"id": "ambient", "label": "Атмосфера"},
    {"id": "custom",  "label": "Мои звуки"},
]

BUILTIN_SFX_SPECS = [
    {"id": "whoosh_cinema",  "folder": "whoosh",  "title": "Cinema Whoosh Fast",  "desc": "Плотный кинопролёт с Доплером",       "duration": 0.90},
    {"id": "whoosh_whip",    "folder": "whoosh",  "title": "Deep Air Whip",       "desc": "Резкий хлёсткий свуш на склейку",     "duration": 0.48},
    {"id": "whoosh_reverse", "folder": "whoosh",  "title": "Reverse Vacuum",      "desc": "Втягивающий обратный свуш перед битом","duration": 1.35},
    {"id": "whoosh_metal",   "folder": "whoosh",  "title": "Metallic Swipe",      "desc": "Холодный металлический переход",       "duration": 0.78},
    {"id": "bass_drop_808",  "folder": "bass",    "title": "Sub Bass Drop 808",   "desc": "Глубокий кино-дроп 110Hz -> 32Hz",     "duration": 2.20},
    {"id": "bass_impact",    "folder": "bass",    "title": "Trailer Impact Boom", "desc": "Мощный трейлерный удар + саб-хвост",   "duration": 2.50},
    {"id": "bass_punch",     "folder": "bass",    "title": "Punch Kick Hit",      "desc": "Плотный ритмический удар на кадр",     "duration": 0.55},
    {"id": "bass_rumble",    "folder": "bass",    "title": "Earthquake Rumble",   "desc": "Низкочастотный гул напряжения",        "duration": 3.40},
    {"id": "riser_tension",  "folder": "riser",   "title": "Tension Riser 3s",    "desc": "Нарастание к кульминации",             "duration": 3.00},
    {"id": "riser_braaam",   "folder": "riser",   "title": "Cinematic Braaam",    "desc": "Духовой IMAX бас-браам",               "duration": 2.60},
    {"id": "riser_heartbeat","folder": "riser",   "title": "Heartbeat Pulse",     "desc": "Двойной удар сердца",                  "duration": 1.60},
    {"id": "tech_glitch",    "folder": "tech",    "title": "Data Glitch Burst",   "desc": "Короткий цифровой глитч",              "duration": 0.55},
    {"id": "tech_shutter",   "folder": "tech",    "title": "Camera Shutter 35mm", "desc": "Щелчок затвора плёночной камеры",      "duration": 0.36},
    {"id": "tech_tapestop",  "folder": "tech",    "title": "Tape Stop Vinyl",     "desc": "Остановка плёнки / винила",            "duration": 1.15},
    {"id": "tech_click",     "folder": "tech",    "title": "UI Glass Click",      "desc": "Чистый стеклянный клик",               "duration": 0.24},
    {"id": "amb_vinyl",      "folder": "ambient", "title": "Vinyl Crackle Warm",  "desc": "Тёплый аналоговый плёночный треск",    "duration": 3.80},
    {"id": "amb_wind",       "folder": "ambient", "title": "Night Desert Wind",   "desc": "Атмосферный стерео-ветер",             "duration": 3.80},
    {"id": "amb_drone",      "folder": "ambient", "title": "Dark Synth Drone",    "desc": "Глубокий тёмный кино-пэд",             "duration": 3.80},
]
BUILTIN_SFX_BY_ID = {s["id"]: s for s in BUILTIN_SFX_SPECS}
_sfx_build_lock = threading.Lock()
_settings_cache: dict[str, str] = {}
_settings_loaded = False

IMAGE_EXT = {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".gif"}
VIDEO_EXT = {".mp4", ".mov", ".webm", ".mkv", ".m4v"}
AUDIO_EXT = {
    ".mp3", ".wav", ".m4a", ".aac", ".ogg", ".oga", ".opus",
    ".flac", ".wma", ".aiff", ".aif", ".webm", ".mp4", ".mov", ".amr",
}
HAPPYWAN_NATIVE_AUDIO = {".mp3", ".wav"}
MAX_AUDIO_SECONDS = 45
MAX_NATIVE_AUDIO_BYTES = 10 * 1024 * 1024

API_ROOT = f"https://{WORKSPACE_ID}.{REGION}.maas.aliyuncs.com/api/v1"
CREATE_URL = API_ROOT + "/services/aigc/video-generation/video-synthesis"

bot_instance: Bot | None = None
bot_username: str = ""
video_queue: asyncio.Queue | None = None
upscale_queue: asyncio.Queue | None = None
image_queue: asyncio.Queue | None = None
_ffmpeg_sem_loop: asyncio.AbstractEventLoop | None = None
_ffmpeg_sem: asyncio.Semaphore | None = None


def get_ffmpeg_semaphore() -> asyncio.Semaphore:
    global _ffmpeg_sem_loop, _ffmpeg_sem
    loop = asyncio.get_running_loop()
    if _ffmpeg_sem is None or _ffmpeg_sem_loop is not loop:
        _ffmpeg_sem_loop = loop
        _ffmpeg_sem = asyncio.Semaphore(1)
    return _ffmpeg_sem


def humanize_api_error(raw: str | None) -> str | None:
    if not raw:
        return raw
    txt = str(raw).strip()
    lo = txt.lower()
    if any(k in lo for k in ("facedetectionsuspect", "faceerror", "likeness of a public figure", "public figure")):
        return "Фильтр безопасности лиц отклонил кадр или текст. Уберите упоминание реальной знаменитости или замените фото-референс."
    if any(k in lo for k in ("429", "throttl", "too many requests", "rate limit", "rate_limit")):
        return "Сервер модели временно перегружен (лимит запросов). Подождите 20–30 секунд и повторите."
    if any(k in lo for k in ("arrearage", "insufficient", "balance", "quota", "exhausted", "payment required", "402")):
        return "Недостаточно средств или квоты на балансе API-провайдера. Проверьте биллинг аккаунта."
    if any(k in lo for k in ("datainspectionfailed", "content_policy", "safety", "inappropriate", "prohibited", "nsfw", "moderation")):
        return "Контент не прошёл модерацию модели. Смягчите формулировку в сценарии или замените фото-референс."
    if any(k in lo for k in ("invalidapikey", "api key not valid", "unauthorized", "invalid_api_key", "401")):
        return "API-ключ недействителен или отозван. Проверьте ключ в Настройках или переменных Railway."
    if txt.startswith(("ProRouter не успел", "Таймаут сети/провайдера", "Модель отвечала слишком долго", "Фильтр безопасности", "Сервер модели временно", "Недостаточно средств", "Контент не прошёл", "API-ключ недействителен")):
        return txt
    if "files.timeout" in lo or "input file preparation exceeded" in lo:
        return f"ProRouter не успел скачать референсы за 12 сек (files.timeout). Попробуйте меньше файлов или повторите. ({txt[:180]})"
    if any(k in lo for k in ("timed out", "timeout", "readtimeout")):
        return f"Таймаут сети/провайдера. Повторите запрос или уменьшите длительность. Детали: {txt[:240]}"
    return txt


# ---------------------------------------------------------------- база

def db() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, timeout=30)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    VIDEO_DIR.mkdir(parents=True, exist_ok=True)
    IMAGE_DIR.mkdir(parents=True, exist_ok=True)
    SFX_PACK_DIR.mkdir(parents=True, exist_ok=True)
    CUSTOM_SFX_DIR.mkdir(parents=True, exist_ok=True)
    LUT_DIR.mkdir(parents=True, exist_ok=True)

    with db() as c:
        c.executescript("""
            PRAGMA journal_mode=WAL;

            CREATE TABLE IF NOT EXISTS jobs (
                id TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL,
                prompt TEXT NOT NULL,
                duration INTEGER NOT NULL,
                resolution TEXT NOT NULL,
                ratio TEXT NOT NULL DEFAULT 'adaptive',
                engine TEXT NOT NULL DEFAULT 'happywan',
                gen_mode TEXT NOT NULL DEFAULT 'r2v',
                camera TEXT NOT NULL DEFAULT '',
                camera_cues TEXT NOT NULL DEFAULT '[]',
                audio INTEGER NOT NULL,
                status TEXT NOT NULL,
                provider_task_id TEXT,
                video_file TEXT,
                error TEXT,
                price_usd REAL NOT NULL DEFAULT 0,
                favorite INTEGER NOT NULL DEFAULT 0,
                created_at INTEGER NOT NULL,
                updated_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_jobs_user
                ON jobs(user_id, created_at DESC);

            CREATE TABLE IF NOT EXISTS media (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                job_id TEXT NOT NULL,
                path TEXT NOT NULL,
                kind TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_media_job ON media(job_id);

            CREATE TABLE IF NOT EXISTS upscales (
                id TEXT PRIMARY KEY,
                job_id TEXT NOT NULL,
                user_id INTEGER NOT NULL,
                target TEXT NOT NULL,
                status TEXT NOT NULL,
                request_id TEXT,
                status_url TEXT,
                response_url TEXT,
                video_file TEXT,
                error TEXT,
                price_usd REAL NOT NULL DEFAULT 0,
                created_at INTEGER NOT NULL,
                updated_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_upscales_job ON upscales(job_id, created_at DESC);

            CREATE TABLE IF NOT EXISTS images (
                id TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL,
                prompt TEXT NOT NULL,
                tier TEXT NOT NULL DEFAULT 'standard',
                provider TEXT NOT NULL DEFAULT 'auto',
                model_used TEXT,
                aspect_ratio TEXT NOT NULL DEFAULT 'auto',
                resolution TEXT NOT NULL DEFAULT '1K',
                status TEXT NOT NULL,
                image_file TEXT,
                mime_type TEXT,
                note TEXT,
                error TEXT,
                price_usd REAL NOT NULL DEFAULT 0,
                favorite INTEGER NOT NULL DEFAULT 0,
                created_at INTEGER NOT NULL,
                updated_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_images_user
                ON images(user_id, created_at DESC);

            CREATE TABLE IF NOT EXISTS image_refs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                image_id TEXT NOT NULL,
                path TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_image_refs_id ON image_refs(image_id);

            CREATE TABLE IF NOT EXISTS web_login_tokens (
                token TEXT PRIMARY KEY,
                code TEXT NOT NULL,
                user_id INTEGER NOT NULL,
                first_name TEXT,
                username TEXT,
                expires_at INTEGER NOT NULL,
                used INTEGER NOT NULL DEFAULT 0
            );
            CREATE INDEX IF NOT EXISTS idx_web_tokens_code ON web_login_tokens(code);

            CREATE TABLE IF NOT EXISTS saved_prompts (
                id TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL,
                title TEXT NOT NULL,
                prompt TEXT NOT NULL,
                kind TEXT NOT NULL DEFAULT 'video',
                created_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_saved_prompts_user
                ON saved_prompts(user_id, created_at DESC);

            CREATE TABLE IF NOT EXISTS app_settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL,
                updated_at INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS user_sfx (
                id TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL,
                folder TEXT NOT NULL DEFAULT 'custom',
                title TEXT NOT NULL,
                filename TEXT NOT NULL,
                duration REAL NOT NULL DEFAULT 1.0,
                created_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_user_sfx_user
                ON user_sfx(user_id, created_at DESC);

            CREATE TABLE IF NOT EXISTS user_luts (
                id TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL,
                title TEXT NOT NULL,
                filename TEXT NOT NULL,
                preview_css TEXT NOT NULL DEFAULT '',
                created_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_user_luts_user
                ON user_luts(user_id, created_at DESC);
        """)

        cols = {r["name"] for r in c.execute("PRAGMA table_info(jobs)").fetchall()}
        migrations = [
            ("price_usd", "ALTER TABLE jobs ADD COLUMN price_usd REAL NOT NULL DEFAULT 0"),
            ("favorite", "ALTER TABLE jobs ADD COLUMN favorite INTEGER NOT NULL DEFAULT 0"),
            ("ratio", "ALTER TABLE jobs ADD COLUMN ratio TEXT NOT NULL DEFAULT 'adaptive'"),
            ("engine", "ALTER TABLE jobs ADD COLUMN engine TEXT NOT NULL DEFAULT 'happywan'"),
            ("gen_mode", "ALTER TABLE jobs ADD COLUMN gen_mode TEXT NOT NULL DEFAULT 'r2v'"),
            ("camera", "ALTER TABLE jobs ADD COLUMN camera TEXT NOT NULL DEFAULT ''"),
            ("camera_cues", "ALTER TABLE jobs ADD COLUMN camera_cues TEXT NOT NULL DEFAULT '[]'"),
            ("model_id", "ALTER TABLE jobs ADD COLUMN model_id TEXT NOT NULL DEFAULT ''"),
        ]
        for col, sql in migrations:
            if col not in cols:
                c.execute(sql)


def fail_job(job_id: str, error: str) -> None:
    clean = humanize_api_error(error) or error
    with db() as c:
        c.execute(
            "UPDATE jobs SET status='failed', error=?, updated_at=? WHERE id=?",
            (clean[:1000], int(time.time()), job_id),
        )


def fail_upscale(upscale_id: str, error: str) -> None:
    clean = humanize_api_error(error) or error
    with db() as c:
        c.execute(
            "UPDATE upscales SET status='failed', error=?, updated_at=? WHERE id=?",
            (clean[:1000], int(time.time()), upscale_id),
        )


def fail_image(image_id: str, error: str) -> None:
    clean = humanize_api_error(error) or error
    with db() as c:
        c.execute(
            "UPDATE images SET status='failed', error=?, updated_at=? WHERE id=?",
            (clean[:1000], int(time.time()), image_id),
        )


# ---------------------------------------------------------------- динамические настройки (API-ключи в БД)

def _load_settings_cache() -> None:
    global _settings_loaded
    if _settings_loaded:
        return
    try:
        with db() as c:
            rows = c.execute("SELECT key, value FROM app_settings").fetchall()
        for r in rows:
            _settings_cache[r["key"]] = r["value"]
        _settings_loaded = True
    except Exception:
        pass


def get_setting(key: str) -> str:
    _load_settings_cache()
    return (_settings_cache.get(key) or "").strip()


def set_setting(key: str, value: str) -> None:
    _load_settings_cache()
    val = (value or "").strip()
    now = int(time.time())
    with db() as c:
        if not val:
            c.execute("DELETE FROM app_settings WHERE key=?", (key,))
            _settings_cache.pop(key, None)
        else:
            c.execute(
                "INSERT INTO app_settings(key, value, updated_at) VALUES(?,?,?) "
                "ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at",
                (key, val, now),
            )
            _settings_cache[key] = val


def get_gemini_key() -> str:
    return get_setting("GEMINI_API_KEY") or GEMINI_API_KEY


def get_fal_key() -> str:
    return get_setting("FAL_KEY") or FAL_KEY


def get_prorouter_key() -> str:
    return get_setting("PROROUTER_API_KEY") or PROROUTER_API_KEY


def is_happywan_enabled() -> bool:
    return bool(get_prorouter_key() or (DASHSCOPE_API_KEY and WORKSPACE_ID))


def mask_secret(val: str) -> str:
    s = (val or "").strip()
    if not s:
        return ""
    if len(s) <= 8:
        return "•" * len(s)
    return f"{s[:4]}••••••{s[-4:]}"


# ---------------------------------------------------------------- встроенная библиотека SFX (DSP синтез)

def _write_stereo_wav(path: Path, left: list[float], right: list[float], sr: int = 32000) -> None:
    n = min(len(left), len(right))
    peak = max((max(abs(left[i]), abs(right[i])) for i in range(n)), default=1.0)
    gain = 0.88 / peak if peak > 1e-5 else 1.0
    pcm = array("h")
    for i in range(n):
        lval = max(-1.0, min(1.0, math.tanh(left[i] * gain)))
        rval = max(-1.0, min(1.0, math.tanh(right[i] * gain)))
        pcm.append(int(lval * 32767))
        pcm.append(int(rval * 32767))
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


def _synth_single_sfx(sfx_id: str, dur: float, out_path: Path) -> None:
    sr = 32000
    n = max(1, int(sr * dur))
    rng = random.Random(hash(sfx_id) & 0xFFFFFFFF)
    left = [0.0] * n
    right = [0.0] * n
    two_pi = 2.0 * math.pi

    if sfx_id in ("whoosh_cinema", "whoosh_whip", "whoosh_reverse", "whoosh_metal"):
        lp_l = lp_r = bp_l = bp_r = 0.0
        phase = 0.0
        for i in range(n):
            u = i / n
            if sfx_id == "whoosh_reverse":
                env = (u ** 2.6) * (1.0 if u < 0.94 else (1.0 - u) / 0.06)
                fc = 140.0 + 3400.0 * (u ** 2.2)
                pan = -0.35 + 0.7 * u
            elif sfx_id == "whoosh_whip":
                env = math.sin(math.pi * (u ** 0.7)) ** 1.8
                fc = 260.0 + 4200.0 * math.sin(math.pi * u)
                pan = -0.75 + 1.5 * u
            elif sfx_id == "whoosh_metal":
                env = math.sin(math.pi * u) ** 1.3
                fc = 420.0 + 3600.0 * math.sin(math.pi * u)
                pan = 0.65 - 1.3 * u
            else:
                env = (math.sin(math.pi * u) ** 1.45)
                fc = 180.0 + 2800.0 * (math.sin(math.pi * u) ** 1.2)
                pan = -0.65 + 1.3 * u

            alpha = min(0.95, (two_pi * fc) / (sr + two_pi * fc))
            n1 = rng.uniform(-1.0, 1.0)
            n2 = rng.uniform(-1.0, 1.0)
            lp_l += alpha * (n1 - lp_l)
            lp_r += alpha * (n2 - lp_r)
            hp_a = min(0.95, (two_pi * max(60.0, fc * 0.35)) / (sr + two_pi * max(60.0, fc * 0.35)))
            bp_l += hp_a * (lp_l - bp_l)
            bp_r += hp_a * (lp_r - bp_r)
            sig_l = (lp_l - bp_l * 0.75) * 1.45
            sig_r = (lp_r - bp_r * 0.75) * 1.45

            f_sub = 95.0 - 45.0 * u if sfx_id != "whoosh_reverse" else 55.0 + 180.0 * (u ** 2)
            phase += two_pi * f_sub / sr
            body = math.sin(phase) * 0.42
            if sfx_id == "whoosh_metal":
                body += math.sin(phase * 7.3) * 0.25 + math.sin(phase * 11.7) * 0.16

            gl = max(0.25, 0.75 - 0.5 * pan)
            gr = max(0.25, 0.75 + 0.5 * pan)
            left[i] = (sig_l + body) * env * gl
            right[i] = (sig_r + body) * env * gr

    elif sfx_id in ("bass_drop_808", "bass_impact", "bass_punch", "bass_rumble"):
        phase = 0.0
        lp = 0.0
        for i in range(n):
            u = i / n
            t = i / sr
            if sfx_id == "bass_drop_808":
                freq = 33.0 + 88.0 * math.exp(-t * 3.8)
                env = min(1.0, t / 0.008) * math.exp(-t * 1.35)
                phase += two_pi * freq / sr
                sig = math.tanh(math.sin(phase) * 2.1 + 0.35 * math.sin(phase * 2.0)) * env
                if t < 0.018:
                    sig += rng.uniform(-0.5, 0.5) * (1.0 - t / 0.018)
                left[i] = right[i] = sig
            elif sfx_id == "bass_impact":
                freq = 30.0 + 95.0 * math.exp(-t * 8.0)
                phase += two_pi * freq / sr
                sub = math.sin(phase) * math.exp(-t * 1.2)
                fc = 220.0 + 2600.0 * math.exp(-t * 4.5)
                a = min(0.95, (two_pi * fc) / (sr + two_pi * fc))
                lp += a * (rng.uniform(-1.0, 1.0) - lp)
                crunch = lp * math.exp(-t * 2.1) * 0.95
                att = min(1.0, t / 0.005)
                left[i] = (sub * 1.15 + crunch * 0.85) * att
                right[i] = (sub * 1.15 + crunch * 0.92) * att
            elif sfx_id == "bass_punch":
                freq = 42.0 + 135.0 * math.exp(-t * 22.0)
                phase += two_pi * freq / sr
                env = min(1.0, t / 0.003) * math.exp(-t * 7.2)
                click = rng.uniform(-0.8, 0.8) * math.exp(-t * 85.0)
                left[i] = right[i] = math.tanh((math.sin(phase) * 1.8 + click) * env)
            else:
                # bass_rumble
                env = math.sin(math.pi * u) ** 0.7
                a = (two_pi * 78.0) / (sr + two_pi * 78.0)
                lp += a * (rng.uniform(-1.0, 1.0) - lp)
                phase += two_pi * (42.0 + 6.0 * math.sin(t * 2.4)) / sr
                mod = 0.65 + 0.35 * math.sin(t * 4.7)
                left[i] = (lp * 2.8 + math.sin(phase) * 0.55) * env * mod
                right[i] = (lp * 2.5 + math.sin(phase + 0.4) * 0.55) * env * mod

    elif sfx_id in ("riser_tension", "riser_braaam", "riser_heartbeat"):
        p1 = p2 = 0.0
        lp = 0.0
        for i in range(n):
            u = i / n
            t = i / sr
            if sfx_id == "riser_tension":
                env = (u ** 1.7) * (1.0 if u < 0.96 else (1.0 - u) / 0.04)
                f1 = 85.0 * (8.0 ** u)
                f2 = f1 * 1.012
                p1 += two_pi * f1 / sr
                p2 += two_pi * f2 / sr
                fc = 200.0 + 4600.0 * (u ** 2.0)
                a = min(0.95, (two_pi * fc) / (sr + two_pi * fc))
                lp += a * (rng.uniform(-1.0, 1.0) - lp)
                tone = (math.sin(p1) + 0.5 * math.sin(p2) + 0.3 * math.sin(p1 * 2.0)) * 0.55
                left[i] = (tone + lp * 0.85) * env
                right[i] = (math.sin(p2) * 0.55 + tone * 0.45 + lp * 0.85) * env
            elif sfx_id == "riser_braaam":
                env = min(1.0, t / 0.14) * math.exp(-max(0.0, t - 0.5) * 0.95)
                f = 55.0
                p1 += two_pi * f / sr
                p2 += two_pi * (f * 1.007) / sr
                brass = (
                    math.sin(p1) * 0.9 + math.sin(p2 * 2.0) * 0.65
                    + math.sin(p1 * 3.0) * 0.48 + math.sin(p2 * 4.0) * 0.35
                    + math.sin(p1 * 5.0) * 0.22
                )
                sig = math.tanh(brass * 1.65) * env
                left[i] = sig
                right[i] = math.tanh(brass * 1.58 + math.sin(p2 * 3.0) * 0.25) * env
            else:
                # heartbeat (two beats: t=0.05 and t=0.38, repeated at 0.90 and 1.23)
                sig = 0.0
                for bt, amp in ((0.05, 1.0), (0.36, 0.72), (0.85, 0.92), (1.16, 0.65)):
                    dt = t - bt
                    if 0.0 <= dt < 0.26:
                        e = min(1.0, dt / 0.008) * math.exp(-dt * 16.0)
                        f = 42.0 + 40.0 * math.exp(-dt * 24.0)
                        sig += math.sin(two_pi * f * dt) * e * amp
                left[i] = right[i] = math.tanh(sig * 1.8)

    elif sfx_id in ("tech_glitch", "tech_shutter", "tech_tapestop", "tech_click"):
        phase = 0.0
        for i in range(n):
            u = i / n
            t = i / sr
            if sfx_id == "tech_glitch":
                seg = int(u * 14)
                freq = [420, 1850, 140, 2900, 620, 3400, 90, 2100, 1280, 380, 2600, 190, 1500, 440][seg % 14]
                gate = 1.0 if (seg % 3 != 1 or (i % 900) < 420) else 0.15
                phase += two_pi * freq / sr
                sq = 1.0 if math.sin(phase) >= 0 else -1.0
                env = (1.0 - u * 0.55) * gate
                left[i] = (sq * 0.6 + rng.uniform(-0.35, 0.35)) * env
                right[i] = (math.sin(phase * 1.5) * 0.65 + rng.uniform(-0.35, 0.35)) * env
            elif sfx_id == "tech_shutter":
                sig = 0.0
                for bt, amp, f0 in ((0.01, 1.0, 1600.0), (0.095, 0.78, 2400.0)):
                    dt = t - bt
                    if 0.0 <= dt < 0.065:
                        e = math.exp(-dt * 95.0)
                        sig += (rng.uniform(-1.0, 1.0) * 0.8 + math.sin(two_pi * f0 * dt) * 0.5) * e * amp
                left[i] = right[i] = sig
            elif sfx_id == "tech_tapestop":
                rate = max(0.02, (1.0 - u) ** 2.1)
                f = 220.0 * rate
                phase += two_pi * f / sr
                env = min(1.0, t / 0.02) * (1.0 if u < 0.92 else (1.0 - u) / 0.08)
                chord = math.sin(phase) + 0.6 * math.sin(phase * 1.5) + 0.4 * math.sin(phase * 2.0)
                left[i] = chord * 0.45 * env
                right[i] = (chord * 0.42 + math.sin(phase * 1.25) * 0.2) * env
            else:
                # tech_click
                e = math.exp(-t * 48.0)
                sig = (math.sin(two_pi * 2400.0 * t) * 0.65 + math.sin(two_pi * 4800.0 * t) * 0.35) * e
                left[i] = right[i] = sig

    else:
        # ambient: amb_vinyl, amb_wind, amb_drone
        lp_l = lp_r = 0.0
        p1 = p2 = p3 = 0.0
        for i in range(n):
            u = i / n
            t = i / sr
            fade = min(1.0, t / 0.35) * min(1.0, (dur - t) / 0.45)
            if sfx_id == "amb_vinyl":
                a = (two_pi * 1200.0) / (sr + two_pi * 1200.0)
                lp_l += a * (rng.uniform(-1.0, 1.0) - lp_l)
                lp_r += a * (rng.uniform(-1.0, 1.0) - lp_r)
                pop = rng.uniform(-1.0, 1.0) * 0.9 if rng.random() < 0.0014 else 0.0
                left[i] = (lp_l * 0.25 + pop) * fade
                right[i] = (lp_r * 0.25 + (pop * 0.5)) * fade
            elif sfx_id == "amb_wind":
                fc = 260.0 + 210.0 * math.sin(t * 0.95) + 90.0 * math.sin(t * 2.3)
                a = min(0.95, (two_pi * fc) / (sr + two_pi * fc))
                lp_l += a * (rng.uniform(-1.0, 1.0) - lp_l)
                lp_r += a * (rng.uniform(-1.0, 1.0) - lp_r)
                left[i] = lp_l * 0.9 * fade
                right[i] = lp_r * 0.9 * fade
            else:
                # amb_drone (dark C2 + G2 + Eb3 pad)
                p1 += two_pi * (65.41 + 0.25 * math.sin(t * 0.7)) / sr
                p2 += two_pi * (98.00 + 0.35 * math.cos(t * 0.5)) / sr
                p3 += two_pi * (155.56 + 0.45 * math.sin(t * 0.9)) / sr
                left[i] = (math.sin(p1) * 0.5 + math.sin(p2) * 0.35 + math.sin(p3) * 0.22) * fade
                right[i] = (math.sin(p1 + 0.3) * 0.5 + math.sin(p2 - 0.2) * 0.35 + math.sin(p3 + 0.5) * 0.22) * fade

    wav_tmp = out_path.with_suffix(".wav")
    _write_stereo_wav(wav_tmp, left, right, sr=sr)
    ffmpeg = shutil.which("ffmpeg")
    if ffmpeg and out_path.suffix.lower() == ".mp3":
        res = subprocess.run(
            [ffmpeg, "-y", "-v", "error", "-i", str(wav_tmp), "-ar", "44100", "-ac", "2", "-b:a", "192k", str(out_path)],
            capture_output=True, text=True, timeout=30,
        )
        if res.returncode == 0 and out_path.is_file() and out_path.stat().st_size > 0:
            wav_tmp.unlink(missing_ok=True)
            return
    if out_path != wav_tmp:
        wav_tmp.replace(out_path)


def ensure_builtin_sfx() -> None:
    SFX_PACK_DIR.mkdir(parents=True, exist_ok=True)
    ext = ".mp3" if shutil.which("ffmpeg") else ".wav"
    with _sfx_build_lock:
        for spec in BUILTIN_SFX_SPECS:
            target = SFX_PACK_DIR / f"{spec['id']}{ext}"
            alt = SFX_PACK_DIR / f"{spec['id']}.wav"
            if target.is_file() and target.stat().st_size > 200:
                continue
            if alt.is_file() and alt.stat().st_size > 200 and ext == ".wav":
                continue
            try:
                _synth_single_sfx(spec["id"], spec["duration"], target)
            except Exception as exc:
                print(f"sfx synth failed for {spec['id']}:", exc)


def resolve_sfx_path(uid: int, sfx_id: str) -> Path | None:
    sid = (sfx_id or "").strip()
    if not sid:
        return None
    if sid in BUILTIN_SFX_BY_ID:
        ensure_builtin_sfx()
        for ext in (".mp3", ".wav"):
            p = SFX_PACK_DIR / f"{sid}{ext}"
            if p.is_file():
                return p
        return None
    with db() as c:
        row = c.execute("SELECT filename FROM user_sfx WHERE id=? AND user_id=?", (sid, uid)).fetchone()
    if row:
        p = CUSTOM_SFX_DIR / str(uid) / row["filename"]
        if p.is_file():
            return p
    return None


def sign_sfx(sfx_id: str, user_id: int) -> str:
    return sign_media("sfx", sfx_id, user_id)


# ---------------------------------------------------------------- .cube 3D LUT парсер и FFmpeg хелперы

def _esc_ff_path(p: Path) -> str:
    s = p.resolve().as_posix()
    return s.replace("\\", "/").replace(":", "\\:").replace("'", "\\'")


def _find_ffmpeg_font() -> Path | None:
    candidates = [
        Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"),
        Path("/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"),
        Path("/usr/share/fonts/truetype/freefont/FreeSansBold.ttf"),
        Path("C:/Windows/Fonts/arialbd.ttf"),
        Path("C:/Windows/Fonts/segoeuib.ttf"),
        Path("C:/Windows/Fonts/arial.ttf"),
        Path("/System/Library/Fonts/Supplemental/Arial Bold.ttf"),
    ]
    for p in candidates:
        if p.is_file():
            return p
    return None


def parse_cube_lut_preview(path: Path) -> tuple[str, str]:
    """Validates a .cube 3D LUT file and computes an accurate CSS filter preview string."""
    size = 0
    title = path.stem
    pts: list[tuple[float, float, float]] = []
    with path.open("r", encoding="utf-8", errors="ignore") as fh:
        for raw in fh:
            line = raw.strip()
            if not line or line.startswith("#"):
                continue
            up = line.upper()
            if up.startswith("TITLE"):
                t = line[5:].strip().strip('"').strip("'")
                if t:
                    title = t[:60]
                continue
            if up.startswith("LUT_3D_SIZE"):
                parts = line.split()
                if len(parts) >= 2 and parts[1].isdigit():
                    size = int(parts[1])
                continue
            if up.startswith(("DOMAIN_MIN", "DOMAIN_MAX", "LUT_1D_SIZE")):
                continue
            cols = line.split()
            if len(cols) >= 3:
                try:
                    pts.append((float(cols[0]), float(cols[1]), float(cols[2])))
                except ValueError:
                    continue

    if size < 2 or size > 65 or len(pts) < size * size * size:
        raise ValueError("Файл не является корректным 3D .cube LUT (нужен LUT_3D_SIZE и таблица RGB)")

    def sample(r_n: float, g_n: float, b_n: float) -> tuple[float, float, float]:
        ri = max(0, min(size - 1, int(round(r_n * (size - 1)))))
        gi = max(0, min(size - 1, int(round(g_n * (size - 1)))))
        bi = max(0, min(size - 1, int(round(b_n * (size - 1)))))
        # Standard .cube order: R fastest, then G, then B
        return pts[ri + gi * size + bi * size * size]

    idx_lo = max(0, min(size - 1, int(round(0.18 * (size - 1)))))
    idx_mid = max(0, min(size - 1, int(round(0.50 * (size - 1)))))
    idx_hi = max(0, min(size - 1, int(round(0.82 * (size - 1)))))
    if idx_hi == idx_lo:
        idx_lo, idx_hi = 0, size - 1
    n_lo = idx_lo / (size - 1)
    n_mid = idx_mid / (size - 1)
    n_hi = idx_hi / (size - 1)

    lo = pts[idx_lo + idx_lo * size + idx_lo * size * size]
    mid = pts[idx_mid + idx_mid * size + idx_mid * size * size]
    hi = pts[idx_hi + idx_hi * size + idx_hi * size * size]
    red = sample(0.85, 0.25, 0.25)
    blu = sample(0.25, 0.25, 0.85)

    lum_lo = (lo[0] + lo[1] + lo[2]) / 3.0
    lum_mid = (mid[0] + mid[1] + mid[2]) / 3.0
    lum_hi = (hi[0] + hi[1] + hi[2]) / 3.0
    brightness = max(0.65, min(1.40, 1.0 + (lum_mid - n_mid) * 1.1))
    contrast = max(0.65, min(1.65, (lum_hi - lum_lo) / max(0.15, n_hi - n_lo)))
    sat_r = max(red) - min(red)
    sat_b = max(blu) - min(blu)
    r_span = abs(round(0.85 * (size - 1)) - round(0.25 * (size - 1))) / (size - 1)
    sat = max(0.0, min(2.0, ((sat_r + sat_b) / 2.0) / max(0.2, r_span)))
    warmth = (mid[0] - mid[2]) * 1.6
    sepia = max(0.0, min(0.45, warmth * 0.6))
    hue = max(-35.0, min(35.0, -warmth * 22.0))
    css = f"brightness({brightness:.2f}) contrast({contrast:.2f}) saturate({sat:.2f}) sepia({sepia:.2f}) hue-rotate({hue:.1f}deg)"
    return title, css


def resolve_user_lut_path(uid: int, lut_key: str) -> Path | None:
    if not lut_key or not lut_key.startswith("cube_"):
        return None
    with db() as c:
        row = c.execute("SELECT filename FROM user_luts WHERE id=? AND user_id=?", (lut_key, uid)).fetchone()
    if row:
        p = LUT_DIR / str(uid) / row["filename"]
        if p.is_file():
            return p
    return None


# ---------------------------------------------------------------- аутентификация

def verify_init_data(raw: str) -> dict:
    try:
        pairs = parse_qsl(raw, keep_blank_values=True, strict_parsing=True)
        fields = dict(pairs)
        if len(fields) != len(pairs):
            raise ValueError("duplicate field")

        received = fields.pop("hash")
        if len(received) != 64:
            raise ValueError("bad hash")
        bytes.fromhex(received)

        check_string = "\n".join(f"{k}={v}" for k, v in sorted(fields.items()))
        secret = hmac.new(b"WebAppData", BOT_TOKEN.encode(), hashlib.sha256).digest()
        expected = hmac.new(secret, check_string.encode(), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(expected, received.lower()):
            raise ValueError("signature mismatch")

        auth_date = int(fields["auth_date"])
        if abs(int(time.time()) - auth_date) > MAX_AUTH_AGE:
            raise ValueError("expired")

        user = json.loads(fields["user"])
        if not isinstance(user, dict) or "id" not in user:
            raise ValueError("no user")
        user["_auth_mode"] = "telegram"
        return user
    except (KeyError, ValueError, TypeError, json.JSONDecodeError):
        raise HTTPException(401, "Invalid or expired Telegram init data")


def make_web_session_cookie(user_id: int, first_name: str = "", username: str = "") -> str:
    payload = {
        "id": int(user_id),
        "first_name": first_name or "Studio",
        "username": username or "",
        "exp": int(time.time()) + WEB_SESSION_DAYS * 86400,
    }
    raw = base64.urlsafe_b64encode(
        json.dumps(payload, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    ).decode("ascii").rstrip("=")
    sig = hmac.new(MEDIA_SECRET, f"web:{raw}".encode(), hashlib.sha256).hexdigest()
    return f"{raw}.{sig}"


def verify_web_session_cookie(cookie_val: str) -> dict | None:
    try:
        raw, sig = cookie_val.split(".", 1)
        expected = hmac.new(MEDIA_SECRET, f"web:{raw}".encode(), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(expected, sig):
            return None
        padded = raw + "=" * (-len(raw) % 4)
        data = json.loads(base64.urlsafe_b64decode(padded.encode("ascii")).decode("utf-8"))
        if int(data.get("exp", 0)) < int(time.time()):
            return None
        if "id" not in data:
            return None
        data["_auth_mode"] = "web"
        return data
    except Exception:
        return None


def set_session_cookie(response: Response, cookie_val: str) -> None:
    is_https = PUBLIC_URL.startswith("https://")
    response.set_cookie(
        key=SESSION_COOKIE,
        value=cookie_val,
        max_age=WEB_SESSION_DAYS * 86400,
        httponly=True,
        samesite="lax",
        secure=is_https,
        path="/",
    )


def create_web_login(user_id: int, first_name: str = "", username: str = "") -> tuple[str, str]:
    now = int(time.time())
    token = secrets.token_urlsafe(24)
    code = f"{secrets.randbelow(900000) + 100000}"
    expires = now + WEB_LOGIN_TTL
    with db() as c:
        c.execute("DELETE FROM web_login_tokens WHERE expires_at < ? OR used = 1", (now,))
        c.execute(
            "INSERT INTO web_login_tokens(token,code,user_id,first_name,username,expires_at,used) "
            "VALUES(?,?,?,?,?,?,0)",
            (token, code, int(user_id), first_name or "", username or "", expires),
        )
    return token, code


def current_user(
    raw: str | None = Header(default=None, alias="X-Telegram-Init-Data"),
    session_cookie: str | None = Cookie(default=None, alias=SESSION_COOKIE),
) -> dict:
    user: dict | None = None
    if raw:
        user = verify_init_data(raw)
    elif session_cookie:
        user = verify_web_session_cookie(session_cookie)
    elif DEV_BYPASS_USER_ID and DEV_BYPASS_USER_ID.lstrip("-").isdigit():
        user = {
            "id": int(DEV_BYPASS_USER_ID),
            "first_name": "Creator",
            "username": "lilmonako_dev",
            "_auth_mode": "dev",
        }

    if not user:
        raise HTTPException(401, "Требуется вход через Telegram или команду /web")
    if ALLOWED_IDS and int(user["id"]) not in ALLOWED_IDS:
        raise HTTPException(403, "Доступ только для своих")
    return user


# ---------------------------------------------------------------- подписанные ссылки и медиа

def sign_media(prefix: str, item_id: str, user_id: int, ttl: int = 12 * 3600) -> str:
    expires = int(time.time()) + ttl
    msg = f"{prefix}:{item_id}:{user_id}:{expires}".encode()
    sig = hmac.new(MEDIA_SECRET, msg, hashlib.sha256).hexdigest()
    return f"{expires}.{sig}"


def check_media_token(prefix: str, item_id: str, user_id: int, token: str) -> None:
    try:
        exp_s, sig = token.split(".", 1)
        expires = int(exp_s)
    except Exception:
        raise HTTPException(403, "Нет токена")
    if expires < int(time.time()):
        raise HTTPException(403, "Ссылка истекла — обнови страницу")
    expected = hmac.new(
        MEDIA_SECRET, f"{prefix}:{item_id}:{user_id}:{expires}".encode(), hashlib.sha256
    ).hexdigest()
    if not hmac.compare_digest(expected, sig):
        raise HTTPException(403, "Неверная подпись")


def sign_video(job_id: str, user_id: int) -> str:
    return sign_media("vid", job_id, user_id)


def sign_upscale(uid: str, user_id: int) -> str:
    return sign_media("up", uid, user_id)


def sign_image(img_id: str, user_id: int) -> str:
    return sign_media("img", img_id, user_id)


def guess_image_mime(path: Path) -> str:
    return {
        ".png": "image/png",
        ".webp": "image/webp",
        ".gif": "image/gif",
        ".bmp": "image/bmp",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
    }.get(path.suffix.lower(), "image/jpeg")


def mime_to_ext(mime: str) -> str:
    m = (mime or "").lower()
    if "png" in m:
        return ".png"
    if "webp" in m:
        return ".webp"
    if "gif" in m:
        return ".gif"
    if "bmp" in m:
        return ".bmp"
    if "wav" in m or "wave" in m:
        return ".wav"
    if "mpeg" in m or "mp3" in m:
        return ".mp3"
    if "quicktime" in m:
        return ".mov"
    if "video/mp4" in m:
        return ".mp4"
    if "m4a" in m or "mp4" in m:
        return ".m4a"
    if "aac" in m:
        return ".aac"
    if "ogg" in m or "opus" in m:
        return ".ogg"
    if "flac" in m:
        return ".flac"
    if "webm" in m:
        return ".webm"
    if "aiff" in m:
        return ".aiff"
    if "amr" in m:
        return ".amr"
    return ".jpg"


def resolve_upload_suffix(upload: UploadFile, kind: str) -> str:
    suffix = Path(upload.filename or "").suffix.lower()
    allowed = IMAGE_EXT if kind == "image" else (VIDEO_EXT if kind == "video" else AUDIO_EXT)
    if suffix in allowed:
        return suffix
    inferred = mime_to_ext(upload.content_type or "")
    if inferred in allowed:
        return inferred
    return suffix


def probe_media_duration(path: Path) -> float | None:
    ffprobe = shutil.which("ffprobe")
    if not ffprobe:
        return None
    try:
        res = subprocess.run(
            [
                ffprobe, "-v", "error",
                "-show_entries", "format=duration",
                "-of", "default=noprint_wrappers=1:nokey=1",
                str(path),
            ],
            capture_output=True, text=True, timeout=20,
        )
        if res.returncode == 0 and res.stdout.strip():
            return float(res.stdout.strip())
    except Exception:
        pass
    return None


def probe_audio_duration(path: Path) -> float | None:
    return probe_media_duration(path)


def probe_video_dimensions(path: Path) -> tuple[int, int]:
    ffprobe = shutil.which("ffprobe")
    if ffprobe:
        try:
            res = subprocess.run(
                [
                    ffprobe, "-v", "error",
                    "-select_streams", "v:0",
                    "-show_entries", "stream=width,height",
                    "-of", "csv=s=x:p=0",
                    str(path),
                ],
                capture_output=True, text=True, timeout=15,
            )
            if res.returncode == 0 and "x" in res.stdout:
                w_s, h_s = res.stdout.strip().splitlines()[0].split("x", 1)
                w, h = int(w_s), int(h_s)
                if w > 0 and h > 0:
                    return (w // 2 * 2, h // 2 * 2)
        except Exception:
            pass
    return (1280, 720)


def _has_audio_stream(path: Path) -> bool:
    ffprobe = shutil.which("ffprobe")
    if not ffprobe:
        return False
    try:
        res = subprocess.run(
            [
                ffprobe, "-v", "error",
                "-select_streams", "a:0",
                "-show_entries", "stream=codec_type",
                "-of", "default=noprint_wrappers=1:nokey=1",
                str(path),
            ],
            capture_output=True, text=True, timeout=15,
        )
        return res.returncode == 0 and "audio" in (res.stdout or "")
    except Exception:
        return False


def _convert_audio_sync(src: Path, out_mp3: Path, max_sec: int = MAX_AUDIO_SECONDS) -> Path:
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        if src.suffix.lower() in HAPPYWAN_NATIVE_AUDIO:
            return src
        raise RuntimeError(f"Формат {src.suffix} требует ffmpeg для конвертации в MP3")

    cmd = [
        ffmpeg, "-y", "-v", "error",
        "-i", str(src), "-vn", "-t", str(max_sec),
        "-ac", "2", "-ar", "44100", "-b:a", "192k", "-f", "mp3", str(out_mp3),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
    if res.returncode != 0 or not out_mp3.is_file() or out_mp3.stat().st_size == 0:
        raise RuntimeError(f"Ошибка обработки аудио: {(res.stderr or '')[:220]}")
    return out_mp3


async def normalize_audio_for_happywan(src: Path) -> Path:
    suffix = src.suffix.lower()
    size = src.stat().st_size
    dur = await asyncio.to_thread(probe_audio_duration, src)
    needs_convert = (
        suffix not in HAPPYWAN_NATIVE_AUDIO
        or size > MAX_NATIVE_AUDIO_BYTES
        or (dur is not None and dur > MAX_AUDIO_SECONDS)
    )
    if not needs_convert:
        return src
    out_mp3 = src.with_name(src.stem + "_hw.mp3")
    result = await asyncio.to_thread(_convert_audio_sync, src, out_mp3, MAX_AUDIO_SECONDS)
    if result != src:
        src.unlink(missing_ok=True)
    return result


def _convert_video_for_hw_sync(src: Path, out_mp4: Path, max_sec: int = 45) -> Path:
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        return src
    # Keep reference videos sharp (720p CRF 24, ~2-4 MB) so there's no blocking while staying well under ProRouter's 12s limit
    cmd = [
        ffmpeg, "-y", "-v", "error",
        "-i", str(src),
        "-t", str(max_sec),
        "-vf", "scale='min(720,iw)':-2:force_original_aspect_ratio=decrease,pad=ceil(iw/2)*2:ceil(ih/2)*2",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "24", "-maxrate", "2500k", "-bufsize", "5000k",
        "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "128k",
        "-movflags", "+faststart",
        str(out_mp4),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, timeout=180)
    if res.returncode == 0 and out_mp4.is_file() and out_mp4.stat().st_size > 1024:
        return out_mp4
    return src


async def normalize_video_for_happywan(src: Path) -> Path:
    suffix = src.suffix.lower()
    size = src.stat().st_size
    # Always transcode non-mp4 or anything over 4 MB so ProRouter never hits its 12s files.timeout
    needs_convert = (suffix != ".mp4") or (size > 4 * 1024 * 1024)
    if not needs_convert:
        return src
    out_mp4 = src.with_name(src.stem + "_hw.mp4")
    async with get_ffmpeg_semaphore():
        result = await asyncio.to_thread(_convert_video_for_hw_sync, src, out_mp4, MAX_DURATION)
    if result != src:
        src.unlink(missing_ok=True)
    return result


def _compress_video_temp_sync(src: Path, max_sec: int = 45) -> tuple[bytes, str, str] | None:
    """Compress reference video into a temp MP4 (~1-2.5 MB) without mutating/deleting src."""
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        return None
    tmp_mp4 = src.with_suffix(".pr_opt.mp4")
    try:
        res_path = _convert_video_for_hw_sync(src, tmp_mp4, max_sec)
        if res_path == tmp_mp4 and tmp_mp4.is_file() and tmp_mp4.stat().st_size > 1024:
            return tmp_mp4.read_bytes(), "video/mp4", src.stem + ".mp4"
    except Exception:
        pass
    finally:
        tmp_mp4.unlink(missing_ok=True)
    return None


def _compress_image_ffmpeg_sync(src: Path, max_side: int = 1280) -> tuple[bytes, str, str] | None:
    """Compress reference image via ffmpeg (always installed in Dockerfile) to ~80-180 KB JPEG."""
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        return None
    tmp_jpg = src.with_suffix(".pr_opt.jpg")
    try:
        cmd = [
            ffmpeg, "-y", "-v", "error",
            "-i", str(src),
            "-vf", f"scale='min({max_side},iw)':'min({max_side},ih)':force_original_aspect_ratio=decrease",
            "-q:v", "3",
            str(tmp_jpg),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
        if res.returncode == 0 and tmp_jpg.is_file() and tmp_jpg.stat().st_size > 512:
            return tmp_jpg.read_bytes(), "image/jpeg", src.stem + ".jpg"
    except Exception:
        pass
    finally:
        tmp_jpg.unlink(missing_ok=True)
    return None


def _extract_last_frame_sync(video_path: Path, out_png: Path) -> None:
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise RuntimeError("ffmpeg не найден на сервере")
    for cmd in (
        [ffmpeg, "-y", "-v", "error", "-sseof", "-0.15", "-i", str(video_path), "-update", "1", "-frames:v", "1", str(out_png)],
        [ffmpeg, "-y", "-v", "error", "-i", str(video_path), "-frames:v", "1", str(out_png)],
    ):
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=60)
        if res.returncode == 0 and out_png.is_file() and out_png.stat().st_size > 0:
            return
    raise RuntimeError("Не удалось извлечь последний кадр")


def _build_atempo_chain(speed: float) -> str:
    # ffmpeg atempo поддерживает диапазон 0.5..2.0
    s = max(0.5, min(2.0, float(speed)))
    return f"atempo={s:.3f}"


def _render_edited_video_sync(
    src_video: Path,
    out_mp4: Path,
    trim_start: float,
    trim_end: float,
    segments: list[tuple[float, float]] | None,
    speed: float,
    ratio: str,
    lut: str,
    brightness: float,
    contrast: float,
    saturation: float,
    warmth: float,
    tint: float,
    shadows: float,
    highlights: float,
    vignette: float,
    grain: float,
    video_volume: float,
    audio_path: Path | None,
    audio_offset: float,
    music_delay: float,
    audio_volume: float,
    audio_fade: bool,
    sfx_items: list[tuple[Path, float, float]] | None = None,
    overlay_items: list[dict] | None = None,
    audio_items: list[dict] | None = None,
    cube_lut_path: Path | None = None,
    title_items: list[dict] | None = None,
    fx_items: list[dict] | None = None,
    watermark_path: Path | None = None,
    watermark_cfg: dict | None = None,
    work_dir: Path | None = None,
) -> float:
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise RuntimeError("ffmpeg не найден на сервере")

    orig_dur = probe_media_duration(src_video) or 5.0
    clean_segs: list[tuple[float, float]] = []
    if segments:
        for s_st, s_en in segments:
            a = max(0.0, min(float(s_st), max(0.0, orig_dur - 0.1)))
            b_ = max(a + 0.15, min(float(s_en), orig_dur))
            if b_ - a >= 0.15:
                clean_segs.append((a, b_))
    if not clean_segs:
        t_start = max(0.0, min(trim_start, max(0.0, orig_dur - 0.2)))
        t_end = orig_dur if trim_end <= t_start else min(trim_end, orig_dur)
        clean_segs = [(t_start, max(t_start + 0.3, t_end))]

    raw_clip_dur = sum(en - st for st, en in clean_segs)
    spd = max(0.5, min(2.0, speed))
    final_dur = max(0.3, raw_clip_dur / spd)

    dims = {
        "16:9": (1280, 720),
        "9:16": (720, 1280),
        "1:1": (1080, 1080),
        "4:3": (1280, 960),
        "3:4": (960, 1280),
    }
    if ratio in dims:
        base_w, base_h = dims[ratio]
    else:
        base_w, base_h = probe_video_dimensions(src_video)

    # Combine LUT base + user fine-tune adjustments
    base = COLOR_LUTS.get(lut, COLOR_LUTS["none"])
    b = max(-0.45, min(0.45, base["b"] + brightness + shadows * 0.08 + highlights * 0.06))
    c = max(0.5, min(1.85, base["c"] * contrast * (1.0 + highlights * 0.12 - shadows * 0.08)))
    s = max(0.0, min(2.4, base["s"] * saturation)) if base["s"] > 0 else 0.0
    total_warm = max(-100.0, min(100.0, base["warm"] + warmth)) / 100.0
    total_tint = max(-100.0, min(100.0, base.get("tint", 0) + tint)) / 100.0
    total_vig = max(0.0, min(100.0, base["vig"] + vignette))
    total_grain = max(0.0, min(40.0, grain))

    vf_parts: list[str] = []
    if abs(spd - 1.0) > 0.01:
        vf_parts.append(f"setpts=PTS/{spd:.3f}")
    if ratio in dims:
        vf_parts.append(f"scale={base_w}:{base_h}:force_original_aspect_ratio=increase,crop={base_w}:{base_h}")
    else:
        vf_parts.append(f"scale={base_w}:{base_h}")
    vf_parts.append("fps=24")

    if cube_lut_path and cube_lut_path.is_file():
        vf_parts.append(f"lut3d=file='{_esc_ff_path(cube_lut_path)}':interp=tetrahedral")

    if abs(b) > 0.005 or abs(c - 1.0) > 0.01 or abs(s - 1.0) > 0.01:
        vf_parts.append(f"eq=brightness={b:.3f}:contrast={c:.3f}:saturation={s:.3f}")

    rs = max(-0.5, min(0.5, base["rs"] + total_warm * 0.14))
    bs = max(-0.5, min(0.5, base["bs"] - total_warm * 0.14))
    rh = max(-0.5, min(0.5, base["rh"] + total_warm * 0.18))
    bh = max(-0.5, min(0.5, base["bh"] - total_warm * 0.18))
    gm = max(-0.5, min(0.5, base.get("gm", 0.0) - total_tint * 0.16))
    if any(abs(v) > 0.005 for v in (rs, bs, rh, bh, gm)):
        vf_parts.append(f"colorbalance=rs={rs:.3f}:bs={bs:.3f}:rh={rh:.3f}:bh={bh:.3f}:gm={gm:.3f}")

    if total_grain >= 1.5:
        vf_parts.append(f"noise=alls={int(round(total_grain))}:allf=t+u")

    if total_vig > 1.0:
        angle = 0.25 + (total_vig / 100.0) * 1.15
        vf_parts.append(f"vignette=angle={angle:.3f}")

    vf_chain = ",".join(vf_parts)

    has_orig_audio = _has_audio_stream(src_video)
    use_orig_audio = has_orig_audio and video_volume > 0.01
    use_ext_audio = audio_path is not None and audio_path.is_file() and audio_volume > 0.01

    valid_overlays = [
        ov for ov in (overlay_items or [])
        if isinstance(ov.get("path"), Path) and ov["path"].is_file() and float(ov.get("start", 0.0)) < final_dur
    ][:6]

    valid_sfx = [
        (p, max(0.0, float(t)), max(0.05, min(2.0, float(v))))
        for (p, t, v) in (sfx_items or [])
        if p and p.is_file() and float(t) < final_dur
    ][:20]

    valid_audio_tracks = [
        at for at in (audio_items or [])
        if isinstance(at.get("path"), Path) and at["path"].is_file()
        and float(at.get("time", 0.0)) < final_dur and float(at.get("volume", 1.0)) > 0.01
    ][:24]

    multi_seg = len(clean_segs) > 1
    cmd = [ffmpeg, "-y", "-v", "error"]
    if multi_seg:
        cmd += ["-i", str(src_video)]
    else:
        st0, en0 = clean_segs[0]
        cmd += ["-ss", f"{st0:.3f}", "-t", f"{en0 - st0:.3f}", "-i", str(src_video)]

    next_idx = 1
    ov_inputs: list[tuple[int, dict, float, float]] = []
    for ov in valid_overlays:
        ov_p: Path = ov["path"]
        ov_orig_d = probe_media_duration(ov_p) or 4.0
        ov_ts = max(0.0, min(float(ov.get("trim_start", 0.0)), max(0.0, ov_orig_d - 0.1)))
        raw_te = float(ov.get("trim_end", 0.0))
        ov_te = ov_orig_d if raw_te <= ov_ts else min(raw_te, ov_orig_d)
        ov_start = max(0.0, float(ov.get("start", 0.0)))
        ov_dur = max(0.2, min(ov_te - ov_ts, final_dur - ov_start))
        cmd += ["-ss", f"{ov_ts:.3f}", "-t", f"{ov_dur:.3f}", "-i", str(ov_p)]
        ov_inputs.append((next_idx, ov, ov_start, ov_dur))
        next_idx += 1

    music_idx: int | None = None
    if use_ext_audio:
        a_off = max(0.0, audio_offset)
        cmd += ["-ss", f"{a_off:.3f}", "-t", f"{final_dur:.3f}", "-i", str(audio_path)]
        music_idx = next_idx
        next_idx += 1

    sfx_inputs: list[tuple[int, float, float]] = []
    for spath, stime, svol in valid_sfx:
        cmd += ["-i", str(spath)]
        sfx_inputs.append((next_idx, stime, svol))
        next_idx += 1

    multi_audio_inputs: list[tuple[int, dict]] = []
    for at in valid_audio_tracks:
        a_off = max(0.0, float(at.get("offset", 0.0)))
        a_rem = max(0.2, final_dur - max(0.0, float(at.get("time", 0.0))))
        if a_off > 0.02:
            cmd += ["-ss", f"{a_off:.3f}", "-t", f"{a_rem:.3f}", "-i", str(at["path"])]
        else:
            cmd += ["-i", str(at["path"])]
        multi_audio_inputs.append((next_idx, at))
        next_idx += 1

    wm_idx: int | None = None
    if watermark_path and watermark_path.is_file():
        cmd += ["-i", str(watermark_path)]
        wm_idx = next_idx
        next_idx += 1

    filter_parts: list[str] = []
    if multi_seg:
        k = len(clean_segs)
        for idx, (st, en) in enumerate(clean_segs):
            filter_parts.append(f"[0:v]trim=start={st:.3f}:end={en:.3f},setpts=PTS-STARTPTS[vs{idx}]")
            if use_orig_audio:
                filter_parts.append(f"[0:a]atrim=start={st:.3f}:end={en:.3f},asetpts=PTS-STARTPTS[as{idx}]")
        if use_orig_audio:
            cat_in = "".join(f"[vs{i}][as{i}]" for i in range(k))
            filter_parts.append(f"{cat_in}concat=n={k}:v=1:a=1[vcut][acut]")
        else:
            cat_in = "".join(f"[vs{i}]" for i in range(k))
            filter_parts.append(f"{cat_in}concat=n={k}:v=1:a=0[vcut]")
        filter_parts.append(f"[vcut]{vf_chain}[vcur0]")
        orig_a_src = "[acut]"
    else:
        filter_parts.append(f"[0:v]{vf_chain}[vcur0]")
        orig_a_src = "[0:a]"

    # Multi-layer Video Compositing (Track V2+ overlays on top of V1!)
    cur_v = "[vcur0]"
    half_h = (base_h // 2) // 2 * 2
    half_w = (base_w // 2) // 2 * 2
    for n_ov, (ov_idx, ov, ov_start, ov_dur) in enumerate(ov_inputs):
        mode = str(ov.get("mode") or "pip").lower()
        opacity = max(0.05, min(1.0, float(ov.get("opacity", 1.0))))
        scale_val = max(0.15, min(1.0, float(ov.get("scale", 0.38))))
        px = max(0.0, min(1.0, float(ov.get("x", 0.65))))
        py = max(0.0, min(1.0, float(ov.get("y", 0.08))))
        end_t = min(final_dur, ov_start + ov_dur)
        next_v = f"[vcur{n_ov + 1}]"

        if mode in ("screen", "overlay", "lighten"):
            bmode = "addition" if mode == "lighten" else mode
            tail_pad = max(0.2, final_dur - end_t + 0.5)
            filter_parts.append(f"{cur_v}format=yuv420p[vb{n_ov}]")
            filter_parts.append(
                f"[{ov_idx}:v]scale={base_w}:{base_h}:force_original_aspect_ratio=increase,"
                f"crop={base_w}:{base_h},fps=24,format=yuv420p,setpts=PTS-STARTPTS,"
                f"tpad=start_duration={ov_start:.3f}:start_mode=add:stop_duration={tail_pad:.3f}:stop_mode=add:color=black[ovf{n_ov}]"
            )
            filter_parts.append(
                f"[vb{n_ov}][ovf{n_ov}]blend=all_mode={bmode}:all_opacity={opacity:.2f}:"
                f"enable='between(t,{ov_start:.3f},{end_t:.3f})':shortest=1{next_v}"
            )
        elif mode == "split_v":
            y_pos = 0 if py < 0.5 else half_h
            filter_parts.append(
                f"[{ov_idx}:v]scale={base_w}:{half_h}:force_original_aspect_ratio=increase,"
                f"crop={base_w}:{half_h},fps=24,format=rgba,colorchannelmixer=aa={opacity:.2f},"
                f"setpts=PTS-STARTPTS+{ov_start:.3f}/TB[ovf{n_ov}]"
            )
            filter_parts.append(
                f"{cur_v}[ovf{n_ov}]overlay=x=0:y={y_pos}:"
                f"enable='between(t,{ov_start:.3f},{end_t:.3f})':eof_action=pass{next_v}"
            )
        elif mode == "split_h":
            x_pos = 0 if px < 0.5 else half_w
            filter_parts.append(
                f"[{ov_idx}:v]scale={half_w}:{base_h}:force_original_aspect_ratio=increase,"
                f"crop={half_w}:{base_h},fps=24,format=rgba,colorchannelmixer=aa={opacity:.2f},"
                f"setpts=PTS-STARTPTS+{ov_start:.3f}/TB[ovf{n_ov}]"
            )
            filter_parts.append(
                f"{cur_v}[ovf{n_ov}]overlay=x={x_pos}:y=0:"
                f"enable='between(t,{ov_start:.3f},{end_t:.3f})':eof_action=pass{next_v}"
            )
        elif mode == "full":
            filter_parts.append(
                f"[{ov_idx}:v]scale={base_w}:{base_h}:force_original_aspect_ratio=increase,"
                f"crop={base_w}:{base_h},fps=24,format=rgba,colorchannelmixer=aa={opacity:.2f},"
                f"setpts=PTS-STARTPTS+{ov_start:.3f}/TB[ovf{n_ov}]"
            )
            filter_parts.append(
                f"{cur_v}[ovf{n_ov}]overlay=x=0:y=0:"
                f"enable='between(t,{ov_start:.3f},{end_t:.3f})':eof_action=pass{next_v}"
            )
        else:
            # pip
            ow = max(64, int(round(base_w * scale_val)) // 2 * 2)
            filter_parts.append(
                f"[{ov_idx}:v]scale={ow}:-2,fps=24,format=rgba,colorchannelmixer=aa={opacity:.2f},"
                f"setpts=PTS-STARTPTS+{ov_start:.3f}/TB[ovf{n_ov}]"
            )
            filter_parts.append(
                f"{cur_v}[ovf{n_ov}]overlay=x={px:.3f}*(W-w):y={py:.3f}*(H-h):"
                f"enable='between(t,{ov_start:.3f},{end_t:.3f})':eof_action=pass{next_v}"
            )
        cur_v = next_v

    # Visual FX Hits (Impact Shake, White Flash, RGB Split Glitch, Zoom Punch, Film Burn)
    valid_fx = [
        f for f in (fx_items or [])
        if isinstance(f, dict) and float(f.get("time", 0.0)) < final_dur
    ][:12]
    for fx_i, fx in enumerate(valid_fx):
        kind = str(fx.get("kind") or "").lower()
        st = max(0.0, float(fx.get("time", 0.0)))
        fdur = max(0.12, min(1.5, float(fx.get("duration", 0.35))))
        en = min(final_dur, st + fdur)
        next_v = f"[vfx{fx_i}]"
        if kind == "flash":
            filter_parts.append(f"{cur_v}eq=brightness=0.48:contrast=1.2:enable='between(t,{st:.3f},{en:.3f})'{next_v}")
        elif kind == "glitch":
            filter_parts.append(f"{cur_v}format=rgba,rgbashift=rh=14:bh=-14:gv=4:enable='between(t,{st:.3f},{en:.3f})',format=yuv420p{next_v}")
        elif kind == "burn":
            filter_parts.append(
                f"{cur_v}colorbalance=rh=0.45:rm=0.35:bh=-0.35:enable='between(t,{st:.3f},{en:.3f})',"
                f"eq=brightness=0.16:saturation=1.45:enable='between(t,{st:.3f},{en:.3f})'{next_v}"
            )
        elif kind == "shake":
            sw = (int(base_w * 1.08) // 2) * 2
            sh = (int(base_h * 1.08) // 2) * 2
            dx = max(4, (sw - base_w) // 2 - 2)
            dy = max(4, (sh - base_h) // 2 - 2)
            filter_parts.append(
                f"{cur_v}scale={sw}:{sh},"
                f"crop={base_w}:{base_h}:"
                f"x='(in_w-out_w)/2+if(between(t,{st:.3f},{en:.3f}),{dx}*sin(t*58),0)':"
                f"y='(in_h-out_h)/2+if(between(t,{st:.3f},{en:.3f}),{dy}*cos(t*52),0)'{next_v}"
            )
        elif kind == "zoom":
            zw = (int(base_w * 1.14) // 2) * 2
            zh = (int(base_h * 1.14) // 2) * 2
            filter_parts.append(f"{cur_v}split[vz_a{fx_i}][vz_b{fx_i}]")
            filter_parts.append(f"[vz_b{fx_i}]scale={zw}:{zh},crop={base_w}:{base_h}[vz_z{fx_i}]")
            filter_parts.append(f"[vz_a{fx_i}][vz_z{fx_i}]overlay=0:0:enable='between(t,{st:.3f},{en:.3f})'{next_v}")
        else:
            continue
        cur_v = next_v

    # Kinetic Titles & REC Timecode Overlay (Track T1)
    valid_titles = [
        t for t in (title_items or [])
        if isinstance(t, dict) and float(t.get("start", 0.0)) < final_dur
    ][:8]
    if valid_titles:
        font_path = _find_ffmpeg_font()
        font_opt = f"fontfile='{_esc_ff_path(font_path)}':" if font_path else ""
        t_dir = work_dir or out_mp4.parent
        t_dir.mkdir(parents=True, exist_ok=True)
        for ti, tit in enumerate(valid_titles):
            style = str(tit.get("style") or "editorial")
            pos = str(tit.get("pos") or "bottom")
            color_key = str(tit.get("color") or "white")
            col_hex = {"white": "0xF5F5F7", "gold": "0xF5D08A", "crimson": "0xFF5A6E", "dark": "0x111218"}.get(color_key, "0xF5F5F7")
            st = max(0.0, float(tit.get("start", 0.0)))
            tdur = max(0.3, float(tit.get("duration", final_dur)))
            en = min(final_dur, st + tdur)
            size_pct = max(2.2, min(11.0, float(tit.get("size", 5.2))))
            fsize = max(16, int(round(base_h * (size_pct / 100.0))))

            if pos == "top":
                x_e, y_e = "(w-text_w)/2", "h*0.10"
            elif pos == "center":
                x_e, y_e = "(w-text_w)/2", "(h-text_h)/2"
            elif pos == "corner_tl":
                x_e, y_e = "w*0.045", "h*0.055"
            elif pos == "corner_tr":
                x_e, y_e = "w-text_w-w*0.045", "h*0.055"
            else:
                x_e, y_e = "(w-text_w)/2", "h-text_h-h*0.10"

            next_v = f"[vtit{ti}]"
            if style == "rec_tc":
                rec_size = max(14, int(round(base_h * 0.032)))
                rec_x = "w*0.04" if pos != "corner_tr" else "w-text_w-w*0.04"
                rec_y = "h*0.05"
                filter_parts.append(
                    f"{cur_v}drawtext={font_opt}text='REC  %{{pts\\:hms}}  24FPS  4K':"
                    f"fontsize={rec_size}:fontcolor=0xF5F5F7@0.92:x={rec_x}:y={rec_y}:"
                    f"box=1:boxcolor=black@0.48:boxborderw=8:enable='between(t,{st:.3f},{en:.3f})'{next_v}"
                )
            else:
                raw_txt = str(tit.get("text") or "").strip()[:140]
                if not raw_txt:
                    continue
                if style == "cinema_wide":
                    raw_txt = "  ".join(list(raw_txt.upper()))
                txt_file = t_dir / f"title_{ti}_{os.urandom(4).hex()}.txt"
                txt_file.write_text(raw_txt, encoding="utf-8")
                box_expr = "box=1:boxcolor=black@0.62:boxborderw=14:" if style == "kinetic_pill" else ""
                if style == "minimal_tag":
                    fsize = max(14, int(round(fsize * 0.65)))
                filter_parts.append(
                    f"{cur_v}drawtext={font_opt}textfile='{_esc_ff_path(txt_file)}':"
                    f"fontsize={fsize}:fontcolor={col_hex}:x={x_e}:y={y_e}:"
                    f"{box_expr}shadowcolor=black@0.55:shadowx=0:shadowy=3:"
                    f"enable='between(t,{st:.3f},{en:.3f})'{next_v}"
                )
            cur_v = next_v

    # Brand PNG Watermark Overlay
    if wm_idx is not None:
        wcfg = watermark_cfg or {}
        w_corner = str(wcfg.get("corner") or "tr")
        w_scale = max(0.06, min(0.35, float(wcfg.get("scale", 0.14))))
        w_op = max(0.10, min(1.0, float(wcfg.get("opacity", 0.80))))
        wm_w = max(32, int(round(base_w * w_scale)) // 2 * 2)
        pos_map = {
            "tl": ("24", "24"),
            "tr": ("W-w-24", "24"),
            "bl": ("24", "H-h-24"),
            "br": ("W-w-24", "H-h-24"),
        }
        wx, wy = pos_map.get(w_corner, ("W-w-24", "24"))
        filter_parts.append(f"[{wm_idx}:v]scale={wm_w}:-1,format=rgba,colorchannelmixer=aa={w_op:.2f}[wm_rgba]")
        filter_parts.append(f"{cur_v}[wm_rgba]overlay=x={wx}:y={wy}[vwm]")
        cur_v = "[vwm]"

    filter_parts.append(f"{cur_v}format=yuv420p[vout]")

    # Multi-Track Audio Mixing Bus (V1 + V2 audio + legacy music/SFX + dynamic multi-lane audio_tracks!)
    mix_labels: list[str] = []
    fade_out_st = max(0.0, final_dur - 0.9)
    fade_expr = f",afade=t=in:st=0:d=0.4,afade=t=out:st={fade_out_st:.2f}:d=0.9" if (audio_fade and final_dur > 1.6) else ""

    if use_orig_audio:
        af = f"aformat=sample_rates=44100:channel_layouts=stereo,volume={video_volume:.2f}"
        if abs(spd - 1.0) > 0.01:
            af += f",{_build_atempo_chain(spd)}"
        if not use_ext_audio and not sfx_inputs and not multi_audio_inputs:
            af += fade_expr
        af += f",apad,atrim=0:{final_dur:.3f}"
        filter_parts.append(f"{orig_a_src}{af}[a_orig]")
        mix_labels.append("[a_orig]")

    for n_ov, (ov_idx, ov, ov_start, ov_dur) in enumerate(ov_inputs):
        ov_vol = float(ov.get("volume", 0.0))
        if ov_vol > 0.01 and _has_audio_stream(ov["path"]):
            ms = max(0, int(round(ov_start * 1000)))
            delay_f = f",adelay={ms}|{ms}" if ms > 5 else ""
            lbl = f"[a_ov_{n_ov}]"
            filter_parts.append(
                f"[{ov_idx}:a]aformat=sample_rates=44100:channel_layouts=stereo,"
                f"volume={ov_vol:.2f}{delay_f},apad,atrim=0:{final_dur:.3f}{lbl}"
            )
            mix_labels.append(lbl)

    if use_ext_audio and music_idx is not None:
        m_ms = max(0, int(round(max(0.0, music_delay) * 1000)))
        delay_f = f",adelay={m_ms}|{m_ms}" if m_ms > 10 else ""
        af = f"aformat=sample_rates=44100:channel_layouts=stereo,volume={audio_volume:.2f}{fade_expr}{delay_f},apad,atrim=0:{final_dur:.3f}"
        filter_parts.append(f"[{music_idx}:a]{af}[a_music]")
        mix_labels.append("[a_music]")

    for s_n, (s_idx, s_time, s_vol) in enumerate(sfx_inputs):
        ms = max(0, int(round(s_time * 1000)))
        delay_f = f",adelay={ms}|{ms}" if ms > 5 else ""
        af = f"aformat=sample_rates=44100:channel_layouts=stereo,volume={s_vol:.2f}{delay_f},apad,atrim=0:{final_dur:.3f}"
        lbl = f"[a_sfx_{s_n}]"
        filter_parts.append(f"[{s_idx}:a]{af}{lbl}")
        mix_labels.append(lbl)

    for a_n, (a_idx, at) in enumerate(multi_audio_inputs):
        a_time = max(0.0, float(at.get("time", 0.0)))
        a_vol = max(0.05, min(2.0, float(at.get("volume", 1.0))))
        a_fade_flag = bool(at.get("fade", False))
        a_fade_in = max(0.0, float(at.get("fade_in", 0.0) or 0.0))
        a_fade_out = max(0.0, float(at.get("fade_out", 0.0) or 0.0))
        ms = max(0, int(round(a_time * 1000)))
        delay_f = f",adelay={ms}|{ms}" if ms > 5 else ""
        rem_d = max(0.2, final_dur - a_time)
        clip_d = float(at.get("duration", 0.0) or 0.0)
        eff_d = min(rem_d, clip_d) if clip_d > 0.15 else rem_d
        f_parts: list[str] = []
        if a_fade_in > 0.02:
            fi = min(a_fade_in, eff_d * 0.48)
            f_parts.append(f"afade=t=in:st=0:d={fi:.2f}")
        elif a_fade_flag and eff_d > 1.5:
            f_parts.append("afade=t=in:st=0:d=0.35")
        if a_fade_out > 0.02:
            fo = min(a_fade_out, eff_d * 0.48)
            f_parts.append(f"afade=t=out:st={max(0.0, eff_d - fo):.2f}:d={fo:.2f}")
        elif a_fade_flag and eff_d > 1.5:
            f_parts.append(f"afade=t=out:st={max(0.0, eff_d - 0.8):.2f}:d=0.8")
        f_sub = ("," + ",".join(f_parts)) if f_parts else ""
        lbl = f"[a_trk_{a_n}]"
        filter_parts.append(
            f"[{a_idx}:a]aformat=sample_rates=44100:channel_layouts=stereo,"
            f"volume={a_vol:.2f}{f_sub}{delay_f},apad,atrim=0:{final_dur:.3f}{lbl}"
        )
        mix_labels.append(lbl)

    audio_map = None
    if len(mix_labels) == 1:
        filter_parts.append(f"{mix_labels[0]}alimiter=limit=0.95[aout]")
        audio_map = "[aout]"
    elif len(mix_labels) >= 2:
        filter_parts.append(
            f"{''.join(mix_labels)}amix=inputs={len(mix_labels)}:duration=longest:dropout_transition=0:normalize=0,"
            f"atrim=0:{final_dur:.3f},alimiter=limit=0.95[aout]"
        )
        audio_map = "[aout]"

    cmd += ["-filter_complex", ";".join(filter_parts), "-map", "[vout]"]
    if audio_map:
        cmd += ["-map", audio_map, "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-ac", "2"]
    else:
        cmd += ["-an"]

    cmd += [
        "-c:v", "libx264", "-preset", "fast", "-crf", "19",
        "-t", f"{final_dur:.3f}",
        "-movflags", "+faststart", "-shortest", str(out_mp4),
    ]

    res = subprocess.run(cmd, capture_output=True, text=True, timeout=300)
    if res.returncode != 0 or not out_mp4.is_file() or out_mp4.stat().st_size == 0:
        raise RuntimeError(f"Ошибка рендера монтажа: {(res.stderr or '')[:320]}")
    return probe_media_duration(out_mp4) or final_dur


AUTOMONTAGE_PRESETS = {
    "reels": {
        "label": "Клип / Reels",
        "min_seg": 1.3, "max_seg": 2.3,
        "lut": "teal_orange", "vig": 18.0, "grain": 6.0,
        "fx_cycle": ["zoom", "flash", "shake", "glitch"],
        "cut_sfx": "whoosh_whip", "drop_sfx": "bass_drop_808",
        "sub_style": "kinetic_pill",
    },
    "trailer": {
        "label": "Кино-трейлер",
        "min_seg": 2.0, "max_seg": 3.4,
        "lut": "kodak2383", "vig": 28.0, "grain": 10.0,
        "fx_cycle": ["burn", "shake", "flash"],
        "cut_sfx": "whoosh_cinema", "drop_sfx": "bass_impact",
        "sub_style": "cinema_wide",
    },
    "aesthetic": {
        "label": "Эстетика / Vlog",
        "min_seg": 2.2, "max_seg": 3.6,
        "lut": "a24_matte", "vig": 14.0, "grain": 8.0,
        "fx_cycle": ["burn"],
        "cut_sfx": "tech_shutter", "drop_sfx": "whoosh_cinema",
        "sub_style": "editorial",
    },
    "hype": {
        "label": "Хайп / Эдит",
        "min_seg": 0.9, "max_seg": 1.6,
        "lut": "cyber", "vig": 22.0, "grain": 5.0,
        "fx_cycle": ["shake", "glitch", "flash", "zoom"],
        "cut_sfx": "tech_glitch", "drop_sfx": "bass_drop_808",
        "sub_style": "kinetic_pill",
    },
}


def detect_audio_beats_sync(audio_path: Path, max_sec: int = 60) -> list[float]:
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg or not audio_path.is_file():
        return []
    try:
        res = subprocess.run(
            [ffmpeg, "-v", "error", "-i", str(audio_path), "-vn", "-ac", "1", "-ar", "8000", "-t", str(max_sec), "-f", "s16le", "-"],
            capture_output=True, timeout=30,
        )
        raw = res.stdout or b""
        if len(raw) < 1600:
            return []
        samples = array("h")
        samples.frombytes(raw[: (len(raw) // 2) * 2])
        win = 400  # 50ms at 8kHz
        energies: list[float] = []
        for i in range(0, len(samples) - win, win):
            chunk = samples[i : i + win]
            energies.append(sum(x * x for x in chunk) / (win * 32768.0 * 32768.0))
        beats: list[float] = []
        last_b = -1.0
        for i in range(4, len(energies) - 1):
            local_avg = (energies[i - 4] + energies[i - 3] + energies[i - 2] + energies[i - 1]) / 4.0
            t = (i * win) / 8000.0
            if energies[i] > local_avg * 1.38 and energies[i] > 0.004 and energies[i] >= energies[i - 1] and energies[i] >= energies[i + 1]:
                if t - last_b >= 0.42:
                    beats.append(round(t, 2))
                    last_b = t
                    if len(beats) >= 120:
                        break
        return beats
    except Exception:
        return []


async def transcribe_audio_gemini(media_path: Path, max_dur: float) -> list[dict]:
    gkey = get_gemini_key()
    ffmpeg = shutil.which("ffmpeg")
    if not gkey or not ffmpeg or not media_path.is_file():
        return []
    tmp_mp3 = media_path.with_name(f"_tr_{os.urandom(4).hex()}.mp3")
    try:
        res = subprocess.run(
            [ffmpeg, "-y", "-v", "error", "-i", str(media_path), "-vn", "-t", str(min(35, int(math.ceil(max_dur)))),
             "-ac", "1", "-ar", "16000", "-b:a", "32k", "-f", "mp3", str(tmp_mp3)],
            capture_output=True, text=True, timeout=30,
        )
        if res.returncode != 0 or not tmp_mp3.is_file() or tmp_mp3.stat().st_size < 300:
            return []
        b64 = base64.b64encode(tmp_mp3.read_bytes()).decode()
        prompt = (
            "Transcribe spoken words or sung lyrics from this audio into short punchy video subtitles "
            "(2 to 5 words per caption, keep the original language, usually Russian or English). "
            "Return STRICT JSON array only: [{\"start\": 0.2, \"end\": 2.0, \"text\": \"...\"}]. "
            "If there is no speech/vocals (only instrumental music), return []."
        )
        url = f"{GEMINI_API_BASE}/models/{GEMINI_TEXT_MODEL}:generateContent"
        payload = {
            "contents": [{"parts": [
                {"inline_data": {"mime_type": "audio/mp3", "data": b64}},
                {"text": prompt},
            ]}],
            "generationConfig": {"temperature": 0.2, "responseMimeType": "application/json"},
        }
        async with httpx.AsyncClient(timeout=45) as client:
            r = await client.post(url, params={"key": gkey}, json=payload)
            if r.status_code >= 400:
                return []
            cands = r.json().get("candidates") or []
            raw_txt = "".join(p.get("text", "") for p in ((cands[0].get("content") or {}).get("parts") or [])) if cands else ""
            parsed = json.loads(raw_txt.strip())
            if not isinstance(parsed, list):
                return []
            out: list[dict] = []
            for it in parsed[:12]:
                if isinstance(it, dict) and str(it.get("text") or "").strip():
                    st = max(0.0, min(max_dur - 0.3, float(it.get("start", 0.0))))
                    en = max(st + 0.5, min(max_dur, float(it.get("end", st + 1.8))))
                    out.append({"start": round(st, 2), "duration": round(en - st, 2), "text": str(it["text"]).strip()[:72]})
            return out
    except Exception:
        return []
    finally:
        tmp_mp3.unlink(missing_ok=True)


def _probe_video_dims(path: Path) -> tuple[int, int]:
    ffprobe = shutil.which("ffprobe")
    if not ffprobe:
        return (1280, 720)
    try:
        res = subprocess.run(
            [ffprobe, "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=s=x:p=0", str(path)],
            capture_output=True, text=True, timeout=15,
        )
        raw = (res.stdout or "").strip().splitlines()
        if raw and "x" in raw[0]:
            w_s, h_s = raw[0].split("x", 1)
            w = max(320, min(1920, (int(w_s) // 2) * 2))
            h = max(320, min(1920, (int(h_s) // 2) * 2))
            return (w, h)
    except Exception:
        pass
    return (1280, 720)


def _assemble_v1_multiclip_sync(
    clips: list[dict],  # [{ path: Path, start: float, end: float, transition: str }]
    work_dir: Path,
    ratio: str,
) -> tuple[Path, float]:
    """Normalize and stitch multi-clip V1 sequence with optional xfade cut transitions."""
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise RuntimeError("ffmpeg не найден на сервере")
    work_dir.mkdir(parents=True, exist_ok=True)

    ratio_dims = {
        "16:9": (1280, 720),
        "9:16": (720, 1280),
        "1:1": (1080, 1080),
        "4:3": (1280, 960),
        "3:4": (960, 1280),
    }
    if ratio in ratio_dims:
        width, height = ratio_dims[ratio]
    else:
        width, height = _probe_video_dims(clips[0]["path"])

    norm_parts: list[tuple[Path, float, str]] = []
    for idx, cl in enumerate(clips[:12]):
        src_p: Path = cl["path"]
        orig_d = probe_media_duration(src_p) or 4.0
        st = max(0.0, min(orig_d - 0.15, float(cl.get("start", 0.0))))
        en = float(cl.get("end", 0.0) or orig_d)
        en = max(st + 0.25, min(orig_d, en))
        seg_d = max(0.25, en - st)
        tr = str(cl.get("transition") or "cut").lower()
        if tr not in ("cut", "fade", "fadeblack", "flash", "whip"):
            tr = "cut"

        out_p = work_dir / f"v1_part_{idx:02d}.mp4"
        has_aud = _has_audio_stream(src_p)
        vf = f"scale={width}:{height}:force_original_aspect_ratio=increase,crop={width}:{height},fps=24,format=yuv420p"
        cmd = [ffmpeg, "-y", "-v", "error", "-ss", f"{st:.3f}", "-t", f"{seg_d:.3f}", "-i", str(src_p)]
        if not has_aud:
            cmd += ["-f", "lavfi", "-t", f"{seg_d:.3f}", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100"]
        cmd += [
            "-vf", vf,
            "-c:v", "libx264", "-preset", "fast", "-crf", "18",
            "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-ac", "2",
            "-map", "0:v:0", "-map", "0:a:0" if has_aud else "1:a:0",
            "-t", f"{seg_d:.3f}", "-shortest", "-movflags", "+faststart", str(out_p),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=180)
        if res.returncode != 0 or not out_p.is_file():
            raise RuntimeError(f"Ошибка подготовки клипа V1 #{idx + 1}: {(res.stderr or '')[:220]}")
        real_d = probe_media_duration(out_p) or seg_d
        norm_parts.append((out_p, real_d, tr))

    assembled = work_dir / "v1_master.mp4"
    if len(norm_parts) == 1:
        shutil.copy2(norm_parts[0][0], assembled)
        return assembled, norm_parts[0][1]

    has_any_xfade = any(tr != "cut" for _, _, tr in norm_parts[:-1])
    if not has_any_xfade:
        list_txt = work_dir / "v1_concat.txt"
        list_txt.write_text("\n".join(f"file '{p.resolve().as_posix()}'" for p, _, _ in norm_parts) + "\n", encoding="utf-8")
        res = subprocess.run(
            [ffmpeg, "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", str(list_txt), "-c", "copy", "-movflags", "+faststart", str(assembled)],
            capture_output=True, text=True, timeout=180,
        )
        if res.returncode != 0 or not assembled.is_file():
            raise RuntimeError(f"Ошибка склейки V1: {(res.stderr or '')[:220]}")
        return assembled, probe_media_duration(assembled) or sum(d for _, d, _ in norm_parts)

    # Chain xfade + acrossfade across all V1 clips
    tr_map = {
        "cut": ("fade", 0.04),
        "fade": ("fade", 0.36),
        "fadeblack": ("fadeblack", 0.42),
        "flash": ("fadewhite", 0.28),
        "whip": ("wipeleft", 0.28),
    }
    cmd = [ffmpeg, "-y", "-v", "error"]
    for p, _, _ in norm_parts:
        cmd += ["-i", str(p)]

    f_lines: list[str] = []
    for i in range(len(norm_parts)):
        f_lines.append(f"[{i}:v]settb=AVTB,fps=24,format=yuv420p[v{i}]")
        f_lines.append(f"[{i}:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo[a{i}]")

    cur_v = "v0"
    cur_a = "a0"
    cur_dur = norm_parts[0][1]
    for i in range(1, len(norm_parts)):
        prev_tr = norm_parts[i - 1][2]
        xf_name, want_d = tr_map.get(prev_tr, ("fade", 0.04))
        next_d = norm_parts[i][1]
        xf_d = max(0.04, min(want_d, cur_dur * 0.35, next_d * 0.35))
        offset = max(0.0, cur_dur - xf_d)
        out_v = f"xv{i}"
        out_a = f"xa{i}"
        f_lines.append(f"[{cur_v}][v{i}]xfade=transition={xf_name}:duration={xf_d:.3f}:offset={offset:.3f}[{out_v}]")
        f_lines.append(f"[{cur_a}][a{i}]acrossfade=d={xf_d:.3f}:c1=tri:c2=tri[{out_a}]")
        cur_v, cur_a = out_v, out_a
        cur_dur = offset + next_d

    cmd += [
        "-filter_complex", ";".join(f_lines),
        "-map", f"[{cur_v}]", "-map", f"[{cur_a}]",
        "-c:v", "libx264", "-preset", "fast", "-crf", "18", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", str(assembled),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, timeout=240)
    if res.returncode != 0 or not assembled.is_file():
        raise RuntimeError(f"Ошибка переходов V1: {(res.stderr or '')[:240]}")
    return assembled, probe_media_duration(assembled) or cur_dur


def _assemble_automontage_base_sync(
    sources: list[tuple[Path, str]],  # (path, 'video'|'image')
    work_dir: Path,
    width: int,
    height: int,
    preset_cfg: dict,
    target_duration: float,
    beats: list[float],
    opt_camera: bool,
    keep_clip_audio: bool,
) -> tuple[Path, list[float], float]:
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise RuntimeError("ffmpeg не найден на сервере")

    work_dir.mkdir(parents=True, exist_ok=True)
    min_seg = float(preset_cfg["min_seg"])
    max_seg = float(preset_cfg["max_seg"])
    mid_seg = (min_seg + max_seg) / 2.0

    # Expand 1 long video into dynamic highlight jump-cuts so even 1 clip gets a real auto-edit!
    plan: list[tuple[Path, str, float, float]] = []  # (path, kind, src_start, seg_dur)
    if len(sources) == 1 and sources[0][1] == "video":
        p0 = sources[0][0]
        d0 = probe_media_duration(p0) or 4.0
        if d0 >= min_seg * 2.1:
            n_cuts = min(6, max(2, int(round(d0 / mid_seg))))
            chunk = d0 / n_cuts
            for i in range(n_cuts):
                seg_d = max(0.7, min(max_seg, chunk * 0.92))
                plan.append((p0, "video", round(i * chunk, 2), round(seg_d, 2)))
        else:
            plan.append((p0, "video", 0.0, round(max(0.8, d0), 2)))
    else:
        n = len(sources)
        desired_per = (target_duration / n) if target_duration >= 3.0 else mid_seg
        desired_per = max(0.75, min(5.0, desired_per))
        cursor_t = 0.0
        for p, kind in sources:
            if kind == "video":
                vd = probe_media_duration(p) or desired_per
                seg_d = min(vd, desired_per)
                src_st = max(0.0, (vd - seg_d) * 0.25) if vd > seg_d + 0.6 else 0.0
            else:
                seg_d = desired_per
                src_st = 0.0
            # Snap cut end to nearest music beat when available
            if beats:
                want_end = cursor_t + seg_d
                near = min(beats, key=lambda b: abs(b - want_end))
                if abs(near - want_end) <= 0.45 and (near - cursor_t) >= 0.65:
                    cand_d = near - cursor_t
                    if kind == "image" or cand_d <= (probe_media_duration(p) or cand_d):
                        seg_d = cand_d
            plan.append((p, kind, round(src_st, 2), round(max(0.6, seg_d), 2)))
            cursor_t += seg_d

    ow = (int(width * 1.16) // 2) * 2
    oh = (int(height * 1.16) // 2) * 2
    norm_files: list[Path] = []
    cut_times: list[float] = []
    acc_t = 0.0

    for idx, (src_p, kind, src_st, seg_d) in enumerate(plan):
        out_part = work_dir / f"am_part_{idx:02d}.mp4"
        if opt_camera:
            mv = idx % 5
            if mv == 0:
                cam_f = f"scale={ow}:{oh}:force_original_aspect_ratio=increase,crop={ow}:{oh},crop={width}:{height}:x='(in_w-out_w)*min(1\\,t/{seg_d:.3f})':y='(in_h-out_h)/2'"
            elif mv == 1:
                cam_f = f"scale={ow}:{oh}:force_original_aspect_ratio=increase,crop={ow}:{oh},crop={width}:{height}:x='(in_w-out_w)*(1-min(1\\,t/{seg_d:.3f}))':y='(in_h-out_h)/2'"
            elif mv == 2:
                cam_f = f"scale={ow}:{oh}:force_original_aspect_ratio=increase,crop={ow}:{oh},crop={width}:{height}:x='(in_w-out_w)/2':y='(in_h-out_h)*(1-min(1\\,t/{seg_d:.3f}))'"
            elif mv == 3:
                cam_f = f"scale={ow}:{oh}:force_original_aspect_ratio=increase,crop={ow}:{oh},crop={width}:{height}:x='(in_w-out_w)/2':y='(in_h-out_h)*min(1\\,t/{seg_d:.3f})'"
            else:
                dx = max(4, (ow - width) // 2 - 4)
                dy = max(4, (oh - height) // 2 - 4)
                cam_f = f"scale={ow}:{oh}:force_original_aspect_ratio=increase,crop={ow}:{oh},crop={width}:{height}:x='(in_w-out_w)/2+{dx}*sin(t*1.8)':y='(in_h-out_h)/2+{dy}*cos(t*1.4)'"
            vf = f"{cam_f},fps=24,format=yuv420p"
        else:
            vf = f"scale={width}:{height}:force_original_aspect_ratio=increase,crop={width}:{height},fps=24,format=yuv420p"

        has_aud = kind == "video" and keep_clip_audio and _has_audio_stream(src_p)
        cmd = [ffmpeg, "-y", "-v", "error"]
        if kind == "image":
            cmd += ["-loop", "1", "-t", f"{seg_d:.3f}", "-i", str(src_p)]
        else:
            cmd += ["-ss", f"{src_st:.3f}", "-t", f"{seg_d:.3f}", "-i", str(src_p)]
        if not has_aud:
            cmd += ["-f", "lavfi", "-t", f"{seg_d:.3f}", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100"]

        cmd += [
            "-vf", vf,
            "-c:v", "libx264", "-preset", "fast", "-crf", "19",
            "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-ac", "2",
        ]
        if has_aud:
            cmd += ["-map", "0:v:0", "-map", "0:a:0"]
        else:
            cmd += ["-map", "0:v:0", "-map", "1:a:0"]
        cmd += ["-t", f"{seg_d:.3f}", "-shortest", "-movflags", "+faststart", str(out_part)]
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=180)
        if res.returncode != 0 or not out_part.is_file():
            raise RuntimeError(f"Ошибка подготовки сцены #{idx + 1}: {(res.stderr or '')[:220]}")
        norm_files.append(out_part)
        if idx > 0:
            cut_times.append(round(acc_t, 2))
        acc_t += probe_media_duration(out_part) or seg_d

    assembled = work_dir / "assembled.mp4"
    if len(norm_files) == 1:
        shutil.copy2(norm_files[0], assembled)
    else:
        list_txt = work_dir / "am_concat.txt"
        list_txt.write_text("\n".join(f"file '{p.resolve().as_posix()}'" for p in norm_files) + "\n", encoding="utf-8")
        res = subprocess.run(
            [ffmpeg, "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", str(list_txt), "-c", "copy", "-movflags", "+faststart", str(assembled)],
            capture_output=True, text=True, timeout=180,
        )
        if res.returncode != 0 or not assembled.is_file():
            raise RuntimeError(f"Ошибка сборки сцен: {(res.stderr or '')[:220]}")

    total_d = probe_media_duration(assembled) or acc_t
    return assembled, cut_times, total_d


def _stitch_videos_sync(
    clip_paths: list[Path],
    out_mp4: Path,
    audio_path: Path | None,
    width: int,
    height: int,
) -> float:
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise RuntimeError("ffmpeg не найден на сервере")

    work_dir = out_mp4.parent / f"_stitch_{out_mp4.stem}"
    work_dir.mkdir(parents=True, exist_ok=True)
    norm_files: list[Path] = []
    try:
        vf = (
            f"scale={width}:{height}:force_original_aspect_ratio=increase,"
            f"crop={width}:{height},fps=24,format=yuv420p"
        )
        for idx, clip in enumerate(clip_paths):
            norm = work_dir / f"part_{idx:02d}.mp4"
            has_aud = _has_audio_stream(clip) and audio_path is None
            cmd = [ffmpeg, "-y", "-v", "error", "-i", str(clip)]
            if not has_aud:
                cmd += ["-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100"]
            cmd += [
                "-vf", vf,
                "-c:v", "libx264", "-preset", "fast", "-crf", "20",
                "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-ac", "2",
            ]
            if not has_aud:
                cmd += ["-map", "0:v:0", "-map", "1:a:0", "-shortest"]
            else:
                cmd += ["-map", "0:v:0", "-map", "0:a:0"]
            cmd += ["-movflags", "+faststart", str(norm)]
            res = subprocess.run(cmd, capture_output=True, text=True, timeout=240)
            if res.returncode != 0 or not norm.is_file():
                raise RuntimeError(f"Ошибка подготовки клипа #{idx + 1}: {(res.stderr or '')[:220]}")
            norm_files.append(norm)

        list_txt = work_dir / "concat.txt"
        list_txt.write_text(
            "\n".join(f"file '{p.resolve().as_posix()}'" for p in norm_files) + "\n",
            encoding="utf-8",
        )
        merged = work_dir / "merged.mp4" if audio_path else out_mp4
        res = subprocess.run(
            [
                ffmpeg, "-y", "-v", "error",
                "-f", "concat", "-safe", "0",
                "-i", str(list_txt), "-c", "copy", "-movflags", "+faststart", str(merged),
            ],
            capture_output=True, text=True, timeout=240,
        )
        if res.returncode != 0 or not merged.is_file():
            raise RuntimeError(f"Ошибка склейки: {(res.stderr or '')[:220]}")

        total_dur = probe_media_duration(merged) or 5.0
        if audio_path and audio_path.is_file():
            fade_start = max(0.0, total_dur - 1.2)
            af = f"afade=t=out:st={fade_start:.2f}:d=1.2" if total_dur > 2.0 else "anull"
            res2 = subprocess.run(
                [
                    ffmpeg, "-y", "-v", "error",
                    "-i", str(merged), "-i", str(audio_path),
                    "-map", "0:v:0", "-map", "1:a:0",
                    "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
                    "-af", af, "-shortest", "-movflags", "+faststart", str(out_mp4),
                ],
                capture_output=True, text=True, timeout=240,
            )
            if res2.returncode != 0 or not out_mp4.is_file():
                raise RuntimeError(f"Ошибка наложения музыки: {(res2.stderr or '')[:220]}")

        return probe_media_duration(out_mp4) or total_dur
    finally:
        shutil.rmtree(work_dir, ignore_errors=True)


# ---------------------------------------------------------------- уведомления Telegram

def _extract_tg_thumb_sync(video_file: Path) -> bytes | None:
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        return None
    tmp_jpg = video_file.with_suffix(".tgthumb.jpg")
    try:
        cmd = [
            ffmpeg, "-y", "-v", "error",
            "-ss", "0.2", "-i", str(video_file),
            "-frames:v", "1",
            "-vf", "scale='min(320,iw)':'min(320,ih)':force_original_aspect_ratio=decrease",
            "-q:v", "5",
            str(tmp_jpg),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=20)
        if res.returncode != 0 or not tmp_jpg.is_file() or tmp_jpg.stat().st_size == 0:
            # Fallback to frame 0 for ultra-short clips
            cmd[5] = "0"
            subprocess.run(cmd, capture_output=True, text=True, timeout=20)
        if tmp_jpg.is_file() and 0 < tmp_jpg.stat().st_size <= 200 * 1024:
            return tmp_jpg.read_bytes()
    except Exception:
        pass
    finally:
        tmp_jpg.unlink(missing_ok=True)
    return None


async def notify_video(chat_id: int, video_file: Path, caption: str) -> None:
    if bot_instance is None:
        return
    try:
        size = video_file.stat().st_size
        if size > 48 * 1024 * 1024:
            await bot_instance.send_message(
                chat_id=chat_id,
                text=f"{caption[:600]}\n\nФайл весит {size // (1024 * 1024)} МБ (больше лимита Telegram 50 МБ) — скачай его напрямую в студии.",
            )
            return
        w, h = await asyncio.to_thread(probe_video_dimensions, video_file)
        dur_f = await asyncio.to_thread(probe_media_duration, video_file)
        thumb_bytes = await asyncio.to_thread(_extract_tg_thumb_sync, video_file)

        kwargs: dict = {
            "chat_id": chat_id,
            "video": BufferedInputFile(video_file.read_bytes(), filename=video_file.name),
            "caption": caption[:1000],
            "supports_streaming": True,
        }
        if w > 0 and h > 0:
            kwargs["width"] = int(w)
            kwargs["height"] = int(h)
        if dur_f and dur_f > 0:
            kwargs["duration"] = max(1, int(round(dur_f)))
        if thumb_bytes:
            kwargs["thumbnail"] = BufferedInputFile(thumb_bytes, filename="thumb.jpg")

        await bot_instance.send_video(**kwargs)
    except Exception as exc:
        print("telegram send_video failed:", exc)


async def notify_image(chat_id: int, image_file: Path, caption: str) -> None:
    if bot_instance is None:
        return
    try:
        size = image_file.stat().st_size
        if size > 9 * 1024 * 1024:
            await bot_instance.send_document(
                chat_id=chat_id,
                document=BufferedInputFile(image_file.read_bytes(), filename=image_file.name),
                caption=caption[:1000],
            )
            return
        await bot_instance.send_photo(
            chat_id=chat_id,
            photo=BufferedInputFile(image_file.read_bytes(), filename=image_file.name),
            caption=caption[:1000],
        )
    except Exception as exc:
        print("telegram send_photo failed:", exc)


# ---------------------------------------------------------------- fal.ai helpers

def fal_auth() -> dict:
    return {"Authorization": f"Key {get_fal_key()}"}


async def fal_upload_file(client: httpx.AsyncClient, path: Path, content_type: str) -> str:
    init = await client.post(
        FAL_STORAGE_INITIATE,
        headers=fal_auth(),
        json={"file_name": path.name, "content_type": content_type},
    )
    if init.status_code >= 400:
        raise RuntimeError(f"fal storage {init.status_code}: {init.text[:300]}")

    data = init.json()
    upload_url = data.get("upload_url")
    file_url = data.get("file_url")
    if not upload_url or not file_url:
        raise RuntimeError(f"fal storage: неожиданный ответ {data}")

    put = await client.put(
        upload_url,
        content=path.read_bytes(),
        headers={"Content-Type": content_type},
        timeout=600,
    )
    if put.status_code >= 400:
        raise RuntimeError(f"fal storage upload {put.status_code}: {put.text[:300]}")
    return file_url


async def fal_submit_and_poll(
    client: httpx.AsyncClient,
    endpoints: list[str],
    payload: dict,
    poll_seconds: int = FAL_VIDEO_POLL_SECONDS,
    poll_attempts: int = FAL_VIDEO_POLL_ATTEMPTS,
) -> dict:
    sent = None
    last_err = ""
    for ep in endpoints:
        pr = await client.post(
            f"{FAL_QUEUE}/{ep}",
            headers={**fal_auth(), "Content-Type": "application/json"},
            json=payload,
            timeout=120,
        )
        if pr.status_code in (404, 422) and len(endpoints) > 1 and ep != endpoints[-1]:
            last_err = f"fal {ep} ({pr.status_code}): {pr.text[:250]}"
            continue
        if pr.status_code >= 400:
            raise RuntimeError(f"fal {ep} ({pr.status_code}): {pr.text[:400]}")
        sent = pr.json()
        break

    if not sent:
        raise RuntimeError(last_err or "fal: не удалось запустить модель")

    status_url = sent.get("status_url")
    response_url = sent.get("response_url")
    if not status_url or not response_url:
        raise RuntimeError(f"fal: неожиданный ответ {sent}")

    completed = False
    for _ in range(poll_attempts):
        await asyncio.sleep(poll_seconds)
        st = await client.get(status_url, headers=fal_auth())
        if st.status_code >= 400:
            raise RuntimeError(f"fal poll {st.status_code}: {st.text[:300]}")
        st_val = st.json().get("status")
        if st_val == "COMPLETED":
            completed = True
            break
        if st_val in ("FAILED", "CANCELLED"):
            raise RuntimeError(f"fal status: {st_val}")

    if not completed:
        raise RuntimeError("fal: истекло время ожидания генерации")

    rr = await client.get(response_url, headers=fal_auth())
    if rr.status_code >= 400:
        raise RuntimeError(f"fal result {rr.status_code}: {rr.text[:300]}")
    return rr.json()


# ---------------------------------------------------------------- генерация видео (HappyWan + Kling 3.0/O1 + Seedance 2.0)

def _fmt_ts(sec: float) -> str:
    s = max(0, int(round(sec)))
    return f"{s // 60:02d}:{s % 60:02d}"


def _expand_inline_camera_tags(prompt: str) -> str:
    """Expands inline [Камера: Dolly In 0-3с] or @Cam(Dolly In) markers inside user script into AI-native English."""
    if not prompt:
        return prompt
    alias_map = {
        "dolly in": "dolly_in", "dolly_in": "dolly_in", "наезд": "dolly_in",
        "dolly out": "dolly_out", "dolly_out": "dolly_out", "отъезд": "dolly_out",
        "orbit 360": "orbit_360", "orbit_360": "orbit_360", "облёт": "orbit_360",
        "fpv drone": "fpv_drone", "fpv_drone": "fpv_drone", "дрон": "fpv_drone",
        "crash zoom": "crash_zoom", "crash_zoom": "crash_zoom", "зум": "crash_zoom",
        "crane up": "crane_up", "crane_up": "crane_up", "кран": "crane_up",
        "handheld": "handheld", "ручная": "handheld",
        "bullet time": "bullet_time", "bullet_time": "bullet_time",
        "side track": "tracking_side", "tracking_side": "tracking_side", "проезд": "tracking_side",
    }

    def repl(match: re.Match) -> str:
        inner = (match.group(1) or "").strip()
        low = inner.lower()
        for k, code in alias_map.items():
            if k in low:
                return f"({CAMERA_PRESETS[code]})"
        return f"(Camera direction: {inner})"

    out = re.sub(r"\[(?:Камера|Camera|Cam)\s*:\s*([^\]]+)\]", repl, prompt, flags=re.IGNORECASE)
    out = re.sub(r"@Cam\(\s*([^)]+)\s*\)", repl, out, flags=re.IGNORECASE)
    return out


def compose_prompt_with_camera(prompt: str, camera: str, camera_cues_raw: str = "[]") -> str:
    p = _expand_inline_camera_tags((prompt or "").strip())
    valid_cues: list[dict] = []
    lens_code = ""
    pace_code = ""

    try:
        cues = json.loads(camera_cues_raw or "[]")
        if isinstance(cues, list):
            for c in cues:
                if not isinstance(c, dict):
                    continue
                if c.get("lens") in CAMERA_LENSES and c.get("lens"):
                    lens_code = str(c["lens"])
                if c.get("pace") in CAMERA_PACES and c.get("pace"):
                    pace_code = str(c["pace"])
                mv = str(c.get("move") or "")
                desc = CAMERA_PRESETS.get(mv, "")
                if not desc:
                    continue
                st = round(float(c.get("start", 0)), 1)
                en = round(float(c.get("end", st + 3)), 1)
                tr = str(c.get("transition") or "smooth")
                if tr not in CAMERA_TRANSITIONS:
                    tr = "smooth"
                valid_cues.append({"move": mv, "desc": desc, "start": st, "end": en, "transition": tr})
    except Exception:
        pass

    opt_bits: list[str] = []
    if lens_code and CAMERA_LENSES.get(lens_code):
        opt_bits.append(CAMERA_LENSES[lens_code])
    if pace_code and CAMERA_PACES.get(pace_code):
        opt_bits.append(CAMERA_PACES[pace_code])
    opt_prefix = (". ".join(x.capitalize() for x in opt_bits) + ". ") if opt_bits else ""

    cam_block = ""
    if len(valid_cues) == 1:
        c0 = valid_cues[0]
        cam_block = (
            f"Cinematography ({c0['start']:g}s-{c0['end']:g}s): {opt_prefix}Execute a {c0['desc']}, "
            "maintaining natural camera inertia, consistent lighting, and smooth motion."
        )
    elif len(valid_cues) >= 2:
        valid_cues.sort(key=lambda x: x["start"])
        parts: list[str] = []
        for idx, c in enumerate(valid_cues):
            span = f"({c['start']:g}s-{c['end']:g}s)"
            if idx == 0:
                parts.append(f"Start {span} with a {c['desc']}")
            else:
                tr_phrase = CAMERA_TRANSITIONS.get(c["transition"], CAMERA_TRANSITIONS["smooth"])
                parts.append(f"{tr_phrase} {span} a {c['desc']}")
        cam_block = (
            f"Cinematography & camera choreography: {opt_prefix}"
            + "; ".join(parts)
            + ". Maintain coherent subject identity, natural camera physics, and seamless visual continuity."
        )
    elif camera and CAMERA_PRESETS.get(camera):
        cam_block = f"Cinematography: {opt_prefix}{CAMERA_PRESETS[camera]}, with fluid natural camera movement."
    elif opt_prefix:
        cam_block = f"Cinematography: {opt_prefix.strip()}"

    if cam_block and p:
        return f"{p}\n\n{cam_block}"
    return p or cam_block


def load_job_media_paths(job_id: str) -> tuple[list[Path], Path | None, list[Path], Path | None]:
    images: list[Path] = []
    end_image: Path | None = None
    audios: list[Path] = []
    source_video: Path | None = None
    with db() as c:
        rows = c.execute(
            "SELECT path, kind FROM media WHERE job_id=? ORDER BY id", (job_id,)
        ).fetchall()
    for m in rows:
        p = Path(m["path"])
        if not p.is_file():
            continue
        k = m["kind"]
        if k == "end_image":
            end_image = p
        elif k == "image":
            images.append(p)
        elif k == "video":
            source_video = p
        else:
            audios.append(p)
    return images, end_image, audios, source_video


def load_media_b64(job_id: str) -> list[dict]:
    images, end_img, audios, src_vid = load_job_media_paths(job_id)
    media: list[dict] = []
    if src_vid:
        encoded = base64.b64encode(src_vid.read_bytes()).decode()
        media.append({
            "type": "reference_video",
            "url": f"data:video/mp4;base64,{encoded}",
        })
    for path in images + ([end_img] if end_img else []):
        encoded = base64.b64encode(path.read_bytes()).decode()
        media.append({
            "type": "reference_image",
            "url": f"data:{guess_image_mime(path)};base64,{encoded}",
        })
    for path in audios:
        encoded = base64.b64encode(path.read_bytes()).decode()
        mime = "audio/wav" if path.suffix.lower() == ".wav" else "audio/mpeg"
        media.append({
            "type": "reference_audio",
            "url": f"data:{mime};base64,{encoded}",
        })
    return media


async def _upload_public_media_for_prorouter(
    client: httpx.AsyncClient,
    path: Path,
    mime: str,
    fallback_url: str,
) -> tuple[str, int]:
    """Upload reference file to a fast global CDN (catbox -> pomf -> fal -> Railway) so ProRouter imports it in ~1-3s without timeouts."""
    raw = path.read_bytes()
    fname = path.name
    # Always compress reference images >180 KB via ffmpeg (installed in Dockerfile) so 7+ photos stay <1 MB total
    # and ProRouter finishes importing ALL files well inside its hard 12-second files.timeout limit!
    if mime.startswith("image/") and len(raw) > 180_000:
        async with get_ffmpeg_semaphore():
            opt = await asyncio.to_thread(_compress_image_ffmpeg_sync, path, 1280)
        if opt and len(opt[0]) < len(raw):
            raw, mime, fname = opt
    elif mime.startswith("video/") and (len(raw) > 4_000_000 or path.suffix.lower() != ".mp4"):
        async with get_ffmpeg_semaphore():
            opt_v = await asyncio.to_thread(_compress_video_temp_sync, path, MAX_DURATION)
        if opt_v and len(opt_v[0]) < len(raw):
            raw, mime, fname = opt_v

    sent_kb = max(1, len(raw) // 1024)
    ua = {"User-Agent": "curl/8.5.0"}
    upload_errs: list[str] = []
    # 1. catbox.moe (live-verified: 8 distinct files imported by ProRouter in 3.6s)
    try:
        r = await client.post(
            "https://catbox.moe/user/api.php",
            data={"reqtype": "fileupload"},
            files={"fileToUpload": (fname, raw, mime)},
            headers=ua,
            timeout=90,
        )
        u = (r.text or "").strip()
        if r.status_code == 200 and u.startswith("https://"):
            return u, sent_kb
        upload_errs.append(f"catbox:{r.status_code}:{u[:60]}")
    except Exception as exc:
        upload_errs.append(f"catbox:{type(exc).__name__}")

    # 2. pomf.lain.la fallback (live-verified on ProRouter)
    try:
        r = await client.post(
            "https://pomf.lain.la/upload.php",
            files={"files[]": (fname, raw, mime)},
            headers=ua,
            timeout=90,
        )
        if r.status_code == 200:
            files_list = (r.json() or {}).get("files") or []
            u = str((files_list[0] or {}).get("url") or "").strip()
            if u.startswith("https://"):
                return u, sent_kb
        upload_errs.append(f"pomf:{r.status_code}")
    except Exception as exc:
        upload_errs.append(f"pomf:{type(exc).__name__}")

    # 3. fal.media fallback if FAL_KEY is configured
    if get_fal_key():
        try:
            return await fal_upload_file(client, path, mime), sent_kb
        except Exception as exc:
            upload_errs.append(f"fal:{type(exc).__name__}")

    # 4. Last fallback: signed Railway HTTPS endpoint
    if fallback_url.startswith("https://"):
        print(f"CDN upload failed ({'; '.join(upload_errs)}), falling back to Railway URL for {fname}", flush=True)
        return fallback_url, sent_kb
    raise RuntimeError(f"CDN upload failed ({fname}): {'; '.join(upload_errs)}")


async def _build_prorouter_media(client: httpx.AsyncClient, job_id: str) -> tuple[list[dict], str]:
    images, end_img, audios, src_vid = load_job_media_paths(job_id)
    pub_base = get_effective_public_url()
    is_public_https = pub_base.startswith("https://")

    def _signed_public_url(path: Path) -> str:
        if not is_public_https:
            return ""
        tok = sign_media("ref", f"{job_id}/{path.name}", 0, ttl=7200)
        return f"{pub_base}/api/public-ref/{job_id}/{path.name}?token={tok}"

    items: list[tuple[str, Path, str]] = []
    if src_vid:
        items.append(("reference_video", src_vid, "video/mp4"))
    for path in images + ([end_img] if end_img else []):
        items.append(("reference_image", path, guess_image_mime(path)))
    for path in audios:
        mime = "audio/wav" if path.suffix.lower() == ".wav" else "audio/mpeg"
        items.append(("reference_audio", path, mime))

    if not items:
        return [], "0 files"
    print(f"[HW {job_id[:8]}] uploading {len(items)} media files sequentially...", flush=True)
    media: list[dict] = []
    total_kb = 0
    hosts_used: set[str] = set()
    for mtype, path, mime in items:
        url, sent_kb = await _upload_public_media_for_prorouter(client, path, mime, _signed_public_url(path))
        total_kb += sent_kb
        host = url.split("/")[2] if url.startswith("http") and len(url.split("/")) > 2 else "inline"
        hosts_used.add(host)
        print(f"[HW {job_id[:8]}] {mtype} ({sent_kb}KB) -> {url[:70]}", flush=True)
        media.append({"type": mtype, "url": url})
    summary = f"{len(media)} files, {total_kb}KB via {','.join(sorted(hosts_used))}"
    return media, summary


async def _run_happywan_prorouter(job: dict, pr_key: str) -> bytes:
    job_id = job["id"]
    task_id = job.get("provider_task_id")
    gen_mode = (job.get("gen_mode") or "r2v").lower()
    final_prompt = compose_prompt_with_camera(job["prompt"], job.get("camera", ""), job.get("camera_cues", "[]"))
    headers = {"Authorization": f"Bearer {pr_key}"}

    async with httpx.AsyncClient(timeout=300) as client:
        if not task_id:
            media, media_summary = await _build_prorouter_media(client, job_id)
            if gen_mode == "v2v_edit":
                ref_type = "edit"
                ratio_val = "adaptive"
                dur_val = -1
            elif gen_mode == "extend":
                ref_type = "extend"
                ratio_val = "adaptive"
                dur_val = int(job["duration"])
            elif gen_mode == "t2v" or not media:
                ref_type = "auto"
                ratio_val = job.get("ratio") or "adaptive"
                dur_val = int(job["duration"])
            else:
                ref_type = "reference"
                ratio_val = job.get("ratio") or "adaptive"
                dur_val = int(job["duration"])

            payload: dict = {
                "model": PROROUTER_HAPPYWAN_MODEL or "happywan-prime",
                "prompt": final_prompt,
                "seconds": str(dur_val if dur_val > 0 else 5),
                "duration": dur_val,
                "resolution": job["resolution"],
                "ratio": ratio_val,
                "audio": bool(job["audio"]),
                "reference_task_type": ref_type,
            }
            if media:
                payload["input"] = {"media": media}

            r = await client.post(
                f"{PROROUTER_BASE_URL}/v1/videos",
                headers={**headers, "Content-Type": "application/json"},
                json=payload,
            )
            if r.status_code >= 400:
                print(f"[HW {job_id[:8]}] POST /v1/videos {r.status_code} ({media_summary}): {r.text[:500]}", flush=True)
                raise RuntimeError(f"ProRouter {r.status_code} [{media_summary}]: {r.text[:400]}")
            resp_json = r.json()
            task_id = (
                resp_json.get("id")
                or resp_json.get("task_id")
                or (resp_json.get("output") or {}).get("task_id")
                or (resp_json.get("data") or {}).get("task_id")
            )
            if not task_id:
                raise RuntimeError(f"ProRouter не вернул task_id: {str(resp_json)[:300]}")
            with db() as c:
                c.execute(
                    "UPDATE jobs SET provider_task_id=?, updated_at=? WHERE id=?",
                    (str(task_id), int(time.time()), job_id),
                )

        result: dict = {}
        final_status = ""
        poll_errors = 0
        for _ in range(POLL_ATTEMPTS):
            await asyncio.sleep(POLL_SECONDS)
            try:
                pr = await client.get(
                    f"{PROROUTER_BASE_URL}/v1/videos/{task_id}",
                    headers=headers,
                    timeout=60,
                )
            except (httpx.TimeoutException, httpx.TransportError) as exc:
                poll_errors += 1
                if poll_errors >= 15:
                    raise RuntimeError(f"ProRouter poll timeout after {poll_errors} retries: {exc}")
                continue
            if pr.status_code in (429, 500, 502, 503, 504):
                poll_errors += 1
                if poll_errors >= 15:
                    raise RuntimeError(f"ProRouter poll {pr.status_code}: {pr.text[:300]}")
                continue
            if pr.status_code >= 400:
                raise RuntimeError(f"ProRouter poll {pr.status_code}: {pr.text[:300]}")
            poll_errors = 0
            try:
                result = pr.json() or {}
            except Exception:
                continue
            raw_st = (
                result.get("status")
                or (result.get("output") or {}).get("task_status")
                or (result.get("data") or {}).get("status")
                or ""
            )
            final_status = str(raw_st).lower()
            if final_status in ("completed", "succeeded", "success", "failed", "failure", "canceled", "cancelled", "error"):
                break

        if final_status not in ("completed", "succeeded", "success"):
            err_detail = result.get("error") or (result.get("output") or {}).get("message") or result.get("message") or result
            raise RuntimeError(f"ProRouter {final_status or 'timeout'}: {str(err_detail)[:400]}")

        video_url = (
            result.get("url")
            or result.get("video_url")
            or (result.get("output") or {}).get("video_url")
            or (result.get("data") or {}).get("url")
        )
        for dl_attempt in range(3):
            try:
                if video_url:
                    vr = await client.get(video_url, timeout=600)
                    vr.raise_for_status()
                    return vr.content
                cr = await client.get(f"{PROROUTER_BASE_URL}/v1/videos/{task_id}/content", headers=headers, timeout=600)
                if cr.status_code >= 400:
                    raise RuntimeError(f"ProRouter download {cr.status_code}: {cr.text[:300]}")
                return cr.content
            except (httpx.TimeoutException, httpx.TransportError):
                if dl_attempt == 2:
                    raise
                await asyncio.sleep(3)
        raise RuntimeError("ProRouter download failed after retries")


async def run_happywan_job(job: dict) -> bytes:
    pr_key = get_prorouter_key()
    if pr_key:
        return await _run_happywan_prorouter(job, pr_key)
    if not DASHSCOPE_API_KEY or not WORKSPACE_ID:
        raise RuntimeError("HappyWan не настроен: добавь PROROUTER_API_KEY в Настройки студии или Railway Variables")

    job_id = job["id"]
    task_id = job.get("provider_task_id")
    gen_mode = (job.get("gen_mode") or "r2v").lower()
    final_prompt = compose_prompt_with_camera(job["prompt"], job.get("camera", ""), job.get("camera_cues", "[]"))

    async with httpx.AsyncClient(timeout=300) as client:
        if not task_id:
            media = load_media_b64(job_id)
            input_obj: dict = {}
            if final_prompt:
                input_obj["prompt"] = final_prompt
            if media:
                input_obj["media"] = media

            if gen_mode == "v2v_edit":
                ref_type = "edit"
                ratio_val = "adaptive"
                dur_val = -1
            elif gen_mode == "extend":
                ref_type = "extend"
                ratio_val = "adaptive"
                dur_val = job["duration"]
            elif gen_mode == "t2v" or not media:
                ref_type = "auto"
                ratio_val = job.get("ratio") or "adaptive"
                dur_val = job["duration"]
            else:
                ref_type = "reference"
                ratio_val = job.get("ratio") or "adaptive"
                dur_val = job["duration"]

            payload = {
                "model": MODEL,
                "input": input_obj,
                "parameters": {
                    "reference_task_type": ref_type,
                    "resolution": job["resolution"],
                    "ratio": ratio_val,
                    "duration": dur_val,
                    "audio": bool(job["audio"]),
                },
            }
            headers = {
                "Authorization": f"Bearer {DASHSCOPE_API_KEY}",
                "X-DashScope-Async": "enable",
                "Content-Type": "application/json",
            }
            r = await client.post(CREATE_URL, headers=headers, json=payload)
            if r.status_code >= 400:
                raise RuntimeError(f"Alibaba {r.status_code}: {r.text[:500]}")

            task_id = r.json()["output"]["task_id"]
            with db() as c:
                c.execute(
                    "UPDATE jobs SET provider_task_id=?, updated_at=? WHERE id=?",
                    (task_id, int(time.time()), job_id),
                )

        result = None
        for _ in range(POLL_ATTEMPTS):
            await asyncio.sleep(POLL_SECONDS)
            pr = await client.get(
                f"{API_ROOT}/tasks/{task_id}",
                headers={"Authorization": f"Bearer {DASHSCOPE_API_KEY}"},
            )
            if pr.status_code >= 400:
                raise RuntimeError(f"Alibaba poll {pr.status_code}: {pr.text[:300]}")
            result = pr.json()
            status = (result.get("output") or {}).get("task_status")
            if status in ("SUCCEEDED", "FAILED", "CANCELED", "UNKNOWN"):
                break

        output = (result or {}).get("output") or {}
        if output.get("task_status") != "SUCCEEDED":
            raise RuntimeError(f"{output.get('task_status')}: {output.get('message') or result}")

        video_url = output.get("video_url")
        if not video_url:
            raise RuntimeError("Alibaba не вернул ссылку на видео")

        vr = await client.get(video_url, timeout=600)
        vr.raise_for_status()
        return vr.content


async def _poll_and_download_prorouter_video(
    client: httpx.AsyncClient,
    job_id: str,
    task_id: str,
    headers: dict,
) -> bytes:
    result: dict = {}
    final_status = ""
    poll_errors = 0
    for _ in range(POLL_ATTEMPTS):
        await asyncio.sleep(POLL_SECONDS)
        try:
            pr = await client.get(
                f"{PROROUTER_BASE_URL}/v1/videos/{task_id}",
                headers=headers,
                timeout=60,
            )
        except (httpx.TimeoutException, httpx.TransportError) as exc:
            poll_errors += 1
            if poll_errors >= 15:
                raise RuntimeError(f"ProRouter poll timeout after {poll_errors} retries: {exc}")
            continue
        if pr.status_code in (429, 500, 502, 503, 504):
            poll_errors += 1
            if poll_errors >= 15:
                raise RuntimeError(f"ProRouter poll {pr.status_code}: {pr.text[:300]}")
            continue
        if pr.status_code >= 400:
            raise RuntimeError(f"ProRouter poll {pr.status_code}: {pr.text[:300]}")
        poll_errors = 0
        try:
            result = pr.json() or {}
        except Exception:
            continue
        raw_st = (
            result.get("status")
            or (result.get("output") or {}).get("task_status")
            or (result.get("data") or {}).get("status")
            or ""
        )
        final_status = str(raw_st).lower()
        if final_status in ("completed", "succeeded", "success", "failed", "failure", "canceled", "cancelled", "error"):
            break

    if final_status not in ("completed", "succeeded", "success"):
        err_detail = result.get("error") or (result.get("output") or {}).get("message") or result.get("message") or result
        raise RuntimeError(f"ProRouter {final_status or 'timeout'}: {str(err_detail)[:400]}")

    content_obj = result.get("content") if isinstance(result.get("content"), dict) else {}
    video_url = (
        result.get("url")
        or result.get("video_url")
        or content_obj.get("video_url")
        or (result.get("output") or {}).get("video_url")
        or (result.get("data") or {}).get("url")
    )
    for dl_attempt in range(3):
        try:
            if video_url:
                vr = await client.get(video_url, timeout=600)
                vr.raise_for_status()
                return vr.content
            cr = await client.get(f"{PROROUTER_BASE_URL}/v1/videos/{task_id}/content", headers=headers, timeout=600)
            if cr.status_code >= 400:
                raise RuntimeError(f"ProRouter download {cr.status_code}: {cr.text[:300]}")
            return cr.content
        except (httpx.TimeoutException, httpx.TransportError):
            if dl_attempt == 2:
                raise
            await asyncio.sleep(3)
    raise RuntimeError("ProRouter download failed after retries")


async def _run_kling_prorouter(job: dict, pr_key: str) -> bytes:
    job_id = job["id"]
    task_id = job.get("provider_task_id")
    model_id, mcfg = resolve_engine_model_cfg("kling", job.get("model_id"))
    gen_mode = (job.get("gen_mode") or "i2v").lower()
    final_prompt = compose_prompt_with_camera(job["prompt"], job.get("camera", ""), job.get("camera_cues", "[]"))
    headers = {"Authorization": f"Bearer {pr_key}"}

    dur_val = max(mcfg["min_duration"], min(mcfg["max_duration"], int(job["duration"])))
    raw_res = (job.get("resolution") or "720P").upper()
    allowed_res = mcfg.get("resolutions") or ["720P", "1080P"]
    if raw_res not in allowed_res:
        raw_res = "1080P" if ("1080P" in allowed_res and raw_res == "720P") else allowed_res[-1]
    res_lower = raw_res.lower()

    raw_ratio = job.get("ratio") or "16:9"
    kling_ratio = raw_ratio if raw_ratio in ("16:9", "9:16", "1:1", "4:3", "3:4") else "16:9"

    async with httpx.AsyncClient(timeout=300) as client:
        if not task_id:
            images, end_img, _, src_vid = load_job_media_paths(job_id)
            pub_base = get_effective_public_url()
            is_pub = pub_base.startswith("https://")

            def _fb_url(p: Path) -> str:
                if not is_pub:
                    return ""
                tok = sign_media("ref", f"{job_id}/{p.name}", 0, ttl=7200)
                return f"{pub_base}/api/public-ref/{job_id}/{p.name}?token={tok}"

            img_urls: list[str] = []
            for p in images[:4]:
                u, _ = await _upload_public_media_for_prorouter(client, p, guess_image_mime(p), _fb_url(p))
                img_urls.append(u)
            end_url = ""
            if end_img:
                end_url, _ = await _upload_public_media_for_prorouter(client, end_img, guess_image_mime(end_img), _fb_url(end_img))
            vid_url = ""
            if src_vid:
                vid_url, _ = await _upload_public_media_for_prorouter(client, src_vid, "video/mp4", _fb_url(src_vid))

            if model_id == "kling-4.5-preview":
                # Live-verified: Kling 4.5 Preview uses dedicated /v1/kling/kling-4.5-preview/* endpoints + 480p/1080p
                settings: dict = {
                    "duration": dur_val,
                    "aspect_ratio": kling_ratio,
                    "resolution": "480p" if res_lower == "480p" else "1080p",
                }
                if gen_mode != "t2v" and (img_urls or end_url):
                    contents: list[dict] = []
                    if gen_mode == "i2v":
                        if img_urls:
                            contents.append({"url": img_urls[0], "role": "first_frame"} if end_url else {"url": img_urls[0]})
                        if end_url:
                            contents.append({"url": end_url, "role": "last_frame"})
                    else:
                        for u in img_urls:
                            contents.append({"url": u})
                    ep = f"{PROROUTER_BASE_URL}/v1/kling/kling-4.5-preview/image-to-video"
                    payload: dict = {
                        "model": "kling-4.5-preview",
                        "prompt": final_prompt or "Smooth cinematic motion with realistic lighting",
                        "contents": contents,
                        "settings": settings,
                    }
                else:
                    ep = f"{PROROUTER_BASE_URL}/v1/kling/kling-4.5-preview/text-to-video"
                    payload = {
                        "model": "kling-4.5-preview",
                        "prompt": final_prompt or "Cinematic film shot with realistic physics and lighting",
                        "settings": settings,
                    }
                r = await client.post(ep, headers={**headers, "Content-Type": "application/json"}, json=payload)
                if r.status_code >= 400:
                    print(f"[KLING45 {job_id[:8]}] POST {ep} {r.status_code}: {r.text[:400]}", flush=True)
                    raise RuntimeError(f"ProRouter Kling 4.5 ({r.status_code}): {r.text[:400]}")
                rj = r.json() or {}
                d = rj.get("data")
                if isinstance(d, list) and d and isinstance(d[0], dict):
                    task_id = d[0].get("task_id") or d[0].get("id")
                elif isinstance(d, dict):
                    task_id = d.get("task_id") or d.get("id")
                else:
                    task_id = rj.get("id") or rj.get("task_id")

            elif model_id == "kling-v3-motion-control":
                # Live-verified: requires image_url, video_url, character_orientation (image|video), mode (std|pro)
                if not img_urls or not vid_url:
                    raise RuntimeError("Для Kling 3 Motion Control нужно загрузить 1 фото персонажа И 1 референс-видео с движением")
                payload = {
                    "model": "kling-v3-motion-control",
                    "prompt": final_prompt or "Transfer natural body and camera motion smoothly",
                    "image_url": img_urls[0],
                    "video_url": vid_url,
                    "character_orientation": "video",
                    "mode": "pro" if raw_res == "1080P" else "std",
                }
                r = await client.post(
                    f"{PROROUTER_BASE_URL}/v1/videos",
                    headers={**headers, "Content-Type": "application/json"},
                    json=payload,
                )
                if r.status_code >= 400:
                    print(f"[KLING-MC {job_id[:8]}] POST {r.status_code}: {r.text[:400]}", flush=True)
                    raise RuntimeError(f"ProRouter Kling Motion ({r.status_code}): {r.text[:400]}")
                rj = r.json() or {}
                task_id = rj.get("id") or rj.get("task_id")

            else:
                # kling-v4, kling-v4-flash, kling-v3-omni (all live-verified on POST /v1/videos)
                payload = {
                    "model": model_id,
                    "prompt": final_prompt or "Cinematic film shot with realistic physics and lighting",
                    "seconds": str(dur_val),
                    "duration": dur_val,
                    "resolution": res_lower,
                    "aspect_ratio": kling_ratio,
                    "generate_audio": bool(job["audio"]),
                }
                if model_id == "kling-v3-omni":
                    payload["mode"] = "pro" if raw_res == "1080P" else "std"
                if gen_mode != "t2v":
                    if gen_mode == "i2v":
                        if img_urls:
                            payload["first_frame_image"] = img_urls[0]
                        if end_url:
                            payload["last_frame_image"] = end_url
                    else:
                        if img_urls:
                            payload["image_with_roles"] = [{"url": u, "role": "reference_image"} for u in img_urls]
                        if vid_url:
                            payload["video_url"] = vid_url
                r = await client.post(
                    f"{PROROUTER_BASE_URL}/v1/videos",
                    headers={**headers, "Content-Type": "application/json"},
                    json=payload,
                )
                if r.status_code >= 400:
                    print(f"[KLING {job_id[:8]}] POST {model_id} {r.status_code}: {r.text[:400]}", flush=True)
                    raise RuntimeError(f"ProRouter {mcfg['label']} ({r.status_code}): {r.text[:400]}")
                rj = r.json() or {}
                task_id = rj.get("id") or rj.get("task_id") or (rj.get("data") or {}).get("task_id")

            if not task_id:
                raise RuntimeError(f"ProRouter {mcfg['label']} не вернул task_id")
            with db() as c:
                c.execute(
                    "UPDATE jobs SET provider_task_id=?, updated_at=? WHERE id=?",
                    (str(task_id), int(time.time()), job_id),
                )

        return await _poll_and_download_prorouter_video(client, job_id, str(task_id), headers)


async def _run_seedance_prorouter(job: dict, pr_key: str) -> bytes:
    job_id = job["id"]
    task_id = job.get("provider_task_id")
    model_id, mcfg = resolve_engine_model_cfg("seedance", job.get("model_id"))
    gen_mode = (job.get("gen_mode") or "i2v").lower()
    final_prompt = compose_prompt_with_camera(job["prompt"], job.get("camera", ""), job.get("camera_cues", "[]"))
    headers = {"Authorization": f"Bearer {pr_key}"}

    dur_val = max(mcfg["min_duration"], min(mcfg["max_duration"], int(job["duration"])))
    if gen_mode == "v2v_edit" and model_id == "seedance-2.5":
        dur_val = -1

    raw_res = (job.get("resolution") or "720P").upper()
    allowed_res = mcfg.get("resolutions") or ["720P"]
    if raw_res not in allowed_res:
        raw_res = "720P" if "720P" in allowed_res else allowed_res[0]
    res_lower = raw_res.lower()

    raw_ratio = job.get("ratio") or "adaptive"
    sd_ratio = raw_ratio if raw_ratio in ("adaptive", "16:9", "9:16", "1:1", "4:3", "3:4", "21:9") else "adaptive"
    if gen_mode in ("v2v_edit", "extend"):
        sd_ratio = "adaptive"

    async with httpx.AsyncClient(timeout=300) as client:
        if not task_id:
            images, end_img, audios, src_vid = load_job_media_paths(job_id)
            pub_base = get_effective_public_url()
            is_pub = pub_base.startswith("https://")

            def _fb_url(p: Path) -> str:
                if not is_pub:
                    return ""
                tok = sign_media("ref", f"{job_id}/{p.name}", 0, ttl=7200)
                return f"{pub_base}/api/public-ref/{job_id}/{p.name}?token={tok}"

            content_items: list[dict] = [
                {"type": "text", "text": final_prompt or "Cinematic fluid motion with natural physics and lighting"}
            ]
            if gen_mode != "t2v":
                if gen_mode == "i2v":
                    if images:
                        u0, _ = await _upload_public_media_for_prorouter(client, images[0], guess_image_mime(images[0]), _fb_url(images[0]))
                        content_items.append({"type": "image_url", "image_url": {"url": u0}, "role": "first_frame"})
                    if end_img:
                        ue, _ = await _upload_public_media_for_prorouter(client, end_img, guess_image_mime(end_img), _fb_url(end_img))
                        content_items.append({"type": "image_url", "image_url": {"url": ue}, "role": "last_frame"})
                    if model_id == "seedance-2.5" and (images or end_img):
                        sd_ratio = "adaptive"
                else:
                    if src_vid:
                        uv, _ = await _upload_public_media_for_prorouter(client, src_vid, "video/mp4", _fb_url(src_vid))
                        content_items.append({"type": "video_url", "video_url": {"url": uv}, "role": "reference_video"})
                    for p in images[:9]:
                        ui, _ = await _upload_public_media_for_prorouter(client, p, guess_image_mime(p), _fb_url(p))
                        content_items.append({"type": "image_url", "image_url": {"url": ui}, "role": "reference_image"})
                    for a in audios[:3]:
                        amime = "audio/wav" if a.suffix.lower() == ".wav" else "audio/mpeg"
                        ua, _ = await _upload_public_media_for_prorouter(client, a, amime, _fb_url(a))
                        content_items.append({"type": "audio_url", "audio_url": {"url": ua}, "role": "reference_audio"})

            payload: dict = {
                "model": model_id,
                "content": content_items,
                "duration": dur_val,
                "seconds": str(dur_val if dur_val > 0 else 5),
                "resolution": res_lower,
                "ratio": sd_ratio,
                "generate_audio": bool(job["audio"]),
            }
            if model_id == "seedance-2.5":
                if gen_mode == "v2v_edit":
                    payload["omni_reference_task_type"] = "edit"
                elif gen_mode == "extend":
                    payload["omni_reference_task_type"] = "extend"
                elif len(content_items) > 1 and gen_mode == "r2v":
                    payload["omni_reference_task_type"] = "reference"

            r = await client.post(
                f"{PROROUTER_BASE_URL}/v1/videos",
                headers={**headers, "Content-Type": "application/json"},
                json=payload,
            )
            if r.status_code >= 400:
                print(f"[SEEDANCE {job_id[:8]}] POST {model_id} {r.status_code}: {r.text[:400]}", flush=True)
                raise RuntimeError(f"ProRouter {mcfg['label']} ({r.status_code}): {r.text[:400]}")
            rj = r.json() or {}
            task_id = rj.get("id") or rj.get("task_id") or (rj.get("data") or {}).get("task_id")
            if not task_id:
                raise RuntimeError(f"ProRouter {mcfg['label']} не вернул task_id: {str(rj)[:250]}")
            with db() as c:
                c.execute(
                    "UPDATE jobs SET provider_task_id=?, updated_at=? WHERE id=?",
                    (str(task_id), int(time.time()), job_id),
                )

        return await _poll_and_download_prorouter_video(client, job_id, str(task_id), headers)


async def run_kling_job(job: dict) -> bytes:
    pr_key = get_prorouter_key()
    if pr_key:
        return await _run_kling_prorouter(job, pr_key)
    if not get_fal_key():
        raise RuntimeError("Для Kling нужен PROROUTER_API_KEY или FAL_KEY в настройках студии")

    images, end_img, _, src_vid = load_job_media_paths(job["id"])
    gen_mode = (job.get("gen_mode") or "i2v").lower()
    final_prompt = compose_prompt_with_camera(job["prompt"], job.get("camera", ""), job.get("camera_cues", "[]"))
    dur = str(max(3, min(15, int(job["duration"]))))
    raw_ratio = job.get("ratio") or "16:9"
    kling_ratio = raw_ratio if raw_ratio in ("16:9", "9:16", "1:1") else ("9:16" if raw_ratio == "3:4" else "16:9")

    async with httpx.AsyncClient(timeout=600) as client:
        if gen_mode in ("v2v_edit", "r2v") and src_vid:
            vid_url = await fal_upload_file(client, src_vid, "video/mp4")
            payload: dict = {
                "prompt": final_prompt or "Enhance visual lighting and style while preserving motion",
                "video_url": vid_url,
                "keep_audio": bool(job["audio"]),
            }
            if images:
                payload["image_urls"] = [
                    await fal_upload_file(client, p, guess_image_mime(p)) for p in images[:4]
                ]
            endpoints = [KLING_R2V_MODEL, KLING_V2V_MODEL] if gen_mode == "r2v" else [KLING_V2V_MODEL, KLING_R2V_MODEL]
        elif gen_mode != "t2v" and images:
            payload = {
                "prompt": final_prompt or "Smooth cinematic motion with natural lighting",
                "start_image_url": await fal_upload_file(client, images[0], guess_image_mime(images[0])),
                "duration": dur,
                "generate_audio": bool(job["audio"]),
            }
            if end_img:
                payload["end_image_url"] = await fal_upload_file(client, end_img, guess_image_mime(end_img))
            endpoints = [KLING_I2V_MODEL, KLING_FALLBACK_I2V]
        else:
            payload = {
                "prompt": final_prompt or "Cinematic film shot with natural physics and lighting",
                "aspect_ratio": kling_ratio,
                "duration": dur,
                "generate_audio": bool(job["audio"]),
            }
            endpoints = [KLING_T2V_MODEL, KLING_FALLBACK_T2V]

        res = await fal_submit_and_poll(client, endpoints, payload)
        out_url = (res.get("video") or {}).get("url")
        if not out_url:
            raise RuntimeError(f"Kling не вернул видео: {res}")

        vr = await client.get(out_url, timeout=600)
        vr.raise_for_status()
        return vr.content


async def run_seedance_job(job: dict) -> bytes:
    pr_key = get_prorouter_key()
    if pr_key:
        return await _run_seedance_prorouter(job, pr_key)
    if not get_fal_key():
        raise RuntimeError("Для Seedance нужен PROROUTER_API_KEY или FAL_KEY в настройках студии")

    images, end_img, audios, src_vid = load_job_media_paths(job["id"])
    gen_mode = (job.get("gen_mode") or "i2v").lower()
    final_prompt = compose_prompt_with_camera(job["prompt"], job.get("camera", ""), job.get("camera_cues", "[]"))
    dur = str(max(4, min(12, int(job["duration"]))))
    res_map = {"480P": "480p", "720P": "720p", "1080P": "1080p"}
    raw_ratio = job.get("ratio") or "adaptive"
    sd_ratio = "auto" if raw_ratio == "adaptive" else raw_ratio

    async with httpx.AsyncClient(timeout=600) as client:
        payload: dict = {
            "prompt": final_prompt or "Cinematic fluid motion with natural physics",
            "duration": dur,
            "resolution": res_map.get(job["resolution"], "720p"),
            "aspect_ratio": sd_ratio,
            "generate_audio": bool(job["audio"]),
        }

        if gen_mode == "r2v" and (images or src_vid or audios):
            if images:
                payload["image_urls"] = [await fal_upload_file(client, p, guess_image_mime(p)) for p in images[:6]]
            if src_vid:
                payload["video_urls"] = [await fal_upload_file(client, src_vid, "video/mp4")]
            if audios:
                payload["audio_urls"] = [await fal_upload_file(client, a, "audio/mpeg") for a in audios[:2]]
            if sd_ratio == "auto" and not images and not src_vid:
                payload["aspect_ratio"] = "16:9"
            endpoints = [SEEDANCE_R2V_MODEL, SEEDANCE_FALLBACK_R2V, SEEDANCE_I2V_MODEL]
        elif gen_mode != "t2v" and images:
            payload["image_url"] = await fal_upload_file(client, images[0], guess_image_mime(images[0]))
            if end_img:
                payload["end_image_url"] = await fal_upload_file(client, end_img, guess_image_mime(end_img))
            endpoints = [SEEDANCE_I2V_MODEL, SEEDANCE_FALLBACK_I2V]
        else:
            if sd_ratio == "auto":
                payload["aspect_ratio"] = "16:9"
            endpoints = [SEEDANCE_T2V_MODEL, SEEDANCE_FALLBACK_T2V]

        res = await fal_submit_and_poll(client, endpoints, payload)
        out_url = (res.get("video") or {}).get("url")
        if not out_url:
            raise RuntimeError(f"Seedance не вернул видео: {res}")

        vr = await client.get(out_url, timeout=600)
        vr.raise_for_status()
        return vr.content


async def process_job(job_id: str) -> None:
    with db() as c:
        row = c.execute("SELECT * FROM jobs WHERE id=?", (job_id,)).fetchone()
    if not row or row["status"] in ("done", "failed"):
        return
    job = dict(row)
    engine = (job.get("engine") or "happywan").lower()

    if job["status"] == "queued":
        with db() as c:
            c.execute("UPDATE jobs SET status='running', updated_at=? WHERE id=?", (int(time.time()), job_id))

    try:
        if engine == "kling":
            video_bytes = await run_kling_job(job)
            _, mcfg = resolve_engine_model_cfg("kling", job.get("model_id"))
            label = mcfg.get("label") or "Kling"
        elif engine == "seedance":
            video_bytes = await run_seedance_job(job)
            _, mcfg = resolve_engine_model_cfg("seedance", job.get("model_id"))
            label = mcfg.get("label") or "Seedance"
        else:
            video_bytes = await run_happywan_job(job)
            label = "HappyWan Prime"

        video_file = VIDEO_DIR / f"{job_id}.mp4"
        video_file.write_bytes(video_bytes)

        await notify_video(job["user_id"], video_file, f"{label} — видео готово")

        with db() as c:
            c.execute(
                "UPDATE jobs SET status='done', video_file=?, error=NULL, updated_at=? WHERE id=?",
                (video_file.name, int(time.time()), job_id),
            )
    except Exception as exc:
        print(f"[JOB {job_id[:8]}] FAILED ({engine}): {exc}", flush=True)
        fail_job(job_id, str(exc))


# ---------------------------------------------------------------- апскейл (SeedVR2)

def estimate_upscale_price(target: str, seconds: int, fps: int = UPSCALE_DEFAULT_FPS) -> float:
    width, height = {"1080p": (1920, 1080), "1440p": (2560, 1440), "2160p": (3840, 2160)}[target]
    frames = max(1, int(seconds * fps))
    return round((width * height * frames) / 1_000_000 * UPSCALE_MP_PRICE, 2)


async def process_upscale(upscale_id: str) -> None:
    with db() as c:
        row = c.execute("SELECT * FROM upscales WHERE id=?", (upscale_id,)).fetchone()
        job_row = c.execute("SELECT * FROM jobs WHERE id=?", (row["job_id"],)).fetchone() if row else None
    if not row or not job_row:
        return
    up = dict(row)
    job = dict(job_row)
    if up["status"] in ("done", "failed"):
        return
    if not get_fal_key():
        fail_upscale(upscale_id, "Апскейл не настроен: нет FAL_KEY")
        return

    source = VIDEO_DIR / (job["video_file"] or "")
    if not source.is_file():
        fail_upscale(upscale_id, "Исходное видео не найдено")
        return

    with db() as c:
        c.execute("UPDATE upscales SET status='running', updated_at=? WHERE id=?", (int(time.time()), upscale_id))

    try:
        async with httpx.AsyncClient(timeout=600) as client:
            status_url = up.get("status_url")
            response_url = up.get("response_url")
            if not status_url:
                file_url = await fal_upload_file(client, source, "video/mp4")
                payload = {
                    "video_url": file_url,
                    "upscale_mode": "target",
                    "target_resolution": up["target"],
                    "output_format": "X264 (.mp4)",
                    "output_quality": "high",
                    "output_write_mode": "balanced",
                }
                pr = await client.post(
                    f"{FAL_QUEUE}/{FAL_MODEL}",
                    headers={**fal_auth(), "Content-Type": "application/json"},
                    json=payload,
                )
                if pr.status_code >= 400:
                    raise RuntimeError(f"fal {pr.status_code}: {pr.text[:500]}")
                sent = pr.json()
                status_url = sent.get("status_url")
                response_url = sent.get("response_url")
                if not status_url:
                    raise RuntimeError(f"fal: неожиданный ответ {sent}")
                with db() as c:
                    c.execute(
                        "UPDATE upscales SET request_id=?, status_url=?, response_url=?, updated_at=? WHERE id=?",
                        (sent.get("request_id"), status_url, response_url, int(time.time()), upscale_id),
                    )

            completed = False
            for _ in range(UPSCALE_POLL_ATTEMPTS):
                await asyncio.sleep(UPSCALE_POLL_SECONDS)
                st = await client.get(status_url, headers=fal_auth())
                if st.status_code >= 400:
                    raise RuntimeError(f"fal poll {st.status_code}: {st.text[:300]}")
                st_val = st.json().get("status")
                if st_val == "COMPLETED":
                    completed = True
                    break
                if st_val in ("FAILED", "CANCELLED"):
                    raise RuntimeError(f"fal status: {st_val}")
            if not completed:
                raise RuntimeError("fal: апскейл не завершился вовремя")

            rr = await client.get(response_url, headers=fal_auth())
            if rr.status_code >= 400:
                raise RuntimeError(f"fal result {rr.status_code}: {rr.text[:300]}")
            out_url = (rr.json().get("video") or {}).get("url")
            if not out_url:
                raise RuntimeError("fal: нет ссылки на результат")

            vr = await client.get(out_url, timeout=600)
            vr.raise_for_status()
            out_file = VIDEO_DIR / f"{upscale_id}.mp4"
            out_file.write_bytes(vr.content)

        await notify_video(job["user_id"], out_file, f"Апскейл {up['target']} готов")
        with db() as c:
            c.execute(
                "UPDATE upscales SET status='done', video_file=?, error=NULL, updated_at=? WHERE id=?",
                (out_file.name, int(time.time()), upscale_id),
            )
    except Exception as exc:
        fail_upscale(upscale_id, str(exc))


# ---------------------------------------------------------------- Nano Banana (Gemini + fal.ai)

async def generate_nano_gemini(
    client: httpx.AsyncClient,
    prompt: str,
    ref_paths: list[Path],
    tier: str,
    aspect_ratio: str,
    resolution: str,
) -> tuple[bytes, str, str, str]:
    model_id = GEMINI_IMAGE_MODELS.get(tier, GEMINI_IMAGE_MODELS["standard"])
    parts: list[dict] = []
    for p in ref_paths:
        if p.is_file():
            parts.append({
                "inlineData": {
                    "mimeType": guess_image_mime(p),
                    "data": base64.b64encode(p.read_bytes()).decode("ascii"),
                }
            })
    parts.append({"text": prompt})

    gen_cfg: dict = {"responseModalities": ["TEXT", "IMAGE"]}
    img_cfg: dict = {}
    if aspect_ratio and aspect_ratio != "auto":
        img_cfg["aspectRatio"] = aspect_ratio
    if tier == "pro" and resolution in ("1K", "2K", "4K"):
        img_cfg["imageSize"] = resolution
    if img_cfg:
        gen_cfg["imageConfig"] = img_cfg

    payload = {"contents": [{"role": "user", "parts": parts}], "generationConfig": gen_cfg}
    url = f"{GEMINI_API_BASE}/models/{model_id}:generateContent"
    gem_key = get_gemini_key()
    r = await client.post(
        url, headers={"x-goog-api-key": gem_key, "Content-Type": "application/json"},
        json=payload, timeout=180,
    )
    if r.status_code == 400 and "imageConfig" in gen_cfg:
        gen_cfg.pop("imageConfig", None)
        r = await client.post(
            url, headers={"x-goog-api-key": gem_key, "Content-Type": "application/json"},
            json=payload, timeout=180,
        )
    if r.status_code >= 400:
        raise RuntimeError(f"Gemini {r.status_code}: {r.text[:400]}")

    data = r.json()
    candidates = data.get("candidates") or []
    img_bytes: bytes | None = None
    mime_type = "image/png"
    notes: list[str] = []
    for cand in candidates:
        for part in (cand.get("content") or {}).get("parts") or []:
            if part.get("text"):
                notes.append(part["text"].strip())
            inline = part.get("inlineData") or part.get("inline_data")
            if inline and inline.get("data") and img_bytes is None:
                mime_type = inline.get("mimeType") or inline.get("mime_type") or "image/png"
                img_bytes = base64.b64decode(inline["data"])

    if not img_bytes:
        reason = candidates[0].get("finishReason") if candidates else "no candidates"
        raise RuntimeError(f"Gemini не вернул изображение: {reason}")
    return img_bytes, mime_type, model_id, "\n".join(notes)[:500]


async def generate_nano_fal(
    client: httpx.AsyncClient,
    prompt: str,
    ref_paths: list[Path],
    tier: str,
    aspect_ratio: str,
    resolution: str,
) -> tuple[bytes, str, str, str]:
    base_model = FAL_NANO_MODELS.get(tier, FAL_NANO_MODELS["standard"])
    valid_refs = [p for p in ref_paths if p.is_file()]
    endpoint = f"{base_model}/edit" if valid_refs else base_model

    payload: dict = {"prompt": prompt, "num_images": 1, "output_format": "png"}
    if aspect_ratio and aspect_ratio != "auto":
        payload["aspect_ratio"] = aspect_ratio
    if tier == "pro" and resolution in ("1K", "2K", "4K"):
        payload["resolution"] = resolution
    if valid_refs:
        payload["image_urls"] = [await fal_upload_file(client, p, guess_image_mime(p)) for p in valid_refs]

    res = await fal_submit_and_poll(
        client, [endpoint], payload,
        poll_seconds=NANO_FAL_POLL_SECONDS, poll_attempts=NANO_FAL_POLL_ATTEMPTS,
    )
    images = res.get("images") or []
    if not images or not images[0].get("url"):
        raise RuntimeError(f"fal не вернул картинку: {res}")
    ir = await client.get(images[0]["url"], timeout=180)
    ir.raise_for_status()
    return ir.content, images[0].get("content_type") or "image/png", endpoint, (res.get("description") or "")[:500]


async def _resolve_prorouter_seedream_model(client: httpx.AsyncClient, pr_key: str) -> str:
    """Use configured PROROUTER_SEEDREAM_MODEL or auto-pick any enabled seedream model on the key."""
    preferred = PROROUTER_SEEDREAM_MODEL or "doubao-seedream-5-5-261028"
    try:
        r = await client.get(f"{PROROUTER_BASE_URL}/v1/models", headers={"Authorization": f"Bearer {pr_key}"}, timeout=15)
        if r.status_code == 200:
            ids = [m.get("id") for m in (r.json().get("data") or []) if m.get("id")]
            if preferred in ids:
                return preferred
            sd_models = [m for m in ids if "seedream" in m.lower()]
            if sd_models:
                # Prefer newest version (highest lexicographical / 5.5 > 4.5 > 4.0)
                sd_models.sort(reverse=True)
                return sd_models[0]
            if ids:
                raise RuntimeError(
                    "На этом ключе ProRouter не включена модель Seedream "
                    f"(сейчас доступны: {', '.join(ids[:4])}). "
                    "Включи doubao-seedream в настройках ключа на prorouter.ai/ru/dashboard/api-keys"
                )
    except RuntimeError:
        raise
    except Exception:
        pass
    return preferred


def _seedream_size_for_ratio(aspect_ratio: str, resolution: str) -> str:
    """Map aspect ratio + 1K/2K/4K resolution to Seedream size string."""
    res_up = (resolution or "2K").upper()
    if aspect_ratio == "auto" or not aspect_ratio:
        return res_up if res_up in ("2K", "4K") else "2K"
    # Seedream 4.5/5.5 supports exact WxH pixels at 2K/4K scale
    scale = 2 if res_up == "4K" else 1
    dims_2k = {
        "1:1": (2048, 2048),
        "16:9": (2560, 1440),
        "9:16": (1440, 2560),
        "4:3": (2304, 1728),
        "3:4": (1728, 2304),
        "4:5": (1856, 2304),
        "3:2": (2496, 1664),
        "2:3": (1664, 2496),
        "21:9": (3024, 1296),
    }
    w, h = dims_2k.get(aspect_ratio, (2048, 2048))
    if res_up == "1K":
        w, h = max(1024, w // 2), max(1024, h // 2)
    elif scale == 2:
        w, h = min(4096, w * 2), min(4096, h * 2)
    return f"{w}x{h}"


def _encode_seedream_ref(p: Path) -> str:
    """Encode reference image as data URI; gently compress huge files so multi-ref JSON stays fast."""
    raw = p.read_bytes()
    mime = guess_image_mime(p)
    if len(raw) > 1_200_000:
        try:
            import io
            from PIL import Image

            with Image.open(io.BytesIO(raw)) as im:
                im = im.convert("RGB")
                if max(im.size) > 1600:
                    im.thumbnail((1600, 1600), Image.Resampling.LANCZOS)
                buf = io.BytesIO()
                im.save(buf, format="JPEG", quality=90, optimize=True)
                raw = buf.getvalue()
                mime = "image/jpeg"
        except Exception:
            pass
    return f"data:{mime};base64,{base64.b64encode(raw).decode('ascii')}"


async def generate_seedream_prorouter(
    client: httpx.AsyncClient,
    prompt: str,
    ref_paths: list[Path],
    aspect_ratio: str,
    resolution: str,
) -> tuple[bytes, str, str, str]:
    pr_key = get_prorouter_key()
    if not pr_key:
        raise RuntimeError("Для Seedream нужен PROROUTER_API_KEY в Настройках студии")

    model_id = await _resolve_prorouter_seedream_model(client, pr_key)
    valid_refs = [p for p in ref_paths if p.is_file()]
    size_val = _seedream_size_for_ratio(aspect_ratio, resolution)
    payload: dict = {
        "model": model_id,
        "prompt": prompt,
        "size": size_val,
    }
    if valid_refs:
        encoded_refs = [_encode_seedream_ref(p) for p in valid_refs[:6]]
        payload["image"] = encoded_refs[0] if len(encoded_refs) == 1 else encoded_refs

    headers = {"Authorization": f"Bearer {pr_key}", "Content-Type": "application/json"}
    r = await client.post(
        f"{PROROUTER_BASE_URL}/v1/images/generations",
        headers=headers,
        json=payload,
        timeout=180,
    )
    if r.status_code >= 400 and size_val != "2K":
        # Retry with generic 2K if an exotic aspect ratio WxH is rejected
        retry_payload = dict(payload, size="2K")
        r2 = await client.post(
            f"{PROROUTER_BASE_URL}/v1/images/generations",
            headers=headers,
            json=retry_payload,
            timeout=180,
        )
        if r2.status_code < 400:
            r = r2
    if r.status_code >= 400:
        raise RuntimeError(f"ProRouter Seedream {r.status_code}: {r.text[:400]}")

    body = r.json() or {}
    item = (body.get("data") or [{}])[0]
    if item.get("b64_json"):
        raw = base64.b64decode(item["b64_json"])
        mime = "image/jpeg" if raw[:3] == b"\xff\xd8\xff" else "image/png"
        return raw, mime, model_id, ""
    if item.get("url"):
        ir = await client.get(item["url"], timeout=180)
        ir.raise_for_status()
        return ir.content, ir.headers.get("content-type", "image/png").split(";")[0], model_id, ""
    raise RuntimeError(f"ProRouter Seedream не вернул изображение: {str(body)[:300]}")


async def process_image(image_id: str) -> None:
    with db() as c:
        row = c.execute("SELECT * FROM images WHERE id=?", (image_id,)).fetchone()
        ref_rows = c.execute("SELECT path FROM image_refs WHERE image_id=? ORDER BY id", (image_id,)).fetchall()
    if not row or row["status"] in ("done", "failed"):
        return
    item = dict(row)
    ref_paths = [Path(r["path"]) for r in ref_rows]
    pr_key = get_prorouter_key()
    gem_key = get_gemini_key()
    fal_key = get_fal_key()
    if not pr_key and not gem_key and not fal_key:
        fail_image(image_id, "Фотостудия не настроена: добавь PROROUTER_API_KEY (Seedream), GEMINI_API_KEY или FAL_KEY")
        return

    with db() as c:
        c.execute("UPDATE images SET status='running', updated_at=? WHERE id=?", (int(time.time()), image_id))

    try:
        pref = item["provider"] or "auto"
        tier = item["tier"] or "standard"
        ar = item["aspect_ratio"] or "auto"
        res = item["resolution"] or "1K"

        if tier == "seedream" or pref == "prorouter":
            order = ["prorouter"]
        elif pref == "gemini":
            order = ["gemini"]
        elif pref == "fal":
            order = ["fal"]
        else:
            order = (["gemini"] if gem_key else []) + (["fal"] if fal_key else []) + (["prorouter"] if pr_key else [])

        last_err: Exception | None = None
        used_provider = model_used = note = ""
        img_bytes: bytes | None = None
        mime_type = "image/png"

        async with httpx.AsyncClient(timeout=240) as client:
            for prov in order:
                try:
                    if prov == "prorouter":
                        if not pr_key:
                            raise RuntimeError("PROROUTER_API_KEY не задан")
                        img_bytes, mime_type, model_used, note = await generate_seedream_prorouter(
                            client, item["prompt"], ref_paths, ar, res
                        )
                        used_provider = "prorouter"
                        break
                    elif prov == "gemini":
                        if not gem_key:
                            raise RuntimeError("GEMINI_API_KEY не задан")
                        img_bytes, mime_type, model_used, note = await generate_nano_gemini(
                            client, item["prompt"], ref_paths, tier, ar, res
                        )
                        used_provider = "gemini"
                        break
                    else:
                        if not fal_key:
                            raise RuntimeError("FAL_KEY не задан")
                        img_bytes, mime_type, model_used, note = await generate_nano_fal(
                            client, item["prompt"], ref_paths, tier, ar, res
                        )
                        used_provider = "fal"
                        break
                except Exception as exc:
                    last_err = exc
                    continue

        if img_bytes is None:
            raise last_err or RuntimeError("Не удалось сгенерировать изображение")

        ext = mime_to_ext(mime_type)
        out_file = IMAGE_DIR / f"{image_id}{ext}"
        out_file.write_bytes(img_bytes)

        label_tier = "Seedream" if used_provider == "prorouter" else f"Nano Banana ({'Pro' if tier == 'pro' else 'Flash'})"
        await notify_image(
            item["user_id"], out_file,
            f"{label_tier}\n{item['prompt'][:220]}",
        )
        with db() as c:
            c.execute(
                "UPDATE images SET status='done', provider=?, model_used=?, image_file=?, "
                "mime_type=?, note=?, error=NULL, updated_at=? WHERE id=?",
                (used_provider, model_used, out_file.name, mime_type, note, int(time.time()), image_id),
            )
    except Exception as exc:
        fail_image(image_id, str(exc))


# ---------------------------------------------------------------- автоочистка

def cleanup_old_files() -> dict:
    cutoff = int(time.time() - CLEANUP_AGE_DAYS * 86400)
    removed_files = removed_upscales = removed_jobs = removed_images = 0

    with db() as c:
        c.execute("DELETE FROM web_login_tokens WHERE expires_at < ? OR used = 1", (int(time.time()),))

    with db() as c:
        old_up = c.execute(
            "SELECT u.id, u.video_file FROM upscales u LEFT JOIN jobs j ON j.id = u.job_id "
            "WHERE u.status='done' AND u.created_at < ? AND COALESCE(j.favorite, 0) = 0",
            (cutoff,),
        ).fetchall()
    for r in old_up:
        if r["video_file"]:
            p = VIDEO_DIR / r["video_file"]
            if p.is_file():
                p.unlink(missing_ok=True)
                removed_files += 1
        removed_upscales += 1
    if old_up:
        ids = [r["id"] for r in old_up]
        with db() as c:
            c.execute(f"DELETE FROM upscales WHERE id IN ({','.join('?' * len(ids))})", ids)

    with db() as c:
        old_jobs = c.execute("SELECT id, video_file FROM jobs WHERE created_at < ? AND favorite = 0", (cutoff,)).fetchall()
    for r in old_jobs:
        jid = r["id"]
        if r["video_file"]:
            p = VIDEO_DIR / r["video_file"]
            if p.is_file():
                p.unlink(missing_ok=True)
                removed_files += 1
        udir = UPLOAD_DIR / jid
        if udir.is_dir():
            for f in udir.iterdir():
                if f.is_file():
                    f.unlink(missing_ok=True)
                    removed_files += 1
            with suppress(OSError):
                udir.rmdir()
    if old_jobs:
        ids = [r["id"] for r in old_jobs]
        ph = ",".join("?" * len(ids))
        with db() as c:
            c.execute(f"DELETE FROM media WHERE job_id IN ({ph})", ids)
            c.execute(f"DELETE FROM jobs WHERE id IN ({ph})", ids)
        removed_jobs = len(ids)

    with db() as c:
        old_imgs = c.execute("SELECT id, image_file FROM images WHERE created_at < ? AND favorite = 0", (cutoff,)).fetchall()
    for r in old_imgs:
        iid = r["id"]
        if r["image_file"]:
            p = IMAGE_DIR / r["image_file"]
            if p.is_file():
                p.unlink(missing_ok=True)
                removed_files += 1
        rdir = UPLOAD_DIR / f"img_{iid}"
        if rdir.is_dir():
            for f in rdir.iterdir():
                if f.is_file():
                    f.unlink(missing_ok=True)
                    removed_files += 1
            with suppress(OSError):
                rdir.rmdir()
    if old_imgs:
        ids = [r["id"] for r in old_imgs]
        ph = ",".join("?" * len(ids))
        with db() as c:
            c.execute(f"DELETE FROM image_refs WHERE image_id IN ({ph})", ids)
            c.execute(f"DELETE FROM images WHERE id IN ({ph})", ids)
        removed_images = len(ids)

    return {"files": removed_files, "jobs": removed_jobs, "upscales": removed_upscales, "images": removed_images}


async def cleanup_loop() -> None:
    while True:
        try:
            cleanup_old_files()
        except Exception as exc:
            print("cleanup error:", exc)
        await asyncio.sleep(CLEANUP_INTERVAL_SECONDS)


# ---------------------------------------------------------------- воркеры

async def video_worker_loop(q: asyncio.Queue) -> None:
    while True:
        job_id = await q.get()
        try:
            await process_job(job_id)
        except Exception as exc:
            print("video worker error:", exc)
        finally:
            q.task_done()


async def upscale_worker_loop(q: asyncio.Queue) -> None:
    while True:
        uid = await q.get()
        try:
            await process_upscale(uid)
        except Exception as exc:
            print("upscale worker error:", exc)
        finally:
            q.task_done()


async def image_worker_loop(q: asyncio.Queue) -> None:
    while True:
        img_id = await q.get()
        try:
            await process_image(img_id)
        except Exception as exc:
            print("image worker error:", exc)
        finally:
            q.task_done()


# ---------------------------------------------------------------- Telegram-бот

dp = Dispatcher()


def is_allowed(user_id: int) -> bool:
    return not ALLOWED_IDS or user_id in ALLOWED_IDS


def main_menu_kb() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(inline_keyboard=[[
        InlineKeyboardButton(text="Открыть Lilmonako Studio 11.0", web_app=WebAppInfo(url=f"{PUBLIC_URL}/?v=110")),
    ]])


@dp.message(F.text.startswith("/start"))
async def cmd_start(message: Message):
    if not is_allowed(message.from_user.id):
        await message.answer(
            f"Доступ закрыт.\nТвой ID: <code>{message.from_user.id}</code> — отправь его владельцу."
        )
        return
    await message.answer(
        "<b>Lilmonako Studio Pro</b>\n\n"
        "— HappyWan Prime, Kling 3.0 Pro, Seedance 2.0\n"
        "— Nano Banana (генерация и редактирование фото)\n"
        "— Встроенный видеомонтаж, цветокоррекция и аудиодорожки\n"
        "— SeedVR2 4K апскейл\n\n"
        "На телефоне открой студию кнопкой ниже.\n"
        "Для входа с компьютера отправь команду /web",
        reply_markup=main_menu_kb(),
    )


@dp.message(F.text.regexp(r"^/(web|pc|login)\b"))
async def cmd_web(message: Message):
    u = message.from_user
    if not is_allowed(u.id):
        await message.answer("Доступ закрыт.")
        return

    token, code = create_web_login(u.id, u.first_name or "", u.username or "")
    magic_url = f"{PUBLIC_URL}/auth/magic?token={token}"
    pretty_code = f"{code[:3]} {code[3:]}"

    kb = InlineKeyboardMarkup(inline_keyboard=[[
        InlineKeyboardButton(text="Открыть студию на ПК", url=magic_url)
    ]])
    await message.answer(
        "<b>Вход в Lilmonako Studio с компьютера</b>\n\n"
        f"1. Открой в браузере: <code>{PUBLIC_URL}</code>\n"
        f"2. Введи одноразовый код: <code>{pretty_code}</code>\n\n"
        "Или перейди по кнопке ниже. Код действует 10 минут, сессия — 30 дней.",
        reply_markup=kb,
    )


@dp.message(F.text.startswith("/id"))
async def cmd_id(message: Message):
    await message.answer(f"Твой Telegram ID: <code>{message.from_user.id}</code>")


@dp.message(F.web_app_data)
async def on_web_app_data(message: Message):
    await message.answer("Получено: " + (message.web_app_data.data or ""))


async def setup_menu(bot: Bot) -> None:
    try:
        await bot.set_chat_menu_button(
            menu_button=MenuButtonWebApp(text="Студия", web_app=WebAppInfo(url=f"{PUBLIC_URL}/?v=110"))
        )
    except Exception as exc:
        print("menu button setup failed:", exc)


# ---------------------------------------------------------------- lifespan

@asynccontextmanager
async def lifespan(app: FastAPI):
    global bot_instance, bot_username, video_queue, upscale_queue, image_queue

    init_db()
    video_queue = asyncio.Queue()
    upscale_queue = asyncio.Queue()
    image_queue = asyncio.Queue()

    with db() as c:
        pending_jobs = [r["id"] for r in c.execute("SELECT id FROM jobs WHERE status IN ('queued','running') ORDER BY created_at").fetchall()]
        pending_ups = [r["id"] for r in c.execute("SELECT id FROM upscales WHERE status IN ('queued','running') ORDER BY created_at").fetchall()]
        pending_imgs = [r["id"] for r in c.execute("SELECT id FROM images WHERE status IN ('queued','running') ORDER BY created_at").fetchall()]

    workers = [
        asyncio.create_task(video_worker_loop(video_queue), name="video-worker-1"),
        asyncio.create_task(video_worker_loop(video_queue), name="video-worker-2"),
        asyncio.create_task(upscale_worker_loop(upscale_queue), name="upscale-worker"),
        asyncio.create_task(image_worker_loop(image_queue), name="image-worker-1"),
        asyncio.create_task(image_worker_loop(image_queue), name="image-worker-2"),
        asyncio.create_task(cleanup_loop(), name="cleanup"),
        asyncio.create_task(asyncio.to_thread(ensure_builtin_sfx), name="sfx-pack-warmup"),
    ]

    for jid in pending_jobs:
        video_queue.put_nowait(jid)
    for uid_ in pending_ups:
        upscale_queue.put_nowait(uid_)
    for iid in pending_imgs:
        image_queue.put_nowait(iid)

    polling_task = None
    if BOT_TOKEN:
        bot_instance = Bot(token=BOT_TOKEN, default=DefaultBotProperties(parse_mode=ParseMode.HTML))
        try:
            me_bot = await bot_instance.get_me()
            bot_username = me_bot.username or ""
        except Exception as exc:
            print("bot get_me failed:", exc)
        await setup_menu(bot_instance)
        polling_task = asyncio.create_task(
            dp.start_polling(bot_instance, handle_signals=False, close_bot_session=False),
            name="aiogram-polling",
        )

    try:
        yield
    finally:
        for t in workers:
            t.cancel()
        for t in workers:
            with suppress(asyncio.CancelledError):
                await t
        if polling_task is not None:
            with suppress(Exception):
                await dp.stop_polling()
            polling_task.cancel()
            with suppress(Exception):
                await polling_task
        if bot_instance is not None:
            with suppress(Exception):
                await bot_instance.session.close()


# ---------------------------------------------------------------- FastAPI

app = FastAPI(title="Lilmonako Studio Pro 11.0", lifespan=lifespan)


@app.middleware("http")
async def no_cache_ui_middleware(request, call_next):
    response = await call_next(request)
    p = request.url.path
    if p == "/" or p.startswith("/static/"):
        response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
        response.headers["Pragma"] = "no-cache"
        response.headers["Expires"] = "0"
    return response


@app.get("/health")
async def health():
    pr_ok = bool(get_prorouter_key())
    fal_ok = bool(get_fal_key())
    gem_ok = bool(get_gemini_key())
    return {
        "ok": True,
        "version": "12.5",
        "happywan": is_happywan_enabled(),
        "kling": bool(pr_ok or fal_ok),
        "seedance": bool(pr_ok or fal_ok),
        "nano_banana": bool(pr_ok or gem_ok or fal_ok),
        "director": gem_ok,
        "upscale": fal_ok,
        "ffmpeg": bool(shutil.which("ffmpeg")),
    }


@app.get("/")
async def index():
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/api/public-info")
async def public_info():
    return {"app": "Lilmonako Studio Pro", "bot_username": bot_username, "has_bot": bool(BOT_TOKEN)}


@app.get("/auth/magic")
async def auth_magic(token: str = Query(..., min_length=8)):
    now = int(time.time())
    with db() as c:
        row = c.execute(
            "SELECT * FROM web_login_tokens WHERE token=? AND used=0 AND expires_at>=?",
            (token, now),
        ).fetchone()
        if not row:
            return RedirectResponse(url="/?auth_error=expired", status_code=302)
        if ALLOWED_IDS and int(row["user_id"]) not in ALLOWED_IDS:
            return RedirectResponse(url="/?auth_error=denied", status_code=302)
        c.execute("UPDATE web_login_tokens SET used=1 WHERE token=?", (token,))

    cookie_val = make_web_session_cookie(row["user_id"], row["first_name"] or "", row["username"] or "")
    resp = RedirectResponse(url="/", status_code=302)
    set_session_cookie(resp, cookie_val)
    return resp


class CodeLoginBody(BaseModel):
    code: str


@app.post("/api/auth/code")
async def auth_code(body: CodeLoginBody, response: Response):
    clean = "".join(ch for ch in (body.code or "") if ch.isdigit())
    if len(clean) != 6:
        raise HTTPException(400, "Введи 6-значный код из бота (/web)")
    now = int(time.time())
    with db() as c:
        row = c.execute(
            "SELECT * FROM web_login_tokens WHERE code=? AND used=0 AND expires_at>=? "
            "ORDER BY expires_at DESC LIMIT 1",
            (clean, now),
        ).fetchone()
        if not row:
            raise HTTPException(401, "Код неверный или истёк — запроси новый командой /web")
        if ALLOWED_IDS and int(row["user_id"]) not in ALLOWED_IDS:
            raise HTTPException(403, "Доступ только для своих")
        c.execute("UPDATE web_login_tokens SET used=1 WHERE token=?", (row["token"],))

    cookie_val = make_web_session_cookie(row["user_id"], row["first_name"] or "", row["username"] or "")
    set_session_cookie(response, cookie_val)
    return {"ok": True, "first_name": row["first_name"]}


@app.post("/api/auth/logout")
async def auth_logout(response: Response):
    response.delete_cookie(SESSION_COOKIE, path="/")
    return {"ok": True}


@app.get("/api/me")
async def me(user: dict = Depends(current_user)):
    uid = int(user["id"])
    with db() as c:
        jrow = c.execute(
            "SELECT COUNT(*) AS n, COALESCE(SUM(CASE WHEN status!='failed' THEN price_usd ELSE 0 END), 0) AS s "
            "FROM jobs WHERE user_id=?",
            (uid,),
        ).fetchone()
        irow = c.execute(
            "SELECT COUNT(*) AS n, COALESCE(SUM(CASE WHEN status!='failed' THEN price_usd ELSE 0 END), 0) AS s "
            "FROM images WHERE user_id=?",
            (uid,),
        ).fetchone()
        urow = c.execute(
            "SELECT COALESCE(SUM(CASE WHEN status!='failed' THEN price_usd ELSE 0 END), 0) AS s "
            "FROM upscales WHERE user_id=?",
            (uid,),
        ).fetchone()

    pr_ok = bool(get_prorouter_key())
    fal_ok = bool(get_fal_key())
    gem_ok = bool(get_gemini_key())
    ks_ok = bool(pr_ok or fal_ok)
    nano_providers = (["prorouter"] if pr_ok else []) + (["gemini"] if gem_ok else []) + (["fal"] if fal_ok else [])
    return {
        "id": uid,
        "first_name": user.get("first_name"),
        "username": user.get("username"),
        "auth_mode": user.get("_auth_mode", "telegram"),
        "bot_username": bot_username,
        "min_duration": MIN_DURATION,
        "max_duration": MAX_DURATION,
        "resolutions": RESOLUTIONS,
        "ratios": VIDEO_RATIOS,
        "prices": PRICE_PER_SECOND,
        "engines": {
            "happywan": {**VIDEO_ENGINES["happywan"], "enabled": is_happywan_enabled()},
            "kling": {**VIDEO_ENGINES["kling"], "enabled": ks_ok},
            "seedance": {**VIDEO_ENGINES["seedance"], "enabled": ks_ok},
        },
        "max_files": MAX_FILES,
        "max_prompt": MAX_PROMPT_CHARS,
        "jobs_count": jrow["n"],
        "images_count": irow["n"],
        "spent_usd": round((jrow["s"] or 0) + (irow["s"] or 0) + (urow["s"] or 0), 2),
        "happywan_enabled": is_happywan_enabled(),
        "kling_enabled": ks_ok,
        "seedance_enabled": ks_ok,
        "upscale_enabled": fal_ok,
        "upscale_targets": list(UPSCALE_TARGETS.keys()),
        "nano_banana_enabled": bool(nano_providers),
        "nano_banana_providers": nano_providers,
        "nano_aspect_ratios": NANO_ASPECT_RATIOS,
        "nano_resolutions": NANO_RESOLUTIONS,
        "nano_prices": NANO_PRICES,
        "director_enabled": gem_ok,
        "ffmpeg_enabled": bool(shutil.which("ffmpeg")),
    }


# ---------------------------------------------------------------- API: Настройки и API-ключи (Gemini / fal.ai)

class SettingsUpdateBody(BaseModel):
    prorouter_api_key: str | None = None
    gemini_api_key: str | None = None
    fal_key: str | None = None


class TestGeminiBody(BaseModel):
    gemini_api_key: str | None = None


class TestProRouterBody(BaseModel):
    prorouter_api_key: str | None = None


def _settings_payload() -> dict:
    db_pr = get_setting("PROROUTER_API_KEY")
    db_gem = get_setting("GEMINI_API_KEY")
    db_fal = get_setting("FAL_KEY")
    eff_pr = db_pr or PROROUTER_API_KEY
    eff_gem = db_gem or GEMINI_API_KEY
    eff_fal = db_fal or FAL_KEY
    return {
        "prorouter_configured": bool(eff_pr),
        "prorouter_masked": mask_secret(eff_pr),
        "prorouter_source": "ui" if db_pr else ("env" if PROROUTER_API_KEY else ""),
        "gemini_configured": bool(eff_gem),
        "gemini_masked": mask_secret(eff_gem),
        "gemini_source": "ui" if db_gem else ("env" if GEMINI_API_KEY else ""),
        "fal_configured": bool(eff_fal),
        "fal_masked": mask_secret(eff_fal),
        "fal_source": "ui" if db_fal else ("env" if FAL_KEY else ""),
        "happywan_configured": is_happywan_enabled(),
    }


@app.get("/api/settings")
async def get_api_settings(user: dict = Depends(current_user)):
    return _settings_payload()


@app.post("/api/settings")
async def update_api_settings(body: SettingsUpdateBody, user: dict = Depends(current_user)):
    if body.prorouter_api_key is not None:
        v = body.prorouter_api_key.strip()
        if v == "__CLEAR__":
            set_setting("PROROUTER_API_KEY", "")
        elif v:
            set_setting("PROROUTER_API_KEY", v)
    if body.gemini_api_key is not None:
        v = body.gemini_api_key.strip()
        if v == "__CLEAR__":
            set_setting("GEMINI_API_KEY", "")
        elif v:
            set_setting("GEMINI_API_KEY", v)
    if body.fal_key is not None:
        v = body.fal_key.strip()
        if v == "__CLEAR__":
            set_setting("FAL_KEY", "")
        elif v:
            set_setting("FAL_KEY", v)
    return _settings_payload()


@app.post("/api/settings/test-prorouter")
async def test_prorouter_key(body: TestProRouterBody, user: dict = Depends(current_user)):
    key = (body.prorouter_api_key or "").strip() or get_prorouter_key()
    if not key:
        raise HTTPException(400, "Сначала вставь PROROUTER_API_KEY")
    try:
        async with httpx.AsyncClient(timeout=20) as client:
            r = await client.get(f"{PROROUTER_BASE_URL}/v1/models", headers={"Authorization": f"Bearer {key}"})
        if r.status_code == 200:
            models = [m.get("id") for m in (r.json().get("data") or []) if m.get("id")]
            preview = ", ".join(models[:4]) if models else "подключено"
            return {"ok": True, "message": f"Ключ ProRouter подтверждён ({preview})"}
        raise HTTPException(400, f"ProRouter отклонил ключ ({r.status_code}): {r.text[:180]}")
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(502, f"Ошибка подключения к ProRouter: {str(exc)[:160]}")


@app.post("/api/settings/test-gemini")
async def test_gemini_key(body: TestGeminiBody, user: dict = Depends(current_user)):
    key = (body.gemini_api_key or "").strip() or get_gemini_key()
    if not key:
        raise HTTPException(400, "Сначала вставь GEMINI_API_KEY")
    url = f"{GEMINI_API_BASE}/models/{GEMINI_TEXT_MODEL}"
    try:
        async with httpx.AsyncClient(timeout=20) as client:
            r = await client.get(url, headers={"x-goog-api-key": key})
        if r.status_code == 200:
            return {"ok": True, "message": f"Ключ Gemini подтверждён ({GEMINI_TEXT_MODEL})"}
        raise HTTPException(400, f"Gemini отклонил ключ ({r.status_code}): {r.text[:180]}")
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(502, f"Ошибка подключения к Gemini: {str(exc)[:160]}")


# ---------------------------------------------------------------- API: Библиотека звуков и SFX (по папкам)

@app.get("/api/sfx")
async def list_sfx(user: dict = Depends(current_user)):
    uid = int(user["id"])
    await asyncio.to_thread(ensure_builtin_sfx)
    items: list[dict] = []
    for spec in BUILTIN_SFX_SPECS:
        sid = spec["id"]
        tok = sign_sfx(sid, uid)
        items.append({
            "id": sid,
            "folder": spec["folder"],
            "title": spec["title"],
            "desc": spec["desc"],
            "duration": spec["duration"],
            "builtin": True,
            "url": f"/api/sfx/{sid}/audio?uid={uid}&token={tok}",
        })
    with db() as c:
        rows = c.execute(
            "SELECT id, folder, title, filename, duration, created_at FROM user_sfx WHERE user_id=? ORDER BY created_at DESC LIMIT 80",
            (uid,),
        ).fetchall()
    for r in rows:
        sid = r["id"]
        tok = sign_sfx(sid, uid)
        items.append({
            "id": sid,
            "folder": r["folder"] or "custom",
            "title": r["title"],
            "desc": "Пользовательский звук",
            "duration": round(float(r["duration"] or 1.0), 2),
            "builtin": False,
            "url": f"/api/sfx/{sid}/audio?uid={uid}&token={tok}",
        })
    return {"folders": SFX_FOLDERS, "items": items}


@app.post("/api/sfx/upload", status_code=201)
async def upload_custom_sfx(
    user: dict = Depends(current_user),
    title: str = Form(""),
    folder: str = Form("custom"),
    audio: UploadFile = File(...),
):
    uid = int(user["id"])
    valid_folders = {f["id"] for f in SFX_FOLDERS}
    if folder not in valid_folders:
        folder = "custom"
    data = await audio.read(15 * 1024 * 1024 + 1)
    if not data or len(data) > 15 * 1024 * 1024:
        raise HTTPException(400, "Звук пуст или больше 15 МБ")
    sfx_id = "usr_" + os.urandom(10).hex()
    u_dir = CUSTOM_SFX_DIR / str(uid)
    u_dir.mkdir(parents=True, exist_ok=True)
    sfx_ext = resolve_upload_suffix(audio, "audio") or ".mp3"
    raw_path = u_dir / f"{sfx_id}{sfx_ext}"
    raw_path.write_bytes(data)

    final_path = raw_path
    if shutil.which("ffmpeg") and sfx_ext.lower() not in (".mp3", ".wav"):
        mp3_path = u_dir / f"{sfx_id}.mp3"
        try:
            final_path = await asyncio.to_thread(_convert_audio_sync, raw_path, mp3_path, 30)
            if final_path != raw_path:
                raw_path.unlink(missing_ok=True)
        except Exception as exc:
            raw_path.unlink(missing_ok=True)
            raise HTTPException(400, str(exc))

    dur = await asyncio.to_thread(probe_audio_duration, final_path) or 1.0
    clean_title = (title or Path(audio.filename or "Звук").stem).strip()[:80] or "Мой звук"
    now = int(time.time())
    with db() as c:
        c.execute(
            "INSERT INTO user_sfx(id,user_id,folder,title,filename,duration,created_at) VALUES(?,?,?,?,?,?,?)",
            (sfx_id, uid, folder, clean_title, final_path.name, round(float(dur), 2), now),
        )
    tok = sign_sfx(sfx_id, uid)
    return {
        "id": sfx_id,
        "folder": folder,
        "title": clean_title,
        "desc": "Пользовательский звук",
        "duration": round(float(dur), 2),
        "builtin": False,
        "url": f"/api/sfx/{sfx_id}/audio?uid={uid}&token={tok}",
    }


@app.delete("/api/sfx/{sfx_id}")
async def delete_custom_sfx(sfx_id: str, user: dict = Depends(current_user)):
    uid = int(user["id"])
    with db() as c:
        row = c.execute("SELECT filename FROM user_sfx WHERE id=? AND user_id=?", (sfx_id, uid)).fetchone()
        if not row:
            raise HTTPException(404, "Звук не найден")
        c.execute("DELETE FROM user_sfx WHERE id=? AND user_id=?", (sfx_id, uid))
    (CUSTOM_SFX_DIR / str(uid) / row["filename"]).unlink(missing_ok=True)
    return {"ok": True}


@app.get("/api/sfx/{sfx_id}/audio")
async def stream_sfx_audio(sfx_id: str, uid: int = Query(...), token: str = Query(...)):
    check_media_token("sfx", sfx_id, uid, token)
    p = resolve_sfx_path(uid, sfx_id)
    if not p or not p.is_file():
        raise HTTPException(404, "Файл звука не найден")
    mt = "audio/wav" if p.suffix.lower() == ".wav" else "audio/mpeg"
    return FileResponse(p, media_type=mt)


# ---------------------------------------------------------------- API: Пользовательские .cube 3D LUT

@app.get("/api/luts")
async def list_user_luts(user: dict = Depends(current_user)):
    uid = int(user["id"])
    with db() as c:
        rows = c.execute(
            "SELECT id, title, preview_css, created_at FROM user_luts WHERE user_id=? ORDER BY created_at DESC LIMIT 40",
            (uid,),
        ).fetchall()
    return [dict(r) for r in rows]


@app.post("/api/luts/upload", status_code=201)
async def upload_cube_lut(
    user: dict = Depends(current_user),
    title: str = Form(""),
    cube: UploadFile = File(...),
):
    uid = int(user["id"])
    fname = cube.filename or "custom.cube"
    if not fname.lower().endswith(".cube"):
        raise HTTPException(400, "Загрузи файл в формате .cube (3D LUT)")
    data = await cube.read(12 * 1024 * 1024 + 1)
    if not data or len(data) > 12 * 1024 * 1024:
        raise HTTPException(400, "Файл .cube пуст или больше 12 МБ")

    lut_id = "cube_" + os.urandom(8).hex()
    u_dir = LUT_DIR / str(uid)
    u_dir.mkdir(parents=True, exist_ok=True)
    dest = u_dir / f"{lut_id}.cube"
    dest.write_bytes(data)

    try:
        parsed_title, preview_css = await asyncio.to_thread(parse_cube_lut_preview, dest)
    except Exception as exc:
        dest.unlink(missing_ok=True)
        raise HTTPException(400, str(exc))

    final_title = (title.strip() or parsed_title or Path(fname).stem)[:60]
    now = int(time.time())
    with db() as c:
        c.execute(
            "INSERT INTO user_luts(id,user_id,title,filename,preview_css,created_at) VALUES(?,?,?,?,?,?)",
            (lut_id, uid, final_title, dest.name, preview_css, now),
        )
    return {"id": lut_id, "title": final_title, "preview_css": preview_css, "created_at": now}


@app.delete("/api/luts/{lut_id}")
async def delete_cube_lut(lut_id: str, user: dict = Depends(current_user)):
    uid = int(user["id"])
    with db() as c:
        row = c.execute("SELECT filename FROM user_luts WHERE id=? AND user_id=?", (lut_id, uid)).fetchone()
        if not row:
            raise HTTPException(404, "LUT не найден")
        c.execute("DELETE FROM user_luts WHERE id=? AND user_id=?", (lut_id, uid))
    (LUT_DIR / str(uid) / row["filename"]).unlink(missing_ok=True)
    return {"ok": True}


# ---------------------------------------------------------------- API: Saved Prompt Vault

class PromptCreateBody(BaseModel):
    title: str
    prompt: str
    kind: str = "video"


@app.get("/api/prompts")
async def list_prompts(user: dict = Depends(current_user)):
    uid = int(user["id"])
    with db() as c:
        rows = c.execute(
            "SELECT id,title,prompt,kind,created_at FROM saved_prompts WHERE user_id=? ORDER BY created_at DESC LIMIT 60",
            (uid,),
        ).fetchall()
    return [dict(r) for r in rows]


@app.post("/api/prompts", status_code=201)
async def create_prompt(body: PromptCreateBody, user: dict = Depends(current_user)):
    uid = int(user["id"])
    title = (body.title or "").strip()[:120]
    prompt = (body.prompt or "").strip()[:MAX_PROMPT_CHARS]
    if not title or not prompt:
        raise HTTPException(400, "Нужны название и текст промпта")
    pid = os.urandom(12).hex()
    now = int(time.time())
    with db() as c:
        c.execute(
            "INSERT INTO saved_prompts(id,user_id,title,prompt,kind,created_at) VALUES(?,?,?,?,?,?)",
            (pid, uid, title, prompt, body.kind if body.kind in ("video", "image") else "video", now),
        )
    return {"id": pid, "title": title, "prompt": prompt, "kind": body.kind, "created_at": now}


@app.delete("/api/prompts/{pid}")
async def delete_prompt(pid: str, user: dict = Depends(current_user)):
    uid = int(user["id"])
    with db() as c:
        c.execute("DELETE FROM saved_prompts WHERE id=? AND user_id=?", (pid, uid))
    return {"ok": True}


# ---------------------------------------------------------------- API: Видео

def resolve_source_images(uid: int, raw_ids: str) -> list[Path]:
    if not raw_ids or not raw_ids.strip():
        return []
    txt = raw_ids.strip()
    if txt.startswith("["):
        try:
            ids = [str(x).strip() for x in json.loads(txt) if str(x).strip()]
        except Exception:
            ids = []
    else:
        ids = [x.strip() for x in txt.split(",") if x.strip()]
    if not ids:
        return []
    ph = ",".join("?" * len(ids))
    with db() as c:
        rows = c.execute(
            f"SELECT id, image_file FROM images WHERE user_id=? AND status='done' AND id IN ({ph})",
            [uid, *ids],
        ).fetchall()
    by_id = {r["id"]: r["image_file"] for r in rows}
    out = []
    for iid in ids:
        fn = by_id.get(iid)
        if fn and (IMAGE_DIR / fn).is_file():
            out.append(IMAGE_DIR / fn)
    return out


def resolve_source_video(uid: int, job_id: str) -> Path | None:
    if not job_id or not job_id.strip():
        return None
    with db() as c:
        r = c.execute("SELECT video_file, status FROM jobs WHERE id=? AND user_id=?", (job_id.strip(), uid)).fetchone()
    if r and r["status"] == "done" and r["video_file"]:
        p = VIDEO_DIR / r["video_file"]
        if p.is_file():
            return p
    return None


@app.api_route("/api/public-ref/{job_id}/{filename}", methods=["GET", "HEAD"])
async def serve_public_ref(job_id: str, filename: str, token: str = Query("")):
    if Path(job_id).name != job_id or Path(filename).name != filename:
        raise HTTPException(400, "Invalid path")
    check_media_token("ref", f"{job_id}/{filename}", 0, token)
    path = (UPLOAD_DIR / job_id / filename).resolve()
    if not path.is_file() or UPLOAD_DIR not in path.parents:
        raise HTTPException(404, "Media not found")
    ext = path.suffix.lower()
    mime = {
        ".mp4": "video/mp4",
        ".mov": "video/quicktime",
        ".webm": "video/webm",
        ".mp3": "audio/mpeg",
        ".wav": "audio/wav",
        ".m4a": "audio/mp4",
        ".png": "image/png",
        ".webp": "image/webp",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
    }.get(ext, "application/octet-stream")
    return FileResponse(path, media_type=mime)


@app.post("/api/tasks", status_code=202)
async def create_task(
    request: Request,
    user: dict = Depends(current_user),
    prompt: str = Form(""),
    engine: str = Form("happywan"),
    model_id: str = Form(""),
    gen_mode: str = Form("r2v"),
    duration: int = Form(5),
    resolution: str = Form("720P"),
    ratio: str = Form("adaptive"),
    camera: str = Form(""),
    camera_cues: str = Form("[]"),
    audio: int = Form(0),
    source_image_ids: str = Form(""),
    end_image_id: str = Form(""),
    source_video_id: str = Form(""),
    photos: list[UploadFile] = File(default=[]),
    end_photo: UploadFile | None = File(default=None),
    source_video: UploadFile | None = File(default=None),
    audios: list[UploadFile] = File(default=[]),
):
    global _RUNTIME_PUBLIC_URL
    proto = (request.headers.get("x-forwarded-proto") or request.url.scheme or "").split(",")[0].strip().lower()
    host = (request.headers.get("x-forwarded-host") or request.headers.get("host") or "").split(",")[0].strip()
    if proto == "https" and host and not host.startswith("localhost") and not host.startswith("127."):
        _RUNTIME_PUBLIC_URL = f"https://{host}"

    uid = int(user["id"])
    prompt = prompt.strip()
    engine = (engine or "happywan").strip().lower()
    gen_mode = (gen_mode or "r2v").strip().lower()
    if engine not in VIDEO_ENGINES:
        raise HTTPException(400, f"Неизвестный движок: {engine}")
    if gen_mode not in VALID_GEN_MODES:
        gen_mode = "r2v"

    eng_cfg = VIDEO_ENGINES[engine]
    resolved_model_id, active_cfg = resolve_engine_model_cfg(engine, model_id)
    if engine == "happywan" and not is_happywan_enabled():
        raise HTTPException(503, "HappyWan не настроен: вставь PROROUTER_API_KEY в Настройках или Railway Variables")
    if engine in ("kling", "seedance") and not (get_prorouter_key() or get_fal_key()):
        raise HTTPException(503, f"Для {active_cfg.get('label') or eng_cfg['name']} нужен PROROUTER_API_KEY или FAL_KEY в Настройках студии")

    min_dur = int(active_cfg["min_duration"])
    max_dur = int(active_cfg["max_duration"])
    if duration < min_dur or duration > max_dur:
        raise HTTPException(400, f"Для {active_cfg.get('label') or eng_cfg['name']} длительность от {min_dur} до {max_dur} сек")
    if resolution not in RESOLUTIONS:
        raise HTTPException(400, "Недопустимое разрешение")
    if ratio not in VIDEO_RATIOS:
        raise HTTPException(400, f"Недопустимое соотношение сторон: {ratio}")
    if camera not in CAMERA_PRESETS:
        camera = ""
    if len(prompt) > MAX_PROMPT_CHARS:
        raise HTTPException(400, f"Промпт длиннее {MAX_PROMPT_CHARS} символов")

    # Validate camera_cues JSON (with transitions, lens & pace)
    clean_cues: list[dict] = []
    try:
        parsed_cues = json.loads(camera_cues or "[]")
        if isinstance(parsed_cues, list):
            for c in parsed_cues[:6]:
                if isinstance(c, dict) and str(c.get("move", "")) in CAMERA_PRESETS and c.get("move"):
                    st = max(0.0, min(float(duration), float(c.get("start", 0))))
                    en = max(st + 0.5, min(float(duration), float(c.get("end", duration))))
                    tr = str(c.get("transition") or "smooth")
                    if tr not in CAMERA_TRANSITIONS:
                        tr = "smooth"
                    item_c = {"move": str(c["move"]), "start": round(st, 1), "end": round(en, 1), "transition": tr}
                    if c.get("lens") in CAMERA_LENSES and c.get("lens"):
                        item_c["lens"] = str(c["lens"])
                    if c.get("pace") in CAMERA_PACES and c.get("pace"):
                        item_c["pace"] = str(c["pace"])
                    clean_cues.append(item_c)
    except Exception:
        clean_cues = []

    linked_imgs = resolve_source_images(uid, source_image_ids)
    linked_end = resolve_source_images(uid, end_image_id)[:1]
    linked_vid = resolve_source_video(uid, source_video_id)
    has_src_vid = bool(linked_vid or (source_video and (source_video.filename or source_video.size)))

    if gen_mode in ("v2v_edit", "extend") and not has_src_vid:
        raise HTTPException(400, "Для этого режима загрузи исходное видео или выбери ролик из галереи")
    if not prompt and not photos and not linked_imgs and not has_src_vid:
        raise HTTPException(400, "Нужен промпт, фото или исходное видео")

    job_id = os.urandom(16).hex()
    job_dir = UPLOAD_DIR / job_id
    job_dir.mkdir(parents=True, exist_ok=True)
    saved: list[Path] = []

    async def save(upload: UploadFile, kind: str) -> Path:
        file_kind = "image" if kind == "end_image" else kind
        suffix = resolve_upload_suffix(upload, file_kind)
        allowed = IMAGE_EXT if file_kind == "image" else (VIDEO_EXT if file_kind == "video" else AUDIO_EXT)
        if suffix not in allowed:
            if file_kind == "audio" and shutil.which("ffmpeg"):
                suffix = ".audio"
            elif file_kind == "video":
                suffix = ".mp4"
            else:
                raise HTTPException(415, f"Неподдерживаемый тип файла: {suffix or 'без расширения'}")

        data = await upload.read(MAX_FILE_BYTES + 1)
        if not data:
            raise HTTPException(400, "Пустой файл")
        if len(data) > MAX_FILE_BYTES:
            raise HTTPException(413, "Файл слишком большой")

        dest = job_dir / (os.urandom(16).hex() + suffix)
        dest.write_bytes(data)
        if kind == "audio":
            try:
                dest = await normalize_audio_for_happywan(dest)
            except Exception as exc:
                dest.unlink(missing_ok=True)
                raise HTTPException(400, str(exc))
        elif kind == "video" and engine in ("happywan", "kling", "seedance"):
            try:
                dest = await normalize_video_for_happywan(dest)
            except Exception:
                pass
        saved.append(dest)
        return dest

    try:
        records: list[tuple[Path, str]] = []
        if source_video and (source_video.filename or source_video.size):
            records.append((await save(source_video, "video"), "video"))
        elif linked_vid:
            dest = job_dir / (os.urandom(16).hex() + ".mp4")
            dest.write_bytes(linked_vid.read_bytes())
            saved.append(dest)
            records.append((dest, "video"))

        for src in linked_imgs:
            dest = job_dir / (os.urandom(16).hex() + src.suffix.lower())
            dest.write_bytes(src.read_bytes())
            saved.append(dest)
            records.append((dest, "image"))
        for f in photos:
            records.append((await save(f, "image"), "image"))

        if end_photo and (end_photo.filename or end_photo.size):
            records.append((await save(end_photo, "end_image"), "end_image"))
        elif linked_end:
            src = linked_end[0]
            dest = job_dir / (os.urandom(16).hex() + src.suffix.lower())
            dest.write_bytes(src.read_bytes())
            saved.append(dest)
            records.append((dest, "end_image"))

        for f in audios:
            records.append((await save(f, "audio"), "audio"))

        total = sum(p.stat().st_size for p, _ in records)
        if total > MAX_TOTAL_BYTES:
            raise HTTPException(413, f"Суммарный размер файлов превышает {MAX_TOTAL_BYTES // (1024 * 1024)} МБ")

        if active_cfg.get("flat_price"):
            price = round(float(active_cfg["flat_price"]), 2)
        else:
            price = round(float(active_cfg["prices"].get(resolution, 0.14)) * duration, 2)
        now = int(time.time())
        cues_json = json.dumps(clean_cues, ensure_ascii=False)

        with db() as c:
            c.execute(
                "INSERT INTO jobs(id,user_id,prompt,duration,resolution,ratio,engine,model_id,gen_mode,camera,camera_cues,audio,"
                "status,price_usd,favorite,created_at,updated_at) "
                "VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,?,?)",
                (job_id, uid, prompt, duration, resolution, ratio, engine, resolved_model_id, gen_mode, camera, cues_json,
                 int(bool(audio)), "queued", price, now, now),
            )
            c.executemany("INSERT INTO media(job_id,path,kind) VALUES(?,?,?)", [(job_id, str(p), k) for p, k in records])

        if video_queue is not None:
            video_queue.put_nowait(job_id)
    except Exception:
        for p in saved:
            p.unlink(missing_ok=True)
        raise

    return {"id": job_id, "engine": engine, "model_id": resolved_model_id, "gen_mode": gen_mode, "status": "queued", "price_usd": price}


@app.get("/api/tasks")
async def list_tasks(user: dict = Depends(current_user)):
    uid = int(user["id"])
    with db() as c:
        rows = c.execute(
            "SELECT id,prompt,duration,resolution,ratio,engine,model_id,gen_mode,camera,camera_cues,audio,status,error,"
            "video_file,price_usd,favorite,created_at FROM jobs WHERE user_id=? ORDER BY created_at DESC LIMIT 80",
            (uid,),
        ).fetchall()
        ups = c.execute(
            "SELECT u.* FROM upscales u JOIN jobs j ON j.id=u.job_id "
            "WHERE u.user_id=? ORDER BY u.created_at DESC LIMIT 160",
            (uid,),
        ).fetchall()

    ups_by_job: dict[str, list[dict]] = {}
    for u in ups:
        tok = sign_upscale(u["id"], uid) if u["video_file"] else None
        ups_by_job.setdefault(u["job_id"], []).append({
            "id": u["id"],
            "target": u["target"],
            "status": u["status"],
            "error": u["error"],
            "price_usd": u["price_usd"],
            "created_at": u["created_at"],
            "video_url": f"/api/upscales/{u['id']}/video?token={tok}" if tok else None,
            "download_url": f"/api/upscales/{u['id']}/video?token={tok}&download=1" if tok else None,
        })

    out = []
    for r in rows:
        tok = sign_video(r["id"], uid) if r["video_file"] else None
        try:
            cues = json.loads(r["camera_cues"] or "[]")
        except Exception:
            cues = []
        out.append({
            "id": r["id"],
            "kind": "video",
            "engine": r["engine"] or "happywan",
            "model_id": r["model_id"] or "",
            "gen_mode": r["gen_mode"] or "r2v",
            "camera": r["camera"] or "",
            "camera_cues": cues,
            "prompt": r["prompt"],
            "duration": r["duration"],
            "resolution": r["resolution"],
            "ratio": r["ratio"] or "adaptive",
            "audio": bool(r["audio"]),
            "status": r["status"],
            "error": humanize_api_error(r["error"]),
            "price_usd": r["price_usd"],
            "favorite": bool(r["favorite"]),
            "created_at": r["created_at"],
            "video_url": f"/api/tasks/{r['id']}/video?token={tok}" if tok else None,
            "download_url": f"/api/tasks/{r['id']}/video?token={tok}&download=1" if tok else None,
            "upscales": ups_by_job.get(r["id"], []),
        })
    return out


@app.get("/api/tasks/{job_id}")
async def get_task(job_id: str, user: dict = Depends(current_user)):
    uid = int(user["id"])
    with db() as c:
        r = c.execute("SELECT * FROM jobs WHERE id=? AND user_id=?", (job_id, uid)).fetchone()
    if not r:
        raise HTTPException(404, "Задача не найдена")
    tok = sign_video(r["id"], uid) if r["video_file"] else None
    try:
        cues = json.loads(r["camera_cues"] or "[]")
    except Exception:
        cues = []
    return {
        "id": r["id"],
        "kind": "video",
        "engine": r["engine"] or "happywan",
        "gen_mode": r["gen_mode"] or "r2v",
        "camera": r["camera"] or "",
        "camera_cues": cues,
        "prompt": r["prompt"],
        "duration": r["duration"],
        "resolution": r["resolution"],
        "ratio": r["ratio"] or "adaptive",
        "audio": bool(r["audio"]),
        "status": r["status"],
        "error": r["error"],
        "price_usd": r["price_usd"],
        "favorite": bool(r["favorite"]),
        "created_at": r["created_at"],
        "video_url": f"/api/tasks/{r['id']}/video?token={tok}" if tok else None,
        "download_url": f"/api/tasks/{r['id']}/video?token={tok}&download=1" if tok else None,
    }


@app.patch("/api/tasks/{job_id}/favorite")
async def toggle_task_favorite(job_id: str, user: dict = Depends(current_user)):
    uid = int(user["id"])
    with db() as c:
        r = c.execute("SELECT favorite FROM jobs WHERE id=? AND user_id=?", (job_id, uid)).fetchone()
        if not r:
            raise HTTPException(404, "Задача не найдена")
        new_val = 0 if r["favorite"] else 1
        c.execute("UPDATE jobs SET favorite=?, updated_at=? WHERE id=?", (new_val, int(time.time()), job_id))
    return {"id": job_id, "favorite": bool(new_val)}


@app.delete("/api/tasks/{job_id}")
async def delete_task(job_id: str, user: dict = Depends(current_user)):
    uid = int(user["id"])
    with db() as c:
        r = c.execute("SELECT id, video_file FROM jobs WHERE id=? AND user_id=?", (job_id, uid)).fetchone()
        if not r:
            raise HTTPException(404, "Задача не найдена")
        ups = c.execute("SELECT id, video_file FROM upscales WHERE job_id=?", (job_id,)).fetchall()
        c.execute("DELETE FROM upscales WHERE job_id=?", (job_id,))
        c.execute("DELETE FROM media WHERE job_id=?", (job_id,))
        c.execute("DELETE FROM jobs WHERE id=?", (job_id,))

    if r["video_file"]:
        (VIDEO_DIR / r["video_file"]).unlink(missing_ok=True)
    for u in ups:
        if u["video_file"]:
            (VIDEO_DIR / u["video_file"]).unlink(missing_ok=True)
    udir = UPLOAD_DIR / job_id
    if udir.is_dir():
        for f in udir.iterdir():
            if f.is_file():
                f.unlink(missing_ok=True)
        with suppress(OSError):
            udir.rmdir()
    return {"ok": True}


def _media_download_response(path: Path, media_type: str, filename: str, download: int) -> FileResponse:
    headers = {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Expose-Headers": "Content-Disposition, Content-Length",
    }
    if download:
        headers["Content-Disposition"] = f'attachment; filename="{filename}"'
        headers["Cache-Control"] = "no-store"
        return FileResponse(path, media_type=media_type, filename=filename, headers=headers)
    return FileResponse(path, media_type=media_type, headers=headers)


@app.api_route("/api/tasks/{job_id}/video", methods=["GET", "HEAD"])
async def get_video(job_id: str, token: str = "", download: int = 0):
    with db() as c:
        r = c.execute("SELECT user_id, video_file, status FROM jobs WHERE id=?", (job_id,)).fetchone()
    if not r or r["status"] != "done" or not r["video_file"]:
        raise HTTPException(404, "Видео не найдено")
    check_media_token("vid", job_id, r["user_id"], token)
    path = VIDEO_DIR / r["video_file"]
    if not path.is_file():
        raise HTTPException(404, "Файл отсутствует")
    return _media_download_response(path, "video/mp4", f"lilmonako_{job_id[:8]}.mp4", download)


class SendTelegramBody(BaseModel):
    kind: str = "video"
    item_id: str = ""


@app.post("/api/media/send-telegram")
async def send_media_to_telegram(body: SendTelegramBody, user: dict = Depends(current_user)):
    uid = int(user["id"])
    kind = (body.kind or "video").strip().lower()
    iid = (body.item_id or "").strip()
    if not iid:
        raise HTTPException(400, "Не указан ID файла")
    if bot_instance is None:
        raise HTTPException(503, "Telegram-бот не подключён на сервере")

    if kind == "upscale":
        with db() as c:
            r = c.execute("SELECT video_file, target, status FROM upscales WHERE id=? AND user_id=?", (iid, uid)).fetchone()
        if not r or r["status"] != "done" or not r["video_file"]:
            raise HTTPException(404, "Апскейл не найден")
        path = VIDEO_DIR / r["video_file"]
        if not path.is_file():
            raise HTTPException(404, "Файл отсутствует")
        await notify_video(uid, path, f"Lilmonako {r['target'].upper()} · {iid[:8]}")
        return {"ok": True, "message": "Отправлено в чат Telegram"}

    if kind == "image":
        with db() as c:
            r = c.execute("SELECT image_file, prompt, status FROM images WHERE id=? AND user_id=?", (iid, uid)).fetchone()
        if not r or r["status"] != "done" or not r["image_file"]:
            raise HTTPException(404, "Изображение не найдено")
        path = IMAGE_DIR / r["image_file"]
        if not path.is_file():
            raise HTTPException(404, "Файл отсутствует")
        await notify_image(uid, path, f"Lilmonako · {(r['prompt'] or '')[:140]}")
        return {"ok": True, "message": "Отправлено в чат Telegram"}

    with db() as c:
        r = c.execute("SELECT video_file, prompt, status FROM jobs WHERE id=? AND user_id=?", (iid, uid)).fetchone()
    if not r or r["status"] != "done" or not r["video_file"]:
        raise HTTPException(404, "Видео не найдено")
    path = VIDEO_DIR / r["video_file"]
    if not path.is_file():
        raise HTTPException(404, "Файл отсутствует")
    await notify_video(uid, path, f"Lilmonako · {(r['prompt'] or '')[:140]}")
    return {"ok": True, "message": "Отправлено в чат Telegram"}


# ---------------------------------------------------------------- API: Прямой Видеоредактор, Вырезка Кадра и Склейка

@app.post("/api/editor/render")
async def editor_render(
    user: dict = Depends(current_user),
    job_id: str = Form(""),
    title: str = Form("Монтаж"),
    trim_start: float = Form(0.0),
    trim_end: float = Form(0.0),
    segments: str = Form("[]"),
    speed: float = Form(1.0),
    ratio: str = Form("keep"),
    lut: str = Form("none"),
    brightness: float = Form(0.0),
    contrast: float = Form(1.0),
    saturation: float = Form(1.0),
    warmth: float = Form(0.0),
    tint: float = Form(0.0),
    shadows: float = Form(0.0),
    highlights: float = Form(0.0),
    vignette: float = Form(0.0),
    grain: float = Form(0.0),
    video_volume: float = Form(1.0),
    audio_offset: float = Form(0.0),
    music_delay: float = Form(0.0),
    audio_volume: float = Form(1.0),
    audio_fade: int = Form(1),
    sfx_tracks: str = Form("[]"),
    overlay_tracks: str = Form("[]"),
    audio_tracks: str = Form("[]"),
    title_tracks: str = Form("[]"),
    fx_tracks: str = Form("[]"),
    watermark_cfg: str = Form("{}"),
    v1_clips: str = Form("[]"),
    video: UploadFile | None = File(default=None),
    audio: UploadFile | None = File(default=None),
    watermark: UploadFile | None = File(default=None),
    overlay_videos: list[UploadFile] = File(default=[]),
    extra_audios: list[UploadFile] = File(default=[]),
    v1_extra_videos: list[UploadFile] = File(default=[]),
):
    uid = int(user["id"])
    new_id = os.urandom(16).hex()
    tmp_dir = UPLOAD_DIR / f"edit_{new_id}"
    tmp_video: Path | None = None
    tmp_audio: Path | None = None
    out_file = VIDEO_DIR / f"{new_id}.mp4"

    parsed_segments: list[tuple[float, float]] = []
    try:
        raw_s = json.loads(segments or "[]")
        if isinstance(raw_s, list):
            for seg in raw_s[:12]:
                if isinstance(seg, (list, tuple)) and len(seg) == 2:
                    parsed_segments.append((float(seg[0]), float(seg[1])))
                elif isinstance(seg, dict) and "start" in seg and "end" in seg:
                    parsed_segments.append((float(seg["start"]), float(seg["end"])))
    except Exception:
        parsed_segments = []

    sfx_resolved: list[tuple[Path, float, float]] = []
    try:
        raw_sfx = json.loads(sfx_tracks or "[]")
        if isinstance(raw_sfx, list):
            for s in raw_sfx[:20]:
                if not isinstance(s, dict):
                    continue
                sp = resolve_sfx_path(uid, str(s.get("id") or ""))
                if sp and sp.is_file():
                    sfx_resolved.append((sp, max(0.0, float(s.get("time", 0.0))), max(0.05, min(2.0, float(s.get("volume", 1.0))))))
    except Exception:
        sfx_resolved = []

    try:
        src_path: Path | None = None
        if video and (video.filename or video.size):
            data = await video.read(MAX_FILE_BYTES + 1)
            if not data or len(data) > MAX_FILE_BYTES:
                raise HTTPException(400, "Видеофайл пуст или превышает лимит")
            tmp_dir.mkdir(parents=True, exist_ok=True)
            sfx = resolve_upload_suffix(video, "video") or ".mp4"
            tmp_video = tmp_dir / f"src{sfx}"
            tmp_video.write_bytes(data)
            src_path = tmp_video
        elif job_id:
            with db() as c:
                r = c.execute("SELECT video_file, status FROM jobs WHERE id=? AND user_id=?", (job_id, uid)).fetchone()
                up = c.execute(
                    "SELECT video_file FROM upscales WHERE job_id=? AND status='done' AND video_file IS NOT NULL "
                    "ORDER BY created_at DESC LIMIT 1",
                    (job_id,),
                ).fetchone()
            if not r or r["status"] != "done" or not r["video_file"]:
                raise HTTPException(404, "Исходное видео не найдено")
            cand = VIDEO_DIR / (up["video_file"] if up and (VIDEO_DIR / up["video_file"]).is_file() else r["video_file"])
            if cand.is_file():
                src_path = cand

        # Save uploaded extra V1 clips (for multi-clip V1 timeline)
        uploaded_v1_paths: list[Path] = []
        for idx_v1, up_v1 in enumerate(v1_extra_videos[:12]):
            if up_v1 and (up_v1.filename or up_v1.size):
                vdata = await up_v1.read(MAX_FILE_BYTES + 1)
                if vdata and len(vdata) <= MAX_FILE_BYTES:
                    tmp_dir.mkdir(parents=True, exist_ok=True)
                    vsfx = resolve_upload_suffix(up_v1, "video") or ".mp4"
                    vp = tmp_dir / f"v1_up_{idx_v1}{vsfx}"
                    vp.write_bytes(vdata)
                    uploaded_v1_paths.append(vp)

        v1_resolved: list[dict] = []
        try:
            raw_v1 = json.loads(v1_clips or "[]")
            if isinstance(raw_v1, list):
                for cl in raw_v1[:12]:
                    if not isinstance(cl, dict):
                        continue
                    cp: Path | None = None
                    st_type = str(cl.get("source_type") or "")
                    if st_type == "primary" and src_path:
                        cp = src_path
                    elif st_type == "upload":
                        u_idx = int(cl.get("upload_idx", -1))
                        if 0 <= u_idx < len(uploaded_v1_paths):
                            cp = uploaded_v1_paths[u_idx]
                    elif cl.get("job_id"):
                        cp = resolve_source_video(uid, str(cl["job_id"]))
                    if cp and cp.is_file():
                        v1_resolved.append({
                            "path": cp,
                            "start": max(0.0, float(cl.get("start", 0.0))),
                            "end": max(0.0, float(cl.get("end", 0.0))),
                            "transition": str(cl.get("transition") or "cut"),
                        })
        except Exception:
            v1_resolved = []

        if not src_path and not v1_resolved:
            raise HTTPException(400, "Выбери видео из галереи или загрузи MP4/MOV с компьютера")

        if audio and (audio.filename or audio.size):
            adata = await audio.read(MAX_FILE_BYTES + 1)
            if adata and len(adata) <= MAX_FILE_BYTES:
                tmp_dir.mkdir(parents=True, exist_ok=True)
                asfx = resolve_upload_suffix(audio, "audio") or ".audio"
                tmp_audio = tmp_dir / f"track{asfx}"
                tmp_audio.write_bytes(adata)

        # Save uploaded overlay videos (for V2 layers)
        uploaded_ov_paths: list[Path] = []
        for idx_ov, up_v in enumerate(overlay_videos[:6]):
            if up_v and (up_v.filename or up_v.size):
                vdata = await up_v.read(MAX_FILE_BYTES + 1)
                if vdata and len(vdata) <= MAX_FILE_BYTES:
                    tmp_dir.mkdir(parents=True, exist_ok=True)
                    vsfx = resolve_upload_suffix(up_v, "video") or ".mp4"
                    vp = tmp_dir / f"ov_{idx_ov}{vsfx}"
                    vp.write_bytes(vdata)
                    uploaded_ov_paths.append(vp)

        # Resolve overlay_tracks JSON
        overlay_resolved: list[dict] = []
        try:
            raw_ov = json.loads(overlay_tracks or "[]")
            if isinstance(raw_ov, list):
                for ov in raw_ov[:6]:
                    if not isinstance(ov, dict):
                        continue
                    ov_path: Path | None = None
                    if ov.get("source_type") == "upload":
                        u_idx = int(ov.get("upload_idx", -1))
                        if 0 <= u_idx < len(uploaded_ov_paths):
                            ov_path = uploaded_ov_paths[u_idx]
                    elif ov.get("job_id"):
                        ov_path = resolve_source_video(uid, str(ov["job_id"]))
                    if ov_path and ov_path.is_file():
                        overlay_resolved.append({
                            "path": ov_path,
                            "start": max(0.0, float(ov.get("start", 0.0))),
                            "trim_start": max(0.0, float(ov.get("trim_start", 0.0))),
                            "trim_end": max(0.0, float(ov.get("trim_end", 0.0))),
                            "mode": str(ov.get("mode") or "pip"),
                            "x": float(ov.get("x", 0.65)),
                            "y": float(ov.get("y", 0.08)),
                            "scale": float(ov.get("scale", 0.38)),
                            "opacity": float(ov.get("opacity", 1.0)),
                            "volume": float(ov.get("volume", 0.0)),
                        })
        except Exception:
            overlay_resolved = []

        # Save uploaded extra audio files (for dynamic multi-lane A1..A6)
        uploaded_aud_paths: list[Path] = []
        for idx_a, up_a in enumerate(extra_audios[:12]):
            if up_a and (up_a.filename or up_a.size):
                adata = await up_a.read(MAX_FILE_BYTES + 1)
                if adata and len(adata) <= MAX_FILE_BYTES:
                    tmp_dir.mkdir(parents=True, exist_ok=True)
                    asfx = resolve_upload_suffix(up_a, "audio") or ".audio"
                    ap = tmp_dir / f"ea_{idx_a}{asfx}"
                    ap.write_bytes(adata)
                    uploaded_aud_paths.append(ap)

        # Resolve unified dynamic audio_tracks JSON
        audio_resolved: list[dict] = []
        try:
            raw_at = json.loads(audio_tracks or "[]")
            if isinstance(raw_at, list):
                for at in raw_at[:24]:
                    if not isinstance(at, dict):
                        continue
                    ap: Path | None = None
                    if at.get("source_type") == "upload":
                        u_idx = int(at.get("upload_idx", -1))
                        if 0 <= u_idx < len(uploaded_aud_paths):
                            ap = uploaded_aud_paths[u_idx]
                    elif at.get("sfx_id"):
                        ap = resolve_sfx_path(uid, str(at["sfx_id"]))
                    if ap and ap.is_file():
                        audio_resolved.append({
                            "path": ap,
                            "time": max(0.0, float(at.get("time", 0.0))),
                            "offset": max(0.0, float(at.get("offset", 0.0))),
                            "duration": max(0.0, float(at.get("duration", 0.0) or 0.0)),
                            "volume": max(0.0, min(2.0, float(at.get("volume", 1.0)))),
                            "fade": bool(at.get("fade", False)),
                            "fade_in": max(0.0, min(10.0, float(at.get("fade_in", 0.0) or 0.0))),
                            "fade_out": max(0.0, min(10.0, float(at.get("fade_out", 0.0) or 0.0))),
                        })
        except Exception:
            audio_resolved = []

        # Resolve optional .cube 3D LUT, titles, FX hits & brand PNG watermark
        cube_lut_path = resolve_user_lut_path(uid, lut)
        parsed_titles: list[dict] = []
        try:
            rt = json.loads(title_tracks or "[]")
            if isinstance(rt, list):
                parsed_titles = [t for t in rt[:8] if isinstance(t, dict)]
        except Exception:
            parsed_titles = []

        parsed_fx: list[dict] = []
        try:
            rf = json.loads(fx_tracks or "[]")
            if isinstance(rf, list):
                parsed_fx = [f for f in rf[:12] if isinstance(f, dict)]
        except Exception:
            parsed_fx = []

        parsed_wm_cfg: dict = {}
        try:
            rw = json.loads(watermark_cfg or "{}")
            if isinstance(rw, dict):
                parsed_wm_cfg = rw
        except Exception:
            parsed_wm_cfg = {}

        tmp_wm: Path | None = None
        if watermark and (watermark.filename or watermark.size):
            wdata = await watermark.read(10 * 1024 * 1024 + 1)
            if wdata and len(wdata) <= 10 * 1024 * 1024:
                tmp_dir.mkdir(parents=True, exist_ok=True)
                wsfx = resolve_upload_suffix(watermark, "image") or ".png"
                tmp_wm = tmp_dir / f"watermark{wsfx}"
                tmp_wm.write_bytes(wdata)

        if parsed_titles:
            tmp_dir.mkdir(parents=True, exist_ok=True)

        async with get_ffmpeg_semaphore():
            eff_src = src_path
            eff_segments = parsed_segments or None
            eff_trim_start = trim_start
            eff_trim_end = trim_end
            if v1_resolved:
                has_multi_or_tr = len(v1_resolved) > 1 or any(c["transition"] != "cut" for c in v1_resolved) or (not eff_src)
                if has_multi_or_tr:
                    tmp_dir.mkdir(parents=True, exist_ok=True)
                    eff_src, assembled_d = await asyncio.to_thread(_assemble_v1_multiclip_sync, v1_resolved, tmp_dir, ratio)
                    eff_segments = [(0.0, assembled_d)]
                    eff_trim_start = 0.0
                    eff_trim_end = assembled_d

            final_dur = await asyncio.to_thread(
                _render_edited_video_sync,
                eff_src, out_file,
                eff_trim_start, eff_trim_end, eff_segments, speed, ratio,
                lut if lut in COLOR_LUTS else "none",
                brightness, contrast, saturation, warmth, tint, shadows, highlights, vignette, grain,
                video_volume, tmp_audio, audio_offset, music_delay, audio_volume, bool(audio_fade),
                sfx_resolved, overlay_resolved, audio_resolved,
                cube_lut_path, parsed_titles, parsed_fx, tmp_wm, parsed_wm_cfg, tmp_dir,
            )
    except HTTPException:
        out_file.unlink(missing_ok=True)
        raise
    except Exception as exc:
        out_file.unlink(missing_ok=True)
        raise HTTPException(500, str(exc))
    finally:
        if tmp_dir.is_dir():
            shutil.rmtree(tmp_dir, ignore_errors=True)

    now = int(time.time())
    clean_title = (title or "Монтаж").strip()[:180]
    out_ratio = ratio if ratio in VIDEO_RATIOS else "adaptive"
    with db() as c:
        c.execute(
            "INSERT INTO jobs(id,user_id,prompt,duration,resolution,ratio,engine,gen_mode,camera,camera_cues,audio,"
            "status,video_file,price_usd,favorite,created_at,updated_at) "
            "VALUES(?,?,?,?,?,?,?,?,?,?,?,'done',?,0,0,?,?)",
            (new_id, uid, clean_title, max(1, int(round(final_dur))), "1080P", out_ratio,
             "edit", "edit", "", "[]", 1, out_file.name, now, now),
        )

    await notify_video(uid, out_file, f"Монтаж готов: {clean_title}")
    tok = sign_video(new_id, uid)
    return {
        "id": new_id,
        "status": "done",
        "duration": max(1, int(round(final_dur))),
        "video_url": f"/api/tasks/{new_id}/video?token={tok}",
        "download_url": f"/api/tasks/{new_id}/video?token={tok}&download=1",
    }


@app.post("/api/tasks/{job_id}/extract-frame")
async def extract_last_frame(job_id: str, user: dict = Depends(current_user)):
    uid = int(user["id"])
    with db() as c:
        r = c.execute("SELECT * FROM jobs WHERE id=? AND user_id=?", (job_id, uid)).fetchone()
        up = c.execute(
            "SELECT video_file FROM upscales WHERE job_id=? AND status='done' AND video_file IS NOT NULL "
            "ORDER BY created_at DESC LIMIT 1",
            (job_id,),
        ).fetchone()
    if not r or r["status"] != "done" or not r["video_file"]:
        raise HTTPException(404, "Готовое видео не найдено")

    src_video = VIDEO_DIR / (up["video_file"] if up and (VIDEO_DIR / up["video_file"]).is_file() else r["video_file"])
    if not src_video.is_file():
        raise HTTPException(404, "Файл видео отсутствует")

    image_id = os.urandom(16).hex()
    out_png = IMAGE_DIR / f"{image_id}.png"
    try:
        await asyncio.to_thread(_extract_last_frame_sync, src_video, out_png)
    except Exception as exc:
        out_png.unlink(missing_ok=True)
        raise HTTPException(500, str(exc))

    now = int(time.time())
    prompt_label = f"Кадр: {(r['prompt'] or 'Видео')[:140]}"
    with db() as c:
        c.execute(
            "INSERT INTO images(id,user_id,prompt,tier,provider,model_used,aspect_ratio,resolution,"
            "status,image_file,mime_type,price_usd,favorite,created_at,updated_at) "
            "VALUES(?,?,?,?,?,?,?,?,?,?,?,?,0,?,?)",
            (image_id, uid, prompt_label, "standard", "frame", "last-frame",
             r["ratio"] or "auto", r["resolution"] or "1K", "done", out_png.name,
             "image/png", 0.0, now, now),
        )

    tok = sign_image(image_id, uid)
    return {
        "id": image_id,
        "kind": "image",
        "prompt": r["prompt"] or "",
        "image_url": f"/api/images/{image_id}/file?token={tok}",
        "download_url": f"/api/images/{image_id}/file?token={tok}&download=1",
    }


@app.post("/api/automontage")
async def create_automontage(
    user: dict = Depends(current_user),
    job_ids: str = Form("[]"),
    title: str = Form("Автомонтаж"),
    preset: str = Form("reels"),
    ratio: str = Form("9:16"),
    target_duration: float = Form(0.0),
    opt_beat_sync: int = Form(1),
    opt_camera: int = Form(1),
    opt_sfx: int = Form(1),
    opt_fx: int = Form(1),
    opt_color: int = Form(1),
    opt_subs: int = Form(0),
    opt_rec_tc: int = Form(0),
    sub_text: str = Form(""),
    lut: str = Form("auto"),
    files: list[UploadFile] = File(default=[]),
    music: UploadFile | None = File(default=None),
):
    uid = int(user["id"])
    preset_key = preset if preset in AUTOMONTAGE_PRESETS else "reels"
    pcfg = AUTOMONTAGE_PRESETS[preset_key]
    dims = {"16:9": (1280, 720), "9:16": (720, 1280), "1:1": (1080, 1080)}
    width, height = dims.get(ratio, (720, 1280))

    try:
        picked_ids = [str(x).strip() for x in json.loads(job_ids or "[]") if str(x).strip()]
    except Exception:
        picked_ids = []

    new_id = os.urandom(16).hex()
    work_dir = UPLOAD_DIR / f"am_{new_id}"
    out_file = VIDEO_DIR / f"{new_id}.mp4"
    sources: list[tuple[Path, str]] = []
    tmp_music: Path | None = None

    try:
        work_dir.mkdir(parents=True, exist_ok=True)
        # 1. Resolve gallery clips
        with db() as c:
            for jid in picked_ids[:12]:
                r = c.execute("SELECT video_file, status FROM jobs WHERE id=? AND user_id=?", (jid, uid)).fetchone()
                if r and r["status"] == "done" and r["video_file"]:
                    up = c.execute(
                        "SELECT video_file FROM upscales WHERE job_id=? AND status='done' AND video_file IS NOT NULL ORDER BY created_at DESC LIMIT 1",
                        (jid,),
                    ).fetchone()
                    p = VIDEO_DIR / (up["video_file"] if up and (VIDEO_DIR / up["video_file"]).is_file() else r["video_file"])
                    if p.is_file():
                        sources.append((p, "video"))

        # 2. Save uploaded video & image files
        for idx, upf in enumerate(files[:12]):
            if not upf or not (upf.filename or upf.size):
                continue
            data = await upf.read(MAX_FILE_BYTES + 1)
            if not data or len(data) > MAX_FILE_BYTES:
                continue
            ct = (upf.content_type or "").lower()
            sfx = Path(upf.filename or "").suffix.lower()
            is_img = ct.startswith("image/") or sfx in IMAGE_EXT
            ext = sfx if sfx else (".png" if is_img else ".mp4")
            dst = work_dir / f"up_{idx:02d}{ext}"
            dst.write_bytes(data)
            sources.append((dst, "image" if is_img else "video"))

        if not sources:
            raise HTTPException(400, "Загрузи хотя бы 1 видео/фото или выбери сцены из галереи")

        # 3. Optional music upload + beat detection
        if music and (music.filename or music.size):
            mdata = await music.read(MAX_FILE_BYTES + 1)
            if mdata and len(mdata) <= MAX_FILE_BYTES:
                msfx = resolve_upload_suffix(music, "audio") or ".mp3"
                tmp_music = work_dir / f"music{msfx}"
                tmp_music.write_bytes(mdata)

        beats: list[float] = []
        if tmp_music and opt_beat_sync:
            beats = await asyncio.to_thread(detect_audio_beats_sync, tmp_music, 60)

        # 4. Stage A + Stage B under FFmpeg semaphore so parallel renders never OOM Railway
        async with get_ffmpeg_semaphore():
            assembled, cut_times, total_dur = await asyncio.to_thread(
                _assemble_automontage_base_sync,
                sources, work_dir, width, height, pcfg,
                float(target_duration or 0.0), beats, bool(opt_camera),
                keep_clip_audio=(tmp_music is None),
            )

            # 5. Build FX Hits, Auto-SFX, Color Grade & Subtitles for Stage B master render
            fx_items: list[dict] = []
            if opt_fx and cut_times:
                fx_cycle = pcfg["fx_cycle"]
                for ci, ct_sec in enumerate(cut_times[:10]):
                    fk = fx_cycle[ci % len(fx_cycle)]
                    fx_items.append({"kind": fk, "time": max(0.0, ct_sec - 0.06), "duration": 0.24 if fk == "flash" else 0.32})

            audio_items: list[dict] = []
            if tmp_music:
                audio_items.append({"path": tmp_music, "time": 0.0, "offset": 0.0, "volume": 0.95, "fade": True})

            if opt_sfx and cut_times:
                cut_sfx_p = resolve_sfx_path(uid, pcfg["cut_sfx"])
                drop_sfx_p = resolve_sfx_path(uid, pcfg["drop_sfx"])
                mid_idx = len(cut_times) // 2
                for ci, ct_sec in enumerate(cut_times[:8]):
                    if ci == mid_idx and drop_sfx_p:
                        audio_items.append({"path": drop_sfx_p, "time": max(0.0, ct_sec - 0.05), "offset": 0.0, "volume": 0.85, "fade": False})
                    elif cut_sfx_p:
                        audio_items.append({"path": cut_sfx_p, "time": max(0.0, ct_sec - 0.16), "offset": 0.0, "volume": 0.65, "fade": False})

            title_items: list[dict] = []
            if opt_subs:
                raw_lines = [ln.strip() for ln in re.split(r"[\n;|]+", sub_text or "") if ln.strip()]
                if raw_lines:
                    slot_d = total_dur / len(raw_lines)
                    for li, ln in enumerate(raw_lines[:8]):
                        title_items.append({
                            "style": pcfg["sub_style"],
                            "text": ln[:80],
                            "pos": "bottom",
                            "color": "white",
                            "size": 5.2,
                            "start": round(li * slot_d + 0.08, 2),
                            "duration": round(max(0.6, slot_d - 0.14), 2),
                        })
                else:
                    tr_src = tmp_music or assembled
                    ai_caps = await transcribe_audio_gemini(tr_src, total_dur)
                    for cap in ai_caps[:8]:
                        title_items.append({
                            "style": pcfg["sub_style"],
                            "text": cap["text"],
                            "pos": "bottom",
                            "color": "white",
                            "size": 5.2,
                            "start": cap["start"],
                            "duration": cap["duration"],
                        })

            if opt_rec_tc:
                title_items.append({"style": "rec_tc", "text": "", "pos": "corner_tl", "color": "white", "size": 3.2, "start": 0.0, "duration": total_dur})

            use_lut = "none"
            cube_path = None
            if opt_color:
                chosen = pcfg["lut"] if (not lut or lut == "auto") else lut
                if chosen.startswith("cube_"):
                    cube_path = resolve_user_lut_path(uid, chosen)
                elif chosen in COLOR_LUTS:
                    use_lut = chosen

            # 6. Stage B: Master render via proven FFmpeg pipeline
            final_dur = await asyncio.to_thread(
                _render_edited_video_sync,
                assembled, out_file,
                0.0, total_dur, [(0.0, total_dur)], 1.0, ratio,
                use_lut,
                0.0, 1.0, 1.0, 0.0, 0.0, 0.0, 0.0,
                pcfg["vig"] if opt_color else 0.0,
                pcfg["grain"] if opt_color else 0.0,
                0.25 if tmp_music else 1.0,
                None, 0.0, 0.0, 0.0, False,
                None, None, audio_items,
                cube_path, title_items, fx_items, None, None, work_dir,
            )
    except HTTPException:
        out_file.unlink(missing_ok=True)
        raise
    except Exception as exc:
        out_file.unlink(missing_ok=True)
        raise HTTPException(500, str(exc))
    finally:
        if work_dir.is_dir():
            shutil.rmtree(work_dir, ignore_errors=True)

    now = int(time.time())
    clean_title = f"{(title or 'Автомонтаж').strip()[:140]} · {pcfg['label']}"
    with db() as c:
        c.execute(
            "INSERT INTO jobs(id,user_id,prompt,duration,resolution,ratio,engine,gen_mode,camera,camera_cues,audio,"
            "status,video_file,price_usd,favorite,created_at,updated_at) "
            "VALUES(?,?,?,?,?,?,?,?,?,?,?,'done',?,0,0,?,?)",
            (new_id, uid, clean_title, max(1, int(round(final_dur))), "1080P", ratio,
             "edit", "edit", "", "[]", 1, out_file.name, now, now),
        )

    await notify_video(uid, out_file, f"Автомонтаж готов: {clean_title}")
    tok = sign_video(new_id, uid)
    return {
        "id": new_id,
        "status": "done",
        "duration": max(1, int(round(final_dur))),
        "cuts": len(cut_times) + 1,
        "beats_found": len(beats),
        "video_url": f"/api/tasks/{new_id}/video?token={tok}",
        "download_url": f"/api/tasks/{new_id}/video?token={tok}&download=1",
    }


@app.post("/api/stitch")
async def stitch_clips(
    user: dict = Depends(current_user),
    job_ids: str = Form(...),
    title: str = Form("Склеенный клип"),
    ratio: str = Form("16:9"),
    audio: UploadFile | None = File(default=None),
):
    uid = int(user["id"])
    try:
        ids = [str(x).strip() for x in json.loads(job_ids) if str(x).strip()]
    except Exception:
        ids = [x.strip() for x in job_ids.split(",") if x.strip()]

    if len(ids) < 2:
        raise HTTPException(400, "Выбери минимум 2 готовых видео")
    if len(ids) > 10:
        raise HTTPException(400, "Максимум 10 клипов за одну склейку")

    dims = {"16:9": (1280, 720), "9:16": (720, 1280), "1:1": (1080, 1080), "4:3": (1280, 960), "3:4": (960, 1280)}
    width, height = dims.get(ratio, (1280, 720))

    clip_paths: list[Path] = []
    with db() as c:
        for jid in ids:
            r = c.execute("SELECT video_file, status FROM jobs WHERE id=? AND user_id=?", (jid, uid)).fetchone()
            if not r or r["status"] != "done" or not r["video_file"]:
                raise HTTPException(400, f"Видео {jid[:8]} не готово")
            up = c.execute(
                "SELECT video_file FROM upscales WHERE job_id=? AND status='done' AND video_file IS NOT NULL "
                "ORDER BY created_at DESC LIMIT 1",
                (jid,),
            ).fetchone()
            p = VIDEO_DIR / (up["video_file"] if up and (VIDEO_DIR / up["video_file"]).is_file() else r["video_file"])
            if not p.is_file():
                raise HTTPException(404, f"Файл клипа {jid[:8]} отсутствует")
            clip_paths.append(p)

    new_id = os.urandom(16).hex()
    tmp_audio: Path | None = None
    out_file = VIDEO_DIR / f"{new_id}.mp4"
    try:
        if audio and (audio.filename or audio.size):
            data = await audio.read(MAX_FILE_BYTES + 1)
            if data and len(data) <= MAX_FILE_BYTES:
                sfx = resolve_upload_suffix(audio, "audio") or ".audio"
                tdir = UPLOAD_DIR / new_id
                tdir.mkdir(parents=True, exist_ok=True)
                tmp_audio = tdir / f"music{sfx}"
                tmp_audio.write_bytes(data)

        async with get_ffmpeg_semaphore():
            total_dur = await asyncio.to_thread(_stitch_videos_sync, clip_paths, out_file, tmp_audio, width, height)
    except Exception as exc:
        out_file.unlink(missing_ok=True)
        raise HTTPException(500, str(exc))
    finally:
        if tmp_audio:
            tmp_audio.unlink(missing_ok=True)
            with suppress(OSError):
                tmp_audio.parent.rmdir()

    now = int(time.time())
    prompt_text = f"{(title or 'Склеенный клип').strip()[:180]} ({len(ids)} сцен)"
    with db() as c:
        c.execute(
            "INSERT INTO jobs(id,user_id,prompt,duration,resolution,ratio,engine,gen_mode,camera,camera_cues,audio,"
            "status,video_file,price_usd,favorite,created_at,updated_at) "
            "VALUES(?,?,?,?,?,?,?,?,?,?,?,'done',?,0,0,?,?)",
            (new_id, uid, prompt_text, max(1, int(round(total_dur))), "720P", ratio,
             "stitch", "stitch", "", "[]", 1, out_file.name, now, now),
        )

    await notify_video(uid, out_file, f"Склейка готова: {prompt_text}")
    tok = sign_video(new_id, uid)
    return {
        "id": new_id,
        "status": "done",
        "duration": max(1, int(round(total_dur))),
        "video_url": f"/api/tasks/{new_id}/video?token={tok}",
        "download_url": f"/api/tasks/{new_id}/video?token={tok}&download=1",
    }


# ---------------------------------------------------------------- API: Апскейл

@app.post("/api/tasks/{job_id}/upscale", status_code=202)
async def create_upscale(job_id: str, user: dict = Depends(current_user), target: str = Form("1080p")):
    uid = int(user["id"])
    if not get_fal_key():
        raise HTTPException(503, "Апскейл не настроен: добавь FAL_KEY в настройках или Railway")
    if target not in UPSCALE_TARGETS:
        raise HTTPException(400, f"Недопустимая цель: {target}")
    with db() as c:
        r = c.execute("SELECT * FROM jobs WHERE id=? AND user_id=?", (job_id, uid)).fetchone()
    if not r or r["status"] != "done" or not r["video_file"]:
        raise HTTPException(400, "Видео не готово")
    with db() as c:
        exists = c.execute(
            "SELECT id FROM upscales WHERE job_id=? AND target=? AND status IN ('queued','running')",
            (job_id, target),
        ).fetchone()
    if exists:
        raise HTTPException(409, "Апскейл уже идёт")

    upscale_id = os.urandom(16).hex()
    price = estimate_upscale_price(target, int(r["duration"]))
    now = int(time.time())
    with db() as c:
        c.execute(
            "INSERT INTO upscales(id,job_id,user_id,target,status,price_usd,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)",
            (upscale_id, job_id, uid, target, "queued", price, now, now),
        )
    if upscale_queue is not None:
        upscale_queue.put_nowait(upscale_id)
    return {"id": upscale_id, "status": "queued", "price_usd": price}


@app.get("/api/upscales/{upscale_id}")
async def get_upscale(upscale_id: str, user: dict = Depends(current_user)):
    uid = int(user["id"])
    with db() as c:
        r = c.execute("SELECT * FROM upscales WHERE id=? AND user_id=?", (upscale_id, uid)).fetchone()
    if not r:
        raise HTTPException(404, "Апскейл не найден")
    tok = sign_upscale(r["id"], uid) if r["video_file"] else None
    return {
        "id": r["id"], "job_id": r["job_id"], "target": r["target"], "status": r["status"],
        "error": r["error"], "price_usd": r["price_usd"], "created_at": r["created_at"],
        "video_url": f"/api/upscales/{r['id']}/video?token={tok}" if tok else None,
        "download_url": f"/api/upscales/{r['id']}/video?token={tok}&download=1" if tok else None,
    }


@app.api_route("/api/upscales/{upscale_id}/video", methods=["GET", "HEAD"])
async def get_upscale_video(upscale_id: str, token: str = "", download: int = 0):
    with db() as c:
        r = c.execute("SELECT user_id, video_file, target, status FROM upscales WHERE id=?", (upscale_id,)).fetchone()
    if not r or r["status"] != "done" or not r["video_file"]:
        raise HTTPException(404, "Видео не найдено")
    check_media_token("up", upscale_id, r["user_id"], token)
    path = VIDEO_DIR / r["video_file"]
    if not path.is_file():
        raise HTTPException(404, "Файл отсутствует")
    return _media_download_response(path, "video/mp4", f"lilmonako_{r['target']}_{upscale_id[:8]}.mp4", download)


# ---------------------------------------------------------------- API: Nano Banana

@app.post("/api/images", status_code=202)
async def create_image(
    user: dict = Depends(current_user),
    prompt: str = Form(""),
    tier: str = Form("standard"),
    provider: str = Form("auto"),
    aspect_ratio: str = Form("auto"),
    resolution: str = Form("1K"),
    source_image_ids: str = Form(""),
    photos: list[UploadFile] = File(default=[]),
):
    uid = int(user["id"])
    prompt = prompt.strip()
    if not get_prorouter_key() and not get_gemini_key() and not get_fal_key():
        raise HTTPException(503, "Фотостудия не настроена: добавь PROROUTER_API_KEY (Seedream), GEMINI_API_KEY или FAL_KEY")
    if not prompt:
        raise HTTPException(400, "Напиши промпт")
    if tier not in ("standard", "pro", "seedream") or provider not in ("auto", "gemini", "fal", "prorouter"):
        raise HTTPException(400, "Недопустимые параметры")
    if aspect_ratio not in NANO_ASPECT_RATIOS or resolution not in NANO_RESOLUTIONS:
        raise HTTPException(400, "Недопустимый формат или разрешение")

    linked_imgs = resolve_source_images(uid, source_image_ids)
    if len(photos) + len(linked_imgs) > 6:
        raise HTTPException(400, "Максимум 6 референсов")

    image_id = os.urandom(16).hex()
    ref_dir = UPLOAD_DIR / f"img_{image_id}"
    saved: list[Path] = []
    try:
        if photos or linked_imgs:
            ref_dir.mkdir(parents=True, exist_ok=True)
        for src in linked_imgs:
            dest = ref_dir / (os.urandom(16).hex() + src.suffix.lower())
            dest.write_bytes(src.read_bytes())
            saved.append(dest)
        for f in photos:
            sfx = resolve_upload_suffix(f, "image")
            if sfx not in IMAGE_EXT:
                raise HTTPException(415, f"Неподдерживаемый формат фото: {sfx}")
            data = await f.read(MAX_FILE_BYTES + 1)
            if not data or len(data) > MAX_FILE_BYTES:
                raise HTTPException(400, "Пустой или слишком большой файл")
            dest = ref_dir / (os.urandom(16).hex() + sfx)
            dest.write_bytes(data)
            saved.append(dest)

        if tier == "seedream" or provider == "prorouter":
            price = 0.08 if resolution == "4K" else NANO_PRICES.get("seedream", 0.05)
        else:
            price = 0.24 if (tier == "pro" and resolution == "4K") else NANO_PRICES.get(tier, 0.04)
        now = int(time.time())
        with db() as c:
            c.execute(
                "INSERT INTO images(id,user_id,prompt,tier,provider,aspect_ratio,resolution,"
                "status,price_usd,favorite,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,0,?,?)",
                (image_id, uid, prompt, tier, provider, aspect_ratio, resolution, "queued", price, now, now),
            )
            if saved:
                c.executemany("INSERT INTO image_refs(image_id,path) VALUES(?,?)", [(image_id, str(p)) for p in saved])
        if image_queue is not None:
            image_queue.put_nowait(image_id)
    except Exception:
        for p in saved:
            p.unlink(missing_ok=True)
        raise
    return {"id": image_id, "status": "queued", "price_usd": price}


@app.get("/api/images")
async def list_images(user: dict = Depends(current_user)):
    uid = int(user["id"])
    with db() as c:
        rows = c.execute("SELECT * FROM images WHERE user_id=? ORDER BY created_at DESC LIMIT 80", (uid,)).fetchall()
    out = []
    for r in rows:
        tok = sign_image(r["id"], uid) if r["image_file"] else None
        out.append({
            "id": r["id"], "kind": "image", "prompt": r["prompt"], "tier": r["tier"],
            "provider": r["provider"], "model_used": r["model_used"], "aspect_ratio": r["aspect_ratio"],
            "resolution": r["resolution"], "status": r["status"], "note": r["note"], "error": r["error"],
            "price_usd": r["price_usd"], "favorite": bool(r["favorite"]), "created_at": r["created_at"],
            "image_url": f"/api/images/{r['id']}/file?token={tok}" if tok else None,
            "download_url": f"/api/images/{r['id']}/file?token={tok}&download=1" if tok else None,
        })
    return out


@app.get("/api/images/{image_id}")
async def get_image_job(image_id: str, user: dict = Depends(current_user)):
    uid = int(user["id"])
    with db() as c:
        r = c.execute("SELECT * FROM images WHERE id=? AND user_id=?", (image_id, uid)).fetchone()
    if not r:
        raise HTTPException(404, "Изображение не найдено")
    tok = sign_image(r["id"], uid) if r["image_file"] else None
    return {
        "id": r["id"], "kind": "image", "prompt": r["prompt"], "tier": r["tier"],
        "provider": r["provider"], "model_used": r["model_used"], "aspect_ratio": r["aspect_ratio"],
        "resolution": r["resolution"], "status": r["status"], "note": r["note"], "error": r["error"],
        "price_usd": r["price_usd"], "favorite": bool(r["favorite"]), "created_at": r["created_at"],
        "image_url": f"/api/images/{r['id']}/file?token={tok}" if tok else None,
        "download_url": f"/api/images/{r['id']}/file?token={tok}&download=1" if tok else None,
    }


@app.patch("/api/images/{image_id}/favorite")
async def toggle_image_favorite(image_id: str, user: dict = Depends(current_user)):
    uid = int(user["id"])
    with db() as c:
        r = c.execute("SELECT favorite FROM images WHERE id=? AND user_id=?", (image_id, uid)).fetchone()
        if not r:
            raise HTTPException(404, "Не найдено")
        new_val = 0 if r["favorite"] else 1
        c.execute("UPDATE images SET favorite=?, updated_at=? WHERE id=?", (new_val, int(time.time()), image_id))
    return {"id": image_id, "favorite": bool(new_val)}


@app.delete("/api/images/{image_id}")
async def delete_image_job(image_id: str, user: dict = Depends(current_user)):
    uid = int(user["id"])
    with db() as c:
        r = c.execute("SELECT id, image_file FROM images WHERE id=? AND user_id=?", (image_id, uid)).fetchone()
        if not r:
            raise HTTPException(404, "Не найдено")
        c.execute("DELETE FROM image_refs WHERE image_id=?", (image_id,))
        c.execute("DELETE FROM images WHERE id=?", (image_id,))
    if r["image_file"]:
        (IMAGE_DIR / r["image_file"]).unlink(missing_ok=True)
    rdir = UPLOAD_DIR / f"img_{image_id}"
    if rdir.is_dir():
        shutil.rmtree(rdir, ignore_errors=True)
    return {"ok": True}


@app.api_route("/api/images/{image_id}/file", methods=["GET", "HEAD"])
async def get_image_file(image_id: str, token: str = "", download: int = 0):
    with db() as c:
        r = c.execute("SELECT user_id, image_file, mime_type, status FROM images WHERE id=?", (image_id,)).fetchone()
    if not r or r["status"] != "done" or not r["image_file"]:
        raise HTTPException(404, "Изображение не найдено")
    check_media_token("img", image_id, r["user_id"], token)
    path = IMAGE_DIR / r["image_file"]
    if not path.is_file():
        raise HTTPException(404, "Файл отсутствует")
    mt = r["mime_type"] or guess_image_mime(path)
    return _media_download_response(path, mt, f"lilmonako_img_{image_id[:8]}{path.suffix}", download)


# ---------------------------------------------------------------- API: AI-Режиссёр (Gemini)

DIRECTOR_STYLES = {
    "cinematic": "кинематографичный фильм 35mm, глубокий свет, кинооптика, плавная операторская работа",
    "music_video": "вирусный музыкальный клип, динамичные переходы камеры, неон и драматичный ритм",
    "commercial": "премиальный рекламный ролик люксового бренда, идеальная композиция, студийный свет",
    "anime": "высокобюджетное полнометражное аниме, выразительный свет, детализация фонов и динамика",
    "surreal": "сюрреалистичный арт-хаус, смелая визуальная метафора, необычные текстуры и свет",
}


@app.post("/api/ai/director")
async def ai_director(
    user: dict = Depends(current_user),
    idea: str = Form(""),
    mode: str = Form("video_prompt"),
    style: str = Form("cinematic"),
    engine: str = Form("happywan"),
    camera_cues: str = Form("[]"),
    duration: int = Form(5),
    source_image_ids: str = Form(""),
    photos: list[UploadFile] = File(default=[]),
):
    gem_key = get_gemini_key()
    if not gem_key:
        raise HTTPException(503, "Добавь GEMINI_API_KEY через кнопку «Настройки» (шестерёнка сверху) или в Railway Variables")
    uid = int(user["id"])
    idea = idea.strip()
    style_desc = DIRECTOR_STYLES.get(style, DIRECTOR_STYLES["cinematic"])
    cam_ctx = compose_prompt_with_camera("", "", camera_cues)
    eng_name = VIDEO_ENGINES.get(engine, VIDEO_ENGINES["happywan"])["name"]
    linked_imgs = resolve_source_images(uid, source_image_ids)

    parts: list[dict] = []
    cnt = 0
    for src in linked_imgs[:3]:
        parts.append({"inlineData": {"mimeType": guess_image_mime(src), "data": base64.b64encode(src.read_bytes()).decode("ascii")}})
        cnt += 1
    for f in photos[: max(0, 3 - cnt)]:
        sfx = resolve_upload_suffix(f, "image")
        if sfx not in IMAGE_EXT:
            continue
        data = await f.read(10 * 1024 * 1024)
        if not data:
            continue
        parts.append({"inlineData": {"mimeType": guess_image_mime(Path("x" + sfx)), "data": base64.b64encode(data).decode("ascii")}})
        cnt += 1

    if not idea and cnt == 0:
        raise HTTPException(400, "Напиши идею или прикрепи фото")

    cam_note = f"\nЗапланированная хореография камеры: {cam_ctx}" if cam_ctx else ""
    if mode == "ideas":
        instruction = (
            f"Ты — кинорежиссёр AI-продакшна под модель {eng_name}. Стиль: {style_desc}. Длительность: {duration}с.{cam_note}\n"
            f"Идея: {idea or 'по референс-фото'}.\n"
            'Верни СТРОГО JSON: {"ideas": [{"title": "название (3-5 слов, рус)", '
            '"prompt": "детальный кинопромпт (англ, 65-115 слов, без лишних штампов, с чёткой визуальной динамикой)", "note": "пояснение (1 предл, рус)"}]} (ровно 3 идеи).'
        )
    elif mode == "image_prompt":
        instruction = (
            f"Ты — арт-директор для Nano Banana. Стиль: {style_desc}.\n"
            f"Запрос: {idea or 'кинематографичный ключевой кадр по референсам'}.\n"
            'Верни СТРОГО JSON: {"prompt": "детальный промпт (англ)", "tip": "комментарий (1-2 предл, рус)"}'
        )
    else:
        instruction = (
            f"Ты — режиссёр-постановщик под модель {eng_name}. Стиль: {style_desc}. Длительность: {duration}с.{cam_note}\n"
            f"Идея: {idea or 'оживи референс-фото'}.\n"
            "Если указана хореография камеры — органично встрой её и переходы между планами прямо в режиссёрский промпт так, чтобы видео-нейросеть идеально считала смену планов и свет.\n"
            'Верни СТРОГО JSON: {"prompt": "режиссёрский видео-промпт (англ, 75-140 слов)", "tip": "комментарий (1-2 предл, рус)"}'
        )
    parts.append({"text": instruction})

    url = f"{GEMINI_API_BASE}/models/{GEMINI_TEXT_MODEL}:generateContent"
    async with httpx.AsyncClient(timeout=60) as client:
        r = await client.post(
            url,
            headers={"x-goog-api-key": gem_key, "Content-Type": "application/json"},
            json={"contents": [{"role": "user", "parts": parts}], "generationConfig": {"responseMimeType": "application/json", "temperature": 0.8}},
        )
    if r.status_code >= 400:
        raise HTTPException(502, f"Gemini Director {r.status_code}: {r.text[:300]}")

    text_out = "".join(
        part.get("text", "")
        for cand in (r.json().get("candidates") or [])
        for part in ((cand.get("content") or {}).get("parts") or [])
    ).strip()
    if text_out.startswith("```"):
        text_out = text_out.strip("`")
        if text_out.lower().startswith("json"):
            text_out = text_out[4:].strip()
    try:
        return json.loads(text_out)
    except Exception:
        return {"ideas": [{"title": "Концепт", "prompt": text_out, "note": ""}]} if mode == "ideas" else {"prompt": text_out, "tip": "Промпт улучшен"}


app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
