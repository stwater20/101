# 發射 101

把台北 101 當沖天炮發射的網頁小遊戲。倒數點火、閃開障礙、一節一節丟掉燒完的樓身，看它能飛到玉山、太空站還是月球。

**開始玩：<https://101.sectools.tw/>**

純靜態網站，沒有後端。3D 畫面用 Three.js（放在 `vendor/`，不靠 CDN），模型、煙火、雲海和音效都是程式即時算出來的。玩家自製，與台北 101 大樓及其經營公司無關。

## 怎麼玩

| | 手機 | 電腦 |
|---|---|---|
| 點火 | 數到 0 時點畫面 | 數到 0 時按空白鍵或滑鼠 |
| 左右閃 | 手指拖曳 | 滑鼠、← →、A D |
| 分節 | 快點一下，或按「分節」 | 空白鍵、滑鼠左鍵 |
| 暫停 | 左上角按鈕，切到別的 App 也會自動暫停 | 左上角按鈕、Esc 或 P |

油表掉到紅色區再分節就是「完美」。油還超過 42% 時按了不會有反應，避免誤觸。

## 檔案

| 檔案 | 內容 |
|---|---|
| `js/rules.js` | 飛行規則、里程碑、高度換算、跨年倒數。沒有 DOM，測試直接跑這份 |
| `js/game.js` | 遊戲迴圈、操作、障礙、HUD |
| `js/view.js` | 把前景、背景、打光和後製組成一張畫面，也負責拍成績圖 |
| `js/tower3d.js` | 101 本體、玻璃帷幕、底座 |
| `js/world3d.js` | 信義區夜景、雲海、玉山與聖母峰、地球、月球、火星、各高度的天色 |
| `js/models.js` | 天燈、空拍機、珍奶等障礙與補給的模型，還有判定大小 |
| `js/fx3d.js` | 火焰、煙、火花、煙火 |
| `js/post.js` | 泛光、移軸模糊、色調 |
| `js/kit.js` | 上面幾支共用的小工具 |
| `js/audio.js` | 音效合成 |
| `js/share.js` | 成績圖與挑戰連結（`#beat=公尺數`） |
| `tools/build.mjs` | 產生高度表、常見問題、結構化資料、sitemap、404，並蓋版本號 |

調難度主要看 `js/rules.js` 的 `ZONE`、`KICK`、`BURN`，和 `js/game.js` 的 `spawnRow`。左右能飛的範圍（`field`）、移動速度（`topSpeed`）和一排放幾個障礙都跟著畫面寬度走，用模擬玩家調到直式手機、平板和寬螢幕每趟都撞 3 次左右。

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

說明頁的圖、社群分享圖和圖示都是用遊戲場景拍的。改了 3D 畫面之後重拍（需要 Google Chrome），拍完再跑一次 `build.mjs`：

```bash
node tools/shoot.mjs && python3 tools/shrink.py
```

月球和火星的貼圖由 `tools/planets.py` 產生。

## 素材來源

- [Three.js](https://threejs.org/) r160，MIT 授權，全文在 `vendor/three-LICENSE.txt`
- 地球日夜影像：NASA Earth Observatory，Blue Marble: Next Generation（Reto Stöckli，NASA/GSFC）與 Black Marble 2016（Joshua Stevens，Suomi NPP VIIRS 資料由 Miguel Román，NASA/GSFC 提供）

## 上線

推到 `main` 後由 GitHub Pages 從根目錄發布。Cloudflare 的 `101` CNAME 指向 `stwater20.github.io`，開啟代理。
