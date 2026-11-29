"""Play the release through its visible controls in offline Chrome and capture four frames."""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import shutil
import sys
import tempfile
from pathlib import Path
from io import BytesIO
from PIL import Image, ImageChops, ImageStat

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
LOCAL = ROOT / "local"
PAGE = (ROOT / "game" / "index.html").as_uri()


def game_hashes():
    return {p.relative_to(ROOT).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest()
            for p in sorted((ROOT / "game").rglob("*")) if p.is_file()}


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def find_chrome():
    configured = os.getenv("CHROME_PATH")
    if configured:
        return configured
    cached = sorted((Path.home() / "Library/Caches/ms-playwright").glob(
        "chromium-*/chrome-mac-*/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing"
    ))
    candidates = list(reversed(cached)) + [
        Path("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"),
        shutil.which("google-chrome"), shutil.which("chromium"),
    ]
    return next((str(path) for path in candidates if path and Path(path).is_file()), None)


def exercise(page, stage):
    scene = page.locator("#scene")
    def point(x, y, click=True):
        box = scene.bounding_box()
        px = box["x"] + x * box["width"] / 1200
        py = box["y"] + y * box["height"] / 450
        (page.mouse.click if click else page.mouse.move)(px, py)

    def wait_state(state):
        page.wait_for_function("s => document.querySelector('#scene').dataset.state === s", arg=state)

    def pause_at(seconds):
        page.wait_for_function("s => parseFloat(document.querySelector('#clock').textContent) >= s", arg=seconds)
        page.keyboard.press("Space")
        wait_state("paused")

    def shot(name):
        # Capture directly at the highest JPEG quality that meets this kit's size cap.
        for quality in (90,85,80,75,68,60):
            page.screenshot(path=str(stage / name), type="jpeg", quality=quality)
            if (stage / name).stat().st_size <= 262144:
                break
        assert (stage / name).stat().st_size <= 262144, name

    wait_state("build")
    assert scene.evaluate("c=>c.width===2400 && c.height===900")
    assert page.locator("#truckSprite").evaluate("img=>img.complete && img.naturalWidth===210")
    scene_box=scene.bounding_box()
    willow={ "x":scene_box["x"]+.81*scene_box["width"],"y":scene_box["y"]+.05*scene_box["height"],
             "width":.12*scene_box["width"],"height":.25*scene_box["height"] }
    def field():
        return Image.open(BytesIO(page.screenshot(clip=scene_box))).convert("RGB")
    # Measure the movement of painted forms independently of passing cloud shadows.
    lighting=page.add_style_tag(content="canvas.cloud-shadow{visibility:hidden!important}")
    before=field()
    page.wait_for_timeout(1400)
    after=field()
    lighting.evaluate("el=>el.remove()")
    fixed_bark={}
    for tree,patch in {"oak_base":(54,232,65,243),"oak_fork":(115,100,124,109),
                       "willow_base":(1941,268,1953,280)}.items():
        box=tuple(round(v*(before.width/2048 if i%2==0 else before.height/768)) for i,v in enumerate(patch))
        delta=ImageChops.difference(before.crop(box),after.crop(box))
        fixed_bark[tree]=delta.getbbox() is None
        assert fixed_bark[tree], f"Wind displaced the painted bark at {tree}"
    changes={}
    for zone,box in {"left_oak":(.05,.01,.24,.16),"left_flowers":(.008,.64,.045,.90),
                     "willow":(.81,.05,.93,.30),"clouds":(.35,.02,.60,.12),
                     "stream":(.40,.70,.64,.96)}.items():
        box=tuple(round(v*(before.width if i%2==0 else before.height)) for i,v in enumerate(box))
        delta=ImageChops.difference(before.crop(box),after.crop(box))
        changes[zone]=round(sum(ImageStat.Stat(delta).mean)/3,3)
        assert changes[zone]>.4, f"Motion too small in {zone}: {changes[zone]}"
    page.evaluate("""() => {
      const ids = ['scene','event','phase','clock','review'];
      const initial = new Map();
      window.hudChanges = [];
      function sample(){
        for(const id of ids){
          const r=document.getElementById(id).getBoundingClientRect();
          const position = [r.x,r.y].map(Math.round).join(',');
          if(!initial.has(id))initial.set(id,position);
          else if(position!==initial.get(id) && !window.hudChanges.includes(id))window.hudChanges.push(id);
        }
        requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    }""")
    assert page.locator("html").get_attribute("lang") == "en"
    assert not re.search(r"[\u3400-\u9fff]", page.locator("body").inner_text())
    def counts():
        return tuple(map(int, re.findall(r"\d+", page.locator("#counts").inner_text())))

    initial = counts()
    assert initial == (13, 23), initial
    page.click("#blank")
    assert counts() == (2, 0)
    page.keyboard.press("1")
    point(360, 212)
    page.keyboard.press("2")
    point(240, 212)
    point(360, 212)
    assert counts() == (3, 1)
    page.keyboard.press("5")
    point(300, 212)
    assert counts() == (3, 0)
    page.keyboard.press("z")
    assert counts() == (3, 1)
    page.keyboard.press("2")
    for x in (360,480):
        point(x,212)
        point(x+120,212)
    page.keyboard.press("3")
    for a,b in [((240,212),(360,112)),((360,112),(360,212)),((360,112),(480,212)),
                ((360,112),(480,92)),((480,92),(480,212)),((480,92),(600,132))]:
        point(*a)
        point(*b)
    assert counts()==(8,9)
    point(480,92)
    point(600,212,click=False)
    shot("02-workbench.jpg")
    page.keyboard.press("Escape")
    page.click("#starter")
    assert counts() == initial
    page.keyboard.press("Space")
    wait_state("running")
    pause_at(5.35)
    time1 = page.locator("#clock").inner_text()
    page.wait_for_timeout(180)
    assert page.locator("#clock").inner_text() == time1
    still=page.screenshot(clip=willow)
    page.wait_for_timeout(220)
    assert still==page.screenshot(clip=willow), "Scenery continued moving during pause"
    assert scene.get_attribute("data-breaks") == "0"
    shot("03-load-test.jpg")
    page.keyboard.press("Space")
    page.wait_for_function("document.querySelector('#scene').dataset.truckImpact === 'true'")
    page.keyboard.press("Space")
    wait_state("paused")
    spray=int(scene.get_attribute("data-spray"))
    assert spray>0, "The truck entered water without visible spray"
    assert int(scene.get_attribute("data-breaks")) >= 1
    first = page.locator("#fracture").inner_text()
    assert first.startswith("B15"), first
    shot("01-first-fracture.jpg")
    page.keyboard.press("Space")
    wait_state("fail")
    page.wait_for_function("document.querySelector('#scene').dataset.settled === 'true'")
    assert page.locator("#eventTitle").inner_text() == "Truck lost"
    page.click("#review")
    assert page.locator("#phase").inner_text() == "FRACTURE INSPECTION"
    assert "B15" in page.locator("#eventTitle").inner_text()
    page.keyboard.press("r")
    wait_state("build")
    assert counts() == initial
    assert page.locator("#fracture").inner_text() == first
    point(540, 292)
    point(720, 212)
    assert counts() == (13, 24)
    page.keyboard.press("Space")
    wait_state("pass")
    page.wait_for_function("document.querySelector('#scene').dataset.settled === 'true'")
    assert scene.get_attribute("data-breaks") == "0"
    assert page.locator("#best").inner_text() == "CLEAN RECORD 8 t"
    shot("04-repaired-crossing.jpg")
    repaired = {key: page.locator("#" + key).inner_text() for key in ("stress", "sag", "clock")}
    page.click("#reset")
    page.click("#heavier")
    assert page.locator("#load").inner_text() == "10 t"
    page.click("#run")
    wait_state("fail")
    heavy_first = page.locator("#fracture").inner_text()
    page.keyboard.press("r")
    wait_state("build")
    assert counts() == (13, 24)
    unstable = page.evaluate("window.hudChanges")
    assert not unstable, f"HUD position changed during test: {unstable}"
    return {"starter_first_break": first, "repaired_8t": repaired,
            "repaired_10t_first_break": heavy_first, "final_state": "build", "hud_position_changes": unstable,
            "wind_moves_and_pauses": True, "scenery_rgb_changes": changes, "stationary_bark":fixed_bark,
            "impact_droplets": spray}


