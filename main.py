import asyncio
import base64
import hashlib
import hmac
import json
import os
import secrets
import shutil
import sqlite3
import subprocess
import time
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
    Response,
    UploadFile,
)
from fastapi.responses import FileResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

# ---------------------------------------------------------------- настройки

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = Path(os.getenv("DATA_DIR", str(BASE_DIR / "data"))).resolve()
UPLOAD_DIR = DATA_DIR / "uploads"
VIDEO_DIR = DATA_DIR / "videos"
IMAGE_DIR = DATA_DIR / "images"
DB_PATH = DATA_DIR / "app.sqlite3"
STATIC_DIR = BASE_DIR / "static"

BOT_TOKEN = os.getenv("BOT_TOKEN", "").strip()
DASHSCOPE_API_KEY = os.getenv("DASHSCOPE_API_KEY", "").strip()
WORKSPACE_ID = os.getenv("ALIBABA_WORKSPACE_ID", "").strip()
REGION = os.getenv("ALIBABA_REGION", "ap-southeast-1").strip()
MODEL = os.getenv("HAPPYWAN_MODEL", "happywan-prime").strip()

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
MAX_TOTAL_BYTES = int(os.getenv("MAX_TOTAL_BYTES", str(90 * 1024 * 1024)))
MAX_FILES = int(os.getenv("MAX_FILES", "10"))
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
NANO_PRICES = {"standard": 0.04, "pro": 0.14}
NANO_FAL_POLL_SECONDS = 3
NANO_FAL_POLL_ATTEMPTS = 90

CLEANUP_AGE_DAYS = int(os.getenv("CLEANUP_AGE_DAYS", "7"))
CLEANUP_INTERVAL_SECONDS = 3600

RESOLUTIONS = ["480P", "720P", "1080P"]
VIDEO_RATIOS = ["adaptive", "9:16", "16:9", "1:1", "3:4", "4:3", "21:9"]

