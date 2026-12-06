# Pocket Zen Sort — Godot 4.7.2

Нативный порт: 3D-стол, PBR-монеты, 30 столов × 50 уровней, музыка и режим сна.

## Запуск

```powershell
$godot = "C:\Users\user\Tools\Godot\4.7.2\godot_console.exe"
& $godot --path . --editor      # редактор
& $godot --path .               # игра
& $godot --headless --path . --quit-after 5
```

Аргументы для кадров: `--game`, `--sleep`, `--settings`, `--tables`;
`--autotest` — прогон хода/Deal/undo/shuffle/hammer.

## Экспорт Android

```powershell
& $godot --headless --path . --import
& $godot --headless --path . --export-debug "Android" "build/PocketZenSort-3.0-godot.apk"
```

`export_presets.cfg` использует `gradle_build/use_gradle_build=false`, поэтому
нужны только Android build-tools (apksigner/zipalign), platform-tools/adb и JDK17.
Если `apksigner` на Windows не может создать temp, задайте
`JAVA_TOOL_OPTIONS=-Djava.io.tmpdir=<writable>`.

## Данные

- `data/levels.json` — 1500 уровней, 168 000 монет.
- `data/themes.json` — 30 палитр/названий.
- `tools/export_data.mjs` — пересобрать данные из `../src/levelgen.js`.
- `tools/gen_audio.py` — пересобрать 30 музыкальных лупов и SFX.

## Тесты

```powershell
& $godot --headless --path . --script res://tests/test_logic.gd --quit-after 120
& $godot --headless --path . --autotest
```

## Ассеты

См. `../README.md`: Gold Coin Blank (Marcel Plagmann, CC0), 30 текстур столов
и узор — от пользователя, музыка/SFX — оригинальные процедурные.
