# Pocket Zen Sort 3.0 — Godot-порт

Уютная 15-луночная головоломка с монетами теперь на **Godot 4.7.2**: нативный
Mobile-рендер, 3D-стол, реалистичные PBR-монеты и 30 разных поверхностей.
Без рекламы, интернета и покупок.

![Pocket Zen Sort 3.0](https://raw.githubusercontent.com/Fobosa11/PocketZenSort/main/docs/godot/game.png)

## Что внутри

- **30 столов × 50 уровней** — 1500 детерминированных, 100% решаемых.
- **3D-стол**: дерево, резной бортик, вышитая дорожка с узором, солнечный свет.
- **30 текстур столов**: сосна, дуб, орех, лён, мрамор, сланец и другие.
- **Реалистичные монеты**: CC0-модель, normal / roughness / metallic, рифлёный гурт,
  отражения и тени. Цвет — по типу монеты.
- **Без ореолов**: никаких цветных колец вокруг стопок; число количества лежит
  на лице верхней монеты и выровнено по камере.
- **Анимации**: дуговые перелёты, падение при Deal, праздничные монеты при слиянии,
  волны, частицы, «поп» очков.
- **30 музыкальных лупов** + мягкие SFX; у каждого стола свой лад, темп и тембр.
- **Режим перед сном**: тёплые приглушённые цвета, ниже/тише музыка, без спешки.
- **Зум**: щипок, колесо мыши, ползунок 80–130%; сохраняется.
- **Deal, Rent, лёд, тайны, 10→3, undo / shuffle / hammer.**
- **HD**: 1080×2400, Mobile, MSAA 2×, 120 FPS.
- **Только VIBRATE**, `INTERNET` отсутствует.

![Меню](https://raw.githubusercontent.com/Fobosa11/PocketZenSort/main/docs/godot/menu.png)

## APK

- Файл: `PocketZenSort-3.0-godot.apk`
- Размер: **38 293 031 байт**
- versionCode **5**, versionName **3.0**
- package `com.dsh.pocketzensort`
- minSdk **24**, targetSdk **36**
- SHA-256: `4ef038dea961ae7b809109d9b8850c07cd0387c6bfeacf1764f02dc6d0eaf67a`
- Подпись: debug-ключ, v2 + v3; `zipalign -c -p 4` — OK
- APK собран Godot из проекта `godot/`, без Gradle.

## Установка

1. Скачайте APK из assets ниже.
2. Откройте в «Проводнике» → «Установить».
3. Разрешите установку из неизвестных источников.
4. Если MIUI пишет «проверка приложений» — отключите её или нажмите
   «Всё равно установить».
5. Сверьте размер и SHA-256.

APK обновляет web-версию 2.2 (тот же package и debug-ключ, versionCode 5).
При ошибке «пакет недействителен» удалите старую копию с другим ключом.

## Управление

- Коснуться стопки — поднять верхнюю группу.
- Коснуться другой лунки — перенести.
- **РАЗДАТЬ** — заполнить свободные лунки, оставив буфер.
- Щипок / колесо / ползунок — масштаб.
- Пауза слева сверху; системная «Назад» — пауза.
- Undo / Shuffle / Hammer — кнопки внизу.

![Настройки](https://raw.githubusercontent.com/Fobosa11/PocketZenSort/main/docs/godot/settings.png)

## Проверки

- `LOGIC`: 1500 уровней, 168 000 монет, 15 слотов, ≤10; слияние, Rent, лёд,
  Deal, undo, frozen top, buffer — **16/16 ok**.
- `AUTOTEST`: старт, ход, Deal, undo, shuffle, hammer, zoom, sleep — без ошибок,
  `AUTOTEST moved=true hammer=true score=10 slots=15 level=1`.
- APK: `apksigner` v2/v3 true, `zipalign` OK, `aapt2` — package/version/permissions.
- 30 table textures и 30 music loops присутствуют в APK.

## Ассеты

- Gold Coin Blank — Marcel Plagmann, CC0 (модель + PBR-текстуры).
- 30 текстур столов и узор вышивки — предоставлены пользователем.
- Музыка/SFX — оригинальные, синтезированы `godot/tools/gen_audio.py`.
- Дерево/резьба — процедурные текстуры.
- Без бабочек и без watermark-текстур.

## Legacy web 2.2

- https://github.com/Fobosa11/PocketZenSort/releases/tag/v2.2
- `dist/PocketZenSort-2.2.apk`, `dist/PocketZenSort.html`.

---

**Pocket Zen Sort 3.0 · Godot · 30 столов × 50 уровней · без рекламы и интернета.**
