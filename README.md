# BRIDGE BREAK LAB

[![make.fun physics sandbox](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/enigmaticsloth/BRIDGE-BREAK-LAB/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/enigmaticsloth/BRIDGE-BREAK-LAB/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

在鹽脊峽谷架起一座 18 公尺的橋。放一輛載重車上橋，看哪根梁先斷，再回到同一份設計，改一筆重試。

![內建橋在載重車下失去支撐](screenshots/01-first-fracture.jpg)

## 開始玩

直接開啟 `demo.html` 可以同時觀看原橋和補強橋的 8 噸對照試驗。可暫停、重播，或按 **Original only** 放大觀看原橋崩塌。按 **Open workbench** 進入編輯器。遊戲與 demo 全部採英文介面。

在桌面 Chrome 開啟 `game/index.html`。進入後按 **空白鍵**，預設的 8 噸測試車就會上橋。程式、場景和介面都在 `game/` 內，可直接用 `file://` 離線執行。

| 操作 | 效果 |
| --- | --- |
| 空白鍵 | 放車、暫停、繼續，或在殘骸與波紋靜止後重跑同一組設定 |
| R | 回到搭建，保留測試前的設計、車重和上一次首斷紀錄 |
| 1 接點 | 在格線放接點，金色接點是固定基座 |
| 2 路面、3 鋼梁、4 木梁 | 點兩端連接。空格會自動補接點，再點既有梁的兩端可換材 |
| 5 拆除 | 點梁拆梁，點接點會一併拆掉相連的梁 |
| Z / Esc | 撤回上次搭建動作 / 取消尚未接好的梁 |
| − / ＋ 按鈕 | 在搭建時以 2 噸為單位調整車重，範圍 2 至 16 噸 |

**Blank** 只留兩岸的基座，**Preset** 載入原始橋型，兩者都可以用 **Undo** 撤回。每格 0.5 公尺，路面單節最長 3.5 公尺，鋼材和木材單根最長 6 公尺。車輪可以壓在路面梁上。

## 同一輛車，改一根梁

先用 8 噸跑內建橋。橋下中央的木梁 B15 先斷，固定儀表會留下首斷時間。測完可按 **Inspect first break** 回看斷裂現場。按 R，選 **Steel**，從 **B15 的左端** 接往 **右上方第二個路面接點**。保持 8 噸再測一次，然後加到 10 噸比較結果。

顏色表示軸力占材料承載上限的比值，採用短時間平滑以穩定顯色。斷裂判定使用原始物理量。儀表保留整次測試的峰值、最大下撓和無斷梁通過的最高車重。

## 模擬

`game/physics.js` 以每秒 360 個固定時間步更新。梁依伸縮與沿軸的相對速度傳遞力量，材料有不同質量、剛性和承載上限。超載持續約 55 毫秒就斷開連接。剛體車有兩個輪地接觸點，車輪與兩端接點互傳反力，斜面也會改變車身角速度。斷梁形成兩塊保有端點速度的剛體，各自翻轉、入水、撞上河床並滑停。`water.js` 依車、節點和斷梁入水的速度與質量產生波與飛沫，浸入越深，浮力與水阻越大。波峰以斷續弧線向外擴散，岸邊、蘆葦帶與溪中小島會遮住水面效果。儀表記錄試車結果的時間，模擬繼續運行，直到車、接點與斷片都靜止。

可修改的橋型在 `structure.js`，橋面木紋、鋼梁、鉚釘、車輛和斷片由 `render.js` 繪在 2400 × 900 畫布上。`lab.js` 處理搭建、首斷回看與儀表。溪谷底畫是為本作以 ImageGen 生成的 2048 × 768 原創點彩風景。210 × 125 的載重車素材可用 `tools/paint_truck.py` 重繪。

`weather.js` 取用同一張底畫的柳梢、樹冠和溪水筆觸，讓它們隨風局部偏移。橡樹與柳樹的樹幹保留底畫原位，細枝、樹冠、兩岸的鳶尾與蘆葦隨風擺動，燕群扇翅與滑翔交替。`sunlight.js` 取自底畫中雲層的濃淡，投射到山谷和橋面。溪流的短波反光會隨雲影變暗。兩個對照視窗共用風景時間，風景暫停時保留原位，也遵循系統減少動態效果設定。

## 重跑桌面 Chrome 驗收

本機驗收工具使用 Python 的 Playwright 和已安裝的 Chrome。從專案根目錄執行，可用 `--chrome /path/to/chrome` 指定執行檔。

```sh
python tools/chrome_check.py --headed
```

腳本使用獨立暫存設定檔，在離線瀏覽器中透過點擊與鍵盤測試空白搭建、拆改、暫停、首斷、修復通過、加重與重設。另外驗證兩岸樹冠、花草、雲與河面的畫面在運動時改變、暫停時靜止，再檢查車輛入水時出現飛沫、所有斷片著底。四張原始 JPEG 在整趟通過後寫入 `screenshots/`，瀏覽器版本、錯誤、外部請求和量測值記在 `local/chrome-check.json`。

## 產生評審輸入

需 Node.js 22.18 以上。以下從專案根目錄為每次執行建立獨立輸出目錄。正式環境使用 `/output`。

```sh
mkdir -p local
release_dir=$(mktemp -d "$PWD/local/package.XXXXXX")
MAKEFUN_OUTPUT_DIR="$release_dir" node main.ts
```

目錄內會有 `game/`、`screenshots/` 與 `dossier.json`。第一張依檔名排序的圖是封面。根目錄的 `vendor/makefun-game.ts` 是本場 kit 原檔，dossier 使用該檔的 `buildDossier` 產生。

若要重建這次驗收用的完整版本，先重跑 Chrome 腳本，再用以下指令。`KIT` 是本場 kit 的解壓目錄。這個工具另需 Python Pillow，會比對 Chrome 測過的檔案雜湊、實際圖片尺寸、原廠 vendor，以及兩次獨立 Node 輸出的每個位元組。輸出的 GitHub 原始碼 ZIP、`out/` 和驗證摘要都在 `local/releases/` 的版本子目錄內。

```sh
python tools/package_release.py --kit "$KIT" --node node
```

## 本場 kit 檢查

從解壓後的 kit 執行。設定 `REPO` 為本機有 commit 的參賽原始碼目錄，`SESSION` 為本次 Codex 的原始 rollout，`BUNDLE` 為原始碼庫外的本機逐字稿壓縮檔。使用能執行本場 CLI 的 Node 22.18+ 版本。

```sh
node cli/makefun.mjs bundle --repo "$REPO" --session "$SESSION" --no-discover --no-family --dry-run
node cli/makefun.mjs bundle --repo "$REPO" --session "$SESSION" --no-discover --no-family --out "$BUNDLE"
MAKEFUN_OFFLINE=1 node cli/makefun.mjs check --kit . --repo "$REPO" --transcripts "$BUNDLE"
```

本機檢查評估提交樹和建置紀錄。正式評分在 make.fun 伺服器進行。[本場規格](https://make.fun/api/competitions/best-physics-sandbox-game-20261129-0300/requirements)
