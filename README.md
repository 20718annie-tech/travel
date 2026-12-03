# 🏰 東京迪士尼樂園一日遊 3D 互動地圖 (RWD + PWA)

結合 **Three.js (r128)** 實體 3D 園區建築、動態日夜光影與星空煙火秀，以及 **Tone.js** 夢幻音樂盒音效引擎的沉浸式網頁應用。專案已全面優化 **RWD 響應式版面** 與 **PWA 離線安裝**，可直接部署至 **GitHub Pages**。

---

## ✨ 專案特色與優化項目

### 1. 3D 互動園區與效能優化
- **五大主題園區與中央地標**：
  - 🎪 **09:00 世界市集 & 東京迪士尼樂園大飯店**：維多利亞雙尖塔飯店、十字玻璃拱頂商店街、經典米奇迎賓花壇。
  - ⛰️ **11:30 西部樂園**：巨雷山赤紅砂岩礦車軌道、美國河畔「馬克吐溫號」三層蒸氣船。
  - 🎠 **14:30 夢幻樂園**：《美女與野獸》粉色城堡、小小世界粉彩鐘樓、上下起伏旋轉的飛天小飛象。
  - 🚀 **17:30 明日樂園**：太空山純白摺紙圓頂與霓虹光環、旋轉雷達與星際過山車。
  - 🎆 **20:00 灰姑娘城堡夜空**：日夜光影演進、夜間點燈、260 顆淡入星空粒子與城堡高空煙火秀。
- **動態園區交通與遊客互動**：單軌電車、蒸氣火車、花車遊行隊伍以及 5 位可點擊對話跳躍的 3D 遊客。
- **效能與記憶體優化**：
  - 煙火粒子共享 `SphereGeometry` 與色盤 `MeshBasicMaterial`，避免長時間播放造成 GPU 記憶體洩漏。
  - 預先配置日夜色彩 `THREE.Color` 實例，消除每幀垃圾回收壓力。
  - 依裝置寬度自動切換陰影貼圖解析度（行動裝置 `1024px` / 桌面 `2048px`）並限制 `devicePixelRatio <= 2`。
  - 使用 `Math.min(clock.getDelta(), 0.05)` 鎖定幀間最大時間步長，防止切換分頁後動畫跳幀。

### 2. RWD 響應式設計
- 支援 `100dvh` 動態視口高度與 `env(safe-area-inset-*)` 劉海屏／底部手勢條安全距離。
- **直屏 / 橫屏雙模式適配**：
  - 直向手機自動拉遠全景相機半徑，並在小螢幕自動調整資訊卡高度與收合操作。
  - 橫向手機短螢幕（`max-height: 520px`）啟用緊湊版 HUD，保留最大 3D 瀏覽空間。
- 全面鎖定 `overscroll-behavior: none` 與 `touch-action: none`，避免觸控旋轉時誤觸瀏覽器下拉重整。

### 3. PWA 漸進式網頁應用
- 完整 `manifest.json` 設定：支援 `standalone` 獨立視窗模式、App Shortcuts（直達「城堡煙火秀」與「園區全景視角」）、Android `maskable` 圖示與 iOS `apple-touch-icon`。
- 完整 `sw.js` Service Worker：
  - 使用相對路徑（`./`）相容 GitHub Pages 子路徑部署（`https://<username>.github.io/<repo>/`）。
  - 核心資源預快取與同源 `Stale-While-Revalidate` 策略，支援斷網離線瀏覽並自動偵測新版本更新提示。
- 內建網路狀態偵測（離線模式徽章）與 iOS Safari 加入主畫面提示。

---

## 📁 GitHub 專案目錄結構

```text
.
├── index.html                  # 首頁入口（RWD + PWA Meta 與 HUD 介面）
├── manifest.json               # PWA Web App Manifest 與快捷方式設定
├── sw.js                       # PWA Service Worker（離線快取與版本更新）
├── README.md                   # 專案說明與部署文件
├── .gitignore                  # Git 忽略清單
├── .nojekyll                   # 停用 GitHub Pages Jekyll 處理，確保靜態資源原樣發布
├── css/
│   └── styles.css              # 響應式樣式、玻璃擬態、安全區域與橫屏適配
├── js/
│   ├── data.js                 # 五大園區景點、NPC 對話、城堡塔樓與煙火色盤資料
│   ├── sound.js                # Tone.js 夢幻音樂盒與煙火音效引擎
│   └── app.js                  # Three.js 3D 場景建構、手勢控制與 PWA 管理
└── icons/
    ├── icon.svg                # 城堡向量圖示
    ├── icon-192.png            # PWA 192x192 圖示
    ├── icon-512.png            # PWA 512x512 圖示
    └── icon-maskable-512.png   # Android 自適應遮罩圖示
```

---

## 🎮 操作方式

| 平台 | 操作手勢 / 快捷鍵 | 功能說明 |
| :--- | :--- | :--- |
| **桌面滑鼠** | 左鍵拖曳 / 滾輪 / 點擊 | 旋轉視角 / 縮放遠近 / 點擊建築或遊客互動 |
| **手機觸控** | 單指拖曳 / 雙指捏合 / 點擊 | 旋轉視角 / 縮放遠近 / 點擊建築或遊客互動 |
| **鍵盤快捷鍵** | `Space` | 暫停 / 繼續自動導覽 |
| **鍵盤快捷鍵** | `1` ~ `5` | 快速切換五大主題園區 |
| **鍵盤快捷鍵** | `R` / `F` / `M` | 重設全景 / 施放雙重煙火 / 開關音樂盒音效 |

---

## 🚀 本地測試與部署到 GitHub Pages

> **注意**：PWA Service Worker 需要透過 `http://localhost` 或 `https://` 協定才能註冊生效，請勿僅以 `file://` 直接雙擊開啟測試 PWA。

### 1. 本地預覽（任選一種方式）

```bash
# 使用 VS Code Live Server 擴充套件開啟 index.html
# 或使用 Python 啟動靜態伺服器：
python -m http.server 8080

# 或使用 Node.js serve：
npx serve .
```

開啟瀏覽器訪問 `http://localhost:8080`，即可於開發者工具（DevTools → Application）確認 Manifest 與 Service Worker 正常運行。

### 2. 上傳 GitHub 與啟用 GitHub Pages

```bash
git init
git add .
git commit -m "feat: 初始化東京迪士尼 3D RWD/PWA 互動地圖"
git branch -M main
git remote add origin https://github.com/<你的帳號>/<你的儲存庫名稱>.git
git push -u origin main
```

1. 前往 GitHub 儲存庫頁面 → **Settings** → **Pages**。
2. 在 **Build and deployment** → **Source** 選擇 **Deploy from a branch**。
3. Branch 選擇 `main` 與 `/ (root)`，點擊 **Save**。
4. 等待數分鐘後，即可透過 `https://<你的帳號>.github.io/<你的儲存庫名稱>/` 瀏覽並安裝 PWA App！

---

## 🛠 技術棧

- [Three.js (r128)](https://threejs.org/) - WebGL 3D 場景、光影與粒子渲染
- [Tone.js (14.8.49)](https://tonejs.github.io/) - Web Audio 合成器與互動音效
- [Tailwind CSS](https://tailwindcss.com/) - 響應式介面工具類
- Web App Manifest & Service Worker API - PWA 離線快取與安裝能力
