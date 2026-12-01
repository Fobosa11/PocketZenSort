#!/usr/bin/env python3
"""Pocket Zen Sort — уютная страница раздачи APK для локального Wi-Fi."""
import hashlib
import os
import shutil
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, "dist")
APK = os.path.join(DIST, "PocketZenSort.apk")
APK_VERSION = "2.2"
APK_STABLE = os.path.join(DIST, "PocketZenSort-%s.apk" % APK_VERSION)
ICON = os.path.join(ROOT, "docs", "icon-512.png")

TEMPLATE = """<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#1a110b">
<title>Pocket Zen Sort — скачать APK</title>
<style>
  :root { --accent:#e8b86d; --cream:#f8f1e5; --muted:rgba(248,241,229,.66); --line:rgba(248,241,229,.14); }
  * { box-sizing:border-box; -webkit-tap-highlight-color:transparent; }
  html,body { margin:0; min-height:100%; }
  body {
    font-family:"Segoe UI",system-ui,-apple-system,Roboto,Arial,sans-serif; color:var(--cream);
    background:
      radial-gradient(90% 60% at 50% 0%, rgba(232,184,109,.18), transparent 58%),
      linear-gradient(180deg,#1a110b 0%,#3f2818 55%,#120c08 100%);
    min-height:100vh; display:flex; align-items:center; justify-content:center; padding:24px 16px calc(24px + env(safe-area-inset-bottom));
  }
  .card {
    width:100%; max-width:520px; border-radius:28px; padding:26px 22px 22px;
    background:linear-gradient(165deg,rgba(42,30,22,.92),rgba(16,12,9,.96));
    border:1px solid var(--line); box-shadow:0 26px 80px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,255,255,.07);
    text-align:center; backdrop-filter:blur(12px);
  }
  .icon { width:112px; height:112px; border-radius:26px; box-shadow:0 18px 40px rgba(0,0,0,.45); border:1px solid rgba(255,255,255,.12); }
  .eyebrow { margin-top:16px; font-size:10px; letter-spacing:.24em; text-transform:uppercase; color:var(--accent); }
  h1 { margin:6px 0 4px; font-family:"Palatino Linotype",Palatino,Georgia,serif; font-weight:400; font-size:42px; line-height:1; letter-spacing:-.02em; }
  h1 em { color:var(--accent); font-style:italic; }
  .sub { margin:10px 0 0; color:var(--muted); font-size:13px; line-height:1.55; }
  .stats { display:flex; gap:8px; justify-content:center; flex-wrap:wrap; margin:18px 0; }
  .stat { padding:7px 11px; border-radius:999px; border:1px solid var(--line); background:rgba(0,0,0,.18); font-size:10px; letter-spacing:.06em; color:var(--muted); }
  .dl {
    display:flex; align-items:center; justify-content:center; gap:9px; width:100%; min-height:58px;
    margin-top:8px; border-radius:16px; text-decoration:none; color:#241708; font-weight:700; font-size:16px;
    background:linear-gradient(180deg,#f3cd8a,var(--accent)); box-shadow:0 14px 30px rgba(0,0,0,.35), inset 0 1px 0 rgba(255,255,255,.4);
  }
  .dl small { font-weight:500; font-size:11px; opacity:.7; }
  .checksum { margin:12px 0 0; font-size:9px; line-height:1.5; color:rgba(248,241,229,.38); word-break:break-all; }
  .checksum code { color:rgba(248,241,229,.60); font-size:9px; }
  .steps { margin:22px 0 0; text-align:left; border-top:1px solid var(--line); padding-top:16px; }
  .steps h2 { margin:0 0 10px; font-family:"Palatino Linotype",Palatino,Georgia,serif; font-weight:400; font-size:18px; }
  .steps ol { margin:0; padding-left:19px; color:var(--muted); font-size:11px; line-height:1.75; }
  .steps b { color:var(--cream); }
  .links { margin-top:16px; display:grid; grid-template-columns:1fr 1fr; gap:8px; }
  .links a { min-height:44px; display:grid; place-items:center; border-radius:12px; border:1px solid var(--line); background:rgba(255,255,255,.05); color:var(--cream); text-decoration:none; font-size:10px; letter-spacing:.05em; }
  .foot { margin:16px 0 0; font-size:9px; letter-spacing:.10em; text-transform:uppercase; color:rgba(248,241,229,.36); line-height:1.7; }
  @media (min-width:700px) { .card { max-width:560px; } }
</style>
</head>
<body>
<main class="card">
  <img class="icon" src="icon.png" alt="Pocket Zen Sort">
  <div class="eyebrow">Уютная 3D-головоломка · офлайн</div>
  <h1>Pocket <em>Zen</em> Sort</h1>
  <p class="sub">15 слотов, 30 столов, 1500 уровней, «Раздать», Rent-слоты, лёд и тихая музыка для каждого стола.<br>Без интернета. Без рекламы. Без спешки.</p>
  <div class="stats">
    <span class="stat">15 слотов · 5×3</span>
    <span class="stat">30 × 50 уровней</span>
    <span class="stat">Poco X3 Pro</span>
  </div>
  <a class="dl" href="__APK__" download>Скачать APK <small>__SIZE__</small></a>
  <p class="checksum">SHA-256: <code>__SHA__</code></p>
  <div class="steps">
    <h2>Установка на Poco X3 Pro</h2>
    <ol>
      <li>Скачайте файл по этой странице.</li>
      <li>Откройте его в «Проводнике» → <b>Установить</b>.</li>
      <li>Разрешите установку из неизвестных источников для Проводника.</li>
      <li>Если MIUI пишет «Приложение не установлено», отключите «Проверку приложений» или нажмите «Всё равно установить».</li>
    </ol>
  </div>
  <div class="links">
    <a href="PocketZenSort.html">Открыть HTML-версию</a>
    <a href="__APK__">Прямая ссылка на APK</a>
  </div>
  <p class="foot">Подписано debug-ключом для установки вне Google Play.<br>Единственное разрешение — вибрация. Интернет не запрашивается.</p>
</main>
</body>
</html>
"""


def main():
    if not os.path.exists(APK):
        raise SystemExit("APK not found: " + APK)
    data = open(APK, "rb").read()
    size = len(data)
    sha = hashlib.sha256(data).hexdigest()
    size_txt = ("%.1f МБ" % (size / 1024 / 1024)) if size > 1024 * 1024 else ("%.0f КБ" % (size / 1024))
    shutil.copyfile(APK, APK_STABLE)
    # Some Windows file filters briefly rename freshly written *.apk files.
    if not os.path.exists(APK_STABLE) and os.path.exists(APK_STABLE + "1"):
        shutil.move(APK_STABLE + "1", APK_STABLE)
    if not os.path.exists(APK_STABLE):
        raise SystemExit("Versioned APK was not created: " + APK_STABLE)
    html = (TEMPLATE
            .replace("__SIZE__", size_txt)
            .replace("__SHA__", sha)
            .replace("__APK__", os.path.basename(APK_STABLE)))
    out = os.path.join(DIST, "index.html")
    with open(out, "w", encoding="utf-8", newline="\n") as f:
        f.write(html)
    if os.path.exists(ICON):
        shutil.copyfile(ICON, os.path.join(DIST, "icon.png"))
    print("OK", out, size_txt, sha)
    print("    " + time.strftime("%Y-%m-%d %H:%M"))


if __name__ == "__main__":
    main()