VIDEO_ENGINES = {
    "happywan": {
        "name": "HappyWan Prime",
        "min_duration": 2,
        "max_duration": 45,
        "default_duration": 5,
        "prices": {"480P": 0.068, "720P": 0.14, "1080P": 0.28},
        "modes": [
            {"id": "r2v", "label": "Референс → Видео", "hint": "Фото + музыка + сценарий"},
            {"id": "t2v", "label": "Текст → Видео", "hint": "Генерация с нуля по описанию"},
            {"id": "v2v_edit", "label": "Видео → Редакт", "hint": "Пересборка исходного видео"},
            {"id": "extend", "label": "Продление видео", "hint": "Продолжение загруженного клипа"},
        ],
    },
    "kling": {
        "name": "Kling 3.0 Pro",
        "min_duration": 3,
        "max_duration": 15,
        "default_duration": 5,
        "prices": {"480P": 0.12, "720P": 0.14, "1080P": 0.16},
        "modes": [
            {"id": "i2v", "label": "Кадр А → Б", "hint": "Стартовый и финальный кадры"},
            {"id": "t2v", "label": "Текст → Видео", "hint": "Киногенерация по тексту"},
            {"id": "v2v_edit", "label": "Видео → Видео", "hint": "Kling O1 Edit по исходному видео"},
            {"id": "r2v", "label": "Референс → Видео", "hint": "Kling O1 с референсами @Image1"},
        ],
    },
    "seedance": {
        "name": "Seedance 2.0",
        "min_duration": 4,
        "max_duration": 12,
        "default_duration": 5,
        "prices": {"480P": 0.06, "720P": 0.10, "1080P": 0.18},
        "modes": [
            {"id": "i2v", "label": "Кадр А → Б", "hint": "Анимация от первого к последнему кадру"},
            {"id": "t2v", "label": "Текст → Видео", "hint": "Сцена с нативным звуком"},
            {"id": "r2v", "label": "Референс → Видео", "hint": "Фото, видео и музыка (@Image1 / @Audio1)"},
        ],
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

COLOR_LUTS = {
    "none":       {"b": 0.0,   "c": 1.0,  "s": 1.0,  "warm": 0,   "vig": 0,  "rs": 0.0,  "bs": 0.0,  "rh": 0.0,  "bh": 0.0},
    "kodak2383":  {"b": 0.01,  "c": 1.14, "s": 1.08, "warm": 14,  "vig": 22, "rs": -0.04,"bs": 0.06, "rh": 0.08, "bh": -0.04},
    "teal_orange":{"b": 0.0,   "c": 1.18, "s": 1.18, "warm": 10,  "vig": 25, "rs": -0.10,"bs": 0.14, "rh": 0.12, "bh": -0.08},
    "noir":       {"b": -0.02, "c": 1.32, "s": 0.0,  "warm": 0,   "vig": 42, "rs": 0.0,  "bs": 0.0,  "rh": 0.0,  "bh": 0.0},
    "cyber":      {"b": 0.0,   "c": 1.16, "s": 1.30, "warm": -18, "vig": 20, "rs": -0.06,"bs": 0.14, "rh": 0.06, "bh": 0.12},
    "golden":     {"b": 0.03,  "c": 1.08, "s": 1.15, "warm": 32,  "vig": 28, "rs": 0.06, "bs": -0.05,"rh": 0.14, "bh": -0.10},
}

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
        ]
        for col, sql in migrations:
            if col not in cols:
                c.execute(sql)


def fail_job(job_id: str, error: str) -> None:
    with db() as c:
        c.execute(
            "UPDATE jobs SET status='failed', error=?, updated_at=? WHERE id=?",
            (error[:1000], int(time.time()), job_id),
        )


def fail_upscale(upscale_id: str, error: str) -> None:
    with db() as c:
        c.execute(
            "UPDATE upscales SET status='failed', error=?, updated_at=? WHERE id=?",
            (error[:1000], int(time.time()), upscale_id),
        )


def fail_image(image_id: str, error: str) -> None:
    with db() as c:
        c.execute(
            "UPDATE images SET status='failed', error=?, updated_at=? WHERE id=?",
            (error[:1000], int(time.time()), image_id),
        )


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
    speed: float,
    ratio: str,
    lut: str,
    brightness: float,
    contrast: float,
    saturation: float,
    warmth: float,
    vignette: float,
    video_volume: float,
    audio_path: Path | None,
    audio_offset: float,
    audio_volume: float,
    audio_fade: bool,
) -> float:
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise RuntimeError("ffmpeg не найден на сервере")

    orig_dur = probe_media_duration(src_video) or 5.0
    t_start = max(0.0, min(trim_start, max(0.0, orig_dur - 0.2)))
    t_end = orig_dur if trim_end <= t_start else min(trim_end, orig_dur)
    clip_dur = max(0.3, t_end - t_start)
    spd = max(0.5, min(2.0, speed))
    final_dur = max(0.3, clip_dur / spd)

    # Combine LUT base + user fine-tune adjustments
    base = COLOR_LUTS.get(lut, COLOR_LUTS["none"])
    b = max(-0.45, min(0.45, base["b"] + brightness))
    c = max(0.5, min(1.8, base["c"] * contrast))
    s = max(0.0, min(2.4, base["s"] * saturation)) if base["s"] > 0 else 0.0
    total_warm = max(-100.0, min(100.0, base["warm"] + warmth)) / 100.0
    total_vig = max(0.0, min(100.0, base["vig"] + vignette))

    vf_parts: list[str] = []
    if abs(spd - 1.0) > 0.01:
        vf_parts.append(f"setpts=PTS/{spd:.3f}")

    dims = {
        "16:9": (1280, 720),
        "9:16": (720, 1280),
        "1:1": (1080, 1080),
        "4:3": (1280, 960),
        "3:4": (960, 1280),
    }
    if ratio in dims:
        w, h = dims[ratio]
        vf_parts.append(f"scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h}")
    else:
        vf_parts.append("scale=trunc(iw/2)*2:trunc(ih/2)*2")

    if abs(b) > 0.005 or abs(c - 1.0) > 0.01 or abs(s - 1.0) > 0.01:
        vf_parts.append(f"eq=brightness={b:.3f}:contrast={c:.3f}:saturation={s:.3f}")

    rs = max(-0.5, min(0.5, base["rs"] + total_warm * 0.14))
    bs = max(-0.5, min(0.5, base["bs"] - total_warm * 0.14))
    rh = max(-0.5, min(0.5, base["rh"] + total_warm * 0.18))
    bh = max(-0.5, min(0.5, base["bh"] - total_warm * 0.18))
    if any(abs(v) > 0.005 for v in (rs, bs, rh, bh)):
        vf_parts.append(f"colorbalance=rs={rs:.3f}:bs={bs:.3f}:rh={rh:.3f}:bh={bh:.3f}")

    if total_vig > 1.0:
        angle = 0.25 + (total_vig / 100.0) * 1.15
        vf_parts.append(f"vignette=angle={angle:.3f}")

    vf_parts.append("format=yuv420p")
    vf_chain = ",".join(vf_parts)

    has_orig_audio = _has_audio_stream(src_video)
    use_orig_audio = has_orig_audio and video_volume > 0.01
    use_ext_audio = audio_path is not None and audio_path.is_file() and audio_volume > 0.01

    cmd = [ffmpeg, "-y", "-v", "error", "-ss", f"{t_start:.3f}", "-t", f"{clip_dur:.3f}", "-i", str(src_video)]
    if use_ext_audio:
        a_off = max(0.0, audio_offset)
        cmd += ["-ss", f"{a_off:.3f}", "-t", f"{final_dur:.3f}", "-i", str(audio_path)]

    filter_complex_parts = [f"[0:v]{vf_chain}[vout]"]
    audio_map = None

    fade_out_st = max(0.0, final_dur - 0.9)
    fade_expr = f",afade=t=in:st=0:d=0.4,afade=t=out:st={fade_out_st:.2f}:d=0.9" if (audio_fade and final_dur > 1.6) else ""

    if use_orig_audio and use_ext_audio:
        orig_af = f"volume={video_volume:.2f}"
        if abs(spd - 1.0) > 0.01:
            orig_af += f",{_build_atempo_chain(spd)}"
        ext_af = f"volume={audio_volume:.2f}{fade_expr}"
        filter_complex_parts.append(f"[0:a]{orig_af}[a0]")
        filter_complex_parts.append(f"[1:a]{ext_af}[a1]")
        filter_complex_parts.append("[a0][a1]amix=inputs=2:duration=first:dropout_transition=2:normalize=0[aout]")
        audio_map = "[aout]"
    elif use_ext_audio:
        filter_complex_parts.append(f"[1:a]volume={audio_volume:.2f}{fade_expr},apad[aout]")
        audio_map = "[aout]"
    elif use_orig_audio:
        orig_af = f"volume={video_volume:.2f}"
        if abs(spd - 1.0) > 0.01:
            orig_af += f",{_build_atempo_chain(spd)}"
        orig_af += fade_expr
        filter_complex_parts.append(f"[0:a]{orig_af}[aout]")
        audio_map = "[aout]"

    cmd += ["-filter_complex", ";".join(filter_complex_parts), "-map", "[vout]"]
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
        raise RuntimeError(f"Ошибка рендера монтажа: {(res.stderr or '')[:280]}")
    return probe_media_duration(out_mp4) or final_dur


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

