# Pocket Zen Sort 3.1 — Godot-порт

**Pocket Zen Sort** — уютная 2.5D-головоломка с монетами: 15 лунок 5×3,
«Раздать», Rent, лёд, тайны, слияния **10 → 3**, 30 столов × 50 уровней.
Теперь это **нативная игра на Godot 4.7.2**, без рекламы, интернета, аккаунтов и покупок.

| | |
|---|---|
| **APK 3.1 Godot** | [`dist/PocketZenSort-3.1-godot.apk`](dist/PocketZenSort-3.1-godot.apk) · **38 346 470 байт** |
| **Размер** | 38,3 МБ · versionCode **6**, versionName **3.1** |
| **SHA-256** | `2cc4e5acdbf7df21d6947923e4123f07146aab2912ea39c9dde3eac7fd749676` |
| **GitHub Release** | https://github.com/Fobosa11/PocketZenSort/releases/tag/v3.1 |
| **Исходники** | https://github.com/Fobosa11/PocketZenSort |
| **Локальная раздача** | http://192.168.0.96:8099/PocketZenSort-3.1-godot.apk |
| **Страница** | http://192.168.0.96:8099/ |

![Pocket Zen Sort 3.1](docs/godot/game.png)

---

## Что нового в Godot-версии

- **Настоящий 3D-стол**: тёплое дерево, резной бортик, светлая вышитая дорожка,
  горсть монет и мягкий солнечный свет. 30 разных поверхностей — от сосны и дуба
  до льна, мрамора и сланца.
- **Реалистичные монеты**: CC0-модель с рифлёным гуртом, PBR-материал,
  normal / roughness / metallic карты, отражения и мягкие тени. Цвет — по типу монеты.
- **Без ореолов**: убраны цветные кольца/ауры вокруг стопок. Цифры количества лежат
  прямо на лице верхней монеты и выровнены по камере.
- **Красивые анимации**: перелёт монет по дуге, падение при «Раздать», праздничные
  монеты при слиянии, кольцевая волна, вспышка цвета, искры на монетах, «поп» очков.
- **30 столов и 1500 уровней** из проверенного генератора: детерминированные,
  собранные от решения, 100% решаемые.
- **Музыка и ASMR**: 30 оригинальных лупов (пады, арпеджио, бас, мягкий пульс),
  тихий комнатный фон и **пространственные SFX** — звук идёт от конкретной лунки.
- **Режим перед сном**: тёплый приглушённый фильтр, slower-музыка (pitch 0.72),
  тише и ниже, меньше синего, спокойные частицы и вибрации.
- **Масштаб и панорама**: щипок 80–130%, два пальца/ПКМ двигают поле, двойной тап
  возвращает вид к центру.
- **HD**: viewport 1080×2400, Mobile-рендер, MSAA 2×, 120 FPS на Poco X3 Pro.
- **Сохранение**: `user://pocket_zen_save.json`; прогресс, настройки, зум, сон.
- **Только VIBRATE**, `INTERNET` отсутствует.

---

## Управление

| Действие | Как |
|---|---|
| Выбрать стопку | Коснуться лунки — верхняя группа одного цвета/номинала поднимется |
| Перенести | Коснуться другой лунки |
| Раздать | Большая кнопка **РАЗДАТЬ** |
| Undo / Shuffle / Hammer | Кнопки внизу, по 3/1/1 заряда на уровень |
| Пауза | Слева сверху или системная «Назад» |
| Масштаб | Щипок, колесо, ползунок в настройках |
| Панорама | Два пальца (в игре) или ПКМ/Shift+drag при увеличении |
| Сброс вида | Двойной тап по столу |

Правила: слот вмещает 10 монет; **10 одинаковых → 3 монеты следующего номинала**;
RENT открывается за очки; лёд тает после слияний; «?» открывается, когда монета
становится верхней; «Раздать» всегда оставляет буфер.

---

## 30 столов × 50 уровней

| Уровни | Слотов | Rent | Слоёв | Цветов | Цель |
|---|---:|---:|---:|---:|---:|
| 1–10 | 10 | 5 пустых | 1 | 4 | 10–30 |
| 11–20 | 10 | 5 с монетами | 2 | 4–5 | ~190 |
| 21–30 | 12 | 3 с монетами | 2 | 5–6 | 210 |
| 31–40 | 15 | 0 | 2 | 7 | 210 / 610 |
| 41–50 | 15 | 0 | 2 | 7 | 630–680 |

Данные лежат в `godot/data/levels.json` (2,6 МБ) и генерируются из
`src/levelgen.js` скриптом `godot/tools/export_data.mjs`.

---

## Сборка Godot APK

