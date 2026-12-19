import asyncio
import base64
import hashlib
import hmac
import json
import os
import sqlite3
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
from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

# ---------------------------------------------------------------- настройки

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = Path(os.getenv("DATA_DIR", str(BASE_DIR / "data"))).resolve()
UPLOAD_DIR = DATA_DIR / "uploads"
VIDEO_DIR = DATA_DIR / "videos"
DB_PATH = DATA_DIR / "app.sqlite3"
STATIC_DIR = BASE_DIR / "static"

BOT_TOKEN = os.getenv("BOT_TOKEN", "").strip()
DASHSCOPE_API_KEY = os.getenv("DASHSCOPE_API_KEY", "").strip()
WORKSPACE_ID = os.getenv("ALIBABA_WORKSPACE_ID", "").strip()
REGION = os.getenv("ALIBABA_REGION", "ap-southeast-1").strip()
MODEL = os.getenv("HAPPYWAN_MODEL", "happywan-prime").strip()

FAL_KEY = os.getenv("FAL_KEY", "").strip()
FAL_QUEUE = "https://queue.fal.run"
FAL_MODEL = "fal-ai/seedvr/upscale/video"
FAL_STORAGE_INITIATE = "https://rest.alpha.fal.ai/storage/upload/initiate"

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

MAX_FILE_BYTES = int(os.getenv("MAX_FILE_BYTES", str(30 * 1024 * 1024)))
MAX_TOTAL_BYTES = int(os.getenv("MAX_TOTAL_BYTES", str(60 * 1024 * 1024)))
MAX_FILES = int(os.getenv("MAX_FILES", "10"))
MAX_AUTH_AGE = 24 * 60 * 60

MIN_DURATION = 2
MAX_DURATION = 45
MAX_PROMPT_CHARS = int(os.getenv("MAX_PROMPT_CHARS", "20000"))

POLL_SECONDS = 15
POLL_ATTEMPTS = 240

# апскейл
UPSCALE_POLL_SECONDS = 10
UPSCALE_POLL_ATTEMPTS = 180
UPSCALE_TARGETS = {"1080p": "1080p", "1440p": "1440p", "2160p": "2160p"}
UPSCALE_MP_PRICE = 0.001          # $ за мегапиксель (SeedVR2)
UPSCALE_DEFAULT_FPS = 24          # для оценки цены, если ffprobe недоступен

CLEANUP_AGE_DAYS = int(os.getenv("CLEANUP_AGE_DAYS", "7"))
CLEANUP_INTERVAL_SECONDS = 3600

RESOLUTIONS = ["480P", "720P", "1080P"]
PRICE_PER_SECOND = {"480P": 0.068, "720P": 0.14, "1080P": 0.28}

IMAGE_EXT = {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".gif"}
AUDIO_EXT = {".mp3", ".wav"}

API_ROOT = f"https://{WORKSPACE_ID}.{REGION}.maas.aliyuncs.com/api/v1"
CREATE_URL = API_ROOT + "/services/aigc/video-generation/video-synthesis"

bot_instance: Bot | None = None
queue: asyncio.Queue | None = None


# ---------------------------------------------------------------- база

def db() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, timeout=30)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    VIDEO_DIR.mkdir(parents=True, exist_ok=True)

    with db() as c:
        c.executescript("""
            PRAGMA journal_mode=WAL;

            CREATE TABLE IF NOT EXISTS jobs (
                id TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL,
                prompt TEXT NOT NULL,
                duration INTEGER NOT NULL,
                resolution TEXT NOT NULL,
                audio INTEGER NOT NULL,
                status TEXT NOT NULL,
                provider_task_id TEXT,
                video_file TEXT,
                error TEXT,
                price_usd REAL NOT NULL DEFAULT 0,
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
        """)

        cols = {r["name"] for r in c.execute("PRAGMA table_info(jobs)").fetchall()}
        if "price_usd" not in cols:
            c.execute("ALTER TABLE jobs ADD COLUMN price_usd REAL NOT NULL DEFAULT 0")

        # --- новые таблицы для апскейла
        c.executescript("""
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
        """)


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


# ---------------------------------------------------------------- Telegram initData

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
        return user
    except (KeyError, ValueError, TypeError, json.JSONDecodeError):
        raise HTTPException(401, "Invalid or expired Telegram init data")


