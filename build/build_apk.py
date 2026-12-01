#!/usr/bin/env python3
"""Pocket Zen Sort — сборка подписанного APK без Gradle.

aapt2 + javac + d8 + zipalign + apksigner. JDK и Android build-tools лежат
в соседней папке _dl (как в пайплайне NeonRush); пути можно переопределить
переменными PZS_DL / JAVA_HOME.
"""
import glob
import os
import shutil
import subprocess
import sys
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DL = os.environ.get("PZS_DL", r"C:\Users\user\Documents\deepseek-harness\default-workspace\_dl")
JDK = os.environ.get("PZS_JDK", os.path.join(DL, "jdk", "jdk-17.0.21.1+2"))
BT = os.environ.get("PZS_BT", os.path.join(DL, "bt", "android-14"))
PLATFORM = os.environ.get("PZS_PLATFORM", os.path.join(DL, "plat", "android-UpsideDownCake"))
ANDROID_JAR = os.path.join(PLATFORM, "android.jar")

AND = os.path.join(ROOT, "android")
BUILD = os.path.join(ROOT, "build", "apk")
DIST = os.path.join(ROOT, "dist")
ASSETS = os.path.join(AND, "assets")

PKG = "com.dsh.pocketzensort"
MIN_SDK = "23"
TARGET_SDK = "34"
VERSION_CODE = "4"
VERSION_NAME = "2.2"
OUT_NAME = "PocketZenSort.apk"


def run(cmd, env=None):
    print(">", " ".join(str(c) for c in cmd))
    p = subprocess.run(cmd, capture_output=True, text=True, env=env)
    if p.returncode != 0:
        print(p.stdout[-5000:])
        print(p.stderr[-5000:])
        raise SystemExit("FAILED (%d): %s" % (p.returncode, cmd[0]))
    if p.stdout.strip():
        print(p.stdout.strip()[-1800:])
    return p


def check_toolchain():
    for p in (JDK, BT, PLATFORM, ANDROID_JAR):
        if not os.path.exists(p):
            sys.exit("Не найден компонент SDK: %s" % p)
    for exe in ("aapt2.exe", "zipalign.exe", "apksigner.bat"):
        if not os.path.exists(os.path.join(BT, exe)):
            sys.exit("Не найден build-tools/%s" % exe)
    for exe in ("javac.exe", "java.exe", "keytool.exe"):
        if not os.path.exists(os.path.join(JDK, "bin", exe)):
            sys.exit("Не найден JDK/%s" % exe)


