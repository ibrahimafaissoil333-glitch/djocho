"""Assemble les morceaux du dictionnaire en un seul fichier JSON (lu par outils/build.mjs)."""
import json, pathlib, sys
ici = pathlib.Path(__file__).parent
sys.path.insert(0, str(ici))
from d1 import D as D1
from d2 import D as D2
from d3 import D as D3
from d4 import D as D4
tout = {}
for d in (D1, D2, D3, D4):
    for fr, (en, ar, zh) in d.items():
        tout[fr] = [en, ar, zh]
(ici / "dictionnaire.json").write_text(json.dumps(tout, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(len(tout), "textes traduits en anglais, arabe et chinois")
