# قارئ القرآن — web version of the Android app
Same UI/logic: full-screen mushaf page images, tap for top bar, swipe/arrow keys to flip (RTL),
pinch / double-tap / wheel zoom, dark-page renderer (port of NightRenderer), tafsir panel, index (surahs/juz), search, settings.

## Files you add
- `pages/1.png … pages/604.png`  (same images as app/src/main/assets/pages)
- `data/tafsir_<key>.json` for each edition — create with:  `python convert_tafsir.py path/to/tafsir_*.db`
  keys: muyassar, jalalayn, saadi, wasit, ibn_kathir, baghawi, qurtubi, tabari

## Deploy
Push everything to a GitHub repo → Settings → Pages → Deploy from branch → main / root.
(Must be served over http(s); opening index.html by double-click will not work.)