def telegram_user(
    raw: str | None = Header(default=None, alias="X-Telegram-Init-Data"),
) -> dict:
    if not raw:
        raise HTTPException(401, "Missing Telegram init data")
    user = verify_init_data(raw)
    if ALLOWED_IDS and int(user["id"]) not in ALLOWED_IDS:
        raise HTTPException(403, "Доступ только для своих")
    return user


# ---------------------------------------------------------------- подписанные ссылки

def sign_video(job_id: str, user_id: int, ttl: int = 6 * 3600) -> str:
    expires = int(time.time()) + ttl
    msg = f"{job_id}:{user_id}:{expires}".encode()
    sig = hmac.new(MEDIA_SECRET, msg, hashlib.sha256).hexdigest()
    return f"{expires}.{sig}"


def sign_upscale(uid: str, user_id: int, ttl: int = 6 * 3600) -> str:
    expires = int(time.time()) + ttl
    msg = f"up:{uid}:{user_id}:{expires}".encode()
    sig = hmac.new(MEDIA_SECRET, msg, hashlib.sha256).hexdigest()
    return f"{expires}.{sig}"


def check_video_token(job_id: str, user_id: int, token: str) -> None:
    try:
        exp_s, sig = token.split(".", 1)
        expires = int(exp_s)
    except Exception:
        raise HTTPException(403, "Нет токена")
    if expires < int(time.time()):
        raise HTTPException(403, "Ссылка истекла — обнови страницу")
    expected = hmac.new(
        MEDIA_SECRET, f"{job_id}:{user_id}:{expires}".encode(), hashlib.sha256
    ).hexdigest()
    if not hmac.compare_digest(expected, sig):
        raise HTTPException(403, "Неверная подпись")


def check_upscale_token(uid: str, user_id: int, token: str) -> None:
    try:
        exp_s, sig = token.split(".", 1)
        expires = int(exp_s)
    except Exception:
        raise HTTPException(403, "Нет токена")
    if expires < int(time.time()):
        raise HTTPException(403, "Ссылка истекла — обнови страницу")
    expected = hmac.new(
        MEDIA_SECRET, f"up:{uid}:{user_id}:{expires}".encode(), hashlib.sha256
    ).hexdigest()
    if not hmac.compare_digest(expected, sig):
        raise HTTPException(403, "Неверная подпись")


# ---------------------------------------------------------------- генерация видео (Alibaba)

def load_media_b64(job_id: str) -> list[dict]:
    media = []
    with db() as c:
        rows = c.execute(
            "SELECT path, kind FROM media WHERE job_id=?", (job_id,)
        ).fetchall()

    for m in rows:
        path = Path(m["path"])
        if not path.is_file():
            continue
        encoded = base64.b64encode(path.read_bytes()).decode()
        suffix = path.suffix.lower()

        if m["kind"] == "image":
            mime = {
                ".png": "image/png",
                ".webp": "image/webp",
                ".gif": "image/gif",
                ".bmp": "image/bmp",
            }.get(suffix, "image/jpeg")
            media.append({
                "type": "reference_image",
                "url": f"data:{mime};base64,{encoded}",
            })
        else:
            mime = "audio/wav" if suffix == ".wav" else "audio/mpeg"
            media.append({
                "type": "reference_audio",
                "url": f"data:{mime};base64,{encoded}",
            })
    return media


