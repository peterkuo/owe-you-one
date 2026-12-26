# 專案交接（owe-you-one / 欠你一次）

## 目標與使用情境
帶點幽默的復古正式小欠條（給吵架找台階、邀父母吃飯、跟伴侶撒嬌的體面出口）。一般全裝置工具（行動裝置優先，完整支援桌面滑鼠與鍵盤）。內建 6 張輕鬆無壓日常範本，發送端填寫事由、署名並蓋上淡色朱砂私章生成 URL hash（`#v=...`）；接收端沿虛線滑動「撕下存根」留證（附 Web Audio 合成撕紙音效），紙背翻轉浮出「隨時來討」，並支援匯出 2× 復古存根 PNG。

## 使用者已確認的偏好、專案例外及原因
- **全權授權**：`2026-12-25` 總控對話轉達使用者授權，全程自主設計、實作、驗收、`git`、`gh` 發布 GitHub Pages、送入公開目錄投遞箱並完成收尾。
- **首版標記**：`v001 · Beta`（`version.js` 保持 `const RELEASE = 'v001';`，頁首顯示 `v001 · Beta by TaiOne`）。
- **R053 分享歸類**：屬「成果／互動／帶參數分享型」，主頁與收件端皆提供分享／複製連結操作。
- **外部連結白名單**：`tools/verify.mjs` 與 `tools/history.mjs` 精確放行 `#feedback` 與 `#moreApps` 兩個官方 TaiOne 連結，其餘外部 `href`/`src` 嚴格禁止。

## 檔案分工、資料保存、版本與快取機制
- 核心程式：`index.html`、`style.css`、`app.js`、`locales.js`（18 語系完整 UI 與範本）。
- 基礎外殼：`version.js`（`v001`）、`sw.js`（瀏覽器自動查版與主畫面手動更新快取隔離）、`site.js`（更新邏輯與正式站 GoatCounter 固定路徑統計）、`download.js`、`versions.js`、`manifest.webmanifest`、`icons/app-{180,192,512}.png`。
- 本機儲存（均以 `try/catch` 包裝並帶 `schemaVersion: 1`）：`owe-you-one.language`、`owe-you-one.prefs`（音效開關）、`owe-you-one.torn`（已撕存根時間戳記，最多 60 筆）。
- 欠條內容：僅編碼於 URL hash `#v=...`，零伺服器上傳。

## 單檔離線版產生與驗收、授權和素材來源
- 以 `node tools/offline.mjs` 產出獨立 `offline.html`（含完整 MIT `LICENSE`、內聯 CSS/JS、無 `sw.js`/`site.js`/統計）。
- 已驗證直接透過 `file:///C:/projects/webApp/owe-you-one/offline.html` 開啟可正常填寫、選範本、預覽撕存根與保留 footer 官方連結。
- 素材與授權紀錄見 [docs/RIGHTS.md](RIGHTS.md)。

## 本次更新的通用偏好與範本同步狀態
- 2026-12-25 依據 `webapp-kit` 最新規範與 `docs/TASTE.md`（v1）自範本建立，`.webapp-kit` 與 `docs/WEBAPP-RULES.md` 皆為當日最新基準。
- 2026-12-26（`v002`）依 `docs/REVIEW.md` 完成 Top 3 高槓桿升級與 4 處邊界修繕：
  1. **發送端去冗餘與一鍵複製**：`#createLinkBtn` 同步自動複製連結並更新 Toast（18 語系補齊 `linkCreatedCopiedToast`）；刪除重複預覽鈕 `#openPreviewBtn` 與編輯區工程風 `#composerRef`（`REF —`）；為 `#sealShapeBtn` 補上 `title`。
  2. **收件端分階段顯隱與雙向回贈**：未撕開前隱藏 `#savePngBtn` 避免搶焦與提前破梗，並強化 `#tearSlider` 主視覺與純點擊輕推微彈動畫＋提示（`slideHintToast`）；預覽模式隱藏 `#writeNewBtn` 避免與 `#backToEditBtn` 重複；非預覽模式撕開後升格顯示 `#savePngBtn` 並將 `#writeNewBtn` 動態改為「回贈一張給 `{name}`」（`replyVoucherBtn`），點擊時預填原發送者署名至 `#toInput`。
  3. **網址與編碼邊界加固**：`decodeVoucher()` Base64 上限由 `1600` 放寬至 `2400`；`buildShareUrl()` 非 `file:` 環境剝除 `?lang=` 等查詢參數；Toast 升級為 Popover API Top Layer（R098）。
  4. **PNG 匯出與窄螢幕拖曳修復**：補齊 `drawRoundedRectPath()` 取代原生 `ctx.roundRect()`、`wrapCanvasText()` 支援英文／歐語單字換行、`exportStubPng()` 依行數自動縮字級（44→22px）避免 180 字截斷並為 `To`/`From` 加 `maxWidth` 防撞朱砂印章；`measureMaxDrag()` 與窄螢幕 `.tear-handle` 收斂防止外語長字溢位。

