# owe-you-one 專案規則

此為獨立的 GitHub Pages 純靜態 Web App「欠你一次」（Owe You One）。開工前先讀相鄰的 `../webapp-kit/AGENTS.md`、`../webapp-kit/docs/TASTE.md` 及其共用章節；無法存取時讀 [完整規則快照](docs/WEBAPP-RULES.md)。本專案具體例外優先。對內協作文件使用繁體中文（台灣），對外公開 `README.md` 與預設 HTML 使用英文。

- 每次施工先依共用流程檢查規範更新，再按順序讀本專案 `README.md`、`docs/HANDOFF.md`、`docs/KNOWLEDGE.md`（必先讀完第一、二層且不擅改真人原話與憲法）、`docs/RIGHTS.md` 與 Git 工作區狀態；嚴格隔離不讀其他專案。
- 版號採小寫 `v` 加至少三位數（`version.js` 保持 `const RELEASE = 'v001';` 供 `sw.js` / `verify.mjs` 驗證）。`v001` 試作階段在頁首版號顯示 `v001 · Beta by TaiOne`（`by TaiOne` 純文字不可點擊，符合 R042）；日後經使用者拍板並通過 Persona QA 後再移除 `Beta`。
- 交付內容修改後，第一次預覽前執行 `node tools/prepare-preview.mjs`（或 `node tools/offline.mjs`），並通過：
  1. `node --test tools/verify.mjs`
  2. `node ../webapp-kit/tools/stability-lint.mjs owe-you-one`
  3. `node ../webapp-kit/tools/stability-smoke.mjs owe-you-one`
- 發布時遵守 `gh-throttle.mjs` 節流額度，並透過 `node ../webapp-kit/tools/publish-app.mjs owe-you-one --publish --auto-queue` 同步公開目錄投遞箱。

## 本專案特有設計與約束

- **產品歸類（R053）**：屬於「成果／互動／帶參數分享型」工具，因此主頁與收件端皆提供分享／複製連結操作，不違背主頁克制原則。
- **零上傳隱私**：所有欠條內容只編碼在 URL hash `#v=...`（Base64URL UTF-8 JSON），不傳伺服器、不寫入 GoatCounter。
- **無外部依賴與離線單檔**：零 CDN、零外部字體、零音檔；撕紙與蓋章音效以 Web Audio API 即時合成，閒置 2.5 秒自動 `suspend()`，絕不使用無聲音訊防休眠（R020）。
- **歷史單檔與外部連結白名單**：`tools/verify.mjs` 與 `tools/history.mjs` 僅放行 `#feedback`（`https://peterkuo.github.io/webApps/feedback/?...`）與 `#moreApps`（`https://peterkuo.github.io/webApps/`）兩筆 TaiOne 官方連結；其他任何外部 `href`/`src` 仍嚴格禁止。
- **防 `history.mjs` / `verify.mjs` 誤報寫法**：`app.js` 避免出現 `src =`、`href =`、`location.reload` 或註解中單獨出現 `localStorage` 字樣（只透過 `safeRead`/`safeWrite`/`safeRemove` 封裝存取）。