async def process_job(job_id: str) -> None:
    with db() as c:
        row = c.execute("SELECT * FROM jobs WHERE id=?", (job_id,)).fetchone()
    if not row or row["status"] in ("done", "failed"):
        return
    job = dict(row)

    if not DASHSCOPE_API_KEY or not WORKSPACE_ID:
        fail_job(job_id, "Ключ Alibaba Cloud ещё не настроен: DASHSCOPE_API_KEY / ALIBABA_WORKSPACE_ID")
        return

    if job["status"] == "queued":
        with db() as c:
            c.execute(
                "UPDATE jobs SET status='running', updated_at=? WHERE id=?",
                (int(time.time()), job_id),
            )

    try:
        task_id = job.get("provider_task_id")

        async with httpx.AsyncClient(timeout=300) as client:
            if not task_id:
                media = load_media_b64(job_id)

                input_obj: dict = {}
                if job["prompt"]:
                    input_obj["prompt"] = job["prompt"]
                if media:
                    input_obj["media"] = media

                payload = {
                    "model": MODEL,
                    "input": input_obj,
                    "parameters": {
                        "reference_task_type": "reference" if media else "auto",
                        "resolution": job["resolution"],
                        "ratio": "adaptive",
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
                raise RuntimeError(
                    f"{output.get('task_status')}: "
                    f"{output.get('message') or result}"
                )

            video_url = output.get("video_url")
            if not video_url:
                raise RuntimeError("Alibaba не вернул ссылку на видео")

            vr = await client.get(video_url, timeout=600)
            vr.raise_for_status()
            video_file = VIDEO_DIR / f"{job_id}.mp4"
            video_file.write_bytes(vr.content)

        await notify_video(job["user_id"], video_file, "🎬 Ваше видео готово")

        with db() as c:
            c.execute(
                "UPDATE jobs SET status='done', video_file=?, error=NULL, updated_at=? WHERE id=?",
                (video_file.name, int(time.time()), job_id),
            )

    except Exception as exc:
        fail_job(job_id, str(exc))


async def notify_video(chat_id: int, video_file: Path, caption: str) -> None:
    """Отправка видео в чат. Если файл > 45 MB — не падаем, просто пропускаем."""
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
            caption=caption,
        )
    except Exception as exc:
        print("telegram send_video failed:", exc)


# ---------------------------------------------------------------- апскейл (fal.ai SeedVR2)

def fal_auth() -> dict:
    return {"Authorization": f"Key {FAL_KEY}"}


async def fal_upload_video(client: httpx.AsyncClient, path: Path) -> str:
    """Залить файл в fal Storage, вернуть публичный URL."""
    filename = path.name
    init = await client.post(
        FAL_STORAGE_INITIATE,
        headers=fal_auth(),
        json={"file_name": filename, "content_type": "video/mp4"},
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
        headers={"Content-Type": "video/mp4"},
        timeout=600,
    )
    if put.status_code >= 400:
        raise RuntimeError(f"fal storage upload {put.status_code}: {put.text[:300]}")

    return file_url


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
                file_url = await fal_upload_video(client, source)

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
                        (request_id, status_url, response_url,
                         int(time.time()), upscale_id),
                    )

            completed = False
            for _ in range(UPSCALE_POLL_ATTEMPTS):
                await asyncio.sleep(UPSCALE_POLL_SECONDS)
                st = await client.get(status_url, headers=fal_auth())
                if st.status_code >= 400:
                    raise RuntimeError(f"fal poll {st.status_code}: {st.text[:300]}")
                if st.json().get("status") == "COMPLETED":
                    completed = True
                    break

            if not completed:
                raise RuntimeError("fal: апскейл не завершился за отведённое время")

            rr = await client.get(response_url, headers=fal_auth())
            if rr.status_code >= 400:
                raise RuntimeError(f"fal result {rr.status_code}: {rr.text[:300]}")

            result = rr.json()
            video_obj = result.get("video") or {}
            out_url = video_obj.get("url")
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


# ---------------------------------------------------------------- автоочистка

