# BRIDGE BREAK LAB

[![make.fun physics sandbox](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/enigmaticsloth/BRIDGE-BREAK-LAB/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/enigmaticsloth/BRIDGE-BREAK-LAB/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

Build an 18-metre bridge across Salt Ridge Gorge. Send an eight-tonne truck across the starter bridge and watch the timber chord at midspan. When it breaks, rewind to the first fracture, add one diagonal brace and try the same load again.

![The starter bridge buckles under the truck. The instrument panel identifies B15 as the first member to break.](screenshots/01-first-fracture.jpg)

## Play offline

Open [the workbench](game/index.html) in desktop Chrome and press **Space** to release the truck. All game files are under `game/` and load directly from disk. For a side-by-side demonstration, open [the paired load test](demo.html). Both trucks carry eight tonnes. You can pause, replay, choose **Original only** to watch the collapse up close, or select **Open workbench** to edit the bridge.

| Control | Action |
| --- | --- |
| Space | Release the truck, pause or resume. Once the wreckage and ripples settle, run the same test again. |
| R | Return to the blueprint with the truck mass and the last first-fracture reading preserved. |
| 1 · Joint | Click a grid point to place a joint. Gold joints are fixed anchors. |
| 2 · Deck, 3 · Steel, 4 · Timber | Click two endpoints to connect them. An empty endpoint creates a joint. To change a member's material, select the material and click its two existing endpoints. |
| 5 · Remove | Click a member to remove it. Removing a joint also removes its connected members. |
| Z / Esc | Undo the last edit / cancel a connection in progress. |
| − / + buttons | While building, adjust the truck mass in two-tonne steps from 2 to 16 tonnes. |

**Blank** clears the span back to its anchors. **Preset** restores the starter bridge. **Undo** works for either action. Each grid square is 0.5 metres. Deck sections can span up to 3.5 metres, and steel or timber members up to 6 metres. The truck drives on deck sections.

## Try a one-brace repair

1. Run the starter bridge at **8 t**. The timber chord **B15** fails first, at **5.94 s**. After the run, select **Inspect first break** to see where it failed.
2. Press **R** and select **Steel**. Connect the left end of B15 to the second deck joint up and to its right.
3. Send the **8 t** truck across again. It clears the gorge in **13.13 s** with zero broken members. Raise the load to **10 t** and run it once more to find the reinforced bridge's limit.

Cool colours mark lightly loaded members. As axial force approaches a member's capacity, its colour warms. The display smooths brief fluctuations, while fracture uses the underlying force. The instruments retain peak stress, maximum sag and the heaviest truck to cross without breaking a member.

## How the simulation works

[physics.js](game/physics.js) advances in 360 fixed steps per second. Members transmit force as they stretch or compress and resist relative motion along their axes. Deck, steel and timber have different masses, stiffnesses and load limits. About 55 milliseconds of sustained overload breaks a connection. The truck is a rigid body with two wheel contacts. Each wheel pushes back on the deck's endpoints, and a sloping deck changes the truck's pitch.

A broken member becomes two rigid fragments that inherit the endpoint velocities. They tumble, enter the water, hit the riverbed and slide to rest. [water.js](game/water.js) uses the mass and entry speed of the truck, joints and fragments to generate spray and waves. Buoyancy and drag increase with immersion. Banks, reeds and the island mask the expanding ripples. The instruments record the crossing or loss as soon as it happens, and the simulation continues until the truck and debris settle.

[structure.js](game/structure.js) defines the editable bridge. [lab.js](game/lab.js) handles construction, fracture review and the instruments. [render.js](game/render.js) draws planks, steelwork, rivets, the truck and fragments on a 2400 × 900 canvas. The original gorge painting was generated for this game with ImageGen at 2048 × 768. The 210 × 125 truck sprite can be redrawn with [paint_truck.py](tools/paint_truck.py).

[weather.js](game/weather.js) animates brushstrokes from the painting. Both tree trunks stay rooted while branches, crowns, irises and reeds sway, and swallows alternate wingbeats with glides. [sunlight.js](game/sunlight.js) uses the painted clouds to shade the valley, bridge and highlights on the water. Both demo panes share a scenery clock. Pausing freezes the scene, and the game respects the system's reduced-motion setting.

## Repeat the desktop Chrome check

From the repository root, run the following with Python, Playwright and Chrome installed. To select a particular Chrome executable, append `--chrome /path/to/chrome`.

```sh
python tools/chrome_check.py --headed
```

The check uses an isolated browser profile in offline mode. It builds from a blank span, edits the bridge with the mouse and keyboard, pauses a test, inspects the first fracture, repairs the span, increases the load and resets. It checks that the scenery moves and freezes on pause, the truck throws spray and fallen fragments reach the riverbed. After a successful run it writes four browser captures to `screenshots/` and records the Chrome version, errors, external requests and measurements in `local/chrome-check.json`.

## Build the judging dossier

Use Node.js 22.18 or later. From the repository root, give each build an empty output directory. The competition grader supplies `/output`.

```sh
mkdir -p local
release_dir=$(mktemp -d "$PWD/local/package.XXXXXX")
MAKEFUN_OUTPUT_DIR="$release_dir" node main.ts
```

The result contains `game/`, `screenshots/` and `dossier.json`. The first screenshot by filename is the cover. The root entry point calls `buildDossier` from the competition kit's original [makefun-game.ts](vendor/makefun-game.ts).

To reproduce the full local release, run the Chrome check above, set `KIT` to the unpacked competition kit, and run the following command with Python and Pillow. The packager checks the browser-tested file hashes, image dimensions and vendor file, then compares every output byte across two independent Node builds. It writes the GitHub source ZIP, the packaged game and the verification summary under `local/releases/`.

```sh
python tools/package_release.py --kit "$KIT" --node node
```

## Run the competition kit checks

Run these commands from the unpacked kit with Node.js 22.18 or later. Set `REPO` to the committed entry checkout, `SESSION` to this build's native Codex session file, `IMAGEGEN_SKILL` to the ImageGen instruction file used during the build, and `BUNDLE` to a transcript archive path outside the source repository. The dry run lists the files the kit will collect.

```sh
node cli/makefun.mjs bundle --repo "$REPO" --session "$SESSION" --no-discover --no-family --context "$IMAGEGEN_SKILL" --dry-run
node cli/makefun.mjs bundle --repo "$REPO" --session "$SESSION" --no-discover --no-family --context "$IMAGEGEN_SKILL" --out "$BUNDLE"
MAKEFUN_OFFLINE=1 node cli/makefun.mjs check --kit . --repo "$REPO" --transcripts "$BUNDLE"
```

The kit checks the committed files and build record locally. The official grade runs on make.fun. [Competition requirements](https://make.fun/api/competitions/best-physics-sandbox-game-20261129-0300/requirements)