async def notify_video(chat_id: int, video_file: Path, caption: str) -> None:
    if bot_instance is None:
        return
    try:
        size = video_file.stat().st_size
        if size > 45 * 1024 * 1024:
            return
        await bot_instance.send_video(
            chat_id=chat_id,
            video=BufferedInputFile(video_file.read_bytes(), filename=video_file.name),
            caption=caption[:1000],
        )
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
    return {"Authorization": f"Key {FAL_KEY}"}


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


def compose_prompt_with_camera(prompt: str, camera: str, camera_cues_raw: str = "[]") -> str:
    p = (prompt or "").strip()
    cue_lines: list[str] = []

    try:
        cues = json.loads(camera_cues_raw or "[]")
        if isinstance(cues, list):
            for c in cues:
                if not isinstance(c, dict):
                    continue
                mv = str(c.get("move") or "")
                desc = CAMERA_PRESETS.get(mv, "")
                if not desc:
                    continue
                st = float(c.get("start", 0))
                en = float(c.get("end", st + 3))
                cue_lines.append(f"[{_fmt_ts(st)}-{_fmt_ts(en)}] Camera: {desc}.")
    except Exception:
        pass

    if not cue_lines and camera:
        desc = CAMERA_PRESETS.get(camera, "")
        if desc:
            cue_lines.append(f"Camera motion: {desc}.")

    cam_block = " ".join(cue_lines)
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


