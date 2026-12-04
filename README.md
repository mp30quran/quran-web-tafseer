# Quran Reader (web)
- Pages: put images in `pages/1.png … pages/604.png` (missing pages fall back to text).
- Tafsir: `python convert_tafsir.py tafsir_*.db` -> creates `data/tafsir_<key>.json`
  keys: muyassar, jalalayn, saadi, wasit, ibn_kathir, baghawi, qurtubi, tabari
- Deploy: push everything to GitHub -> Settings -> Pages -> main / root.
