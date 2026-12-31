# 發射 101

把台北 101 當沖天炮發射的網頁小遊戲。倒數點火、閃開障礙、一節一節丟掉燒完的樓身，看它能飛到玉山、太空站還是月球。

**開始玩：<https://101.sectools.tw/>**

純靜態網站，沒有後端、沒有第三方套件，圖和音效都是程式即時畫出來、合成出來的。玩家自製，與台北 101 大樓及其經營公司無關。

## 怎麼玩

| | 手機 | 電腦 |
|---|---|---|
| 點火 | 數到 0 時點畫面 | 數到 0 時按空白鍵或滑鼠 |
| 左右閃 | 手指拖曳 | 滑鼠、← →、A D |
| 分節 | 快點一下，或按「分節」 | 空白鍵、滑鼠左鍵 |
| 暫停 | 切到別的 App 會自動暫停 | Esc 或 P |

油表掉到紅色區再分節就是「完美」。油還超過 42% 時按了不會有反應，避免誤觸。

## 檔案

| 檔案 | 內容 |
|---|---|
| `js/rules.js` | 飛行規則、里程碑、高度換算、跨年倒數。沒有 DOM，測試直接跑這份 |
| `js/game.js` | 遊戲迴圈、操作、障礙、HUD |
| `js/draw.js` | 所有圖 |
| `js/audio.js` | 音效合成 |
| `js/share.js` | 成績圖與挑戰連結（`#beat=公尺數`） |
| `tools/build.mjs` | 產生高度表、常見問題、結構化資料、sitemap、404，並蓋版本號 |

調難度主要看 `js/rules.js` 的 `ZONE`、`KICK`、`BURN`，和 `js/game.js` 的 `spawnRow`。

## 開發

```bash
python3 -m http.server 4101 --bind 127.0.0.1
```

```bash
node --test tests/*.test.mjs
```

每次上線前都要跑一次，不然回訪的人會拿到新舊混用的 js：

```bash
node tools/build.mjs
```

社群分享圖和圖示的畫板在 `tools/art.html`（`?k=og`、`?k=icon&s=512`），改了 `js/draw.js` 之後用 Chrome 重新截圖存到 `assets/`。

## 上線

推到 `main` 後由 GitHub Pages 從根目錄發布。Cloudflare 的 `101` CNAME 指向 `stwater20.github.io`，開啟代理。
