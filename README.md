# QALA Android

Android-обёртки (WebView) над живыми сайтами QALA: QALA Sport, QALA Qino TV, QALA Music и QALA.
Один проект, четыре варианта сборки (`productFlavors`): `sport`, `qino`, `music`, `qala`.

- Сборка: GitHub Actions на каждый пуш в ветку `apk` (`gradle assembleRelease`), APK подписываются в той же сборке и кладутся в ветку `apk-out`.
- Подпись: ключ создаётся заново при каждой сборке, поэтому новую версию ставят после удаления старой.
- Адреса сайтов: `START_URL` в `app/build.gradle`.
