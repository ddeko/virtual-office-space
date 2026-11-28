"""Build every Doodle Office model into public/models/*.glb, headless:

  "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" -b --factory-startup -P tools/blender/build.py
  ... -P tools/blender/build.py -- palm tree         # just these
  ... -P tools/blender/build.py -- --list            # names only

Each asset is a function registered with @asset in tools/blender/assets/*.py; it builds into an empty
scene and returns the objects to export (or None to export every mesh).
"""
import importlib
import os
import sys
import time
import traceback

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import _lib  # noqa: E402
from assets import REGISTRY  # noqa: E402

for mod in ("nature", "beach", "critters", "office", "character"):
    importlib.import_module("assets." + mod)

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
if "--list" in args:
    print("\n".join(REGISTRY))
    sys.exit(0)

wanted = args or list(REGISTRY)
unknown = [n for n in wanted if n not in REGISTRY]
if unknown:
    print("Unknown assets:", ", ".join(unknown))
    sys.exit(1)

t0, failed = time.time(), []
print(f"Building {len(wanted)} model(s) into {_lib.MODELS}")
for name in wanted:
    try:
        _lib.clear_scene()
        objs = REGISTRY[name]()
        _lib.export(name, objs)
    except Exception:
        failed.append(name)
        traceback.print_exc()
print(f"Done in {time.time() - t0:.1f}s" + (f"; FAILED: {', '.join(failed)}" if failed else ""))
sys.exit(1 if failed else 0)
