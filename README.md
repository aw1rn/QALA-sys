# QALA Android

Android-обёртки (WebView) над живыми сайтами QALA: QALA Sport, QALA Qino TV, QALA Music и QALA.
Один проект, четыре варианта сборки (`productFlavors`): `sport`, `qino`, `music`, `qala`.

- Сборка: GitHub Actions на каждый пуш в ветку `apk` (`gradle assembleRelease`), готовые неподписанные APK кладутся в ветку `apk-out`.
- Подпись: APK подписываются отдельно своим ключом (ключ в репозиторий не кладётся).
- Адреса сайтов: `START_URL` в `app/build.gradle`.
