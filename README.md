# Lilmonako Studio Pro 11.0 — ShotDeck Cinema Lookbook + 3D Motion Edition

Личная AI-киностудия и видеоредактор уровня Apple Pro / DaVinci Resolve / ShotDeck / CapCut для Telegram Mini App и ПК (`/web`):

- **ShotDeck Cinema Lookbook (26 эталонных 35mm кадров GPT Image в `static/media/lookbook/`):**
  - **Свет (8):** Chiaroscuro / Low-Key, Neon Noir Wet, Golden Hour Backlit, Sodium Vapor Night, Overcast Soft (Fincher), Overhead Top-Down, Practical / Headlights, Direct Flash.
  - **Оптика (7):** 16mm Ultra-Wide, 24mm Anamorphic, 35mm Classic Cinema, 50mm Natural Eye, 85mm Portrait Tele, 100mm Macro, SnorriCam / Body Rig.
  - **Плёнка и цвет (6):** Kodak Vision3 500T, Kodak 2383 Print, CineStill 800T Halation, 16mm Gritty, Bleach Bypass, High-Contrast B&W.
  - **Композиция (5):** Extreme Wide (EWS), Medium Two-Shot, Tight Close-Up, Low-Angle Hero, Dutch Angle.
  - Живой поиск по всем 26 карточкам, превью русских описаний и английских тегов промпта при наведении, 5 кино-пресетов в 1 клик.
- **9 реальных 3D-превью движений камеры (Blender 5.3 + FFmpeg H.264 в `static/media/cam/`):**
  - Ультралёгкие зацикленные MP4 (`480px`, `24fps`, `-movflags +faststart`, 21–82 КБ каждый) с автопаузой вне экрана через `IntersectionObserver`.
- **«Рецепт кадра» + Типизированные роли референсов + ShotDeck Color DNA:**
  - Полоса `[Свет] [Оптика] [Плёнка] [Камера]` прямо над полем сценария с мини-превью и авто-подмешиванием в промпт при генерации.
  - Клик по роли на любом фото-референсе переключает: `Персонаж` / `Локация` / `Свет/Цвет` / `Одежда/Объект` / `Композиция` с авто-привязкой `@ImageN`.
  - Автоматический экстрактор 5 доминантных HEX-цветов (`Color DNA`) на `<canvas>` из любого фото или карточки света.
- **Дизайн «дорогой инструмент» + чистая монтажка FFmpeg:**
  - Матовый графит `#0B0C0E` (нейтральный фон без красной засветки при цветокоре), монохромный логотип, контрастные белые CTA `#F5F5F7`, расширенный редактор сценария («Развернуть»), пустой экран монтажа с быстрой загрузкой последних 3 видео, русские подписи и live-превью FX-ударов при наведении, перевод ошибок API на русский и `asyncio.Semaphore(1)` на бэкенде для стабильной работы Railway.
