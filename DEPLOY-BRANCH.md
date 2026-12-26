# GitHub Actions deploy 分支部署（推薦）

GitHub Actions 在 main 上將遊戲完整建置、對同一顆 Docker image 做健康檢查與實際 GLB/音檔 Range、404、gzip、SPA 測試。成功後，自動將編譯好的 `dist/`、預編譯專用 Nginx Dockerfile、compose.yaml、nginx.conf、.dockerignore、README.md 與來源 commit 記錄提交到 **deploy 分支**。本分支不是 main 的替代，main 一直保留完整開發原始碼及專案歷史。

你已經在 VM clone 此私有 repo 並設定唯讀 SSH deploy key，因此不需要 GitHub Container Registry (GHCR) 登入、不需要傳 token、不需要另外下載 release archive。唯一可能要下載的外部 image 是首次 Docker build 用的官方 nginx:alpine 基底。

## 第一次切換 VM

先等待 GitHub repo **Actions → Build and publish deploy branch** 顯示成功（完成後 Branches 有 deploy）。在你目前 VM 的 clone 專案：

```bash
cd ~/frontend/History-Walk
git status --short
git fetch origin deploy
git switch -c deploy --track origin/deploy
docker compose up -d --build
docker compose ps
curl -fsS http://127.0.0.1:8080/healthz
```

若 git status 顯示未提交的本機修改，先處理/備份，勿強制切換。若已經有本機 deploy branch，請用 `git switch deploy` 再 pull。若單一分支 clone 導致找不到 origin/deploy，可用 `git fetch origin deploy:refs/remotes/origin/deploy` 補上遠端追蹤分支，再執行 switch。

健康檢查成功回 `ok`。預設 VM 的 loopback 127.0.0.1:8080 對接你原有的 Nginx。此 compose 與原 main source-compose service name 相同（history-walk），在相同 clone 資料夾執行可更新現有服務，不需先 down。不要另開一個專案目錄同時佔用同一 port。

在 deploy branch，Dockerfile 僅 COPY 編譯好的 dist 靜態檔案和 Nginx 設定，**不會在你的 2GB VM 執行 npm、TypeScript、Vite 或 Blender**。

## 之後每次更新

開發機一律提交修改到 main。GitHub Actions 在 main 有 build 相關內容變更時重新建置、測試，成功後以正常 fast-forward commit 更新 deploy（不 force push）。只改一般說明文件不消耗 CI，也可從 Actions 選 main 手動 Run workflow。

在 VM 保持 deploy branch 即可：

```bash
cd ~/frontend/History-Walk
git pull --ff-only
docker compose up -d --build
curl -fsS http://127.0.0.1:8080/healthz
```

`cat DEPLOY_SOURCE.json` 可查此版本來自哪一個 main commit。請不要手動更新 deploy 分支；若有未預期的 user commit 或額外 tracked root 檔案，CI 會停止而不是覆蓋它。舊版本留在 deploy branch 歷史，Git 會重用未改變的內容（binary blobs）。若日後需要 rollback，先確認目標 deploy commit，另建暫時的 checkout/branch，避免 force push 或改動自動分支；一般只需等下一個已測試 main 版本。

舊 GHCR 方法已停用自動發佈，無需再使用 compose.ghcr.yaml 或 PAT；保留該舊設定作參考，不會刪除已存在的 private package。若想看原始碼可隨時在開發機 main 分支工作。
