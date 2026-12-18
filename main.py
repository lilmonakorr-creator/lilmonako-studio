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

# длительность — любой диапазон от MIN до MAX (ползунок в приложении)
MIN_DURATION = 2
MAX_DURATION = 45
# лимит длины промпта (как у HappyWan)
MAX_PROMPT_CHARS = int(os.getenv("MAX_PROMPT_CHARS", "20000"))

POLL_SECONDS = 15          # как часто спрашиваем Alibaba о готовности
POLL_ATTEMPTS = 240        # ~1 час максимум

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

        # миграция для старой базы без колонки price_usd
        cols = {r["name"] for r in c.execute("PRAGMA table_info(jobs)").fetchall()}
        if "price_usd" not in cols:
            c.execute("ALTER TABLE jobs ADD COLUMN price_usd REAL NOT NULL DEFAULT 0")


def fail_job(job_id: str, error: str) -> None:
    with db() as c:
        c.execute(
            "UPDATE jobs SET status='failed', error=?, updated_at=? WHERE id=?",
            (error[:1000], int(time.time()), job_id),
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


# ---------------------------------------------------------------- подписанные ссылки на видео

def sign_video(job_id: str, user_id: int, ttl: int = 6 * 3600) -> str:
    expires = int(time.time()) + ttl
    msg = f"{job_id}:{user_id}:{expires}".encode()
    sig = hmac.new(MEDIA_SECRET, msg, hashlib.sha256).hexdigest()
    return f"{expires}.{sig}"


# ---------------------------------------------------------------- обработка задачи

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

        # уведомление в Telegram (если не получилось — не критично)
        if bot_instance is not None:
            try:
                await bot_instance.send_video(
                    chat_id=job["user_id"],
                    video=BufferedInputFile(video_file.read_bytes(), filename="video.mp4"),
                    caption="🎬 Ваше видео готово",
                )
            except Exception as exc:
                print("telegram send_video failed:", exc)

        with db() as c:
            c.execute(
                "UPDATE jobs SET status='done', video_file=?, error=NULL, updated_at=? WHERE id=?",
                (video_file.name, int(time.time()), job_id),
            )

    except Exception as exc:
        fail_job(job_id, str(exc))


async def worker_loop(q: asyncio.Queue) -> None:
    while True:
        job_id = await q.get()
        try:
            await process_job(job_id)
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
        pending = [
            r["id"] for r in c.execute(
                "SELECT id FROM jobs WHERE status IN ('queued','running') "
                "ORDER BY created_at"
            ).fetchall()
        ]

    worker_task = asyncio.create_task(worker_loop(queue), name="worker")
    for jid in pending:
        queue.put_nowait(jid)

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
        with suppress(asyncio.CancelledError):
            await worker_task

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
    # <video src="..."> не умеет слать заголовки, поэтому здесь короткая
    # подписанная ссылка (?token=...), которую выдаёт только /api/tasks.
    try:
        exp_s, sig = token.split(".", 1)
        expires = int(exp_s)
    except Exception:
        raise HTTPException(403, "Нет токена")

    if expires < int(time.time()):
        raise HTTPException(403, "Ссылка истекла — обнови страницу")

    with db() as c:
        r = c.execute(
            "SELECT user_id, video_file, status FROM jobs WHERE id=?", (job_id,)
        ).fetchone()

    if not r or r["status"] != "done" or not r["video_file"]:
        raise HTTPException(404, "Видео не найдено")

    expected = hmac.new(
        MEDIA_SECRET,
        f"{job_id}:{r['user_id']}:{expires}".encode(),
        hashlib.sha256,
    ).hexdigest()
    if not hmac.compare_digest(expected, sig):
        raise HTTPException(403, "Неверная подпись")

    path = VIDEO_DIR / r["video_file"]
    if not path.is_file():
        raise HTTPException(404, "Файл отсутствует")

    return FileResponse(path, media_type="video/mp4")


app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
