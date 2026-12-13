# V8.0 日誌專用 Google OAuth 設定／隔離驗收
狀態：2026-12-13，尚未建立本日誌的 OAuth Client ID、未連接正式 Google Drive。正式 main 保持 V7.3.3。

## 安全邊界
- 與 CRM 分開的 Google Cloud 專案及 Web OAuth Client；指定ㄌㄌ保姆 Google 帳號。只要求 https://www.googleapis.com/auth/drive.file，拒絕額外 scope；Google 存取權杖只存在執行中的記憶體。
- 公開 GitHub 僅放程式、虛構測試資料及可公開的 Web Client ID。不得將 client secret、OAuth token、真實家庭資料、照片放入 GitHub。
- 開發階段 drive-config.mjs 為 CLIENT_ID=''、VAULT_MODE='test'。測試只可在 localhost／127.0.0.1，使用全新隔離瀏覽器 profile、虛構家庭與 Drive 根資料夾「ㄌㄌ保姆_數位照護日誌_隔離測試」；正式資料夾採另一個 appProperties 命名空間，不得將測試資料遷入正式。
- 任何真實上傳前須由使用者完成 Google 同意畫面；不要求密碼、不修改既有 CRM OAuth、不刪除現有檔案。

## 建立專案（由使用者登入後操作）
1. https://console.cloud.google.com/ ，確認使用保姆帳號，建立新的日誌專案，例如 Lili Care Report。不要使用 CRM 專案。
2. 啟用 Google Drive API：https://console.cloud.google.com/apis/library/drive.googleapis.com 。
3. Google Auth Platform 設定 Branding／Audience／Data Access。外部應用若處於測試狀態，加入保姆帳號為 test user；資料範圍僅 drive.file，不要求完整 Drive 讀寫。
4. Clients > Create client > Web application。Authorized JavaScript origins 加入隔離測試 http://localhost:8765 （Box 測試伺服器必須使用完全相同 origin），以及正式 https://petsitterlili.github.io （僅 origin，不含 repo 路徑）；token model 不需要設定回呼 redirect URI。若測試改用別的 port，必須同時變更授權 origin。
5. 只提供 Web Client ID（格式 xxx-xxx.apps.googleusercontent.com），可填入 drive-config.mjs。不要提供 Client Secret。
6. 使用新的隔離 Box Chrome profile、localhost 測試站；本人於 Google 同意畫面授權。只使用虛構家庭，測試帳號／scope、獨立根目錄、三頁高清 JPEG 與原圖、斷線重試、同日多趟、第二個隔離 profile 還原、衝突停寫、未同步保留。確認沒有修改 CRM 或正式資料。
7. 驗收通過後再切換 VAULT_MODE='production'、使用正式獨立根資料夾；驗證 production origin、遷移現有本機草稿、Android 實機及上線回退方案。每次發佈靜態資源須更新 sw.js cache 版本。未通過不可部署 main。

官方參考：
- https://developers.google.com/identity/oauth2/web/guides/use-token-model
- https://developers.google.com/identity/oauth2/web/reference/js-reference
- https://developers.google.com/workspace/drive/api/guides/create-file
- https://developers.google.com/workspace/drive/api/guides/manage-uploads

## 實際設定進度
- 使用者已登入 Box 的 Google Cloud，控制台支援電子郵件確認為保姆帳號。已建立獨立專案 Lili Care Report，project ID: lili-care-report。已按下 Google Drive API 啟用，尚待重新確認啟用狀態。
- Google Auth Platform 設定精靈已填 Lili Care Report、保姆支援／聯絡電子郵件、外部測試使用者類型。停在使用者資料政策同意畫面，由使用者本人確認後才建立品牌設定。尚未建立 Client ID、設定 test user / scope、上傳測試資料或修改正式站。不升級付費、不修改 CRM。Box 瀏覽器初始控制連線曾中斷，以新分頁與 active tab 恢復操作。

### 設定續記（2026-12-13）
- 使用者已親自確認 Google API 使用者資料政策；OAuth 品牌設定建立完成。Audience 維持外部／測試狀態，測試名單只新增保姆帳號。Drive API 詳細頁確認狀態已啟用。
- Data Access 已儲存唯一非機密範圍 drive.file，機密／受限制範圍皆空白。建立 Web OAuth Client：Lili Care Report Web；授權 JavaScript origins 為 http://localhost:8765 與 https://petsitterlili.github.io，未設定 redirect URI，未啟用 AI 代理選項。
- 公開 Client ID 已填入 drive-config.mjs（7d1d16b32a46d640df15435e5b831fff90a5be88）；仍為 VAULT_MODE='test'，Service Worker cache 版本已更新（5454b53852a2d1d69480fb3f13b5be2ff503290e）。沒有將 Client Secret 或 token 寫入 GitHub。
- Box 開啟全新獨立 Chrome profile /workspace/lili-oauth-test-profile-hMbdJB（CDP 9331）、本機 http://localhost:8765/index.html（server PID 記錄 /tmp/lili-oauth-test-http.pid），目前畫面是 Lili Care Report Google 登入彈窗，等待本人登入及同意。尚未取得授權或建立 Drive 測試資料夾，尚未上傳任何真實或虛構照護資料。Box 運行中供使用者完成當前互動；後續測試結束應關閉本機測試伺服器並休眠。原正式站與 CRM 不變。

### 真實授權及讀回結果（2026-12-13）
使用者已完成隔離 App OAuth。修正 native fetch receiver 後成功連接指定 test root；兩趟虛構照護及六張高清報告已實際保存 Drive，從空白 IndexedDB 讀回及校驗、重複同步未新增檔案全部通過。詳見 2.1-development.md。仍維持 test，未改正式站。後續驗收沿用隔離資料夾，不上傳正式家庭資料。
