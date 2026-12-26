> **Legacy / retired:** GitHub Actions now publishes to the generated **deploy** Git branch, not GHCR. Follow [DEPLOY-BRANCH.md](DEPLOY-BRANCH.md); no GHCR token is required. The old package may remain private and unused.

# GitHub Actions + GHCR：2GB VM 推薦部署方式

不需要在 VM 跑 npm、TypeScript 或 Docker source build。GitHub 的標準 Linux amd64 runner 會建置、對同一顆 image 進行健康與靜態檔案檢查，再推送至私有 GitHub Container Registry（GHCR）。VM 只負責 pull 並運行 Nginx。

## 1. 本機推送

在已設定 origin 的 Windows 專案目錄執行：

```powershell
cd C:\PunPun\history-walk
git status
git push origin main
```

GitHub repository 的 **Actions → Build and publish History Walk** 自動開始。成功後 repository 的 Packages 可看到 `ghcr.io/oxfoxlion/history-walk`，包含 `main` 和 `sha-<完整40字元 Git commit>` 兩個版本標籤。先等 Actions 顯示成功，不用自行上傳 personal access token 給 Actions：workflow 使用內建 GITHUB_TOKEN。

只有 main 分支且實際影響 build/test 的檔案變更時會自動執行；單純更改說明檔不消耗 runner。也可自行在 Actions 按 Run workflow、選 main 手動建置。舊 commit 的 rerun 不會替換當前 main；已存在 SHA tag 會保留（SHA tag 是版本慣例，registry digest 才是內容本身不可變的識別值）。

GHCR 首次發佈預設為 private；請確認 Package settings 的 visibility 保持 Private，不需改成公開。如果出現 publish permission denied，檢查 repo Actions 權限允許 workflow 使用 packages:write；若已有同名 package，於 Package settings → Manage Actions access 將 History-Walk repo 加入並允許 Write。不要提供私人 PAT 給 CI。

## 2. VM 第一次登入私有 GHCR

你的 VM 已用唯讀 deploy key clone 私有 Git repo；SSH deploy key 只能 Git pull，不能用來 GHCR docker login。請在 GitHub 自己的 Settings → Developer settings → Personal access tokens → Tokens (classic) 建立一個有期限的 **classic PAT**，只勾必要的 `read:packages`，且該帳號須有 private package 的 Read 權限。Token 不放進 Git、compose、.env 或聊天。

在 VM 的平常 Docker 執行帳號登入。以下用不顯示輸入的方式讀取 token：

```bash
read -rsp 'GHCR token: ' GHCR_PAT; echo
printf '%s' "$GHCR_PAT" | docker login ghcr.io -u oxfoxlion --password-stdin
unset GHCR_PAT
```

若你平常需要 sudo docker，login/pull/up 使用同一個 Docker 執行帳號（其 Docker credential 設定也不同）。不要將 token 明文寫進指令歷史或分享出去。若只是用 deploy key 而未登入 registry，private image 會出現 denied/unauthorized。Token 到期後需重新登入。必要時可從 GitHub 個人設定撤銷 token，並於 VM 執行 `docker logout ghcr.io`。

## 3. VM 發布或更新

進入已有的 History-Walk clone 資料夾，先等 Actions 正常成功，再執行：

```bash
git pull --ff-only
docker compose -f compose.ghcr.yaml pull
docker compose -f compose.ghcr.yaml up -d --no-build
docker compose -f compose.ghcr.yaml ps
curl -fsS http://127.0.0.1:8080/healthz
```

成功會回 `ok`。預設只在 VM 的 127.0.0.1:8080 監聽，直接讓你原有的主機 Nginx 反向代理到此 port；網站使用根路徑 `/`。相同 clone 內 service name 仍是 `history-walk`，若之前由 source compose 啟動，這組命令會以新的預編譯映像替換它，無需先停止或重建原始碼。不要用兩個不同專案目錄同時佔用同一個 port。

自訂 port（例如 8081）：

```bash
HISTORY_WALK_PORT=8081 docker compose -f compose.ghcr.yaml up -d --no-build
curl -fsS http://127.0.0.1:8081/healthz
```

長期使用非預設 port 或 tag 可自行放不含 token 的 .env，原始碼 compose 和 GHCR compose 不需要額外對外 port。

## 4. 回退到已發布的 SHA

先在 GitHub Packages 查看曾經成功的 `sha-<commit>` tag，換成其實際完整標籤：

```bash
export HISTORY_WALK_IMAGE_TAG=sha-替換為完整的40字元commit
docker compose -f compose.ghcr.yaml pull
docker compose -f compose.ghcr.yaml up -d --no-build
curl -fsS http://127.0.0.1:8080/healthz
```

回到當前 main 時，先 `unset HISTORY_WALK_IMAGE_TAG`（若 .env 也設定了 tag，移除該設定），再 pull/up。沒有自動刪除舊 SHA，以便 rollback；日後檢查 GitHub Actions/Packages 使用量和儲存配額，手動清理不再需要、且未部署的舊版本。私有 repository 的標準 runner 會使用帳戶可用的 Actions 配額；本 workflow 限 main、限定 build inputs、取消重疊 job、設15分鐘上限，不會自動連接或部署 VM。

原本 `docker compose up -d --build` 仍可以在記憶體充足的機器上進行手動 source build；小 VM 請優先採 pull-only。

官方文件：
- [GitHub Actions 發布 Docker image](https://docs.github.com/en/actions/tutorials/publish-packages/publish-docker-images)
- [GitHub Container Registry 與 classic PAT 權限](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry)
- [GitHub Packages 的 Actions 權限](https://docs.github.com/en/packages/managing-github-packages-using-github-actions-workflows/publishing-and-installing-a-package-with-github-actions)
