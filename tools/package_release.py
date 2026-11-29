"""Verify the kit vendor, two Node builds and the four Chrome captures; make a local GitHub source ZIP."""
import argparse
import hashlib
import json
import os
import shutil
import subprocess
import tempfile
import zipfile
from pathlib import Path

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
LOCAL = ROOT / "local"


def digest(data):
    return hashlib.sha256(data).hexdigest()


def tree(path):
    return {p.relative_to(path).as_posix(): digest(p.read_bytes())
            for p in sorted(path.rglob("*")) if p.is_file()}


def verify_equal(a, b, message):
    if a != b:
        raise ValueError(message)


def package(kit, node):
    manifest = json.loads((kit / "kit.json").read_text())
    verify_equal(manifest["competition"], "best-physics-sandbox-game-20261129-0300", "Different competition kit")
    vendor = (ROOT / "vendor/makefun-game.ts").read_bytes()
    verify_equal(vendor, (kit / "starter/vendor/makefun-game.ts").read_bytes(), "Vendored library changed")
    expected = next(f["sha256"] for f in manifest["files"] if f["path"] == "starter/vendor/makefun-game.ts")
    verify_equal(digest(vendor), expected, "Kit manifest mismatch")
    qa = json.loads((LOCAL / "chrome-check.json").read_text())
    verify_equal(qa["passed"], True, "Chrome acceptance did not finish")
    verify_equal(qa.get("demo_sha256"), digest((ROOT / "demo.html").read_bytes()), "Demo changed since Chrome acceptance")
    game = tree(ROOT / "game")
    verify_equal(qa["game_sha256"], {"game/"+k:v for k,v in game.items()}, "Game changed since Chrome acceptance")
    photos = tree(ROOT / "screenshots")
    verify_equal(qa["screenshot_sha256"], photos, "Screenshots changed since Chrome acceptance")
    for name in photos:
        path = ROOT / "screenshots" / name
        with Image.open(path) as image:
            if image.format not in ("JPEG", "PNG") or max(image.size)>1280 or min(image.size)<480 or path.stat().st_size>262144:
                raise ValueError(f"Screenshot outside kit limits: {name}")
            image.verify()
    with tempfile.TemporaryDirectory(dir=LOCAL, prefix="package-") as temp:
        work = Path(temp)
        for target in (work / "first", work / "second"):
            subprocess.run([node, str(ROOT / "main.ts")], cwd=ROOT, check=True,
                           env={**os.environ, "MAKEFUN_OUTPUT_DIR": str(target)})
        first = work / "first"
        built = tree(first)
        verify_equal(built, tree(work / "second"), "The two output trees differ")
        verify_equal(tree(first / "game"), game, "Packaged game differs")
        verify_equal(tree(first / "screenshots"), photos, "Packaged screenshots differ")
        dossier = json.loads((first / "dossier.json").read_text())
        verify_equal({i["name"]:i["sha256"] for i in dossier["images"]}, photos, "Dossier images differ")
        verify_equal(dossier["cover"], 0, "Unexpected cover index")
        source = ["LICENSE", "README.md", ".gitignore", "main.ts", "demo.html", "vendor/makefun-game.ts",
                  "tools/chrome_check.py", "tools/package_release.py", "tools/paint_truck.py"]
        source += ["game/"+k for k in game] + ["screenshots/"+k for k in photos]
        archive = work / "BRIDGE-BREAK-LAB-github.zip"
        with zipfile.ZipFile(archive, "w") as out:
            for name in sorted(source):
                info = zipfile.ZipInfo(name, date_time=(1980,1,1,0,0,0))
                info.external_attr = 0o100644 << 16
                out.writestr(info, (ROOT / name).read_bytes(), compress_type=zipfile.ZIP_DEFLATED)
        archive_hash = digest(archive.read_bytes())
        release = LOCAL / "releases" / archive_hash[:12]
        release.mkdir(parents=True, exist_ok=True)
        if (release / "out").exists():
            verify_equal(tree(release / "out"), built, "Existing local release differs")
        else:
            shutil.copytree(first, release / "out")
        archive.replace(release / archive.name)
        proof = {"competition":manifest["competition"],"node":subprocess.check_output([node,"--version"],text=True).strip(),
                 "two_identical_builds":True,"source_zip_sha256":archive_hash,"dossier_sha256":built["dossier.json"],
                 "vendor_sha256":expected,"output_files":len(built),"screenshot_count":len(photos),
                 "chrome_version":qa["browser_version"]}
        (release / "verification.json").write_text(json.dumps(proof, indent=2)+"\n")
        print(release)
        print(json.dumps(proof, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--kit", required=True, type=Path)
    parser.add_argument("--node", default="node")
    args = parser.parse_args()
    package(args.kit.resolve(), args.node)
