# PETAL Creator Lab

PETAL Creator Lab 是為高中 180 分鐘工作坊設計的純前端創作系統。學生以文化觀察發想角色、整理三姿態圖集、輸出橫式明信片、編寫三幕台詞，最後由手機掃碼欣賞原作。

本專案只實作 `REQUIREMENTS.md` 的 P0：沒有後端、資料庫、帳號系統、付費 API、GitHub 寫入 API或自動上傳表單。瀏覽器使用 IndexedDB 保存本機草稿，語音來自 Web Speech API。

## 立即開始

需求：Node.js 20 以上與 npm。

```powershell
npm ci
npm run dev
```

開發伺服器啟動後：

- 創作端：`http://localhost:5173/`
- 示範原作 A：`http://localhost:5173/play.html?event=TW001&id=A018`
- 示範原作 B：`http://localhost:5173/play.html?event=TW001&id=B018`
- 未發布狀態：`http://localhost:5173/play.html?event=TW001&id=A001`
- 無效 ID：`http://localhost:5173/play.html?event=TW001&id=../secret`

創作端已預填一組可修改的示範活動與角色資料。選高一、填班號 2 與座號 10，即可用 `TW1210` 走完流程。班號與座號接受 1–99，座號補成兩位。原有 A018 與 B018 示範播放網址也可使用。

## 建置與本機預覽

```powershell
npm run test
npm run build
npm run preview
```

Vite `base` 設為 `./`，兩個入口與所有靜態資產都使用相對於當前部署目錄的 URL，因此可部署到 `https://ACCOUNT.github.io/REPO/` 這類 GitHub Pages repository 子路徑。

## 正式活動前設定

編輯 `public/config/events.json`。TW001 使用示範班級與作品、靜宜大學 Logo、正式學程名稱及本專案的 Pages 網址。

每個活動至少要確認：

1. `eventId`、正式活動名稱與學校／學院／學程顯示名稱。
2. `publicBaseUrl`：必須是部署後的 HTTPS 專案根網址，結尾建議保留 `/`。
3. `classes`：班級 `code` 僅使用 ASCII 英數字，座號為三位數字字串。
4. 兩份 Google 表單 URL；若要預填，同時填入 `entry.xxxxx` 欄位 ID。
5. Logo、公開同意流程、保存期限、下架聯絡方式與 CP1500 實印參數。
6. 將 `isDemo` 改為 `false`；確認 QR 實機可掃到正式網址後才送印。

步驟 4 的 Google 表單收明信片 JPG，步驟 6 的表單收角色 WebP 和台詞 JSON。學生登入 Google 並填寫完整作品 ID，助教須核對 ID、檔名與 JSON 內容。

## 作品發布流程

### 教師批次整理（Windows）