def check_shoreline(context):
    # Drive the shipped renderer with waves beside both banks and the island.
    # A transparent canvas isolates the water strokes from the landscape pigment.
    page=context.new_page()
    try:
        page.set_content('<canvas id="test" width="2400" height="900"></canvas><img id="truckSprite">')
        for name in ("structure","water","physics","render"):
            page.add_script_tag(path=str(ROOT/"game"/(name+".js")))
        result=page.evaluate("""() => {
          const plan={nodes:[],members:[]},sim=BridgePhysics.start(plan,8),canvas=document.querySelector('canvas');
          sim.time=2.2;
          sim.water.waves=[[112,148],[356,148],[271,120],[242,148]].map(([x,y])=>({x:x/.4,y:y/.4,t:.9,size:32}));
          BridgeView.frame(canvas,{plan,sim,tonnes:8});
          const c=canvas.getContext('2d');
          function ink(x,y,w,h){
            const bytes=c.getImageData(x*5,y*5,w*5,h*5).data;
            let count=0;
            for(let i=3;i<bytes.length;i+=4)if(bytes[i])count++;
            return count;
          }
          return {left_bank:ink(60,132,40,29),right_bank:ink(373,130,45,30),
            meadow_island:ink(263,118,16,5),open_water:ink(145,130,160,38)};
        }""")
        assert all(result[name]==0 for name in ("left_bank","right_bank","meadow_island")), result
        assert result["open_water"]>100, result
        return result
    finally:
        page.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chrome", default=find_chrome(), help="path to desktop Chrome")
    parser.add_argument("--headed", action="store_true", help="show the Chrome window during the run")
    args = parser.parse_args()
    if not args.chrome:
        parser.error("Set CHROME_PATH or pass --chrome /path/to/chrome")
    LOCAL.mkdir(exist_ok=True)
    report = {"passed": False, "url": "file:///…/game/index.html", "viewport": [1280, 760],
              "external_requests": [], "console_errors": [], "page_errors": [], "failed_resources": []}
    report["game_sha256"] = game_hashes()
    report["demo_sha256"] = sha(ROOT / "demo.html")
    with tempfile.TemporaryDirectory(prefix="chrome-qa-", dir=LOCAL) as tmp:
        stage = Path(tmp)
        os.environ["TMPDIR"] = tmp
        try:
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(executable_path=args.chrome, headless=not args.headed,
                    args=["--disable-background-networking", "--disable-extensions", "--no-first-run", "--disable-gpu"])
                report["browser_version"] = browser.version
                context = browser.new_context(offline=True, viewport={"width": 1280, "height": 760},
                                              device_scale_factor=1, locale="en-US", reduced_motion="no-preference")
                page = context.new_page()
                page.set_default_timeout(45000)
                page.on("request", lambda req: report["external_requests"].append(req.url)
                        if re.match(r"^(https?|wss?)://", req.url, re.I) else None)
                page.on("websocket", lambda ws: report["external_requests"].append(ws.url))
                page.on("console", lambda m: report["console_errors"].append(m.text) if m.type == "error" else None)
                page.on("pageerror", lambda err: report["page_errors"].append(str(err)))
                page.on("requestfailed", lambda req: report["failed_resources"].append(req.url.split("/")[-1]))
                page.goto(PAGE, wait_until="load")
                print("Chrome", browser.version, "opened the offline game", flush=True)
                report["playthrough"] = exercise(page, stage)
                page.goto((ROOT / "demo.html").as_uri(),wait_until="load")
                page.wait_for_function("document.getElementById('left-state').textContent === 'Truck lost' && document.getElementById('right-state').textContent === 'Crossing cleared'")
                report["demo"] = ["Truck lost", "Crossing cleared"]
                page.wait_for_function("Array.from(document.querySelectorAll('canvas[data-landscape]')).every(c=>c.dataset.settled==='true')")
                report["aftermath"] = page.evaluate("""() => trials.map(({sim:s})=>({
                  outcome:s.result, result_seconds:s.finishedAt, settled_seconds:s.time,
                  fallen_halves:s.debris.length, grounded:s.debris.filter(p=>p.asleep && p.y===p.floor).length,
                  water_impacts:s.water.strikes, truck_contact:s.car.splashAt ?? null
                }))""")
                failure=report["aftermath"][0]
                assert failure["fallen_halves"]>0 and failure["fallen_halves"]==failure["grounded"]
                assert failure["settled_seconds"]>failure["result_seconds"]+1
                page.click("button[data-view=original]")
                assert not page.locator("#repaired").is_visible()
                page.click("button[data-view=both]")
                assert page.locator("#repaired").is_visible()
                page.click("#again")
                page.wait_for_function("document.getElementById('left-state').textContent === 'Ready'")
                page.click("#pause")
                assert page.locator("#pause").inner_text() == "Resume"
                report["surface_wave_pixels"]=check_shoreline(context)
                context.close()
                browser.close()
            faults = [k for k in ("external_requests","console_errors","page_errors","failed_resources") if report[k]]
            assert not faults, ", ".join(faults)
            shots = sorted(stage.glob("*.jpg"))
            assert len(shots) == 4
            assert report["game_sha256"] == game_hashes(), "Game files changed during this run. Run the check again."
            assert report["demo_sha256"] == sha(ROOT / "demo.html"), "Demo changed during verification"
            report["screenshots"] = {p.name:p.stat().st_size for p in shots}
            report["screenshot_sha256"] = {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in shots}
            for p in shots:
                p.replace(ROOT / "screenshots" / p.name)
            report["passed"] = True
        except Exception as exc:
            report["error"] = str(exc).split("Browser logs:")[0].strip()
            raise
        finally:
            (LOCAL / "chrome-check.json").write_text(json.dumps(report, ensure_ascii=False, indent=2)+"\n")
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    sys.exit(main())