def cleanup_old_files() -> dict:
    """Удалить файлы старше CLEANUP_AGE_DAYS и подчистить базу."""
    cutoff = time.time() - CLEANUP_AGE_DAYS * 86400
    removed_files = 0
    removed_upscales = 0
    removed_jobs = 0

    # 1) видео-файлы апскейлов старше cutoff
    with db() as c:
        old_up = c.execute(
            "SELECT id, video_file FROM upscales WHERE status='done' AND created_at < ?",
            (int(cutoff),),
        ).fetchall()
    for r in old_up:
        if r["video_file"]:
            p = VIDEO_DIR / r["video_file"]
            if p.is_file():
                p.unlink(missing_ok=True)
                removed_files += 1
        removed_upscales += 1

    if removed_upscales:
        with db() as c:
            c.execute(
                "DELETE FROM upscales WHERE status='done' AND created_at < ?",
                (int(cutoff),),
            )

    # 2) старые джобы + их загрузки
    with db() as c:
        old_jobs = c.execute(
            "SELECT id, video_file FROM jobs WHERE created_at < ?",
            (int(cutoff),),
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

    if removed_files or removed_jobs or removed_upscales:
        print(
            f"[cleanup] files={removed_files} jobs={removed_jobs} "
            f"upscales={removed_upscales}"
        )

    return {
        "files": removed_files,
        "jobs": removed_jobs,
        "upscales": removed_upscales,
    }


async def cleanup_loop() -> None:
    while True:
        try:
            cleanup_old_files()
        except Exception as exc:
            print("cleanup error:", exc)
        await asyncio.sleep(CLEANUP_INTERVAL_SECONDS)


# ---------------------------------------------------------------- воркеры

async def worker_loop(q: asyncio.Queue) -> None:
    while True:
        item = await q.get()
        try:
            if isinstance(item, tuple):
                await process_upscale(item[1])
            else:
                await process_job(item)
        except Exception as exc:
            print("worker error:", exc)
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
            f"Твой ID: <code>{message.from_user.id}</code> — отправь его владельцу, "
            "чтобы он добавил тебя в список."
        )
        return

    await message.answer(
        "👋 <b>Lilmonako AI Studio</b>\n\n"
        "Создаём видео из фото и музыки. Открой студию:",
        reply_markup=main_menu_kb(),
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
    global bot_instance, queue

    init_db()
    queue = asyncio.Queue()

    with db() as c:
        pending_jobs = [
            r["id"] for r in c.execute(
                "SELECT id FROM jobs WHERE status IN ('queued','running') "
                "ORDER BY created_at"
            ).fetchall()
        ]
        pending_ups = [
            r["id"] for r in c.execute(
                "SELECT id FROM upscales WHERE status IN ('queued','running') "
                "ORDER BY created_at"
            ).fetchall()
        ]

    worker_task = asyncio.create_task(worker_loop(queue), name="worker")
    cleanup_task = asyncio.create_task(cleanup_loop(), name="cleanup")

    for jid in pending_jobs:
        queue.put_nowait(jid)
    for uid_ in pending_ups:
        queue.put_nowait(("up", uid_))

    polling_task = None
    if BOT_TOKEN:
        bot_instance = Bot(
            token=BOT_TOKEN,
            default=DefaultBotProperties(parse_mode=ParseMode.HTML),
        )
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
        worker_task.cancel()
        cleanup_task.cancel()
        with suppress(asyncio.CancelledError):
            await worker_task
        with suppress(asyncio.CancelledError):
            await cleanup_task

        if polling_task is not None:
            await dp.stop_polling()
            with suppress(asyncio.CancelledError):
                await polling_task

        if bot_instance is not None:
            await bot_instance.session.close()


# ---------------------------------------------------------------- FastAPI

app = FastAPI(title="Lilmonako Studio", lifespan=lifespan)


@app.get("/health")
async def health():
    return {"ok": True}


@app.get("/")
async def index():
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/api/me")
async def me(user: dict = Depends(telegram_user)):
    uid = int(user["id"])
    with db() as c:
        row = c.execute(
            "SELECT COUNT(*) AS n, COALESCE(SUM(price_usd), 0) AS s "
            "FROM jobs WHERE user_id=?",
            (uid,),
        ).fetchone()

    return {
        "id": uid,
        "first_name": user.get("first_name"),
        "username": user.get("username"),
        "min_duration": MIN_DURATION,
        "max_duration": MAX_DURATION,
        "resolutions": RESOLUTIONS,
        "prices": PRICE_PER_SECOND,
        "max_files": MAX_FILES,
        "max_prompt": MAX_PROMPT_CHARS,
        "jobs_count": row["n"],
        "spent_usd": round(row["s"], 2),
        "upscale_enabled": bool(FAL_KEY),
        "upscale_targets": list(UPSCALE_TARGETS.keys()),
    }


@app.post("/api/tasks", status_code=202)
async def create_task(
    user: dict = Depends(telegram_user),
    prompt: str = Form(""),
    duration: int = Form(5),
    resolution: str = Form("720P"),
    audio: int = Form(0),
    photos: list[UploadFile] = File(default=[]),
    audios: list[UploadFile] = File(default=[]),
):
    uid = int(user["id"])
    prompt = prompt.strip()

    if duration < MIN_DURATION or duration > MAX_DURATION:
        raise HTTPException(
            400, f"Длительность должна быть от {MIN_DURATION} до {MAX_DURATION} секунд"
        )
    if resolution not in RESOLUTIONS:
        raise HTTPException(400, "Недопустимое разрешение")
    if len(prompt) > MAX_PROMPT_CHARS:
        raise HTTPException(400, f"Промпт длиннее {MAX_PROMPT_CHARS} символов")
    if not prompt and not photos:
        raise HTTPException(400, "Нужен промпт или хотя бы одно фото")
    if len(photos) + len(audios) > MAX_FILES:
        raise HTTPException(400, f"Слишком много файлов (максимум {MAX_FILES})")

    job_id = os.urandom(16).hex()
    job_dir = UPLOAD_DIR / job_id
    job_dir.mkdir(parents=True, exist_ok=True)
    saved: list[Path] = []

    async def save(upload: UploadFile, kind: str) -> Path:
        suffix = Path(upload.filename or "").suffix.lower()
        allowed = IMAGE_EXT if kind == "image" else AUDIO_EXT
        if suffix not in allowed:
            raise HTTPException(415, f"Неподдерживаемый тип файла: {suffix or 'без расширения'}")

        data = await upload.read(MAX_FILE_BYTES + 1)
        if not data:
            raise HTTPException(400, "Пустой файл")
        if len(data) > MAX_FILE_BYTES:
            raise HTTPException(413, "Файл слишком большой")

        dest = job_dir / (os.urandom(16).hex() + suffix)
        dest.write_bytes(data)
        saved.append(dest)
        return dest

    try:
        records = []
        for f in photos:
            records.append((await save(f, "image"), "image"))
        for f in audios:
            records.append((await save(f, "audio"), "audio"))

        total = sum(p.stat().st_size for p, _ in records)
        if total > MAX_TOTAL_BYTES:
            raise HTTPException(
                413,
                f"Суммарный размер файлов слишком большой (макс. {MAX_TOTAL_BYTES // (1024 * 1024)} МБ)",
            )

        price = round(PRICE_PER_SECOND[resolution] * duration, 2)
        now = int(time.time())

        with db() as c:
            c.execute(
                "INSERT INTO jobs(id,user_id,prompt,duration,resolution,audio,"
                "status,price_usd,created_at,updated_at) "
                "VALUES(?,?,?,?,?,?,?,?,?,?)",
                (job_id, uid, prompt, duration, resolution, int(bool(audio)),
                 "queued", price, now, now),
            )
            c.executemany(
                "INSERT INTO media(job_id,path,kind) VALUES(?,?,?)",
                [(job_id, str(p), k) for p, k in records],
            )

        if queue is not None:
            queue.put_nowait(job_id)
    except Exception:
        for p in saved:
            p.unlink(missing_ok=True)
        raise

    return {"id": job_id, "status": "queued", "price_usd": price}


@app.get("/api/tasks")
async def list_tasks(user: dict = Depends(telegram_user)):
    uid = int(user["id"])
    with db() as c:
        rows = c.execute(
            "SELECT id,prompt,duration,resolution,audio,status,error,"
            "video_file,price_usd,created_at FROM jobs "
            "WHERE user_id=? ORDER BY created_at DESC LIMIT 50",
            (uid,),
        ).fetchall()
        ups = c.execute(
            "SELECT u.* FROM upscales u JOIN jobs j ON j.id=u.job_id "
            "WHERE u.user_id=? ORDER BY u.created_at DESC LIMIT 100",
            (uid,),
        ).fetchall()

    ups_by_job: dict[str, list[dict]] = {}
    for u in ups:
        ups_by_job.setdefault(u["job_id"], []).append({
            "id": u["id"],
            "target": u["target"],
            "status": u["status"],
            "error": u["error"],
            "price_usd": u["price_usd"],
            "created_at": u["created_at"],
            "video_url": (
                f"/api/upscales/{u['id']}/video?token={sign_upscale(u['id'], uid)}"
                if u["video_file"] else None
            ),
        })

    out = []
    for r in rows:
        out.append({
            "id": r["id"],
            "prompt": r["prompt"],
            "duration": r["duration"],
            "resolution": r["resolution"],
            "audio": bool(r["audio"]),
            "status": r["status"],
            "error": r["error"],
            "price_usd": r["price_usd"],
            "created_at": r["created_at"],
            "video_url": (
                f"/api/tasks/{r['id']}/video?token={sign_video(r['id'], uid)}"
                if r["video_file"] else None
            ),
            "upscales": ups_by_job.get(r["id"], []),
        })
    return out


@app.get("/api/tasks/{job_id}")
async def get_task(job_id: str, user: dict = Depends(telegram_user)):
    uid = int(user["id"])
    with db() as c:
        r = c.execute(
            "SELECT * FROM jobs WHERE id=? AND user_id=?", (job_id, uid)
        ).fetchone()
    if not r:
        raise HTTPException(404, "Задача не найдена")

    return {
        "id": r["id"],
        "prompt": r["prompt"],
        "duration": r["duration"],
        "resolution": r["resolution"],
        "audio": bool(r["audio"]),
        "status": r["status"],
        "error": r["error"],
        "price_usd": r["price_usd"],
        "created_at": r["created_at"],
        "video_url": (
            f"/api/tasks/{r['id']}/video?token={sign_video(r['id'], uid)}"
            if r["video_file"] else None
        ),
    }


@app.get("/api/tasks/{job_id}/video")
async def get_video(job_id: str, token: str = ""):
    with db() as c:
        r = c.execute(
            "SELECT user_id, video_file, status FROM jobs WHERE id=?", (job_id,)
        ).fetchone()

    if not r or r["status"] != "done" or not r["video_file"]:
        raise HTTPException(404, "Видео не найдено")

    check_video_token(job_id, r["user_id"], token)

    path = VIDEO_DIR / r["video_file"]
    if not path.is_file():
        raise HTTPException(404, "Файл отсутствует")

    return FileResponse(path, media_type="video/mp4")


@app.post("/api/tasks/{job_id}/upscale", status_code=202)
async def create_upscale(
    job_id: str,
    user: dict = Depends(telegram_user),
    target: str = Form("1080p"),
):
    uid = int(user["id"])

    if not FAL_KEY:
        raise HTTPException(503, "Апскейл не настроен: добавь FAL_KEY в Variables")
    if target not in UPSCALE_TARGETS:
        raise HTTPException(400, f"Недопустимая цель: {target}")

    with db() as c:
        r = c.execute(
            "SELECT * FROM jobs WHERE id=? AND user_id=?", (job_id, uid)
        ).fetchone()

    if not r:
        raise HTTPException(404, "Задача не найдена")
    if r["status"] != "done" or not r["video_file"]:
        raise HTTPException(400, "Видео ещё не готово")

    # не даём создать второй апскейл на ту же цель одновременно
    with db() as c:
        exists = c.execute(
            "SELECT id FROM upscales WHERE job_id=? AND target=? "
            "AND status IN ('queued','running')",
            (job_id, target),
        ).fetchone()
    if exists:
        raise HTTPException(409, "Апскейл этого видео уже идёт")

    upscale_id = os.urandom(16).hex()
    price = estimate_upscale_price(target, int(r["duration"]))
    now = int(time.time())

    with db() as c:
        c.execute(
            "INSERT INTO upscales(id,job_id,user_id,target,status,price_usd,"
            "created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)",
            (upscale_id, job_id, uid, target, "queued", price, now, now),
        )

    if queue is not None:
        queue.put_nowait(("up", upscale_id))

    return {"id": upscale_id, "status": "queued", "price_usd": price}


@app.get("/api/upscales/{upscale_id}")
async def get_upscale(upscale_id: str, user: dict = Depends(telegram_user)):
    uid = int(user["id"])
    with db() as c:
        r = c.execute(
            "SELECT * FROM upscales WHERE id=? AND user_id=?", (upscale_id, uid)
        ).fetchone()
    if not r:
        raise HTTPException(404, "Апскейл не найден")

    return {
        "id": r["id"],
        "job_id": r["job_id"],
        "target": r["target"],
        "status": r["status"],
        "error": r["error"],
        "price_usd": r["price_usd"],
        "created_at": r["created_at"],
        "video_url": (
            f"/api/upscales/{r['id']}/video?token={sign_upscale(r['id'], uid)}"
            if r["video_file"] else None
        ),
    }


@app.get("/api/upscales/{upscale_id}/video")
async def get_upscale_video(upscale_id: str, token: str = ""):
    with db() as c:
        r = c.execute(
            "SELECT user_id, video_file, status FROM upscales WHERE id=?",
            (upscale_id,),
        ).fetchone()

    if not r or r["status"] != "done" or not r["video_file"]:
        raise HTTPException(404, "Видео не найдено")

    check_upscale_token(upscale_id, r["user_id"], token)

    path = VIDEO_DIR / r["video_file"]
    if not path.is_file():
        raise HTTPException(404, "Файл отсутствует")

    return FileResponse(path, media_type="video/mp4")


app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
