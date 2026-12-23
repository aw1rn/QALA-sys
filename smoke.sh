#!/usr/bin/env bash
# Ставит каждый APK на эмулятор, открывает и снимает экран через 75 секунд (бесплатный сервер может спать).
set -u
mkdir -p shots
adb shell dumpsys package com.google.android.webview | grep -m2 versionName > shots/webview-version.txt || true
adb shell settings put system screen_off_timeout 1800000 || true
run() {
  local apk=$1 pkg=$2 name=$3
  adb install -r "out/$apk" > "shots/$name-install.txt" 2>&1
  adb shell pm grant "$pkg" android.permission.ACCESS_FINE_LOCATION 2>/dev/null || true
  adb shell monkey -p "$pkg" -c android.intent.category.LAUNCHER 1 > /dev/null 2>&1
  sleep 4
  adb exec-out screencap -p > "shots/$name-0s.png"
  sleep 90
  adb exec-out screencap -p > "shots/$name-75s.png"
  adb shell dumpsys activity activities | grep -m3 -E "mResumedActivity|topResumedActivity" > "shots/$name-activity.txt" || true
  adb logcat -d -s AndroidRuntime:E chromium:I | grep -E "CONSOLE|FATAL|Uncaught|Error" > "shots/$name-errors.txt" || true
  adb logcat -c || true
  adb shell am force-stop "$pkg"
}
run QALA-Sport.apk kz.qala.sport sport
run QALA-Qino-TV.apk kz.qala.qino qino
run QALA-Music.apk kz.qala.music music
run QALA.apk kz.qala.app qala
ls -la shots
