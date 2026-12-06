# Pocket Zen Sort 3.1 — панорама, ASMR и больше сока

Обновление Godot-версии: удобная навигация по увеличенному столу, пространственный
звук, комнатный ASMR-фон, искры и более мягкие вибрации.

![Pocket Zen Sort 3.1](https://raw.githubusercontent.com/Fobosa11/PocketZenSort/main/docs/godot/game.png)

## Что нового

- **Панорама при зуме**:
  - два пальца двигают стол, когда масштаб > 100%;
  - на ПК — ПКМ, средняя кнопка или **Shift + drag**;
  - панорама ограничена краями, чтобы не улететь в пустоту.
- **Двойной тап по столу** мгновенно сбрасывает масштаб и панораму к центру.
- **Пространственные SFX**: выбор, перенос, слияние и Deal звучат из конкретной
  лунки, а не по центру.
- **Комнатный ASMR-фон**: очень тихий тёплый шум и низкий гул; в режиме сна тише.
- **Больше сока**:
  - мягкая цветная вспышка при слиянии;
  - искры на верхних монетах каждые 2–4 секунды;
  - второй слой медленных пылинок;
  - стол «поднимается» при входе на уровень;
  - слияние вибрирует двумя мягкими импульсами, Deal — двумя короткими.
- **Настройки**: подсказка про два пальца и двойной тап; help обновлён.
- Все столы, монеты, музыка и текстуры из 3.0 сохранены.

![Меню](https://raw.githubusercontent.com/Fobosa11/PocketZenSort/main/docs/godot/menu.png)

## APK

- Файл: `PocketZenSort-3.1-godot.apk`
- Размер: **38 346 470 байт**
- versionCode **6**, versionName **3.1**
- package `com.dsh.pocketzensort`
- minSdk **24**, targetSdk **36**
- SHA-256: `2cc4e5acdbf7df21d6947923e4123f07146aab2912ea39c9dde3eac7fd749676`
- Подпись: debug-ключ, v2 + v3; `zipalign -c -p 4` — OK
- Только `VIBRATE`; `INTERNET` отсутствует.

## Установка

1. Скачайте APK из assets ниже.
2. Откройте в «Проводнике» → «Установить».
3. Разрешите установку из неизвестных источников.
4. Сверьте размер и SHA-256.

APK обновляет 3.0/2.2: тот же package и debug-ключ, versionCode 6.

## Управление

- Тап по стопке → выбрать; тап по другой лунке → перенести.
- **Раздать** — заполнить свободные лунки, оставив буфер.
- **Зум** — щипок/колесо/ползунок.
- **Панорама** — два пальца при увеличении; **двойной тап** — сброс.
- **Undo / Shuffle / Hammer** — кнопки внизу.
- Пауза — слева сверху или системная «Назад».

![Режим сна](https://raw.githubusercontent.com/Fobosa11/PocketZenSort/main/docs/godot/sleep.png)

## Проверки

- `AUTOTEST`: ход, Deal, undo, shuffle, hammer, zoom, pan, reset, sleep —
  `AUTOTEST moved=true hammer=true score=10 slots=15 level=1 pan_reset=true`.
- `LOGIC`: 1500 уровней, 168 000 монет, слияние/Rent/лёд/Deal — 16/16 ok.
- APK: `apksigner` v2/v3, `zipalign`, `aapt2`, zip test — OK.
- В APK: 30 текстур столов, 30 музыкальных лупов, room tone, 8 SFX, без tests.

![Настройки](https://raw.githubusercontent.com/Fobosa11/PocketZenSort/main/docs/godot/settings.png)

## Ассеты

- Gold Coin Blank — Marcel Plagmann, CC0.
- 30 текстур столов и узор вышивки — предоставлены пользователем.
- Музыка/SFX/room tone — оригинальные, процедурные.
- Дерево/резьба — процедурные текстуры.

## Legacy

- 3.0: https://github.com/Fobosa11/PocketZenSort/releases/tag/v3.0
- Web 2.2: https://github.com/Fobosa11/PocketZenSort/releases/tag/v2.2

---

**Pocket Zen Sort 3.1 · Godot · 30 столов × 50 уровней · без рекламы и интернета.**