def main():
    check_toolchain()
    env = dict(os.environ)
    env["JAVA_HOME"] = JDK
    env["PATH"] = os.path.join(JDK, "bin") + os.pathsep + BT + os.pathsep + env.get("PATH", "")

    if os.path.isdir(BUILD):
        shutil.rmtree(BUILD)
    os.makedirs(BUILD)
    os.makedirs(DIST, exist_ok=True)
    os.makedirs(ASSETS, exist_ok=True)

    # 1. single-file HTML + иконки
    run([sys.executable, os.path.join(ROOT, "build", "build_single.py")], env=env)
    run([sys.executable, os.path.join(ROOT, "build", "make_icon.py")], env=env)
    shutil.copyfile(os.path.join(DIST, "PocketZenSort.html"), os.path.join(ASSETS, "index.html"))

    aapt2 = os.path.join(BT, "aapt2.exe")
    javac = os.path.join(JDK, "bin", "javac.exe")
    java = os.path.join(JDK, "bin", "java.exe")
    keytool = os.path.join(JDK, "bin", "keytool.exe")
    zipalign = os.path.join(BT, "zipalign.exe")
    apksigner = os.path.join(BT, "apksigner.bat")

    compiled = os.path.join(BUILD, "compiled.zip")
    unsigned = os.path.join(BUILD, "unsigned.apk")
    gen = os.path.join(BUILD, "gen")
    classes = os.path.join(BUILD, "classes")
    dex = os.path.join(BUILD, "dex")

    # 2. ресурсы
    run([aapt2, "compile", "--dir", os.path.join(AND, "res"), "-o", compiled], env=env)

    # 3. manifest + resources -> APK
    run([
        aapt2, "link", "-o", unsigned,
        "-I", ANDROID_JAR,
        "--manifest", os.path.join(AND, "AndroidManifest.xml"),
        "-R", compiled,
        "--java", gen,
        "--min-sdk-version", MIN_SDK,
        "--target-sdk-version", TARGET_SDK,
        "--version-code", VERSION_CODE,
        "--version-name", VERSION_NAME,
        "--auto-add-overlay",
    ], env=env)

    # 4. java -> class
    sources = [
        os.path.join(gen, PKG.replace(".", os.sep), "R.java"),
        os.path.join(AND, "src", PKG.replace(".", os.sep), "MainActivity.java"),
    ]
    run([
        javac, "-encoding", "UTF-8", "-source", "11", "-target", "11",
        "-classpath", ANDROID_JAR, "-d", classes,
    ] + sources, env=env)

    # 5. class -> dex
    os.makedirs(dex)
    class_files = glob.glob(os.path.join(classes, "**", "*.class"), recursive=True)
    run([
        java, "-cp", os.path.join(BT, "lib", "d8.jar"), "com.android.tools.r8.D8",
        "--release", "--min-api", MIN_SDK, "--lib", ANDROID_JAR,
        "--output", dex,
    ] + class_files, env=env)

    # 6. dex + assets: добавляем записи без пережатия
    with zipfile.ZipFile(unsigned, "a", zipfile.ZIP_STORED) as z:
        z.write(os.path.join(dex, "classes.dex"), "classes.dex")
        with open(os.path.join(ASSETS, "index.html"), "rb") as f:
            z.writestr("assets/index.html", f.read(), compress_type=zipfile.ZIP_STORED)

    # 7. выравнивание и подпись
    aligned = os.path.join(BUILD, "aligned.apk")
    run([zipalign, "-f", "-p", "4", unsigned, aligned], env=env)

    ks = os.path.join(ROOT, "build", "debug.keystore")
    if not os.path.exists(ks):
        run([
            keytool, "-genkeypair", "-keystore", ks, "-alias", "androiddebugkey",
            "-storepass", "android", "-keypass", "android", "-keyalg", "RSA",
            "-keysize", "2048", "-validity", "12000",
            "-dname", "CN=Android Debug,O=Android,C=US",
        ], env=env)

    out_apk = os.path.join(DIST, OUT_NAME)
    if os.path.exists(out_apk):
        os.remove(out_apk)
    run([
        apksigner, "sign", "--ks", ks, "--ks-pass", "pass:android",
        "--key-pass", "pass:android", "--ks-key-alias", "androiddebugkey",
        "--v1-signing-enabled", "true", "--v2-signing-enabled", "true",
        "--v3-signing-enabled", "true", "--v4-signing-enabled", "false",
        "--out", out_apk, aligned,
    ], env=env)

    # 8. проверки: подпись, выравнивание, манифест, отсутствие INTERNET
    run([zipalign, "-c", "-p", "4", out_apk], env=env)
    verify = run([apksigner, "verify", "--verbose", "--print-certs", out_apk], env=env)
    if "Verified using v2 scheme" not in verify.stdout and "Verifies" not in verify.stdout:
        raise SystemExit("APK signature verification did not report success")
    badging = run([aapt2, "dump", "badging", out_apk], env=env)
    if "android.permission.INTERNET" in badging.stdout:
        raise SystemExit("APK unexpectedly requests INTERNET permission")
    if "uses-permission: name='android.permission.VIBRATE'" not in badging.stdout:
        raise SystemExit("VIBRATE permission missing")
    run([aapt2, "dump", "permissions", out_apk], env=env)

    size = os.path.getsize(out_apk)
    run([sys.executable, os.path.join(ROOT, "build", "make_dist_page.py")], env=env)
    print("\n=== APK READY:", out_apk, round(size / 1024, 1), "KB")
    print("=== minSdk", MIN_SDK, "targetSdk", TARGET_SDK, "version", VERSION_NAME)
    print("=== permissions: VIBRATE only; INTERNET absent")


if __name__ == "__main__":
    main()
