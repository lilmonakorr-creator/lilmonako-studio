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

# fal.ai (SeedVR2 upscale + Nano Banana + Kling 3.0 Pro + ByteDance Seedance 2.0)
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
KLING_FALLBACK_T2V = "fal-ai/kling-video/v2.6/pro/text-to-video"
KLING_FALLBACK_I2V = "fal-ai/kling-video/v2.6/pro/image-to-video"

SEEDANCE_T2V_MODEL = os.getenv("SEEDANCE_T2V_MODEL", "bytedance/seedance-2.0/text-to-video").strip()
SEEDANCE_I2V_MODEL = os.getenv("SEEDANCE_I2V_MODEL", "bytedance/seedance-2.0/image-to-video").strip()
SEEDANCE_FALLBACK_T2V = "fal-ai/bytedance/seedance/v1.5/pro/text-to-video"
SEEDANCE_FALLBACK_I2V = "fal-ai/bytedance/seedance/v1.5/pro/image-to-video"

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

MAX_FILE_BYTES = int(os.getenv("MAX_FILE_BYTES", str(30 * 1024 * 1024)))
MAX_TOTAL_BYTES = int(os.getenv("MAX_TOTAL_BYTES", str(60 * 1024 * 1024)))
MAX_FILES = int(os.getenv("MAX_FILES", "10"))
MAX_AUTH_AGE = 24 * 60 * 60

MIN_DURATION = 2
MAX_DURATION = 45
MAX_PROMPT_CHARS = int(os.getenv("MAX_PROMPT_CHARS", "20000"))

POLL_SECONDS = 12
POLL_ATTEMPTS = 240
FAL_VIDEO_POLL_SECONDS = 5
FAL_VIDEO_POLL_ATTEMPTS = 220

# апскейл
UPSCALE_POLL_SECONDS = 10
UPSCALE_POLL_ATTEMPTS = 180
UPSCALE_TARGETS = {"1080p": "1080p", "1440p": "1440p", "2160p": "2160p"}
UPSCALE_MP_PRICE = 0.001
UPSCALE_DEFAULT_FPS = 24

# Nano Banana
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
        "supports_audio_ref": True,
        "supports_end_frame": False,
    },
    "kling": {
        "name": "Kling 3.0 Pro",
        "min_duration": 3,
        "max_duration": 15,
        "default_duration": 5,
        "prices": {"480P": 0.12, "720P": 0.14, "1080P": 0.16},
        "supports_audio_ref": False,
        "supports_end_frame": True,
    },
    "seedance": {
        "name": "Seedance 2.0",
        "min_duration": 4,
        "max_duration": 12,
        "default_duration": 5,
        "prices": {"480P": 0.06, "720P": 0.10, "1080P": 0.18},
        "supports_audio_ref": False,
        "supports_end_frame": True,
    },
}
PRICE_PER_SECOND = VIDEO_ENGINES["happywan"]["prices"]

# Конструктор камеры (Higgsfield-style presets)
CAMERA_PRESETS = {
    "": "",
    "dolly_in": "Camera motion: slow, steady cinematic dolly-in toward the subject with shallow depth of field.",
    "orbit_360": "Camera motion: smooth 360-degree orbital arc tracking smoothly around the subject.",
    "fpv_drone": "Camera motion: dynamic high-speed FPV cinema drone fly-through with banking turns and strong depth parallax.",
    "crash_zoom": "Camera motion: sudden dramatic cinema crash-zoom snapping tightly onto the focal subject.",
    "crane_up": "Camera motion: sweeping jib crane rise upward revealing the grand scale of the environment.",
    "handheld": "Camera motion: intimate naturalistic handheld 35mm documentary camera with subtle organic micro-motion.",
    "bullet_time": "Camera motion: ultra-slow-motion bullet-time arc gliding through frozen mid-air motion and particles.",
    "tracking_side": "Camera motion: crisp lateral Steadicam tracking shot moving smoothly parallel to the subject.",
}

