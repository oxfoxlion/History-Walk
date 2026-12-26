> **Current deployment (2GB VM):** use the GitHub Actions generated **deploy** branch. See [DEPLOY-BRANCH.md](DEPLOY-BRANCH.md). Existing VM SSH Git pull access is sufficient; no GHCR PAT or separate archive is required.

# History Walk：VM Docker 部署指南

這是純靜態網頁遊戲。運行時只需要一個 Nginx container，沒有 Node.js server、Blender、Python、資料庫、API key 或其他服務。容器內監聽 TCP 8080；預設僅將 VM 的 127.0.0.1:8080 映射到容器，讓 VM 主機上的 Nginx 做 reverse proxy。專案預設在網站根目錄部署。

## A. 推薦：已編譯的輕量 VM 發布包（低記憶體 VM）

本機的 `release/history-walk-vm.tar.gz` 已含最新 production dist、Dockerfile、compose.yaml、nginx.conf、素材授權與本說明。將此一壓縮包複製到 VM 想存放專案的位置即可。請先確定 VM 已安裝 Docker Engine 及 Compose plugin。

```bash
mkdir -p ~/apps
cd ~/apps
# 若同時複製了 .sha256 檔，可在該檔所在目錄先執行 sha256sum -c history-walk-vm.tar.gz.sha256
tar -xzf /path/to/history-walk-vm.tar.gz
cd history-walk-vm
docker compose config
docker compose up -d --build
docker compose ps
curl -fsS http://127.0.0.1:8080/healthz
```

健康檢查應顯示 `ok`。VM 不需執行 npm install、TypeScript 或 Vite，Docker 僅將已編譯靜態檔案複製到 Nginx image。第一次仍需連至 Docker Hub 抓取官方 Nginx base image。配置固定 1 個 Nginx worker，容器 JSON 日誌最多約 3×10MB；適合你的 2GB VM，不需要為建置臨時加 RAM 或 swap。

## B. 日後自行開發、改程式：原始碼重建

在原專案根目錄（此處有 package-lock.json、src、public、Dockerfile、compose.yaml），執行：

```bash
docker compose up -d --build
```

多階段 Dockerfile 會使用 Node 22 builder 執行 `npm ci` + `npm run build`，最後 image 只留下 Nginx 與 dist。包進建置 context 的是 runtime assets、src、package lock 與 overview 生成器；原始 GIS、Blender、node_modules、dist 都不進 source build context。此方法需較多建置時間及 RAM，不推薦在小 VM 上反覆重建。一般 Linux x86-64 或 ARM64 可使用對應官方 multi-architecture base images。

## Port / VM Nginx

預設：

- 容器：8080
- VM：127.0.0.1:8080
- 對外網站：由你現有的 VM Nginx 處理 80/443、網域與 HTTPS。

若 VM 的 8080 已被占用，可在 command 前改 port：

```bash
HISTORY_WALK_PORT=8081 docker compose up -d --build
curl -fsS http://127.0.0.1:8081/healthz
```

也可在 compose 旁自行建立 .env 檔保存值（不是秘密）。保留預設 bind 127.0.0.1，除非你確定要直接開放 VM 的網路介面。若你刻意用其他主機連線測試，可設 HISTORY_WALK_BIND=0.0.0.0，並依自己的防火牆政策限制流量。

VM 主機 Nginx 的簡單站台範例（只供你配置，不會自動改 VM）：

```nginx
server {
    listen 80;
    server_name florence.example.com;
    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

請替換網域與 port，根據你原本的 HTTPS/憑證流程接上。這版預設網站根路徑 `/`；若要部署在 `/history-walk/` 子路徑，須先調整 Vite base 與入口 favicon 並重新編譯。

## 檢查、更新、日誌

```bash
docker compose ps
docker compose logs --tail=100 history-walk
curl -I http://127.0.0.1:8080/
curl -I -H 'Range: bytes=0-3' http://127.0.0.1:8080/models/florence-duomo-exterior.glb
curl -I -H 'Range: bytes=0-3' http://127.0.0.1:8080/audio/landini-ecco-la-primavera.ogg
curl -I http://127.0.0.1:8080/models/does-not-exist.glb
docker compose down
```

前兩個 Range 動作應回 206 Partial Content，最後不存在檔案應回 404，不應回 SPA HTML 200。一般網址可以回到 index.html；雜湊 JS/CSS 可長期快取，而未雜湊 GLB、音檔、地圖及 index.html 會重新驗證快取。florence-overview.bin.gz 原樣傳輸，瀏覽器可解壓，勿另外標註錯誤的 Content-Encoding。

更新發佈包：將新包解壓到新資料夾或先備份舊包，替換網站檔案後再次 `docker compose up -d --build`。若改成另一個資料夾/compose project，先在舊資料夾執行 down，避免 port 衝突。不要在同一 port 同時啟動 A 與 B。沒有要停用時勿執行 down。

作品及素材來源都保留在 `/credits.html`、靜態模型附帶 credits JSON 和 `/audio/credits.json`。沒有服務端密鑰或私有連線設定隨本包提供。

本機日後重新製作 VM 輕量發布包（Windows PowerShell 7）：

```powershell
npm ci
npm run build
node tools/verify-vm-dist.mjs
pwsh -File tools/package-vm-release.ps1
```

生成的壓縮包位於原專案 `release/history-walk-vm.tar.gz`，另有 SHA256 校驗檔。若本機 Docker Desktop 已在運行，可用 `pwsh -File tools/qa-vm-release.ps1` 在獨立測試 project、loopback 18080 實際啟動此同一份壓縮包並檢查 HTTP；腳本結束清除其測試容器/映像，不影響其他專案。請勿在 VM 同時執行此本機測試程序。

## Legacy GHCR prebuilt container (retired; not required)

Follow [GHCR.md](GHCR.md) to pull a private GitHub Container Registry image via `compose.ghcr.yaml`, avoiding source builds and archive transfers on the small VM. This alternative is retained as reference only; the automatic GHCR publisher is retired.