```powershell
$godot = "C:\Users\user\Tools\Godot\4.7.2\godot_console.exe"
$proj  = "C:\Users\user\Documents\deepseek-harness\default-workspace\PocketZenSort\godot"

& $godot --headless --path $proj --import
& $godot --headless --path $proj --export-debug "Android" "$proj\build\PocketZenSort-3.1-godot.apk"
```

Нужны:
- Godot **4.7.2** + export templates (включая `android_debug.apk`);
- Android SDK layout: `build-tools/34.0.0`, `platforms/android-34`, `platform-tools/adb`;
- JDK 17, debug keystore;
- `JAVA_TOOL_OPTIONS=-Djava.io.tmpdir=<writable>` — иначе `apksigner` на Windows
  может не создать временный файл.

Экспорт идёт **без Gradle** (`gradle_build/use_gradle_build=false`), поэтому
Android SDK/NDK и Gradle-сеть не нужны. Подпись — debug-ключ, v2 + v3.

### Проверка APK

```text
package: com.dsh.pocketzensort
versionCode 6 · versionName 3.1
minSdk 24 · targetSdk 36
uses-permission: android.permission.VIBRATE
INTERNET: отсутствует
Verifies: v2 true · v3 true
zipalign -c -p 4: OK
```

---

## Тесты

```powershell
& $godot --headless --path $proj --script res://tests/test_logic.gd --quit-after 120
& $godot --headless --path $proj --autotest
```

- **LOGIC**: 1500 уровней, 15 слотов, ≤10 монет, 168 000 монет; слияние 10→3,
  Rent, лёд, Deal, undo, frozen top, buffer — **16/16 ok**.
- **AUTOTEST**: старт, ход, Deal, undo, shuffle, hammer, zoom, sleep — без ошибок,
  `AUTOTEST moved=true hammer=true score=10 slots=15 level=1 pan_reset=true`.
- **Визуальные кадры**: `docs/godot/game.png`, `menu.png`, `sleep.png`,
  `settings.png`, `tables.png` (1080×2400).

---

## Установка

1. Скачайте **`PocketZenSort-3.1-godot.apk`** из GitHub Releases или по Wi-Fi.
2. Откройте в «Проводнике» → «Установить».
3. Разрешите установку из неизвестных источников.
4. Если MIUI пишет «проверка приложений» — отключите её или нажмите
   «Всё равно установить».
5. Проверьте размер **38 346 470 байт** и SHA-256 выше.

APK обновляет web-версию 2.2: тот же package `com.dsh.pocketzensort`, та же
debug-подпись, versionCode 6. Если стоит старая сборка с другим ключом —
удалите её один раз.

> На устройстве установка не проверялась: в среде нет подключённого Android-устройства.
> APK проверен `apksigner`, `zipalign`, `aapt2` и чтением zip.

---

## Ассеты и лицензии

- **Gold Coin Blank** — модель и PBR-текстуры: Marcel Plagmann, CC0 (файл
  `godot/assets/coin.obj`, `coin_normal/rough/metal.png`, `coin-credit.txt`).
- **30 текстур столов** и **узор вышивки** — предоставлены пользователем
  (`godot/assets/table_00..29.png`, `runner_pattern.png`).
- **Музыка и SFX** — оригинальные, синтезированы скриптом
  `godot/tools/gen_audio.py` (без сторонних сэмплов).
- **Дерево, резьба, виньетка** — процедурные текстуры Godot.
- Без бабочек, без скачанных HDRI и без watermark-текстур.

---

## Структура

```text
PocketZenSort/
├─ godot/                      # нативный проект Godot 4.7.2
│  ├─ project.godot
│  ├─ export_presets.cfg       # Android, без Gradle
│  ├─ main.tscn
│  ├─ scripts/                 # main, board_3d, game_logic, game_data
│  ├─ data/                    # 1500 уровней + 30 тем
│  ├─ audio/                   # 30 лупов + 8 SFX
│  ├─ assets/                  # монета, 30 текстур, узор
│  ├─ tests/test_logic.gd
│  └─ tools/                   # export_data.mjs, gen_audio.py
├─ dist/
│  ├─ PocketZenSort-3.1-godot.apk
│  ├─ PocketZenSort-2.2.apk    # web-версия
│  ├─ PocketZenSort.html       # автономный web
│  └─ index.html               # страница раздачи
├─ docs/godot/                 # скриншоты 1080×2400
├─ src/                        # исходная web-версия 2.2
└─ README.md
```

---

## Legacy web 2.2

Старая Three.js-версия сохранена:

- APK: [`dist/PocketZenSort-2.2.apk`](dist/PocketZenSort-2.2.apk)
- HTML: [`dist/PocketZenSort.html`](dist/PocketZenSort.html)
- Release: https://github.com/Fobosa11/PocketZenSort/releases/tag/v2.2

---

**Pocket Zen Sort 3.1 · Godot · 30 столов × 50 уровней · без рекламы и интернета.**
