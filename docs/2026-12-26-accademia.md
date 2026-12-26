# 學院美術館代表性室內重建
- Via Ricasoli 58/60 地址及學院建築 OSM relation 1583912，入口 x254.5, z−772.8；原創外立面疊加與現有城市碰撞保持一致。
- [官方2024圖](https://www.galleriaaccademiafirenze.it/wp-content/uploads/2024/07/GAF_mappa_2024_EN.pdf) 與 [公開參觀圖示](https://www.galleriaaccademiafirenze.it/wp-content/uploads/2025/02/Galleria-Accademia-Fi-Social-History.pdf)：囚徒長廊、半圓後殿圓頂展廳及兩側翼。依 [公開學術研究](https://doi.org/10.3390/rs13071273) 的中心正方形 8.70m；長廊長41.5m為參考比例估計，不是全館測量。裝飾、展品放置皆近似、不使用實景建築照片貼皮。
- David 5.17m 真實公開掃描衍生模型獨立載入；CC BY-SA 4.0，授權見 public/models/florence-accademia-david-CREDITS.json。其餘六尊雕像是依官方尺寸/姿勢的原創概略造型，不是精確掃描。兩翼宗教畫為原創象徵性展示；未重建完整館藏或真實票務入口動線。
- scripts: tools/build_blender_accademia_interior.py, tools/build_blender_accademia_exterior.py；獨立 .blend、GLB、參考圖、manifest 位於 assets/blender 及 public/models。Meshopt 24-bit。
- 2026-12-26 實際 headless Chrome 測試：街面入口可走，Enter 進入與離開皆成功，82 mesh 含 David，繁中解說與小地圖顯示，無 console error。室內7段導航（spawn→6個故事→exit）逐段通行，北城藝文導覽4段戶外路由皆存在（26/21/33/22節點），經典6站不變。
- 實際遊戲截圖 assets/qa-accademia-exterior-game.png、qa-accademia-entrance-game.png、qa-accademia-corridor-game.png、qa-accademia-david-game.png、qa-accademia-david-close-game.png。美術預覽見 assets/blender/accademia-*-preview.png。