1. 用校方帳號開啟第二階段 Google 表單，在「回覆」核對完整作品 ID。從回覆的附件開啟 Google Drive，下載角色 WebP 與台詞 JSON。批次下載收件資料夾如果取得 ZIP，先解壓縮。明信片 JPG 留作列印。
2. 在 `creatorLab` 專案執行 `npm run dev`，用桌面 Chrome 或 Edge 開啟 [教師批次發布](http://localhost:5173/teacher.html)，選擇活動 `TW001`。WebP 和 JSON 可一起選取或分次加入。
3. 教師頁會從檔名擷取作品 ID 並配對。例如 Drive 改名為 `TW1210 - 王小明.webp` 和 `TW1210 - 王小明.json`，工具會寫成 `TW1210.webp` 和 `TW1210.json`。若檔名無法辨識，先回表單核對再更名。同一 ID 有多份時，先確認正確版本，清空本批次後重新選取。
4. 展開角色圖和台詞，核對表單、檔案版本及公開同意。逐件勾選後按「整理作品到專案」。成功的 WebP 與 JSON 會直接寫入 `public/works/TW001/`。若任一同名檔案已存在，系統會保留原檔並提示。

### 用 GitHub Desktop 只推送本批作品

1. 選擇 `creatorLab` 儲存庫及 `main` 分支。先點 **Fetch origin** 檢查分支。若已有待推送的提交，或 GitHub 有更新，先處理分支狀態再繼續。
2. 在 **Changes** 取消全選，再只勾選這一批位於 `public/works/TW001/` 的新 WebP 與 JSON。逐一核對檔名、數量和變更狀態，每件作品應有兩個新增檔。其他本機變更可留著。
3. 填寫提交摘要（例如「發布 TW001 第二批作品」），按 **Commit to main**。若啟用了提交後自動推送，先關閉，才能在推送前核對。
4. 在 **History** 打開剛建立的 commit，確認內容只有這批作品，且它是唯一待推送的 commit，再按 **Push origin**。推送會送出分支上所有待推送的 commit，跟 **Changes** 當下勾選哪些檔案無關。
5. 到 GitHub 的 [Actions](https://github.com/daiyi-wang/creatorLab/actions) 確認這筆 commit 的 Pages 工作流程成功，再開啟教師頁提供的掃碼網址，或直接用手機掃原明信片驗證。

[GitHub Desktop 官方提交與推送說明](https://docs.github.com/en/desktop/making-changes-in-a-branch/committing-and-reviewing-changes-to-your-project-in-github-desktop?platform=windows)

教師工具的寫入服務只在本機開發伺服器執行，透過作業系統帳號權限寫入專案。若需發布既有 ID 的修訂版，先在 Git 差異中核對兩份檔案再手動更新。

學生下載：

- `TW001-A018.jpg`：只供列印，不發布到 GitHub。
- `TW001-A018.webp`：示範三姿態圖集。新匯出的圖集為 3000 × 1000 px。
- `TW001-A018.json`：故事與朗讀語言。

助教審核後，把 WebP 與 JSON 原檔名放到：

```text
public/works/TW001/TW001-A018.webp
public/works/TW001/TW001-A018.json
```

兩檔需具有相同 `projectKey`。不要靜默覆蓋重複作品；先回表單確認正確版本，再 commit、push，等待 Pages 完成部署。發布後用手機行動網路抽查圖片、台詞、中文／英文朗讀與靜音控制。

## 部署到 GitHub Pages

GitHub Pages 的發布來源設為 GitHub Actions。推送到 `main` 時，`.github/workflows/pages.yml` 會安裝依賴、執行測試及建置，再發布 `dist/`。

正式發布前：

1. 確認 `publicBaseUrl` 與實際 Pages URL 完全相同。
2. 確認 repository 的 Pages source 與權限符合校方規範。
3. 建置後檢查 `dist/index.html`、`dist/play.html`、`dist/config/events.json` 及 `dist/works/...` 均存在。
4. 在 Pages 子路徑開啟兩頁，檢查 console 不含 404。
5. 用實機掃描輸出的 QR；正式送印後不得更換網址。

## 現場操作重點

- 學生先選班級與座號，確認後鎖定 ID。純前端無法跨裝置保證唯一，教師需依名單及表單回覆核對。
- 選取的圖片只在瀏覽器解碼與裁切，不會上傳。若 AI 圖不符合 3:1，仍可逐格移動與縮放。
- 送印後會鎖定 ID、角色名與圖集；台詞仍可修改。如需重印，由教師輸入 `REOPEN` 明確重新開放。
- Web Speech API 使用裝置內可用語音；語音失敗時字幕動畫仍可完成，不保證離線語音或特定音色。
- 公用電腦活動結束後，從最後一步清除本機草稿。無痕模式或不同裝置不保證保存。
- 網站不會代傳檔案，也不會宣稱表單已收到；學生必須在兩份表單中親自選檔並提交。

## 排錯

- `npm ci` 失敗：確認使用 repository 內的 `package-lock.json` 及支援版本的 Node.js。
- 圖片無法匯入：只接受 JPG、PNG、WebP，預設上限 15 MB；重新輸出或換一個檔案。
- 無法產生 WebP：改用最新版 Chrome 或 Edge；系統不會把 PNG 假命名為 WebP。
- 掃碼顯示「故事還在準備中」：圖片存在但 JSON 尚未發布，或助教只上傳了第一階段檔案。
- 掃碼顯示網址錯誤：檢查 `event`、`id` 與活動有效班級座號；系統拒絕路徑字元及未設定 ID。
- 沒有聲音：先由使用者點「播放（含朗讀）」；檢查靜音、系統語音及裝置音量。字幕不受影響。
- 中文輸出異常：等待本機字型載入後再下載；活動前應在實際教室電腦與印表設備測試。

## 安全與隱私

- 台詞以 Vue 文字插值渲染，沒有 `v-html`；故事 JSON 會驗證 schema、長度與完整 ID。
- URL 的 event/id 必須對應活動設定，不接受任意路徑或 URL。
- 不把 API key、token、真名、照片、聯絡資訊或秘密放入作品。
- GitHub Pages 上的檔案可被任何人讀取；作品 ID 不是存取控制。未取得公開同意的作品仍可在本機列印，但不要發布 WebP／JSON。
- 從 GitHub 刪除公開檔案不代表已清除 Git 歷史或第三方快取；正式活動需事先建立保存與下架流程。

## 專案結構

```text
public/config/events.json       活動、班級、模板與表單設定
public/assets/                  本地示範素材
public/works/TW001/             兩組可直接播放的示範作品
src/components/AgentPlayer.vue 創作端與掃碼端共用播放器
src/components/                Prompt、裁切、明信片與台詞元件
src/App.vue                     創作端
src/PlayApp.vue                 唯讀掃碼呈現端
test/                           ID 與 JSON 規則測試
```

## 尚需人工實測

以下項目不能只靠自動化測試宣稱完成：CP1500 實際裁切與色彩、紙本 QR 掃描、Google 表單高中帳號權限與原檔下載、手機 Safari/Chrome 的系統語音品質、GitHub Pages 實際部署速度，以及公開同意與保存期限流程。