IMAGE_EXT = {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".gif"}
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
                camera TEXT NOT NULL DEFAULT '',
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
        """)

        cols = {r["name"] for r in c.execute("PRAGMA table_info(jobs)").fetchall()}
        if "price_usd" not in cols:
            c.execute("ALTER TABLE jobs ADD COLUMN price_usd REAL NOT NULL DEFAULT 0")
        if "favorite" not in cols:
            c.execute("ALTER TABLE jobs ADD COLUMN favorite INTEGER NOT NULL DEFAULT 0")
        if "ratio" not in cols:
            c.execute("ALTER TABLE jobs ADD COLUMN ratio TEXT NOT NULL DEFAULT 'adaptive'")
        if "engine" not in cols:
            c.execute("ALTER TABLE jobs ADD COLUMN engine TEXT NOT NULL DEFAULT 'happywan'")
        if "camera" not in cols:
            c.execute("ALTER TABLE jobs ADD COLUMN camera TEXT NOT NULL DEFAULT ''")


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
        "first_name": first_name or "Студия",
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
            "first_name": "Creator (Dev)",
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
    allowed = IMAGE_EXT if kind == "image" else AUDIO_EXT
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
            capture_output=True,
            text=True,
            timeout=20,
        )
        if res.returncode == 0 and res.stdout.strip():
            return float(res.stdout.strip())
    except Exception:
        pass
    return None


def probe_audio_duration(path: Path) -> float | None:
    return probe_media_duration(path)


def _convert_audio_sync(src: Path, out_mp3: Path, max_sec: int = MAX_AUDIO_SECONDS) -> Path:
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        if src.suffix.lower() in HAPPYWAN_NATIVE_AUDIO:
            return src
        raise RuntimeError(f"Формат {src.suffix} требует ffmpeg на сервере для конвертации в MP3")

    cmd = [
        ffmpeg, "-y", "-v", "error",
        "-i", str(src),
        "-vn",
        "-t", str(max_sec),
        "-ac", "2",
        "-ar", "44100",
        "-b:a", "192k",
        "-f", "mp3",
        str(out_mp3),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
    if res.returncode != 0 or not out_mp3.is_file() or out_mp3.stat().st_size == 0:
        err = (res.stderr or "").strip()[:260]
        raise RuntimeError(f"Не удалось обработать аудиофайл: {err or 'ffmpeg error'}")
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

    # Сначала пробуем вытянуть кадр за 0.15с до конца, при ошибке — первый кадр
    for cmd in (
        [ffmpeg, "-y", "-v", "error", "-sseof", "-0.15", "-i", str(video_path), "-update", "1", "-frames:v", "1", str(out_png)],
        [ffmpeg, "-y", "-v", "error", "-i", str(video_path), "-frames:v", "1", str(out_png)],
    ):
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=60)
        if res.returncode == 0 and out_png.is_file() and out_png.stat().st_size > 0:
            return
    raise RuntimeError("Не удалось извлечь последний кадр из видео")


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
            capture_output=True,
            text=True,
            timeout=15,
        )
        return res.returncode == 0 and "audio" in (res.stdout or "")
    except Exception:
        return False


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
                "-i", str(list_txt),
                "-c", "copy",
                "-movflags", "+faststart",
                str(merged),
            ],
            capture_output=True,
            text=True,
            timeout=240,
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
                    "-i", str(merged),
                    "-i", str(audio_path),
                    "-map", "0:v:0", "-map", "1:a:0",
                    "-c:v", "copy",
                    "-c:a", "aac", "-b:a", "192k",
                    "-af", af,
                    "-shortest",
                    "-movflags", "+faststart",
                    str(out_mp4),
                ],
                capture_output=True,
                text=True,
                timeout=240,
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
            print(f"video too big for Telegram chat ({size} bytes): {video_file.name}")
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


# ---------------------------------------------------------------- генерация видео (HappyWan + Kling 3.0 + Seedance 2.0)

def compose_prompt_with_camera(prompt: str, camera: str) -> str:
    cam_text = CAMERA_PRESETS.get(camera or "", "")
    p = (prompt or "").strip()
    if cam_text and p:
        return f"{p}\n\n{cam_text}"
    return p or cam_text


def load_job_media_paths(job_id: str) -> tuple[list[Path], Path | None, list[Path]]:
    images: list[Path] = []
    end_image: Path | None = None
    audios: list[Path] = []
    with db() as c:
        rows = c.execute(
            "SELECT path, kind FROM media WHERE job_id=? ORDER BY id", (job_id,)
        ).fetchall()
    for m in rows:
        p = Path(m["path"])
        if not p.is_file():
            continue
        if m["kind"] == "end_image":
            end_image = p
        elif m["kind"] == "image":
            images.append(p)
        else:
            audios.append(p)
    return images, end_image, audios


def load_media_b64(job_id: str) -> list[dict]:
    images, end_img, audios = load_job_media_paths(job_id)
    media: list[dict] = []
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
    final_prompt = compose_prompt_with_camera(job["prompt"], job.get("camera", ""))

    async with httpx.AsyncClient(timeout=300) as client:
        if not task_id:
            media = load_media_b64(job_id)
            input_obj: dict = {}
            if final_prompt:
                input_obj["prompt"] = final_prompt
            if media:
                input_obj["media"] = media

            payload = {
                "model": MODEL,
                "input": input_obj,
                "parameters": {
                    "reference_task_type": "reference" if media else "auto",
                    "resolution": job["resolution"],
                    "ratio": job.get("ratio") or "adaptive",
                    "duration": job["duration"],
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

    images, end_img, _ = load_job_media_paths(job["id"])
    final_prompt = compose_prompt_with_camera(job["prompt"], job.get("camera", ""))
    dur = str(max(3, min(15, int(job["duration"]))))
    raw_ratio = job.get("ratio") or "16:9"
    kling_ratio = raw_ratio if raw_ratio in ("16:9", "9:16", "1:1") else ("9:16" if raw_ratio == "3:4" else "16:9")

    async with httpx.AsyncClient(timeout=600) as client:
        payload: dict = {
            "prompt": final_prompt or "Smooth cinematic motion with natural lighting",
            "duration": dur,
            "generate_audio": bool(job["audio"]),
        }
        if images:
            start_url = await fal_upload_file(client, images[0], guess_image_mime(images[0]))
            payload["start_image_url"] = start_url
            if end_img:
                payload["end_image_url"] = await fal_upload_file(client, end_img, guess_image_mime(end_img))
            endpoints = [KLING_I2V_MODEL, KLING_FALLBACK_I2V]
        else:
            payload["aspect_ratio"] = kling_ratio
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

    images, end_img, _ = load_job_media_paths(job["id"])
    final_prompt = compose_prompt_with_camera(job["prompt"], job.get("camera", ""))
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
        if images:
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
            c.execute(
                "UPDATE jobs SET status='running', updated_at=? WHERE id=?",
                (int(time.time()), job_id),
            )

    try:
        if engine == "kling":
            video_bytes = await run_kling_job(job)
            label = "⚡ Kling 3.0 Pro"
        elif engine == "seedance":
            video_bytes = await run_seedance_job(job)
            label = "🌊 Seedance 2.0"
        else:
            video_bytes = await run_happywan_job(job)
            label = "🎬 HappyWan"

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


# ---------------------------------------------------------------- апскейл (fal.ai SeedVR2)

def estimate_upscale_price(target: str, seconds: int, fps: int = UPSCALE_DEFAULT_FPS) -> float:
    width, height = {
        "1080p": (1920, 1080),
        "1440p": (2560, 1440),
        "2160p": (3840, 2160),
    }[target]
    frames = max(1, int(seconds * fps))
    price = (width * height * frames) / 1_000_000 * UPSCALE_MP_PRICE
    return round(price, 2)


async def process_upscale(upscale_id: str) -> None:
    with db() as c:
        row = c.execute("SELECT * FROM upscales WHERE id=?", (upscale_id,)).fetchone()
        job_row = (
            c.execute("SELECT * FROM jobs WHERE id=?", (row["job_id"],)).fetchone()
            if row else None
        )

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
        c.execute(
            "UPDATE upscales SET status='running', updated_at=? WHERE id=?",
            (int(time.time()), upscale_id),
        )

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
                request_id = sent.get("request_id")
                status_url = sent.get("status_url")
                response_url = sent.get("response_url")
                if not status_url:
                    raise RuntimeError(f"fal: неожиданный ответ {sent}")

                with db() as c:
                    c.execute(
                        "UPDATE upscales SET request_id=?, status_url=?, response_url=?, "
                        "updated_at=? WHERE id=?",
                        (request_id, status_url, response_url, int(time.time()), upscale_id),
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
                raise RuntimeError("fal: апскейл не завершился за отведённое время")

            rr = await client.get(response_url, headers=fal_auth())
            if rr.status_code >= 400:
                raise RuntimeError(f"fal result {rr.status_code}: {rr.text[:300]}")

            result = rr.json()
            out_url = (result.get("video") or {}).get("url")
            if not out_url:
                raise RuntimeError(f"fal: нет ссылки на результат {result}")

            vr = await client.get(out_url, timeout=600)
            vr.raise_for_status()
            out_file = VIDEO_DIR / f"{upscale_id}.mp4"
            out_file.write_bytes(vr.content)

        await notify_video(job["user_id"], out_file, f"✨ Видео улучшено до {up['target']}")

        with db() as c:
            c.execute(
                "UPDATE upscales SET status='done', video_file=?, error=NULL, "
                "updated_at=? WHERE id=?",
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
        if not p.is_file():
            continue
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

    payload = {
        "contents": [{"role": "user", "parts": parts}],
        "generationConfig": gen_cfg,
    }

    url = f"{GEMINI_API_BASE}/models/{model_id}:generateContent"
    r = await client.post(
        url,
        headers={"x-goog-api-key": GEMINI_API_KEY, "Content-Type": "application/json"},
        json=payload,
        timeout=180,
    )
    if r.status_code == 400 and "imageConfig" in gen_cfg:
        gen_cfg.pop("imageConfig", None)
        r = await client.post(
            url,
            headers={"x-goog-api-key": GEMINI_API_KEY, "Content-Type": "application/json"},
            json=payload,
            timeout=180,
        )
    if r.status_code >= 400:
        raise RuntimeError(f"Gemini {r.status_code}: {r.text[:400]}")

    data = r.json()
    candidates = data.get("candidates") or []
    img_bytes: bytes | None = None
    mime_type = "image/png"
    notes: list[str] = []

    for cand in candidates:
        content = cand.get("content") or {}
        for part in content.get("parts") or []:
            if "text" in part and part["text"]:
                notes.append(part["text"].strip())
            inline = part.get("inlineData") or part.get("inline_data")
            if inline and inline.get("data") and img_bytes is None:
                mime_type = inline.get("mimeType") or inline.get("mime_type") or "image/png"
                img_bytes = base64.b64decode(inline["data"])

    if not img_bytes:
        reason = candidates[0].get("finishReason") if candidates else "no candidates"
        extra = f" ({notes[0][:160]})" if notes else ""
        raise RuntimeError(f"Gemini не вернул изображение: {reason}{extra}")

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
        payload["image_urls"] = [
            await fal_upload_file(client, p, guess_image_mime(p)) for p in valid_refs
        ]

    res = await fal_submit_and_poll(
        client, [endpoint], payload,
        poll_seconds=NANO_FAL_POLL_SECONDS,
        poll_attempts=NANO_FAL_POLL_ATTEMPTS,
    )
    images = res.get("images") or []
    if not images or not images[0].get("url"):
        raise RuntimeError(f"fal не вернул картинку: {res}")

    img_url = images[0]["url"]
    mime_type = images[0].get("content_type") or "image/png"
    ir = await client.get(img_url, timeout=180)
    ir.raise_for_status()
    return ir.content, mime_type, endpoint, (res.get("description") or "")[:500]


async def process_image(image_id: str) -> None:
    with db() as c:
        row = c.execute("SELECT * FROM images WHERE id=?", (image_id,)).fetchone()
        ref_rows = c.execute(
            "SELECT path FROM image_refs WHERE image_id=? ORDER BY id", (image_id,)
        ).fetchall()

    if not row or row["status"] in ("done", "failed"):
        return
    item = dict(row)
    ref_paths = [Path(r["path"]) for r in ref_rows]

    if not GEMINI_API_KEY and not FAL_KEY:
        fail_image(image_id, "Nano Banana не настроен: добавь GEMINI_API_KEY или FAL_KEY в Railway Variables")
        return

    with db() as c:
        c.execute(
            "UPDATE images SET status='running', updated_at=? WHERE id=?",
            (int(time.time()), image_id),
        )

    try:
        pref = item["provider"] or "auto"
        tier = item["tier"] or "standard"
        ar = item["aspect_ratio"] or "auto"
        res = item["resolution"] or "1K"

        order: list[str] = []
        if pref == "gemini":
            order = ["gemini"]
        elif pref == "fal":
            order = ["fal"]
        else:
            if GEMINI_API_KEY:
                order.append("gemini")
            if FAL_KEY:
                order.append("fal")

        last_err: Exception | None = None
        used_provider = ""
        model_used = ""
        img_bytes: bytes | None = None
        mime_type = "image/png"
        note = ""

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
                    print(f"[nano-banana] provider={prov} failed: {exc}")
                    continue

        if img_bytes is None:
            raise last_err or RuntimeError("Не удалось сгенерировать изображение")

        ext = mime_to_ext(mime_type)
        out_file = IMAGE_DIR / f"{image_id}{ext}"
        out_file.write_bytes(img_bytes)

        await notify_image(
            item["user_id"],
            out_file,
            f"🍌 Nano Banana ({'Pro' if tier == 'pro' else 'Flash'})\n{item['prompt'][:220]}",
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
    removed_files = 0
    removed_upscales = 0
    removed_jobs = 0
    removed_images = 0

    with db() as c:
        c.execute("DELETE FROM web_login_tokens WHERE expires_at < ? OR used = 1", (int(time.time()),))

    with db() as c:
        old_up = c.execute(
            "SELECT u.id, u.video_file FROM upscales u "
            "LEFT JOIN jobs j ON j.id = u.job_id "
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
        placeholders = ",".join("?" * len(ids))
        with db() as c:
            c.execute(f"DELETE FROM upscales WHERE id IN ({placeholders})", ids)

    with db() as c:
        old_jobs = c.execute(
            "SELECT id, video_file FROM jobs WHERE created_at < ? AND favorite = 0",
            (cutoff,),
        ).fetchall()

    for r in old_jobs:
        jid = r["id"]
        if r["video_file"]:
            p = VIDEO_DIR / r["video_file"]
            if p.is_file():
                p.unlink(missing_ok=True)
                removed_files += 1
        upload_dir = UPLOAD_DIR / jid
        if upload_dir.is_dir():
            for f in upload_dir.iterdir():
                if f.is_file():
                    f.unlink(missing_ok=True)
                    removed_files += 1
            with suppress(OSError):
                upload_dir.rmdir()

    if old_jobs:
        ids = [r["id"] for r in old_jobs]
        placeholders = ",".join("?" * len(ids))
        with db() as c:
            c.execute(f"DELETE FROM media WHERE job_id IN ({placeholders})", ids)
            c.execute(f"DELETE FROM jobs WHERE id IN ({placeholders})", ids)
        removed_jobs = len(ids)

    with db() as c:
        old_imgs = c.execute(
            "SELECT id, image_file FROM images WHERE created_at < ? AND favorite = 0",
            (cutoff,),
        ).fetchall()

    for r in old_imgs:
        iid = r["id"]
        if r["image_file"]:
            p = IMAGE_DIR / r["image_file"]
            if p.is_file():
                p.unlink(missing_ok=True)
                removed_files += 1
        ref_dir = UPLOAD_DIR / f"img_{iid}"
        if ref_dir.is_dir():
            for f in ref_dir.iterdir():
                if f.is_file():
                    f.unlink(missing_ok=True)
                    removed_files += 1
            with suppress(OSError):
                ref_dir.rmdir()

    if old_imgs:
        ids = [r["id"] for r in old_imgs]
        placeholders = ",".join("?" * len(ids))
        with db() as c:
            c.execute(f"DELETE FROM image_refs WHERE image_id IN ({placeholders})", ids)
            c.execute(f"DELETE FROM images WHERE id IN ({placeholders})", ids)
        removed_images = len(ids)

    if removed_files or removed_jobs or removed_upscales or removed_images:
        print(
            f"[cleanup] files={removed_files} jobs={removed_jobs} "
            f"upscales={removed_upscales} images={removed_images}"
        )

    return {
        "files": removed_files,
        "jobs": removed_jobs,
        "upscales": removed_upscales,
        "images": removed_images,
    }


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
        InlineKeyboardButton(
            text="🎬 Открыть студию",
            web_app=WebAppInfo(url=f"{PUBLIC_URL}/"),
        ),
    ]])


@dp.message(F.text.startswith("/start"))
async def cmd_start(message: Message):
    if not is_allowed(message.from_user.id):
        await message.answer(
            "⛔ Доступ закрыт.\n"
            f"Твой ID: <code>{message.from_user.id}</code> — отправь его владельцу."
        )
        return

    await message.answer(
        "✨ <b>Lilmonako Cinema Studio 3.0</b>\n\n"
        "🎬 <b>HappyWan · Kling 3.0 Pro · Seedance 2.0</b> — мульти-движок видео\n"
        "🍌 <b>Nano Banana</b> — фото-студия + перенос в видео в 1 клик\n"
        "✂️ <b>Монтаж</b> — продолжение сцен с последнего кадра + склейка клипа с музыкой\n"
        "✨ <b>SeedVR2 4K</b> — апскейл видео + сравнение До/После\n\n"
        "📱 На телефоне жми кнопку ниже.\n"
        "💻 На <b>компьютере</b> отправь команду /web",
        reply_markup=main_menu_kb(),
    )


@dp.message(F.text.regexp(r"^/(web|pc|login)\b"))
async def cmd_web(message: Message):
    u = message.from_user
    if not is_allowed(u.id):
        await message.answer("⛔ Доступ закрыт.")
        return

    token, code = create_web_login(u.id, u.first_name or "", u.username or "")
    magic_url = f"{PUBLIC_URL}/auth/magic?token={token}"
    pretty_code = f"{code[:3]} {code[3:]}"

    kb = InlineKeyboardMarkup(inline_keyboard=[[
        InlineKeyboardButton(text="💻 Открыть студию на ПК", url=magic_url)
    ]])

    await message.answer(
        "💻 <b>Вход в Lilmonako Cinema Studio 3.0 с ПК</b>\n\n"
        f"1️⃣ Открой в браузере: <code>{PUBLIC_URL}</code>\n"
        f"2️⃣ Введи одноразовый код: <code>{pretty_code}</code>\n\n"
        "Или просто нажми кнопку ниже прямо на компьютере.\n"
        "<i>Код действует 10 минут, сессия сохранится на 30 дней.</i>",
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
            menu_button=MenuButtonWebApp(
                text="🎬 Студия",
                web_app=WebAppInfo(url=f"{PUBLIC_URL}/"),
            )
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
        pending_jobs = [
            r["id"] for r in c.execute(
                "SELECT id FROM jobs WHERE status IN ('queued','running') ORDER BY created_at"
            ).fetchall()
        ]
        pending_ups = [
            r["id"] for r in c.execute(
                "SELECT id FROM upscales WHERE status IN ('queued','running') ORDER BY created_at"
            ).fetchall()
        ]
        pending_imgs = [
            r["id"] for r in c.execute(
                "SELECT id FROM images WHERE status IN ('queued','running') ORDER BY created_at"
            ).fetchall()
        ]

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
        bot_instance = Bot(
            token=BOT_TOKEN,
            default=DefaultBotProperties(parse_mode=ParseMode.HTML),
        )
        try:
            me_bot = await bot_instance.get_me()
            bot_username = me_bot.username or ""
        except Exception as exc:
            print("bot get_me failed:", exc)
        await setup_menu(bot_instance)
        polling_task = asyncio.create_task(
            dp.start_polling(
                bot_instance,
                handle_signals=False,
                close_bot_session=False,
            ),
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

app = FastAPI(title="Lilmonako Cinema Studio 3.0", lifespan=lifespan)


@app.get("/health")
async def health():
    return {
        "ok": True,
        "version": "3.0",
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
    return {
        "app": "Lilmonako Cinema Studio 3.0",
        "bot_username": bot_username,
        "has_bot": bool(BOT_TOKEN),
    }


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

    cookie_val = make_web_session_cookie(
        row["user_id"], row["first_name"] or "", row["username"] or ""
    )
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
            raise HTTPException(401, "Код неверный или истёк — запроси новый командой /web в боте")
        if ALLOWED_IDS and int(row["user_id"]) not in ALLOWED_IDS:
            raise HTTPException(403, "Доступ только для своих")
        c.execute("UPDATE web_login_tokens SET used=1 WHERE token=?", (row["token"],))

    cookie_val = make_web_session_cookie(
        row["user_id"], row["first_name"] or "", row["username"] or ""
    )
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

    nano_providers: list[str] = []
    if GEMINI_API_KEY:
        nano_providers.append("gemini")
    if FAL_KEY:
        nano_providers.append("fal")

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


# ---------------------------------------------------------------- API: Видео (HappyWan / Kling 3.0 / Seedance 2.0)

def resolve_source_images(uid: int, raw_ids: str) -> list[Path]:
    if not raw_ids or not raw_ids.strip():
        return []
    ids: list[str] = []
    txt = raw_ids.strip()
    if txt.startswith("["):
        try:
            parsed = json.loads(txt)
            if isinstance(parsed, list):
                ids = [str(x).strip() for x in parsed if str(x).strip()]
        except Exception:
            ids = []
    else:
        ids = [x.strip() for x in txt.split(",") if x.strip()]

    paths: list[Path] = []
    if not ids:
        return paths
    placeholders = ",".join("?" * len(ids))
    with db() as c:
        rows = c.execute(
            f"SELECT id, image_file FROM images WHERE user_id=? AND status='done' AND id IN ({placeholders})",
            [uid, *ids],
        ).fetchall()
    by_id = {r["id"]: r["image_file"] for r in rows}
    for iid in ids:
        fname = by_id.get(iid)
        if fname:
            p = IMAGE_DIR / fname
            if p.is_file():
                paths.append(p)
    return paths


@app.post("/api/tasks", status_code=202)
async def create_task(
    user: dict = Depends(current_user),
    prompt: str = Form(""),
    engine: str = Form("happywan"),
    duration: int = Form(5),
    resolution: str = Form("720P"),
    ratio: str = Form("adaptive"),
    camera: str = Form(""),
    audio: int = Form(0),
    source_image_ids: str = Form(""),
    end_image_id: str = Form(""),
    photos: list[UploadFile] = File(default=[]),
    end_photo: UploadFile | None = File(default=None),
    audios: list[UploadFile] = File(default=[]),
):
    uid = int(user["id"])
    prompt = prompt.strip()
    engine = (engine or "happywan").strip().lower()
    if engine not in VIDEO_ENGINES:
        raise HTTPException(400, f"Неизвестный движок: {engine}")

    eng_cfg = VIDEO_ENGINES[engine]
    if engine == "happywan" and (not DASHSCOPE_API_KEY or not WORKSPACE_ID):
        raise HTTPException(503, "HappyWan не настроен: нужны DASHSCOPE_API_KEY и ALIBABA_WORKSPACE_ID")
    if engine in ("kling", "seedance") and not FAL_KEY:
        raise HTTPException(503, f"Для {eng_cfg['name']} нужен FAL_KEY в Railway Variables")

    if duration < eng_cfg["min_duration"] or duration > eng_cfg["max_duration"]:
        raise HTTPException(
            400,
            f"Для {eng_cfg['name']} длительность от {eng_cfg['min_duration']} до {eng_cfg['max_duration']} сек",
        )
    if resolution not in RESOLUTIONS:
        raise HTTPException(400, "Недопустимое разрешение")
    if ratio not in VIDEO_RATIOS:
        raise HTTPException(400, f"Недопустимое соотношение сторон: {ratio}")
    if camera not in CAMERA_PRESETS:
        camera = ""
    if len(prompt) > MAX_PROMPT_CHARS:
        raise HTTPException(400, f"Промпт длиннее {MAX_PROMPT_CHARS} символов")

    linked_imgs = resolve_source_images(uid, source_image_ids)
    linked_end = resolve_source_images(uid, end_image_id)[:1]

    if not prompt and not photos and not linked_imgs:
        raise HTTPException(400, "Нужен промпт или хотя бы одно фото")
    if len(photos) + len(audios) + len(linked_imgs) + (1 if end_photo else 0) > MAX_FILES:
        raise HTTPException(400, f"Слишком много файлов (максимум {MAX_FILES})")

    job_id = os.urandom(16).hex()
    job_dir = UPLOAD_DIR / job_id
    job_dir.mkdir(parents=True, exist_ok=True)
    saved: list[Path] = []

    async def save(upload: UploadFile, kind: str) -> Path:
        suffix = resolve_upload_suffix(upload, "image" if kind == "end_image" else kind)
        allowed = IMAGE_EXT if kind in ("image", "end_image") else AUDIO_EXT
        if suffix not in allowed:
            if kind == "audio" and shutil.which("ffmpeg"):
                suffix = ".audio"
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
            raise HTTPException(
                413,
                f"Суммарный размер файлов слишком большой (макс. {MAX_TOTAL_BYTES // (1024 * 1024)} МБ)",
            )

        price = round(eng_cfg["prices"][resolution] * duration, 2)
        now = int(time.time())

        with db() as c:
            c.execute(
                "INSERT INTO jobs(id,user_id,prompt,duration,resolution,ratio,engine,camera,audio,"
                "status,price_usd,favorite,created_at,updated_at) "
                "VALUES(?,?,?,?,?,?,?,?,?,?,?,0,?,?)",
                (job_id, uid, prompt, duration, resolution, ratio, engine, camera, int(bool(audio)),
                 "queued", price, now, now),
            )
            c.executemany(
                "INSERT INTO media(job_id,path,kind) VALUES(?,?,?)",
                [(job_id, str(p), k) for p, k in records],
            )

        if video_queue is not None:
            video_queue.put_nowait(job_id)
    except Exception:
        for p in saved:
            p.unlink(missing_ok=True)
        raise

    return {"id": job_id, "engine": engine, "status": "queued", "price_usd": price}


@app.get("/api/tasks")
async def list_tasks(user: dict = Depends(current_user)):
    uid = int(user["id"])
    with db() as c:
        rows = c.execute(
            "SELECT id,prompt,duration,resolution,ratio,engine,camera,audio,status,error,"
            "video_file,price_usd,favorite,created_at FROM jobs "
            "WHERE user_id=? ORDER BY created_at DESC LIMIT 80",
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
        out.append({
            "id": r["id"],
            "kind": "video",
            "engine": r["engine"] or "happywan",
            "camera": r["camera"] or "",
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
    return {
        "id": r["id"],
        "kind": "video",
        "engine": r["engine"] or "happywan",
        "camera": r["camera"] or "",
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
        return FileResponse(path, media_type="video/mp4", filename=f"lilmonako_video_{job_id[:8]}.mp4")
    return FileResponse(path, media_type="video/mp4")


# ---------------------------------------------------------------- API: Кино-инструменты (Extract Last Frame + Stitch Clip)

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
    prompt_label = f"Последний кадр: {(r['prompt'] or 'Видео')[:140]}"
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
        ids = json.loads(job_ids)
        if not isinstance(ids, list):
            raise ValueError
        ids = [str(x).strip() for x in ids if str(x).strip()]
    except Exception:
        ids = [x.strip() for x in job_ids.split(",") if x.strip()]

    if len(ids) < 2:
        raise HTTPException(400, "Выбери минимум 2 готовых видео для склейки")
    if len(ids) > 10:
        raise HTTPException(400, "Максимум 10 клипов за одну склейку")

    dims = {
        "16:9": (1280, 720),
        "9:16": (720, 1280),
        "1:1": (1080, 1080),
        "4:3": (1280, 960),
        "3:4": (960, 1280),
        "21:9": (1680, 720),
    }
    width, height = dims.get(ratio, (1280, 720))

    clip_paths: list[Path] = []
    with db() as c:
        for jid in ids:
            r = c.execute(
                "SELECT video_file, status FROM jobs WHERE id=? AND user_id=?", (jid, uid)
            ).fetchone()
            if not r or r["status"] != "done" or not r["video_file"]:
                raise HTTPException(400, f"Видео {jid[:8]} не готово или не найдено")
            up = c.execute(
                "SELECT video_file FROM upscales WHERE job_id=? AND status='done' AND video_file IS NOT NULL "
                "ORDER BY created_at DESC LIMIT 1",
                (jid,),
            ).fetchone()
            p = VIDEO_DIR / (up["video_file"] if up and (VIDEO_DIR / up["video_file"]).is_file() else r["video_file"])
            if not p.is_file():
                raise HTTPException(404, f"Файл клипа {jid[:8]} отсутствует на диске")
            clip_paths.append(p)

    new_id = os.urandom(16).hex()
    tmp_audio: Path | None = None
    out_file = VIDEO_DIR / f"{new_id}.mp4"

    try:
        if audio and (audio.filename or audio.size):
            data = await audio.read(MAX_FILE_BYTES + 1)
            if data and len(data) <= MAX_FILE_BYTES:
                sfx = resolve_upload_suffix(audio, "audio") or ".audio"
                tmp_dir = UPLOAD_DIR / new_id
                tmp_dir.mkdir(parents=True, exist_ok=True)
                tmp_audio = tmp_dir / f"music{sfx}"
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
    clean_title = (title or "Склеенный клип").strip()[:200]
    prompt_text = f"✂️ {clean_title} ({len(ids)} сцен)"
    with db() as c:
        c.execute(
            "INSERT INTO jobs(id,user_id,prompt,duration,resolution,ratio,engine,camera,audio,"
            "status,video_file,price_usd,favorite,created_at,updated_at) "
            "VALUES(?,?,?,?,?,?,?,?,?,'done',?,0,0,?,?)",
            (new_id, uid, prompt_text, max(1, int(round(total_dur))), "720P", ratio,
             "stitch", "", 1, out_file.name, now, now),
        )

    await notify_video(uid, out_file, f"✂️ {prompt_text} готов!")
    tok = sign_video(new_id, uid)
    return {
        "id": new_id,
        "status": "done",
        "duration": max(1, int(round(total_dur))),
        "video_url": f"/api/tasks/{new_id}/video?token={tok}",
        "download_url": f"/api/tasks/{new_id}/video?token={tok}&download=1",
    }


# ---------------------------------------------------------------- API: Апскейл (SeedVR2)

@app.post("/api/tasks/{job_id}/upscale", status_code=202)
async def create_upscale(
    job_id: str,
    user: dict = Depends(current_user),
    target: str = Form("1080p"),
):
    uid = int(user["id"])
    if not FAL_KEY:
        raise HTTPException(503, "Апскейл не настроен: добавь FAL_KEY в Variables")
    if target not in UPSCALE_TARGETS:
        raise HTTPException(400, f"Недопустимая цель: {target}")

    with db() as c:
        r = c.execute("SELECT * FROM jobs WHERE id=? AND user_id=?", (job_id, uid)).fetchone()
    if not r:
        raise HTTPException(404, "Задача не найдена")
    if r["status"] != "done" or not r["video_file"]:
        raise HTTPException(400, "Видео ещё не готово")

    with db() as c:
        exists = c.execute(
            "SELECT id FROM upscales WHERE job_id=? AND target=? AND status IN ('queued','running')",
            (job_id, target),
        ).fetchone()
    if exists:
        raise HTTPException(409, "Апскейл этого видео уже идёт")

    upscale_id = os.urandom(16).hex()
    price = estimate_upscale_price(target, int(r["duration"]))
    now = int(time.time())

    with db() as c:
        c.execute(
            "INSERT INTO upscales(id,job_id,user_id,target,status,price_usd,created_at,updated_at) "
            "VALUES(?,?,?,?,?,?,?,?)",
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
        "id": r["id"],
        "job_id": r["job_id"],
        "target": r["target"],
        "status": r["status"],
        "error": r["error"],
        "price_usd": r["price_usd"],
        "created_at": r["created_at"],
        "video_url": f"/api/upscales/{r['id']}/video?token={tok}" if tok else None,
        "download_url": f"/api/upscales/{r['id']}/video?token={tok}&download=1" if tok else None,
    }


@app.get("/api/upscales/{upscale_id}/video")
async def get_upscale_video(upscale_id: str, token: str = "", download: int = 0):
    with db() as c:
        r = c.execute(
            "SELECT user_id, video_file, target, status FROM upscales WHERE id=?",
            (upscale_id,),
        ).fetchone()
    if not r or r["status"] != "done" or not r["video_file"]:
        raise HTTPException(404, "Видео не найдено")

    check_media_token("up", upscale_id, r["user_id"], token)
    path = VIDEO_DIR / r["video_file"]
    if not path.is_file():
        raise HTTPException(404, "Файл отсутствует")

    if download:
        return FileResponse(
            path,
            media_type="video/mp4",
            filename=f"lilmonako_{r['target']}_{upscale_id[:8]}.mp4",
        )
    return FileResponse(path, media_type="video/mp4")


# ---------------------------------------------------------------- API: Фото-студия Nano Banana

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
        raise HTTPException(503, "Nano Banana не настроен: добавь GEMINI_API_KEY или FAL_KEY в Railway Variables")
    if not prompt:
        raise HTTPException(400, "Напиши промпт для генерации или редактирования фото")
    if len(prompt) > MAX_PROMPT_CHARS:
        raise HTTPException(400, f"Промпт длиннее {MAX_PROMPT_CHARS} символов")
    if tier not in ("standard", "pro"):
        raise HTTPException(400, "Недопустимая версия модели (standard / pro)")
    if provider not in ("auto", "gemini", "fal"):
        raise HTTPException(400, "Недопустимый провайдер (auto / gemini / fal)")
    if aspect_ratio not in NANO_ASPECT_RATIOS:
        raise HTTPException(400, "Недопустимый формат кадра")
    if resolution not in NANO_RESOLUTIONS:
        raise HTTPException(400, "Недопустимое разрешение (1K / 2K / 4K)")

    linked_imgs = resolve_source_images(uid, source_image_ids)
    if len(photos) + len(linked_imgs) > 6:
        raise HTTPException(400, "Максимум 6 референс-изображений")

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
            suffix = resolve_upload_suffix(f, "image")
            if suffix not in IMAGE_EXT:
                raise HTTPException(415, f"Неподдерживаемый формат фото: {suffix or 'без расширения'}")
            data = await f.read(MAX_FILE_BYTES + 1)
            if not data:
                raise HTTPException(400, "Пустой файл")
            if len(data) > MAX_FILE_BYTES:
                raise HTTPException(413, "Файл слишком большой")
            dest = ref_dir / (os.urandom(16).hex() + suffix)
            dest.write_bytes(data)
            saved.append(dest)

        price = NANO_PRICES.get(tier, 0.04)
        if tier == "pro" and resolution == "4K":
            price = 0.24
        now = int(time.time())

        with db() as c:
            c.execute(
                "INSERT INTO images(id,user_id,prompt,tier,provider,aspect_ratio,resolution,"
                "status,price_usd,favorite,created_at,updated_at) "
                "VALUES(?,?,?,?,?,?,?,?,?,0,?,?)",
                (image_id, uid, prompt, tier, provider, aspect_ratio, resolution,
                 "queued", price, now, now),
            )
            if saved:
                c.executemany(
                    "INSERT INTO image_refs(image_id,path) VALUES(?,?)",
                    [(image_id, str(p)) for p in saved],
                )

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
        rows = c.execute(
            "SELECT * FROM images WHERE user_id=? ORDER BY created_at DESC LIMIT 80",
            (uid,),
        ).fetchall()

    out = []
    for r in rows:
        tok = sign_image(r["id"], uid) if r["image_file"] else None
        out.append({
            "id": r["id"],
            "kind": "image",
            "prompt": r["prompt"],
            "tier": r["tier"],
            "provider": r["provider"],
            "model_used": r["model_used"],
            "aspect_ratio": r["aspect_ratio"],
            "resolution": r["resolution"],
            "status": r["status"],
            "note": r["note"],
            "error": r["error"],
            "price_usd": r["price_usd"],
            "favorite": bool(r["favorite"]),
            "created_at": r["created_at"],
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
        "id": r["id"],
        "kind": "image",
        "prompt": r["prompt"],
        "tier": r["tier"],
        "provider": r["provider"],
        "model_used": r["model_used"],
        "aspect_ratio": r["aspect_ratio"],
        "resolution": r["resolution"],
        "status": r["status"],
        "note": r["note"],
        "error": r["error"],
        "price_usd": r["price_usd"],
        "favorite": bool(r["favorite"]),
        "created_at": r["created_at"],
        "image_url": f"/api/images/{r['id']}/file?token={tok}" if tok else None,
        "download_url": f"/api/images/{r['id']}/file?token={tok}&download=1" if tok else None,
    }


@app.patch("/api/images/{image_id}/favorite")
async def toggle_image_favorite(image_id: str, user: dict = Depends(current_user)):
    uid = int(user["id"])
    with db() as c:
        r = c.execute("SELECT favorite FROM images WHERE id=? AND user_id=?", (image_id, uid)).fetchone()
        if not r:
            raise HTTPException(404, "Изображение не найдено")
        new_val = 0 if r["favorite"] else 1
        c.execute("UPDATE images SET favorite=?, updated_at=? WHERE id=?", (new_val, int(time.time()), image_id))
    return {"id": image_id, "favorite": bool(new_val)}


@app.delete("/api/images/{image_id}")
async def delete_image_job(image_id: str, user: dict = Depends(current_user)):
    uid = int(user["id"])
    with db() as c:
        r = c.execute("SELECT id, image_file FROM images WHERE id=? AND user_id=?", (image_id, uid)).fetchone()
        if not r:
            raise HTTPException(404, "Изображение не найдено")
        c.execute("DELETE FROM image_refs WHERE image_id=?", (image_id,))
        c.execute("DELETE FROM images WHERE id=?", (image_id,))

    if r["image_file"]:
        (IMAGE_DIR / r["image_file"]).unlink(missing_ok=True)
    ref_dir = UPLOAD_DIR / f"img_{image_id}"
    if ref_dir.is_dir():
        for f in ref_dir.iterdir():
            if f.is_file():
                f.unlink(missing_ok=True)
        with suppress(OSError):
            ref_dir.rmdir()
    return {"ok": True}


@app.get("/api/images/{image_id}/file")
async def get_image_file(image_id: str, token: str = "", download: int = 0):
    with db() as c:
        r = c.execute(
            "SELECT user_id, image_file, mime_type, status FROM images WHERE id=?",
            (image_id,),
        ).fetchone()
    if not r or r["status"] != "done" or not r["image_file"]:
        raise HTTPException(404, "Изображение не найдено")

    check_media_token("img", image_id, r["user_id"], token)
    path = IMAGE_DIR / r["image_file"]
    if not path.is_file():
        raise HTTPException(404, "Файл отсутствует")

    media_type = r["mime_type"] or guess_image_mime(path)
    if download:
        return FileResponse(
            path,
            media_type=media_type,
            filename=f"lilmonako_banana_{image_id[:8]}{path.suffix}",
        )
    return FileResponse(path, media_type=media_type)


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
        raise HTTPException(
            503,
            "AI-режиссёр не настроен: добавь GEMINI_API_KEY в Railway Variables (ключ Google AI Studio)",
        )

    uid = int(user["id"])
    idea = idea.strip()
    style_desc = DIRECTOR_STYLES.get(style, DIRECTOR_STYLES["cinematic"])
    linked_imgs = resolve_source_images(uid, source_image_ids)

    parts: list[dict] = []
    attached_count = 0
    for src in linked_imgs[:3]:
        parts.append({
            "inlineData": {
                "mimeType": guess_image_mime(src),
                "data": base64.b64encode(src.read_bytes()).decode("ascii"),
            }
        })
        attached_count += 1

    for f in photos[: max(0, 3 - attached_count)]:
        suffix = resolve_upload_suffix(f, "image")
        if suffix not in IMAGE_EXT:
            continue
        data = await f.read(10 * 1024 * 1024)
        if not data:
            continue
        mime = guess_image_mime(Path("x" + suffix))
        parts.append({
            "inlineData": {
                "mimeType": mime,
                "data": base64.b64encode(data).decode("ascii"),
            }
        })
        attached_count += 1

    if not idea and attached_count == 0:
        raise HTTPException(400, "Напиши идею или прикрепи фото, чтобы AI-режиссёр смог поработать")

    if mode == "ideas":
        instruction = (
            "Ты — топовый AI-режиссёр для видео-генерации (HappyWan / Kling / Seedance) и фото (Nano Banana).\n"
            f"Стиль: {style_desc}. Длительность видео: {duration} сек.\n"
            f"Идея пользователя: {idea or 'придумай на основе прикреплённых изображений'}.\n"
            "Верни СТРОГО валидный JSON без markdown-обёртки:\n"
            '{"ideas": [{"title": "короткое название на русском (3-5 слов)", '
            '"prompt": "готовый детальный режиссёрский промпт на английском с камерой, светом, движением и атмосферой (60-110 слов)", '
            '"note": "короткое объяснение фишки на русском (1 предложение)"}]} '
            "(ровно 3 яркие, разные идеи)."
        )
    elif mode == "image_prompt":
        instruction = (
            "Ты — арт-директор фото-продакшна для Google Nano Banana.\n"
            f"Стиль: {style_desc}.\n"
            f"Запрос пользователя: {idea or 'сделай кинематографичный ключевой кадр на основе этих референсов'}.\n"
            "Верни СТРОГО валидный JSON без markdown-обёртки:\n"
            '{"prompt": "улучшенный детальный промпт (на английском для максимального качества)", '
            '"tip": "короткий комментарий на русском (1-2 предложения), что усилено"}'
        )
    else:
        instruction = (
            "Ты — режиссёр-постановщик для видео-генерации (HappyWan / Kling 3.0 / Seedance 2.0).\n"
            f"Стиль: {style_desc}. Целевая длительность: {duration} секунд.\n"
            f"Идея пользователя: {idea or 'оживи прикреплённые референс-фото в кинематографичную сцену'}.\n"
            "Напиши плотный кинематографичный промпт с камерой, светом, физикой и финальным кадром.\n"
            "Верни СТРОГО валидный JSON без markdown-обёртки:\n"
            '{"prompt": "улучшенный режиссёрский видео-промпт (на английском, 70-130 слов)", '
            '"tip": "короткий комментарий на русском (1-2 предложения), как поставлена сцена"}'
        )

    parts.append({"text": instruction})

    payload = {
        "contents": [{"role": "user", "parts": parts}],
        "generationConfig": {"responseMimeType": "application/json", "temperature": 0.8},
    }

    url = f"{GEMINI_API_BASE}/models/{GEMINI_TEXT_MODEL}:generateContent"
    async with httpx.AsyncClient(timeout=60) as client:
        r = await client.post(
            url,
            headers={"x-goog-api-key": GEMINI_API_KEY, "Content-Type": "application/json"},
            json=payload,
        )
    if r.status_code >= 400:
        raise HTTPException(502, f"Gemini Director {r.status_code}: {r.text[:300]}")

    data = r.json()
    text_out = ""
    for cand in data.get("candidates") or []:
        for part in (cand.get("content") or {}).get("parts") or []:
            if part.get("text"):
                text_out += part["text"]

    text_out = text_out.strip()
    if text_out.startswith("```"):
        text_out = text_out.strip("`")
        if text_out.lower().startswith("json"):
            text_out = text_out[4:].strip()

    try:
        parsed = json.loads(text_out)
    except Exception:
        if mode == "ideas":
            parsed = {"ideas": [{"title": "Концепт от AI-режиссёра", "prompt": text_out, "note": "Готовый промпт"}]}
        else:
            parsed = {"prompt": text_out, "tip": "Промпт улучшен Gemini"}
    return parsed


app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
