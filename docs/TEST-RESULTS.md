# PETAL Creator Lab MVP 測試紀錄

## 教師批次發布工具

- `npm test` 9/9 通過，涵蓋 Drive 改名配對、缺件、重複、ID 錯配、無效 WebP 與既有作品保護。
- `npm run build` 通過，公開產物沒有 `teacher.html`。
- Chrome 以測試作品 TW1907 實測分次匯入、勾選和按鈕寫入，確認真實檔案出現在 `public/works/TW001/`。完成後清除測試檔。
- 以不同內容重送 TW1205。服務拒絕覆蓋，原 WebP 和 JSON 的 SHA-256 前後相同。跨來源請求也被拒絕。

日期：2026-12-11  
環境：Windows、Node.js 22.23.1、Chrome（headless）

## 自動化結果

| 檢查 | 指令／方式 | 結果 |
|---|---|---|
| 依賴重建 | `npm ci` | 通過；63 packages，0 vulnerabilities |
| 單元測試 | `npm run test` | 通過；4/4 |
| 正式建置 | `npm run build` | 通過；輸出 `index.html`、`play.html` 與靜態作品 |
| 安全稽核 | `npm audit` / `npm ci` audit | 通過；0 vulnerabilities |
| 瀏覽器流程 | `tests/browser-verification.js` | 通過 |

## 已驗證情境

- A018 與 B018 同座號、不同班級可產生不同 `projectKey`。
- 無效班級／座號、錯誤 event、路徑穿越字元會被拒絕。
- 創作端可確認並鎖定 ID、載入示範圖、逐格裁切、產生 1800 × 600 WebP。
- 明信片 Canvas 為 1748 × 1181，三款模板與三種主圖姿態可切換。
- 修改台詞後共用播放器即時更新；惡意 `<img onerror>` 字串只顯示為文字，沒有建立元素或執行程式。
- `TW001-A018` 與 `TW001-B018` 各自顯示正確角色和台詞，沒有混圖、混詞。
- `A001` 缺少公開檔案時顯示未發布等待狀態；錯誤 ID 顯示網址錯誤。
- 掃碼頁沒有台詞輸入欄位，只保留播放、暫停／繼續、下一幕、重播與靜音控制。
- 390 × 844 手機 viewport 沒有水平溢位；桌面與手機截圖已人工檢查。
- 正式 build 以相對 base 載入 config、works 與 hashed assets，適用 repository 子路徑。

## 尚需人工／現場驗證

- Chrome／Edge 已完成自動化；手機 Safari、實機 Chrome 與裝置系統語音音色仍需活動前實測。
- Headless Chrome 沒有可用系統語音，因此已驗證字幕備援與控制呈現；中文、英文、靜音、暫停／重播及 `voiceschanged` 需在教室設備抽測。
- CP1500 的紙張裁切、色彩、30 mm QR 實際掃描距離與 148 × 100 mm 列印需實印確認。
- Google 表單 URL 尚待教師提供；高中帳號登入、WebP／JSON 欄位限制、原檔下載與容量需用正式表單測試。
- 尚未進行公開 GitHub Pages 部署；正式 URL、Logo、學程名稱、公開同意、保存期限與下架流程仍待教師確認。
