# Эскизы: как добавить модель, хвост, морду или снимок

Страница — `eskizy-t8w2k/`. Её код при этом не меняется: сетки лежат в `models/`, камеры снимков — в `cams.json`, а что показать — в `list.json`. Страницу видит заказчик: в её файлах не должно быть ни адреса мастерской, ни кличек.

Имя сетки — `<модель>-<хвост>-<морда>`, например `step2-sabre-orig`. У «Было» есть ещё ноги: `was-<ноги>-<хвост>-<морда>`, например `was-step-down-orig`. `was-asis-down-orig` — исходная сетка, её не пересобираем.

Python — с библиотеками из `.superpowers/py`: `export PYTHONPATH="$PWD/.superpowers/py"`. Поставить их один раз: `python -m pip install --target .superpowers/py numpy scipy opencv-python-headless`.

## Новая модель, хвост или морда

1. Формула — в `mkvar.py`: модель в `V` и строка в `MODEL`, хвост — строка в `TAIL`, морда — в `MUZZLE`. Сочетания со всем остальным появятся сами.
2. Собрать: `bash tools/eskizy/build.sh` — все (прежние 24, ~2,5 мин, потом «Было» с ногами; вытянутый хвост и сабля у «Было» пока не собираются) или `bash tools/eskizy/build.sh step-sabre-deep` — одну. Нужен Blender 5.3. Результат и `.blend` — в `.superpowers/eskizy/` (в git не идёт). Печатается проверка `chk.py`: открытых рёбер — 0, пересечений у новых — 0 (у опущенного хвоста есть 1–3 мелких у корня, для эскиза оставлены).
3. Положить на страницу: `python tools/eskizy/add.py <id> .superpowers/eskizy/mesh-<id>.json`.
4. Только для новой модели — камера снимка сбоку: `python tools/eskizy/add.py cams <модель> .superpowers/eskizy/mesh-<модель>-out-orig.json`. Она одна на все хвосты и морды модели; камера морды спереди общая, копируется сама.
5. `list.json`: имя — в `models` или `options`, собранные сочетания — в `ready`. Чего нет в `ready`, на странице серое, «в разработке».
6. «Было» с другими ногами: `python tools/eskizy/body.py <id> …` — корпус на месте, у корня хвоста нет излома. Правили формулы — `python tools/eskizy/same.py <id> …`: собранное заново совпало с файлом страницы.
7. Проверка — только `tests/e2e/eskizy.spec.js` (~1 мин). Список всех сочетаний в начале файла (`IDS`) дополнить.

Замеры сбоку против снимка, в мм: `python tools/eskizy/mer.py .superpowers/eskizy/mesh-<id>.json`.

## Снимки

Оригиналы — `C:/Work/StartUp/проекты/овчарка-фото/` (другая папка — переменная `ESKIZY_PHOTOS`), в репозиторий не идут.

- `python tools/eskizy/photos.py gallery` — раздел «Фото»: крупные `g-*.jpg` и миниатюры `s-*.jpg`. Новый снимок — строка в `ALL` и в `photos` (`list.json`).
- `python tools/eskizy/photos.py head` — морда спереди для наложения: `head.jpg` и её контур. После этого заново подобрать камеру: `python tools/eskizy/add.py head eskizy-t8w2k/models/step2-out-orig.json`.
- `side.jpg` и `side-mask.png` (снимок сбоку и контур) — готовые, скрипта для них нет.

## Остальное

`base.json` — исходная модель «Было» без текстуры. Как она получилась (стан, уши, шея, грудь) — черновики, здесь их нет.
`glb-plain.js` — GLB без текстуры для мастерской: `node tools/eskizy/glb-plain.js mesh.json out.glb`.
