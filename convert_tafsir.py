"""Convert tafsir_<key>.db (Android format) -> data/tafsir_<key>.json
Usage: python convert_tafsir.py tafsir_*.db
"""
import sqlite3, zlib, json, sys, os, re
os.makedirs("data", exist_ok=True)
for f in sys.argv[1:]:
    key = re.sub(r"^tafsir_|\.db$", "", os.path.basename(f))
    rows = sqlite3.connect(f).execute("select surah,ayah,z from t")
    d = {f"{s}:{a}": zlib.decompress(z).decode() for s, a, z in rows}
    json.dump(d, open(f"data/tafsir_{key}.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(key, len(d))