## 共用 webApps.html 與 GitHub 公開 webApps 目錄各自的登記及驗收狀態
- Local 清單：`catalog.local` 待登記／刷新（將於發布完成後同步）。
- 公開目錄投遞箱：待 GitHub Pages 部署確認後執行 `publish-app.mjs owe-you-one --publish --auto-queue`。

## 本機預覽、測試、建置及發布指令
```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node ../webapp-kit/tools/stability-lint.mjs owe-you-one
node ../webapp-kit/tools/stability-smoke.mjs owe-you-one
node tools/preview.mjs
node ../webapp-kit/tools/publish-app.mjs owe-you-one --publish --auto-queue
```

## GitHub 儲存庫、分支、Pages 來源、正式網址
- 儲存庫：`https://github.com/peterkuo/owe-you-one`（待建立與推送）
- 分支 / Pages 來源：`main` 根目錄 `/`
- 正式網址：`https://peterkuo.github.io/owe-you-one/`（待確認）

## 如何查核線上版本與本機待發布內容
- 正式版比對：`https://peterkuo.github.io/owe-you-one/version.js` 與本機 `git rev-parse HEAD` / `git ls-remote origin refs/heads/main`。

## 統計、搜尋驗證及索引狀態
- GoatCounter：`site.js` 已設定固定路徑 `/owe-you-one/`、標題 `owe-you-one`，排除 query / hash；尚未線上驗證。
- Google Search Console：未設定（獨立工具未提供驗證碼）。

## 已測項目與結果、實機待測項目
- `v002`（2026-12-26）驗收：
  - `node --test tools/verify.mjs`：**19/19 PASS**
  - `stability-lint.mjs owe-you-one`：**PASS（0 error / 0 warn）**
  - `stability-smoke.mjs owe-you-one`：**PASS（5/5 gates）**
- `v001`（2026-12-25）深度 E2E（無頭 Edge CDP）：**PASS**（`zh-TW` 開立→範本→署名→蓋章→產生 `#v=` 連結→收件端渲染→鍵盤撕下存根→翻面顯示「隨時來討」→匯出 PNG→重開維持已撕狀態→`ar` RTL／`de` 長字／`en` 桌機手機零溢位→毀損 hash 容錯→`file://` 離線單檔→`?` 說明粗體與設定）
- **待實機驗證**：iPhone Safari 觸控拖曳撕紙阻尼手感、實體靜音鍵與 Web Audio 音色、iOS／Android 加入主畫面與多裝置 LINE／Threads 分享預覽卡。

## 已知限制與下一步
- URL hash 分享網址長度隨內文增加（約 150–450 字元）；`file://` 本機離線檔產生的連結無法跨裝置分享。
- 撕存時間僅留於收件端本機瀏覽器。
- 下一步：取得 `gh-throttle` 額度 → 建立 `peterkuo/owe-you-one` 公開倉並推送 → 啟用 GitHub Pages → 驗證正式網址 → 投遞公開目錄佇列 → 登記 Local 清單並更新本文件與釋放鎖。
