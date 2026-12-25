# owe-you-one 素材與授權

起始程式、通用翻譯與工具來自本機 `webapp-kit`，保留原 MIT 授權聲明。TaiOne 僅作個人筆名，商標已查核過，不再重複查核。

| 內容與來源 | 權利人與授權 | 修改與散布條件 | 聲明位置及查核日期 |
| --- | --- | --- | --- |
| 應用程式主程式（`index.html`、`style.css`、`app.js`）、18 語系欠條文案與範本（`locales.js`、`tools/directory-names.json`） | TaiOne · MIT License | 依根目錄 `LICENSE` 自由修改與再散布，須保留著作權聲明 | `LICENSE` · 2026-12-25 |
| 應用程式圖示（`icons/app-180.png`、`app-192.png`、`app-512.png`，由 `tools/icons.mjs` 程序化繪製） | TaiOne · MIT License | 自製向量取樣生成，無第三方素材 | `tools/icons.mjs` · 2026-12-25 |
| 內嵌 SVG 圖示（連結、剪刀、下載、印章形狀切換） | TaiOne · MIT License | 手寫極簡線條 SVG，無外部圖示庫 | `index.html` · 2026-12-25 |
| 蓋章與撕紙音效 | TaiOne · MIT License | 執行期以 Web Audio API 數學噪聲與濾波即時合成，無音訊檔、無第三方取樣 | `app.js` · 2026-12-25 |
| 範本共用外殼與工具（`sw.js`、`site.js`、`download.js`、`versions.js`、`tools/*`） | webapp-kit / TaiOne · MIT License | 沿用既有共用庫授權與規則 | `LICENSE` · 2026-12-25 |

## 字型說明

完全使用裝置系統字型後備堆疊（`system-ui`、`Georgia`、`Songti TC`、`Noto Serif TC` 等），未散布或載入任何外部字型檔。

## 歷史版本

每次封存核對原版 `LICENSE`、第三方素材與再散布條件，保留原始署名及完整授權。封存檔停用統計與 Service Worker，並將儲存鍵加上 `archive:owe-you-one:<version>:` 前綴隔離。

## 瀏覽統計（2026-12-25）

正式站以 [GoatCounter 計數端點](https://www.goatcounter.com/help/pixel) 統計連線瀏覽，固定路徑 `/owe-you-one/` 與固定標題，嚴格排除網址參數、片段（`#v=...` 欠條內容）、操作與輸入。詳見 GoatCounter [隱私說明](https://www.goatcounter.com/help/privacy)與[使用條款](https://www.goatcounter.com/help/terms)。本機預覽、離線啟動與下載單檔不啟用統計。
