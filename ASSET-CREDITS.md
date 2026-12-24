# Источники студийного окружения, движка и шрифтов

## HDRI
- **Studio Small 03**, Greg Zaal, Poly Haven. [Страница автора и ассета](https://polyhaven.com/a/studio_small_03) · [лицензия CC0](https://polyhaven.com/license) · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
- Файл: `assets/studio.hdr`, [официальный HDR 1K](https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/studio_small_03_1k.hdr), 1,686,299 байт, 1024 × 512, Radiance RGBE (`#?RADIANCE`, `FORMAT=32-bit_rle_rgbe`).
- MD5: `74e6ef69ea9024c2cc25b3a7de8ec2f7`; совпадает с [официальным манифестом](https://api.polyhaven.com/files/studio_small_03).
- SHA-256: `30933d55e45f0795daf49f3cbefbe0e5ebcb821ee04fb0a2818c02ffc3938817`.

## Three.js
- [Three.js r169](https://github.com/mrdoob/three.js/tree/r169), пакет [three@0.169.0](https://www.npmjs.com/package/three/v/0.169.0), [официальный архив npm](https://registry.npmjs.org/three/-/three-0.169.0.tgz). Лицензия **MIT**; оригинал в `vendor/three/LICENSE`.
- SHA-512 SRI архива: `sha512-Ed906MA3dR4TS5riErd4QBsRGPcx+HBDX2O5yYE5GqJeFQTPU+M56Va/f/Oph9X7uZo3W3o4l2ZhBZ6f6qUv0w==`, сверено с данными npm. В проект включены только нужные модули. В аддонах путь импорта `three` заменён на относительный путь к тому же локальному ядру, чтобы даже WebView без import maps загрузил модули без CDN. Логика модулей не менялась:
  - `vendor/three/build/three.module.js` (1,304,820 байт)
  - `vendor/three/examples/jsm/controls/OrbitControls.js` (32,159 байт)
  - `vendor/three/examples/jsm/environments/RoomEnvironment.js` (3,631 байт)
  - `vendor/three/examples/jsm/loaders/GLTFLoader.js` (110,054 байт)
  - `vendor/three/examples/jsm/loaders/RGBELoader.js` (11,402 байт)
  - `vendor/three/examples/jsm/utils/BufferGeometryUtils.js` (31,793 байт)

## Шрифты
- [Inter](https://github.com/google/fonts/tree/main/ofl/inter) и [JetBrains Mono](https://github.com/google/fonts/tree/main/ofl/jetbrainsmono): **SIL Open Font License 1.1**. Исходные лицензии с авторами — `assets/fonts/inter-OFL.txt`, `assets/fonts/jetbrainsmono-OFL.txt`.
- Неизменённые переменные WOFF2-подмножества Latin, Latin Extended, Cyrillic и Cyrillic Extended получены через [Google Fonts CSS API](https://fonts.googleapis.com/css2?family=Inter:wght@400..700&family=JetBrains+Mono:wght@400..500&display=swap) и `fonts.gstatic.com`; локальная таблица `assets/fonts/fonts.css` обращается только к соседним файлам. Диапазон начертаний Inter 400–700, JetBrains Mono 400–500.

## Модель часов
- **Dress Watch** by vinish.dev, [страница оригинала и лицензия](https://vinish.dev/free-3d-models/watches), [исходный GLB](https://vinish-models.pages.dev/watches/dress-watch.glb), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Файл `assets/watch.glb` (950 204 байта, SHA-256 `5b09c37109dd4fc7b5c362e3a2071eed5af9fd279a2c43fb90d92599d605ace0`) сохранён без изменений. В runtime адаптированы масштабы, отделка и материал стекла, сохранены исходные корпус, стрелки, метки, заводная головка, ушки и пружинные оси. Старый ремешок скрывается/исключается; три новых точно сопряжённых ремешка и застёжки моделируются в коде.
- Варианты `assets/dial-black.png`, `assets/dial-white.png`, `assets/dial-blue.png` (1024×1024) адаптированы из встроенной исходной карты Dial_Dress: сохранены насечка, минутная шкала и малый секундный диск; изменены цвет и надписи на VALEN / GENÈVE SWISS. Производные карты распространяются с той же атрибуцией CC BY 4.0.
- **Leather 026**, [ambientCG](https://ambientcg.com/view?id=Leather026), [CC0 1.0](https://docs.ambientcg.com/license/). Из авторского набора [Leather026_1K-JPG.zip](https://ambientcg.com/get?file=Leather026_1K-JPG.zip) использованы карты Color, NormalGL и Roughness, уменьшенные до 768×768. Цвет и карту шероховатости откалибровали для матового тёмно-коричневого ремня; сохранены исходные рельеф, зерно и текстура. Файлы `assets/leather-color.jpg`, `assets/leather-normal.jpg`, `assets/leather-roughness.jpg`.
