> **Current deployment (2GB VM):** use the GitHub Actions generated **deploy** branch. See [DEPLOY-BRANCH.md](DEPLOY-BRANCH.md). Existing VM SSH Git pull access is sufficient; no GHCR PAT or separate archive is required.

# GitHub 與 VM 部署

本專案根目錄為 `C:\PunPun\history-walk`。已整理可提交的 Vite/React/Three.js 程式、世界資料、編譯所需生成器、所有遊戲運行必需的 GLB/紋理/音檔及其素材來源，以及 Dockerfile、Compose 與 Nginx 設定。

## 1. 推送到自己的 GitHub repository

先在 GitHub 自己建立一個空 repository（建議先選 Private，且不勾選自動 README、.gitignore 或 License），再於上面的本機根目錄開啟終端機：

```powershell
git status
git remote add origin <你的 GitHub repository URL>
git push -u origin main
```

GitHub 登入或 SSH key 由你按自己的帳號設定處理。本專案不會自動建立遠端 repository 或上傳。若你已建立含 commit 的遠端，先確認歷史再合併，勿強制覆蓋。

## 2. 在自己的 VM 運行

你可以在 VM clone 本 repository 後，用 Docker 直接重建：

```bash
git clone <你的 GitHub repository URL> history-walk
cd history-walk
docker compose up -d --build
curl -fsS http://127.0.0.1:8080/healthz
```

但你的 2GB RAM VM 更推薦**本機編譯、部署預編譯發布包**：從 GitHub 保持原始碼版本，再於本機 `npm ci && npm run build`，Windows 執行 `pwsh -File tools/package-vm-release.ps1` 產生 `release/history-walk-vm.tar.gz`。你可以將這個檔案複製到 VM，或自己上傳到 GitHub Release（**不是 Git commit**）後由 VM 下載。私有 repository / release 由你自己的認證方式取得。

```bash
tar -xzf history-walk-vm.tar.gz
cd history-walk-vm
docker compose up -d --build
curl -fsS http://127.0.0.1:8080/healthz
```

發布包不用在 VM 安裝 Node 或編譯 TypeScript；直接把編譯後的靜態檔案放入 Nginx container。預設單一 loopback port 127.0.0.1:8080，主機的 Nginx 請反向代理至它。需要更換 port 時：`HISTORY_WALK_PORT=8081 docker compose up -d --build`。完整部署說明見 [DEPLOY.md](DEPLOY.md)。

## 3. 版本控制內容與素材授權

- 必需：`src/`、`public/`、`tools/build-overview.mjs`、npm lockfile，與 Docker/Compose/Nginx config。GLB 等已生成 runtime assets 皆應 commit，否則遊戲不能完整運行。
- 保留開發/重建工具、設計與資料來源文件；部分 Blender/GIS 和瀏覽器 QA 腳本是在原本 Windows 開發機使用，並非部署依賴，需要另備原始素材或調整路徑才可執行。
- 不提交 `assets/`（大型 Blender 原檔、暫存、截圖）、`data/` 原始 GIS/正射等大型下載、`node_modules/`、`dist/`、`release/`、QA 輸出及本機 secrets。保留 `data/raw/florence/SOURCE.md` 來源聲明。
- 遊戲內 `public/credits.html`、模型 scan credits、`public/audio/credits.json` 保留原有第三方 attribution。資料與素材有不同的 CC BY、CC BY-SA、ODbL 或公有領域條件，不能全部套用同一個軟體授權。專案未加入通用程式碼 license；若要改公開 repository，請先自行確認相應再散布條款並選擇自己程式碼的授權。
- 不需要 Git LFS：目前最大的單一 runtime asset 約16.5MB，低於 GitHub 的單檔100MB限制。不要將巨大原始 Blender/GIS 或打包檔強制加入 Git。

## Legacy GitHub Actions + GHCR (retired; not required)

See [GHCR.md](GHCR.md). The previous workflow published the production image to private GHCR. This obsolete alternative used `docker compose -f compose.ghcr.yaml pull` followed by `up -d --no-build`. Do not use this route for the current branch workflow.