async def run_happywan_job(job: dict) -> bytes:
    if not DASHSCOPE_API_KEY or not WORKSPACE_ID:
        raise RuntimeError("Ключ Alibaba Cloud не настроен: DASHSCOPE_API_KEY / ALIBABA_WORKSPACE_ID")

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


async def run_kling_job(job: dict) -> bytes:
    if not FAL_KEY:
        raise RuntimeError("Для Kling 3.0 нужен FAL_KEY в Railway Variables")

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
    if not FAL_KEY:
        raise RuntimeError("Для Seedance 2.0 нужен FAL_KEY в Railway Variables")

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
            label = "Kling 3.0 Pro"
        elif engine == "seedance":
            video_bytes = await run_seedance_job(job)
            label = "Seedance 2.0"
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
    if not FAL_KEY:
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
    r = await client.post(
        url, headers={"x-goog-api-key": GEMINI_API_KEY, "Content-Type": "application/json"},
        json=payload, timeout=180,
    )
    if r.status_code == 400 and "imageConfig" in gen_cfg:
        gen_cfg.pop("imageConfig", None)
        r = await client.post(
            url, headers={"x-goog-api-key": GEMINI_API_KEY, "Content-Type": "application/json"},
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


async def process_image(image_id: str) -> None:
    with db() as c:
        row = c.execute("SELECT * FROM images WHERE id=?", (image_id,)).fetchone()
        ref_rows = c.execute("SELECT path FROM image_refs WHERE image_id=? ORDER BY id", (image_id,)).fetchall()
    if not row or row["status"] in ("done", "failed"):
        return
    item = dict(row)
    ref_paths = [Path(r["path"]) for r in ref_rows]
    if not GEMINI_API_KEY and not FAL_KEY:
        fail_image(image_id, "Nano Banana не настроен: добавь GEMINI_API_KEY или FAL_KEY")
        return

    with db() as c:
        c.execute("UPDATE images SET status='running', updated_at=? WHERE id=?", (int(time.time()), image_id))

    try:
        pref = item["provider"] or "auto"
        tier = item["tier"] or "standard"
        ar = item["aspect_ratio"] or "auto"
        res = item["resolution"] or "1K"

        order = ["gemini"] if pref == "gemini" else (["fal"] if pref == "fal" else (
            (["gemini"] if GEMINI_API_KEY else []) + (["fal"] if FAL_KEY else [])
        ))

        last_err: Exception | None = None
        used_provider = model_used = note = ""
        img_bytes: bytes | None = None
        mime_type = "image/png"

        async with httpx.AsyncClient(timeout=240) as client:
            for prov in order:
                try:
                    if prov == "gemini":
                        if not GEMINI_API_KEY:
                            raise RuntimeError("GEMINI_API_KEY не задан")
                        img_bytes, mime_type, model_used, note = await generate_nano_gemini(
                            client, item["prompt"], ref_paths, tier, ar, res
                        )
                        used_provider = "gemini"
                        break
                    else:
                        if not FAL_KEY:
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

        await notify_image(
            item["user_id"], out_file,
            f"Nano Banana ({'Pro' if tier == 'pro' else 'Flash'})\n{item['prompt'][:220]}",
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
        InlineKeyboardButton(text="Открыть Lilmonako Studio", web_app=WebAppInfo(url=f"{PUBLIC_URL}/")),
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
            menu_button=MenuButtonWebApp(text="Студия", web_app=WebAppInfo(url=f"{PUBLIC_URL}/"))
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
            await dp.stop_polling()
            with suppress(asyncio.CancelledError):
                await polling_task
        if bot_instance is not None:
            await bot_instance.session.close()


# ---------------------------------------------------------------- FastAPI

app = FastAPI(title="Lilmonako Studio Pro 4.0", lifespan=lifespan)


@app.get("/health")
async def health():
    return {
        "ok": True,
        "version": "4.0",
        "happywan": bool(DASHSCOPE_API_KEY and WORKSPACE_ID),
        "kling": bool(FAL_KEY),
        "seedance": bool(FAL_KEY),
        "nano_banana": bool(GEMINI_API_KEY or FAL_KEY),
        "director": bool(GEMINI_API_KEY),
        "upscale": bool(FAL_KEY),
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

    nano_providers = (["gemini"] if GEMINI_API_KEY else []) + (["fal"] if FAL_KEY else [])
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
            "happywan": {**VIDEO_ENGINES["happywan"], "enabled": bool(DASHSCOPE_API_KEY and WORKSPACE_ID)},
            "kling": {**VIDEO_ENGINES["kling"], "enabled": bool(FAL_KEY)},
            "seedance": {**VIDEO_ENGINES["seedance"], "enabled": bool(FAL_KEY)},
        },
        "max_files": MAX_FILES,
        "max_prompt": MAX_PROMPT_CHARS,
        "jobs_count": jrow["n"],
        "images_count": irow["n"],
        "spent_usd": round((jrow["s"] or 0) + (irow["s"] or 0) + (urow["s"] or 0), 2),
        "happywan_enabled": bool(DASHSCOPE_API_KEY and WORKSPACE_ID),
        "kling_enabled": bool(FAL_KEY),
        "seedance_enabled": bool(FAL_KEY),
        "upscale_enabled": bool(FAL_KEY),
        "upscale_targets": list(UPSCALE_TARGETS.keys()),
        "nano_banana_enabled": bool(nano_providers),
        "nano_banana_providers": nano_providers,
        "nano_aspect_ratios": NANO_ASPECT_RATIOS,
        "nano_resolutions": NANO_RESOLUTIONS,
        "nano_prices": NANO_PRICES,
        "director_enabled": bool(GEMINI_API_KEY),
        "ffmpeg_enabled": bool(shutil.which("ffmpeg")),
    }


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


@app.post("/api/tasks", status_code=202)
async def create_task(
    user: dict = Depends(current_user),
    prompt: str = Form(""),
    engine: str = Form("happywan"),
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
    uid = int(user["id"])
    prompt = prompt.strip()
    engine = (engine or "happywan").strip().lower()
    gen_mode = (gen_mode or "r2v").strip().lower()
    if engine not in VIDEO_ENGINES:
        raise HTTPException(400, f"Неизвестный движок: {engine}")
    if gen_mode not in VALID_GEN_MODES:
        gen_mode = "r2v"

    eng_cfg = VIDEO_ENGINES[engine]
    if engine == "happywan" and (not DASHSCOPE_API_KEY or not WORKSPACE_ID):
        raise HTTPException(503, "HappyWan не настроен: нужны DASHSCOPE_API_KEY и ALIBABA_WORKSPACE_ID")
    if engine in ("kling", "seedance") and not FAL_KEY:
        raise HTTPException(503, f"Для {eng_cfg['name']} нужен FAL_KEY в Railway Variables")

    if duration < eng_cfg["min_duration"] or duration > eng_cfg["max_duration"]:
        raise HTTPException(400, f"Для {eng_cfg['name']} длительность от {eng_cfg['min_duration']} до {eng_cfg['max_duration']} сек")
    if resolution not in RESOLUTIONS:
        raise HTTPException(400, "Недопустимое разрешение")
    if ratio not in VIDEO_RATIOS:
        raise HTTPException(400, f"Недопустимое соотношение сторон: {ratio}")
    if camera not in CAMERA_PRESETS:
        camera = ""
    if len(prompt) > MAX_PROMPT_CHARS:
        raise HTTPException(400, f"Промпт длиннее {MAX_PROMPT_CHARS} символов")

    # Validate camera_cues JSON
    clean_cues: list[dict] = []
    try:
        parsed_cues = json.loads(camera_cues or "[]")
        if isinstance(parsed_cues, list):
            for c in parsed_cues[:6]:
                if isinstance(c, dict) and str(c.get("move", "")) in CAMERA_PRESETS and c.get("move"):
                    st = max(0.0, min(float(duration), float(c.get("start", 0))))
                    en = max(st + 0.5, min(float(duration), float(c.get("end", duration))))
                    clean_cues.append({"move": str(c["move"]), "start": round(st, 1), "end": round(en, 1)})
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

        price = round(eng_cfg["prices"][resolution] * duration, 2)
        now = int(time.time())
        cues_json = json.dumps(clean_cues, ensure_ascii=False)

        with db() as c:
            c.execute(
                "INSERT INTO jobs(id,user_id,prompt,duration,resolution,ratio,engine,gen_mode,camera,camera_cues,audio,"
                "status,price_usd,favorite,created_at,updated_at) "
                "VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,0,?,?)",
                (job_id, uid, prompt, duration, resolution, ratio, engine, gen_mode, camera, cues_json,
                 int(bool(audio)), "queued", price, now, now),
            )
            c.executemany("INSERT INTO media(job_id,path,kind) VALUES(?,?,?)", [(job_id, str(p), k) for p, k in records])

        if video_queue is not None:
            video_queue.put_nowait(job_id)
    except Exception:
        for p in saved:
            p.unlink(missing_ok=True)
        raise

    return {"id": job_id, "engine": engine, "gen_mode": gen_mode, "status": "queued", "price_usd": price}


@app.get("/api/tasks")
async def list_tasks(user: dict = Depends(current_user)):
    uid = int(user["id"])
    with db() as c:
        rows = c.execute(
            "SELECT id,prompt,duration,resolution,ratio,engine,gen_mode,camera,camera_cues,audio,status,error,"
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


@app.get("/api/tasks/{job_id}/video")
async def get_video(job_id: str, token: str = "", download: int = 0):
    with db() as c:
        r = c.execute("SELECT user_id, video_file, status FROM jobs WHERE id=?", (job_id,)).fetchone()
    if not r or r["status"] != "done" or not r["video_file"]:
        raise HTTPException(404, "Видео не найдено")
    check_media_token("vid", job_id, r["user_id"], token)
    path = VIDEO_DIR / r["video_file"]
    if not path.is_file():
        raise HTTPException(404, "Файл отсутствует")
    if download:
        return FileResponse(path, media_type="video/mp4", filename=f"lilmonako_{job_id[:8]}.mp4")
    return FileResponse(path, media_type="video/mp4")


# ---------------------------------------------------------------- API: Прямой Видеоредактор, Вырезка Кадра и Склейка

@app.post("/api/editor/render")
async def editor_render(
    user: dict = Depends(current_user),
    job_id: str = Form(""),
    title: str = Form("Монтаж"),
    trim_start: float = Form(0.0),
    trim_end: float = Form(0.0),
    speed: float = Form(1.0),
    ratio: str = Form("keep"),
    lut: str = Form("none"),
    brightness: float = Form(0.0),
    contrast: float = Form(1.0),
    saturation: float = Form(1.0),
    warmth: float = Form(0.0),
    vignette: float = Form(0.0),
    video_volume: float = Form(1.0),
    audio_offset: float = Form(0.0),
    audio_volume: float = Form(1.0),
    audio_fade: int = Form(1),
    video: UploadFile | None = File(default=None),
    audio: UploadFile | None = File(default=None),
):
    uid = int(user["id"])
    new_id = os.urandom(16).hex()
    tmp_dir = UPLOAD_DIR / f"edit_{new_id}"
    tmp_video: Path | None = None
    tmp_audio: Path | None = None
    out_file = VIDEO_DIR / f"{new_id}.mp4"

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

        if not src_path:
            raise HTTPException(400, "Выбери видео из галереи или загрузи MP4/MOV с компьютера")

        if audio and (audio.filename or audio.size):
            adata = await audio.read(MAX_FILE_BYTES + 1)
            if adata and len(adata) <= MAX_FILE_BYTES:
                tmp_dir.mkdir(parents=True, exist_ok=True)
                asfx = resolve_upload_suffix(audio, "audio") or ".audio"
                tmp_audio = tmp_dir / f"track{asfx}"
                tmp_audio.write_bytes(adata)

        final_dur = await asyncio.to_thread(
            _render_edited_video_sync,
            src_path, out_file,
            trim_start, trim_end, speed, ratio,
            lut if lut in COLOR_LUTS else "none",
            brightness, contrast, saturation, warmth, vignette,
            video_volume, tmp_audio, audio_offset, audio_volume, bool(audio_fade),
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
    if not FAL_KEY:
        raise HTTPException(503, "Апскейл не настроен: добавь FAL_KEY")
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


@app.get("/api/upscales/{upscale_id}/video")
async def get_upscale_video(upscale_id: str, token: str = "", download: int = 0):
    with db() as c:
        r = c.execute("SELECT user_id, video_file, target, status FROM upscales WHERE id=?", (upscale_id,)).fetchone()
    if not r or r["status"] != "done" or not r["video_file"]:
        raise HTTPException(404, "Видео не найдено")
    check_media_token("up", upscale_id, r["user_id"], token)
    path = VIDEO_DIR / r["video_file"]
    if not path.is_file():
        raise HTTPException(404, "Файл отсутствует")
    if download:
        return FileResponse(path, media_type="video/mp4", filename=f"lilmonako_{r['target']}_{upscale_id[:8]}.mp4")
    return FileResponse(path, media_type="video/mp4")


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
    if not GEMINI_API_KEY and not FAL_KEY:
        raise HTTPException(503, "Nano Banana не настроен: добавь GEMINI_API_KEY или FAL_KEY")
    if not prompt:
        raise HTTPException(400, "Напиши промпт")
    if tier not in ("standard", "pro") or provider not in ("auto", "gemini", "fal"):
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


@app.get("/api/images/{image_id}/file")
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
    if download:
        return FileResponse(path, media_type=mt, filename=f"lilmonako_img_{image_id[:8]}{path.suffix}")
    return FileResponse(path, media_type=mt)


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
    duration: int = Form(5),
    source_image_ids: str = Form(""),
    photos: list[UploadFile] = File(default=[]),
):
    if not GEMINI_API_KEY:
        raise HTTPException(503, "Добавь GEMINI_API_KEY в Railway Variables для AI-режиссёра")
    uid = int(user["id"])
    idea = idea.strip()
    style_desc = DIRECTOR_STYLES.get(style, DIRECTOR_STYLES["cinematic"])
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

    if mode == "ideas":
        instruction = (
            f"Ты — кинорежиссёр AI-продакшна. Стиль: {style_desc}. Длительность: {duration}с.\n"
            f"Идея: {idea or 'по референс-фото'}.\n"
            'Верни СТРОГО JSON: {"ideas": [{"title": "название (3-5 слов, рус)", '
            '"prompt": "детальный кинопромпт (англ, 60-110 слов)", "note": "пояснение (1 предл, рус)"}]} (ровно 3 идеи).'
        )
    elif mode == "image_prompt":
        instruction = (
            f"Ты — арт-директор для Nano Banana. Стиль: {style_desc}.\n"
            f"Запрос: {idea or 'кинематографичный ключевой кадр по референсам'}.\n"
            'Верни СТРОГО JSON: {"prompt": "детальный промпт (англ)", "tip": "комментарий (1-2 предл, рус)"}'
        )
    else:
        instruction = (
            f"Ты — режиссёр-постановщик (HappyWan / Kling / Seedance). Стиль: {style_desc}. Длительность: {duration}с.\n"
            f"Идея: {idea or 'оживи референс-фото'}.\n"
            'Верни СТРОГО JSON: {"prompt": "режиссёрский видео-промпт (англ, 70-130 слов)", "tip": "комментарий (1-2 предл, рус)"}'
        )
    parts.append({"text": instruction})

    url = f"{GEMINI_API_BASE}/models/{GEMINI_TEXT_MODEL}:generateContent"
    async with httpx.AsyncClient(timeout=60) as client:
        r = await client.post(
            url,
            headers={"x-goog-api-key": GEMINI_API_KEY, "Content-Type": "application/json"},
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
