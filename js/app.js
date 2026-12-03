/**
 * 東京迪士尼樂園一日遊 3D 互動地圖 - 主程式
 * 整合 Three.js 3D 場景優化、RWD 響應式視角與 PWA 安裝/更新管理
 */
(function () {
    "use strict";

    const {
        TOUR_STOPS,
        NPC_CONFIGS,
        CASTLE_TURRETS,
        TREE_POSITIONS,
        FIREWORK_PALETTE
    } = window.DisneyTourData;

    const SoundEngine = window.DisneySoundEngine;

    /* -------------------------------------------------------------------------- */
    /* 1. PWA Service Worker、離線狀態與安裝提示                                  */
    /* -------------------------------------------------------------------------- */
    function initPWA() {
        const btnInstallPwa = document.getElementById("btn-install-pwa");
        const offlineBadge = document.getElementById("offline-badge");
        const updateToast = document.getElementById("pwa-update-toast");
        const btnUpdatePwa = document.getElementById("btn-update-pwa");
        const iosHint = document.getElementById("ios-install-hint");

        // 偵測網路連線狀態
        function syncOnlineStatus() {
            if (!offlineBadge) return;
            offlineBadge.classList.toggle("hidden", navigator.onLine);
        }
        window.addEventListener("online", syncOnlineStatus);
        window.addEventListener("offline", syncOnlineStatus);
        syncOnlineStatus();

        // iOS Safari 提示（不支援 beforeinstallprompt）
        const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
        const isStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
        if (isIos && !isStandalone && iosHint) {
            iosHint.classList.remove("hidden");
        }

        // Chromium/Android/Desktop 安裝按鈕
        let deferredPrompt = null;
        window.addEventListener("beforeinstallprompt", (e) => {
            e.preventDefault();
            deferredPrompt = e;
            if (btnInstallPwa) {
                btnInstallPwa.classList.remove("hidden");
                btnInstallPwa.classList.add("flex");
            }
        });

        window.addEventListener("appinstalled", () => {
            deferredPrompt = null;
            if (btnInstallPwa) {
                btnInstallPwa.classList.add("hidden");
                btnInstallPwa.classList.remove("flex");
            }
        });

        if (btnInstallPwa) {
            btnInstallPwa.addEventListener("click", async () => {
                if (!deferredPrompt) return;
                deferredPrompt.prompt();
                const { outcome } = await deferredPrompt.userChoice;
                if (outcome === "accepted") {
                    btnInstallPwa.classList.add("hidden");
                    btnInstallPwa.classList.remove("flex");
                }
                deferredPrompt = null;
            });
        }

        // 註冊 Service Worker 並偵測新版本
        if ("serviceWorker" in navigator) {
            window.addEventListener("load", () => {
                navigator.serviceWorker.register("./sw.js")
                    .then((reg) => {
                        if (reg.waiting && updateToast) {
                            updateToast.classList.remove("hidden");
                        }
                        reg.addEventListener("updatefound", () => {
                            const newWorker = reg.installing;
                            if (!newWorker) return;
                            newWorker.addEventListener("statechange", () => {
                                if (newWorker.state === "installed" && navigator.serviceWorker.controller && updateToast) {
                                    updateToast.classList.remove("hidden");
                                }
                            });
                        });

                        if (btnUpdatePwa) {
                            btnUpdatePwa.addEventListener("click", () => {
                                if (reg.waiting) {
                                    reg.waiting.postMessage({ type: "SKIP_WAITING" });
                                }
                            });
                        }
                    })
                    .catch((err) => console.warn("PWA ServiceWorker 註冊略過:", err));

                let refreshing = false;
                navigator.serviceWorker.addEventListener("controllerchange", () => {
                    if (refreshing) return;
                    refreshing = true;
                    window.location.reload();
                });
            });
        }
    }

    /* -------------------------------------------------------------------------- */
    /* 2. RWD 響應式視角計算                                                      */
    /* -------------------------------------------------------------------------- */
    function getResponsivePanoramaView() {
        const isPortrait = window.innerHeight > window.innerWidth;
        const isShortLandscape = !isPortrait && window.innerHeight < 520;
        return {
            target: new THREE.Vector3(0, 0, 0),
            spherical: {
                radius: isPortrait ? 66 : (isShortLandscape ? 58 : 52),
                theta: 0.35,
                phi: 0.88
            }
        };
    }

    /* -------------------------------------------------------------------------- */
    /* 3. 主程式：3D 場景建構與互動控制                                           */
    /* -------------------------------------------------------------------------- */
    function initApp() {
        initPWA();

        if (typeof window.THREE === "undefined") {
            console.error("Three.js 尚未載入，請確認網路或離線快取狀態。");
            return;
        }

        const container = document.getElementById("canvas-wrapper");
        const soundEngine = new SoundEngine();

        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x7dd3fc);
        scene.fog = new THREE.FogExp2(0x7dd3fc, 0.0075);

        const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 320);

        const renderer = new THREE.WebGLRenderer({
            antialias: true,
            powerPreference: "high-performance"
        });
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.08;
        container.appendChild(renderer.domElement);

        const domElem = renderer.domElement;

        // WebGL Context Loss 防護
        domElem.addEventListener("webglcontextlost", (e) => {
            e.preventDefault();
        }, false);

        // 光源系統（依裝置尺寸調整陰影貼圖解析度以優化行動裝置效能）
        const isSmallScreen = window.innerWidth < 768;
        const shadowSize = isSmallScreen ? 1024 : 2048;

        const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
        scene.add(ambientLight);

        const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x166534, 0.45);
        scene.add(hemiLight);

        const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.3);
        sunLight.position.set(24, 38, 22);
        sunLight.castShadow = true;
        sunLight.shadow.mapSize.width = shadowSize;
        sunLight.shadow.mapSize.height = shadowSize;
        sunLight.shadow.camera.near = 5;
        sunLight.shadow.camera.far = 110;
        const d = 34;
        sunLight.shadow.camera.left = -d;
        sunLight.shadow.camera.right = d;
        sunLight.shadow.camera.top = d;
        sunLight.shadow.camera.bottom = -d;
        sunLight.shadow.bias = -0.0005;
        scene.add(sunLight);

        const castleSpotlight = new THREE.PointLight(0xc084fc, 0, 28);
        castleSpotlight.position.set(0, 8, 4);
        scene.add(castleSpotlight);

        // 夜間星空粒子
        const starCount = 260;
        const starPositions = new Float32Array(starCount * 3);
        for (let i = 0; i < starCount; i++) {
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.random() * (Math.PI * 0.42);
            const r = 95 + Math.random() * 25;
            starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
            starPositions[i * 3 + 1] = r * Math.cos(phi) + 8;
            starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
        }
        const starGeometry = new THREE.BufferGeometry();
        starGeometry.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
        const starMaterial = new THREE.PointsMaterial({
            color: 0xfef9c3,
            size: 0.75,
            transparent: true,
            opacity: 0,
            depthWrite: false
        });
        const starField = new THREE.Points(starGeometry, starMaterial);
        scene.add(starField);

        // 主世界群組與共享追蹤清單
        const worldGroup = new THREE.Group();
        scene.add(worldGroup);

        const interactiveObjects = [];
        const nightLights = [];
        const rotatingProps = [];

        function registerInteractive(mesh, type, data) {
            mesh.traverse((child) => {
                if (child.isMesh) {
                    child.userData = { type, data };
                    interactiveObjects.push(child);
                }
            });
        }

        // --- 基地與水道 ---
        const bayWater = new THREE.Mesh(
            new THREE.BoxGeometry(170, 2, 170),
            new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.22, metalness: 0.15 })
        );
        bayWater.position.y = -1.6;
        worldGroup.add(bayWater);

        const islandBase = new THREE.Mesh(
            new THREE.CylinderGeometry(28, 30, 1.8, 48),
            new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.82 })
        );
        islandBase.position.y = -0.9;
        islandBase.receiveShadow = true;
        worldGroup.add(islandBase);

        const moatRing = new THREE.Mesh(
            new THREE.RingGeometry(4.8, 6.8, 40),
            new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.25, side: THREE.DoubleSide })
        );
        moatRing.rotation.x = -Math.PI / 2;
        moatRing.position.set(0, 0.03, -1);
        worldGroup.add(moatRing);

        const plazaRing = new THREE.Mesh(
            new THREE.RingGeometry(6.8, 10.6, 48),
            new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.75, side: THREE.DoubleSide })
        );
        plazaRing.rotation.x = -Math.PI / 2;
        plazaRing.position.set(0, 0.04, -1);
        plazaRing.receiveShadow = true;
        worldGroup.add(plazaRing);

        // Partners 銅像廣場
        const partnersMonument = new THREE.Group();
        partnersMonument.position.set(0, 0, 5.2);
        const pedBase = new THREE.Mesh(
            new THREE.CylinderGeometry(0.95, 1.15, 0.45, 16),
            new THREE.MeshStandardMaterial({ color: 0xf8fafc })
        );
        pedBase.position.y = 0.22;
        const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x92400e, metalness: 0.75, roughness: 0.28 });
        const waltStatue = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.95, 10), bronzeMat);
        waltStatue.position.set(-0.2, 0.9, 0);
        const mickeyStatue = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.58, 10), bronzeMat);
        mickeyStatue.position.set(0.22, 0.72, 0);
        partnersMonument.add(pedBase, waltStatue, mickeyStatue);
        worldGroup.add(partnersMonument);

        const spokeMat = new THREE.MeshStandardMaterial({ color: 0xfda4af, roughness: 0.8 });
        [0, -1.25, -2.65, 1.35].forEach((ang) => {
            const path = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.06, 14), spokeMat);
            path.position.set(Math.sin(ang) * 12, 0.03, -1 + Math.cos(ang) * 12);
            path.rotation.y = ang;
            path.receiveShadow = true;
            worldGroup.add(path);
        });

        const americaRiver = new THREE.Mesh(
            new THREE.RingGeometry(3.8, 6.2, 32),
            new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.15, side: THREE.DoubleSide })
        );
        americaRiver.rotation.x = -Math.PI / 2;
        americaRiver.position.set(-14, 0.04, 2);
        worldGroup.add(americaRiver);

        const tomSawyerIsland = new THREE.Mesh(
            new THREE.CylinderGeometry(3.4, 3.8, 0.45, 18),
            new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.9 })
        );
        tomSawyerIsland.position.set(-14, 0.22, 2);
        worldGroup.add(tomSawyerIsland);

        // --- 核心地標：灰姑娘城堡 ---
        const castleGroup = new THREE.Group();
        castleGroup.position.set(0, 0, -1);

        const castleWallMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
        const castleStoneMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.65 });
        const castleBlueRoofMat = new THREE.MeshStandardMaterial({
            color: 0x1e40af,
            emissive: 0x3b82f6,
            emissiveIntensity: 0.25,
            roughness: 0.22,
            metalness: 0.2
        });
        const castleGoldMat = new THREE.MeshStandardMaterial({
            color: 0xfacc15,
            emissive: 0xf59e0b,
            emissiveIntensity: 0.45,
            metalness: 0.7,
            roughness: 0.18
        });
        const stainedGlassMat = new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            emissive: 0x60a5fa,
            emissiveIntensity: 0.6
        });
        nightLights.push(castleBlueRoofMat, castleGoldMat, stainedGlassMat);

        const castleBase = new THREE.Mesh(new THREE.BoxGeometry(6.4, 2.2, 5.6), castleStoneMat);
        castleBase.position.y = 1.1;
        castleBase.castShadow = true;
        castleBase.receiveShadow = true;
        castleGroup.add(castleBase);

        for (let bx = -2.8; bx <= 2.8; bx += 0.7) {
            const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.36), castleWallMat);
            merlon.position.set(bx, 2.35, 2.75);
            castleGroup.add(merlon);
        }

        const drawBridge = new THREE.Mesh(
            new THREE.BoxGeometry(2.0, 0.24, 3.6),
            new THREE.MeshStandardMaterial({ color: 0xe2e8f0 })
        );
        drawBridge.position.set(0, 0.2, 4.2);
        const castleDoor = new THREE.Mesh(
            new THREE.BoxGeometry(1.1, 1.4, 0.2),
            new THREE.MeshStandardMaterial({ color: 0x451a03 })
        );
        castleDoor.position.set(0, 0.85, 2.82);
        castleGroup.add(drawBridge, castleDoor);

        const midKeep = new THREE.Mesh(new THREE.BoxGeometry(4.0, 3.5, 3.8), castleWallMat);
        midKeep.position.y = 3.8;
        midKeep.castShadow = true;
        castleGroup.add(midKeep);

        const castleClock = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.18, 20), castleGoldMat);
        castleClock.rotation.x = Math.PI / 2;
        castleClock.position.set(0, 4.3, 1.95);
        castleGroup.add(castleClock);

        [-1.1, 1.1].forEach((wx) => {
            const gothicWin = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.5, 0.15), stainedGlassMat);
            gothicWin.position.set(wx, 3.7, 1.92);
            castleGroup.add(gothicWin);
        });

        const mainSpireTower = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.15, 4.8, 16), castleWallMat);
        mainSpireTower.position.y = 7.6;
        mainSpireTower.castShadow = true;
        const mainGoldRing = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.1, 8, 20), castleGoldMat);
        mainGoldRing.rotation.x = Math.PI / 2;
        mainGoldRing.position.y = 9.9;
        const mainSpireRoof = new THREE.Mesh(new THREE.ConeGeometry(1.1, 3.5, 16), castleBlueRoofMat);
        mainSpireRoof.position.y = 11.6;
        const mainTip = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 10), castleGoldMat);
        mainTip.position.y = 13.45;
        castleGroup.add(mainSpireTower, mainGoldRing, mainSpireRoof, mainTip);

        CASTLE_TURRETS.forEach((tc) => {
            const tBody = new THREE.Mesh(new THREE.CylinderGeometry(tc.r * 0.85, tc.r, tc.h, 14), castleWallMat);
            tBody.position.set(tc.x, tc.h / 2 + 1.2, tc.z);
            tBody.castShadow = true;
            const tGold = new THREE.Mesh(new THREE.TorusGeometry(tc.r * 0.9, 0.06, 6, 16), castleGoldMat);
            tGold.rotation.x = Math.PI / 2;
            tGold.position.set(tc.x, tc.h + 1.2, tc.z);
            const tRoof = new THREE.Mesh(new THREE.ConeGeometry(tc.r * 1.18, 2.0, 14), castleBlueRoofMat);
            tRoof.position.set(tc.x, tc.h + 2.2, tc.z);
            const tTip = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), castleGoldMat);
            tTip.position.set(tc.x, tc.h + 3.25, tc.z);
            castleGroup.add(tBody, tGold, tRoof, tTip);
        });

        worldGroup.add(castleGroup);
        registerInteractive(castleGroup, "landmark", TOUR_STOPS[4]);

        // --- 園區 1：世界市集 & 東京迪士尼樂園大飯店 ---
        const bazaarGroup = new THREE.Group();
        bazaarGroup.position.set(0, 0, 14);

        const shopColors = [0xfda4af, 0xfde68a, 0xbae6fd];
        const shopMaterials = shopColors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55 }));
        const gableMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc });

        [-2.5, 2.5].forEach((sx, sideIdx) => {
            for (let b = 0; b < 3; b++) {
                const bz = -2.2 + b * 2.2;
                const shop = new THREE.Mesh(
                    new THREE.BoxGeometry(1.9, 2.4, 2.0),
                    shopMaterials[(sideIdx + b) % 3]
                );
                shop.position.set(sx, 1.2, bz);
                shop.castShadow = true;
                bazaarGroup.add(shop);

                const gable = new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.8, 4), gableMat);
                gable.rotation.y = Math.PI / 4;
                gable.position.set(sx, 2.8, bz);
                bazaarGroup.add(gable);

                const winGlow = new THREE.Mesh(
                    new THREE.BoxGeometry(1.96, 0.8, 1.45),
                    new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.45 })
                );
                nightLights.push(winGlow.material);
                winGlow.position.set(sx, 0.78, bz);
                bazaarGroup.add(winGlow);
            }
        });

        const glassMat = new THREE.MeshStandardMaterial({
            color: 0xe0f2fe,
            transparent: true,
            opacity: 0.58,
            roughness: 0.1
        });
        const glassCanopyMain = new THREE.Mesh(
            new THREE.CylinderGeometry(1.75, 1.75, 6.8, 16, 1, false, 0, Math.PI),
            glassMat
        );
        glassCanopyMain.rotation.z = Math.PI / 2;
        glassCanopyMain.rotation.y = Math.PI / 2;
        glassCanopyMain.position.set(0, 2.45, 0);

        const glassCanopyCross = new THREE.Mesh(
            new THREE.CylinderGeometry(1.45, 1.45, 6.6, 16, 1, false, 0, Math.PI),
            glassMat
        );
        glassCanopyCross.rotation.z = Math.PI / 2;
        glassCanopyCross.position.set(0, 2.45, 0);
        bazaarGroup.add(glassCanopyMain, glassCanopyCross);

        const ribMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
        for (let ribZ = -3.0; ribZ <= 3.0; ribZ += 1.5) {
            const archRib = new THREE.Mesh(new THREE.TorusGeometry(1.77, 0.05, 6, 16, Math.PI), ribMat);
            archRib.position.set(0, 2.45, ribZ);
            bazaarGroup.add(archRib);
        }

        const flowerBed = new THREE.Group();
        flowerBed.position.set(0, 0.18, 5.2);
        const faceDisc = new THREE.Mesh(
            new THREE.CylinderGeometry(1.4, 1.55, 0.35, 20),
            new THREE.MeshStandardMaterial({ color: 0xf43f5e })
        );
        const earMatFlower = new THREE.MeshStandardMaterial({ color: 0xfacc15 });
        const earL = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.9, 0.35, 16), earMatFlower);
        earL.position.set(-1.25, 0, -1.2);
        const earR = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.9, 0.35, 16), earMatFlower);
        earR.position.set(1.25, 0, -1.2);
        const mickeyNose = new THREE.Mesh(
            new THREE.SphereGeometry(0.24, 10, 10),
            new THREE.MeshStandardMaterial({ color: 0x1e293b })
        );
        mickeyNose.position.set(0, 0.25, 0.2);
        flowerBed.add(faceDisc, earL, earR, mickeyNose);
        bazaarGroup.add(flowerBed);

        const tdHotel = new THREE.Group();
        tdHotel.position.set(0, 0, 9.5);
        const hotelWall = new THREE.Mesh(
            new THREE.BoxGeometry(8.5, 3.4, 2.4),
            new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.5 })
        );
        hotelWall.position.y = 1.7;
        hotelWall.castShadow = true;
        tdHotel.add(hotelWall);

        [-3.4, 3.4].forEach((hx) => {
            const hTower = new THREE.Mesh(
                new THREE.BoxGeometry(1.6, 4.6, 2.6),
                new THREE.MeshStandardMaterial({ color: 0xfde68a })
            );
            hTower.position.set(hx, 2.3, 0);
            const hRoof = new THREE.Mesh(
                new THREE.ConeGeometry(1.35, 2.2, 4),
                new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.35 })
            );
            hRoof.rotation.y = Math.PI / 4;
            hRoof.position.set(hx, 5.7, 0);
            tdHotel.add(hTower, hRoof);
        });
        bazaarGroup.add(tdHotel);

        worldGroup.add(bazaarGroup);
        registerInteractive(bazaarGroup, "landmark", TOUR_STOPS[0]);

        // --- 園區 2：西部樂園 ---
        const westernGroup = new THREE.Group();
        westernGroup.position.set(-14, 0, 2);

        const redRockMat = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.88, flatShading: true });
        const strataRockMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.9, flatShading: true });
        [
            { x: -2.2, z: -3.8, r: 3.4, h: 7.2, mat: redRockMat },
            { x: -4.4, z: -2.0, r: 2.6, h: 5.4, mat: strataRockMat },
            { x: -0.3, z: -4.8, r: 2.5, h: 5.0, mat: redRockMat },
            { x: -2.5, z: -1.8, r: 2.2, h: 3.8, mat: strataRockMat }
        ].forEach((rp) => {
            const peak = new THREE.Mesh(new THREE.ConeGeometry(rp.r, rp.h, 7), rp.mat);
            peak.position.set(rp.x, rp.h / 2, rp.z);
            peak.castShadow = true;
            westernGroup.add(peak);
        });

        const mineTrack = new THREE.Mesh(
            new THREE.TorusGeometry(3.2, 0.14, 6, 28),
            new THREE.MeshStandardMaterial({ color: 0x78350f })
        );
        mineTrack.rotation.x = Math.PI / 2 - 0.25;
        mineTrack.position.set(-2.2, 2.4, -3.4);
        westernGroup.add(mineTrack);

        const mineCart = new THREE.Mesh(
            new THREE.BoxGeometry(0.45, 0.3, 0.8),
            new THREE.MeshStandardMaterial({ color: 0xfacc15 })
        );
        westernGroup.add(mineCart);

        const riverboat = new THREE.Group();
        const hull = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.65, 3.8), new THREE.MeshStandardMaterial({ color: 0xffffff }));
        hull.position.y = 0.32;
        const deck2 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.55, 3.1), new THREE.MeshStandardMaterial({ color: 0xfef3c7 }));
        deck2.position.y = 0.9;
        const deck3 = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.45, 2.2), new THREE.MeshStandardMaterial({ color: 0xffffff }));
        deck3.position.y = 1.4;
        const stackMat = new THREE.MeshStandardMaterial({ color: 0x1e293b });
        [-0.28, 0.28].forEach((sx) => {
            const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.15, 8), stackMat);
            stack.position.set(sx, 1.95, 0.5);
            riverboat.add(stack);
        });
        const paddleWheel = new THREE.Mesh(
            new THREE.CylinderGeometry(0.48, 0.48, 1.3, 12),
            new THREE.MeshStandardMaterial({ color: 0xe11d48 })
        );
        paddleWheel.rotation.z = Math.PI / 2;
        paddleWheel.position.set(0, 0.48, -1.95);
        riverboat.add(hull, deck2, deck3, paddleWheel);
        westernGroup.add(riverboat);

        worldGroup.add(westernGroup);
        registerInteractive(westernGroup, "landmark", TOUR_STOPS[1]);

        // --- 園區 3：夢幻樂園 ---
        const fantasyGroup = new THREE.Group();
        fantasyGroup.position.set(-5, 0, -13);

        const pinkCastleMat = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.42 });
        const purpleRoofMat = new THREE.MeshStandardMaterial({ color: 0x6b21a8, roughness: 0.32 });
        const beastHill = new THREE.Mesh(
            new THREE.ConeGeometry(3.6, 1.6, 9),
            new THREE.MeshStandardMaterial({ color: 0x4d7c0f, flatShading: true })
        );
        beastHill.position.set(-2.8, 0.8, -1.8);
        const beastBody = new THREE.Mesh(new THREE.BoxGeometry(3.8, 3.0, 3.0), pinkCastleMat);
        beastBody.position.set(-2.8, 2.2, -1.8);
        beastBody.castShadow = true;
        const beastBridge = new THREE.Mesh(
            new THREE.BoxGeometry(1.1, 0.25, 2.6),
            new THREE.MeshStandardMaterial({ color: 0xd6d3d1 })
        );
        beastBridge.position.set(-2.8, 0.4, 0.5);
        beastBridge.rotation.x = -0.22;
        fantasyGroup.add(beastHill, beastBody, beastBridge);

        [[-4.1, -2.6, 4.5], [-1.5, -2.6, 4.3], [-2.8, -0.7, 5.6], [-2.8, -2.8, 6.2]].forEach(([bx, bz, bh]) => {
            const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.68, bh, 14), pinkCastleMat);
            tower.position.set(bx, bh / 2 + 0.7, bz);
            const roof = new THREE.Mesh(new THREE.ConeGeometry(0.78, 1.8, 14), purpleRoofMat);
            roof.position.set(bx, bh + 1.6, bz);
            fantasyGroup.add(tower, roof);
        });

        const smallWorldFacade = new THREE.Group();
        smallWorldFacade.position.set(2.4, 0, -3.6);
        const swColors = [0xfde047, 0xfda4af, 0x93c5fd, 0xa7f3d0, 0xe9d5ff];
        for (let s = 0; s < 5; s++) {
            const panel = new THREE.Mesh(
                new THREE.BoxGeometry(0.95, 2.4 + (s % 2) * 0.5, 0.6),
                new THREE.MeshStandardMaterial({ color: swColors[s] })
            );
            panel.position.set(-1.9 + s * 0.95, 1.2, 0);
            smallWorldFacade.add(panel);
        }
        const swClockTower = new THREE.Mesh(
            new THREE.CylinderGeometry(0.65, 0.65, 3.8, 16),
            new THREE.MeshStandardMaterial({ color: 0xffffff })
        );
        swClockTower.position.set(0, 1.9, 0.25);
        const swGoldFace = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.12, 16), castleGoldMat);
        swGoldFace.rotation.x = Math.PI / 2;
        swGoldFace.position.set(0, 2.7, 0.88);
        smallWorldFacade.add(swClockTower, swGoldFace);
        fantasyGroup.add(smallWorldFacade);

        const dumboRide = new THREE.Group();
        dumboRide.position.set(2.8, 0, 1.2);
        const dumboBase = new THREE.Mesh(
            new THREE.CylinderGeometry(2.4, 2.6, 0.3, 20),
            new THREE.MeshStandardMaterial({ color: 0x38bdf8 })
        );
        dumboBase.position.y = 0.15;
        const dumboCenterPillar = new THREE.Mesh(
            new THREE.CylinderGeometry(0.45, 0.6, 2.4, 14),
            new THREE.MeshStandardMaterial({ color: 0xfacc15 })
        );
        dumboCenterPillar.position.y = 1.35;
        dumboRide.add(dumboBase, dumboCenterPillar);

        const dumboSpinner = new THREE.Group();
        dumboSpinner.position.y = 1.8;
        const dumboElephants = [];
        const armMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e });
        const eleMatEven = new THREE.MeshStandardMaterial({ color: 0x93c5fd });
        const eleMatOdd = new THREE.MeshStandardMaterial({ color: 0xfda4af });

        for (let dIdx = 0; dIdx < 6; dIdx++) {
            const ang = (dIdx * Math.PI * 2) / 6;
            const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1.9), armMat);
            arm.position.set(Math.sin(ang) * 0.95, 0, Math.cos(ang) * 0.95);
            arm.rotation.y = ang;
            const elephant = new THREE.Mesh(
                new THREE.SphereGeometry(0.36, 10, 10),
                dIdx % 2 === 0 ? eleMatEven : eleMatOdd
            );
            elephant.position.set(Math.sin(ang) * 1.9, 0, Math.cos(ang) * 1.9);
            dumboSpinner.add(arm, elephant);
            dumboElephants.push({ mesh: elephant, offset: dIdx * 1.1 });
        }
        dumboRide.add(dumboSpinner);
        fantasyGroup.add(dumboRide);

        worldGroup.add(fantasyGroup);
        registerInteractive(fantasyGroup, "landmark", TOUR_STOPS[2]);

        // --- 園區 4：明日樂園 ---
        const tomorrowGroup = new THREE.Group();
        tomorrowGroup.position.set(14, 0, -3);

        const spaceDomeMat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            roughness: 0.25,
            metalness: 0.15,
            flatShading: true
        });
        const spaceMountain = new THREE.Mesh(new THREE.ConeGeometry(4.8, 5.6, 28), spaceDomeMat);
        spaceMountain.position.set(0, 2.8, -1.5);
        spaceMountain.castShadow = true;
        tomorrowGroup.add(spaceMountain);

        for (let r = 0; r < 12; r++) {
            const rAng = (r * Math.PI * 2) / 12;
            const rib = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.4, 0.55), spaceDomeMat);
            rib.position.set(Math.cos(rAng) * 3.8, 2.0, -1.5 + Math.sin(rAng) * 3.8);
            rib.rotation.y = -rAng;
            rib.rotation.z = 0.45;
            tomorrowGroup.add(rib);
        }

        const starToursHall = new THREE.Mesh(
            new THREE.BoxGeometry(3.2, 2.1, 2.8),
            new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3 })
        );
        starToursHall.position.set(3.4, 1.05, 3.2);
        const radarDish = new THREE.Mesh(
            new THREE.CylinderGeometry(0.7, 0.15, 0.45, 14),
            new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.5 })
        );
        radarDish.position.set(3.4, 2.45, 3.2);
        radarDish.rotation.z = 0.35;
        tomorrowGroup.add(starToursHall, radarDish);
        rotatingProps.push(radarDish);

        const neonRing = new THREE.Mesh(
            new THREE.TorusGeometry(3.5, 0.15, 8, 32),
            new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.65 })
        );
        nightLights.push(neonRing.material);
        neonRing.rotation.x = Math.PI / 2;
        neonRing.position.set(0, 1.8, -1.5);
        tomorrowGroup.add(neonRing);

        const sciFiTrack = new THREE.Mesh(
            new THREE.TorusGeometry(3.4, 0.12, 8, 32),
            new THREE.MeshStandardMaterial({ color: 0x6366f1, emissive: 0x818cf8, emissiveIntensity: 0.45 })
        );
        nightLights.push(sciFiTrack.material);
        sciFiTrack.rotation.x = Math.PI / 2;
        sciFiTrack.position.set(-1.5, 2.4, 3.6);
        tomorrowGroup.add(sciFiTrack);

        const spaceCoaster = new THREE.Mesh(
            new THREE.BoxGeometry(0.55, 0.35, 1.3),
            new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xfb7185, emissiveIntensity: 0.7 })
        );
        tomorrowGroup.add(spaceCoaster);

        worldGroup.add(tomorrowGroup);
        registerInteractive(tomorrowGroup, "landmark", TOUR_STOPS[3]);

        // --- 綠樹與街燈（共享幾何與材質降低 Draw Call / 記憶體） ---
        const trunkGeo = new THREE.CylinderGeometry(0.14, 0.22, 0.85, 6);
        const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f });
        const crownGeo = new THREE.DodecahedronGeometry(0.75, 0);
        const crownMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, flatShading: true });

        TREE_POSITIONS.forEach(([tx, tz]) => {
            const tree = new THREE.Group();
            const trunk = new THREE.Mesh(trunkGeo, trunkMat);
            trunk.position.y = 0.42;
            const crown = new THREE.Mesh(crownGeo, crownMat);
            crown.position.y = 1.25;
            crown.castShadow = true;
            tree.add(trunk, crown);
            tree.position.set(tx, 0, tz);
            worldGroup.add(tree);
        });

        const lampPostGeo = new THREE.CylinderGeometry(0.05, 0.08, 1.6, 6);
        const lampPostMat = new THREE.MeshStandardMaterial({ color: 0x1e293b });
        const lampBulbGeo = new THREE.SphereGeometry(0.16, 8, 8);
        const lampBulbMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.4 });
        nightLights.push(lampBulbMat);

        for (let l = 0; l < 8; l++) {
            const lAng = (l * Math.PI * 2) / 8 + 0.2;
            const lx = Math.cos(lAng) * 9.6;
            const lz = -1 + Math.sin(lAng) * 9.6;
            const lampPost = new THREE.Mesh(lampPostGeo, lampPostMat);
            lampPost.position.set(lx, 0.8, lz);
            const lampBulb = new THREE.Mesh(lampBulbGeo, lampBulbMat);
            lampBulb.position.set(lx, 1.68, lz);
            worldGroup.add(lampPost, lampBulb);
        }

        // --- 單軌電車、蒸氣火車與花車 ---
        const monorailTrack = new THREE.Mesh(
            new THREE.TorusGeometry(25.2, 0.16, 8, 64),
            new THREE.MeshStandardMaterial({ color: 0xe2e8f0 })
        );
        monorailTrack.rotation.x = Math.PI / 2;
        monorailTrack.position.y = 2.6;
        worldGroup.add(monorailTrack);

        const monorailTrain = new THREE.Group();
        const monoBody = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.75, 4.4), new THREE.MeshStandardMaterial({ color: 0xffffff }));
        const monoStripe = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.2, 4.42), new THREE.MeshStandardMaterial({ color: 0x38bdf8 }));
        monorailTrain.add(monoBody, monoStripe);
        worldGroup.add(monorailTrain);

        const railTrack = new THREE.Mesh(
            new THREE.TorusGeometry(22.5, 0.14, 6, 64),
            new THREE.MeshStandardMaterial({ color: 0x78350f })
        );
        railTrack.rotation.x = Math.PI / 2;
        railTrack.position.y = 0.08;
        worldGroup.add(railTrack);

        const disneyTrain = new THREE.Group();
        const loco = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 1.8), new THREE.MeshStandardMaterial({ color: 0xe11d48 }));
        loco.position.y = 0.5;
        const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.12, 0.55, 8), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
        chimney.position.set(0, 1.1, 0.55);
        const coach = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.75, 1.6), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
        coach.position.set(0, 0.45, -2.0);
        disneyTrain.add(loco, chimney, coach);
        worldGroup.add(disneyTrain);

        const paradeFloats = [];
        [0xf472b6, 0x38bdf8, 0xfacc15].forEach((fc, idx) => {
            const fl = new THREE.Group();
            const base = new THREE.Mesh(
                new THREE.BoxGeometry(1.1, 0.55, 1.8),
                new THREE.MeshStandardMaterial({ color: fc, emissive: fc, emissiveIntensity: 0.3 })
            );
            nightLights.push(base.material);
            base.position.y = 0.35;
            const crown = new THREE.Mesh(
                new THREE.OctahedronGeometry(0.55, 0),
                new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfef08a, emissiveIntensity: 0.45 })
            );
            nightLights.push(crown.material);
            crown.position.y = 1.05;
            fl.add(base, crown);
            worldGroup.add(fl);
            paradeFloats.push({ group: fl, offset: idx * 0.36 });
        });

        // --- 可互動 3D 遊客人物群 ---
        const npcCharacters = [];
        const earMat = new THREE.MeshStandardMaterial({ color: 0x1e293b });
        const headMat = new THREE.MeshStandardMaterial({ color: 0xfed7aa });

        NPC_CONFIGS.forEach((cfg, idx) => {
            const guest = new THREE.Group();
            guest.position.set(cfg.home.x, cfg.home.y, cfg.home.z);

            const bodyMat = new THREE.MeshStandardMaterial({ color: cfg.color });
            const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.65, 10), bodyMat);
            body.position.y = 0.62;
            body.castShadow = true;

            const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), headMat);
            head.position.y = 1.15;

            const mEarL = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 12), earMat);
            mEarL.rotation.x = Math.PI / 2;
            mEarL.position.set(-0.2, 1.42, 0);
            const mEarR = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 12), earMat);
            mEarR.rotation.x = Math.PI / 2;
            mEarR.position.set(0.2, 1.42, 0);

            const balloon = new THREE.Mesh(
                new THREE.SphereGeometry(0.26, 10, 10),
                new THREE.MeshStandardMaterial({ color: idx % 2 === 0 ? 0xfacc15 : 0x38bdf8, roughness: 0.2 })
            );
            balloon.position.set(0.38, 1.85, 0);

            const armR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.45, 0.12), bodyMat);
            armR.position.set(0.3, 0.72, 0);

            guest.add(body, head, mEarL, mEarR, balloon, armR);
            worldGroup.add(guest);

            const npcObj = { group: guest, armR, config: cfg, phase: idx * 1.4, jumpTimer: 0 };
            npcCharacters.push(npcObj);
            registerInteractive(guest, "npc", npcObj);
        });

        // --- 夜間城堡煙火秀粒子系統（共享幾何與材質，避免 GPU 記憶體洩漏） ---
        const fireworkParticles = [];
        const fireworkGeo = new THREE.SphereGeometry(0.18, 6, 6);
        const fireworkMats = FIREWORK_PALETTE.map((color) => new THREE.MeshBasicMaterial({ color }));

        function spawnFireworkBurst(x = 0, y = 16, z = -2) {
            const mat = fireworkMats[Math.floor(Math.random() * fireworkMats.length)];
            for (let i = 0; i < 28; i++) {
                const pMesh = new THREE.Mesh(fireworkGeo, mat);
                pMesh.position.set(x, y, z);
                const theta = Math.random() * Math.PI * 2;
                const phi = Math.acos(2 * Math.random() - 1);
                const speed = 3.5 + Math.random() * 4.5;
                const vel = new THREE.Vector3(
                    Math.sin(phi) * Math.cos(theta) * speed,
                    Math.cos(phi) * speed,
                    Math.sin(phi) * Math.sin(theta) * speed
                );
                worldGroup.add(pMesh);
                fireworkParticles.push({ mesh: pMesh, vel, life: 1.4 });
            }
            soundEngine.playFireworkBoom();
        }

        // --- 鏡頭控制與 RWD 響應式視角調整 ---
        const initialView = getResponsivePanoramaView();
        let currentTarget = initialView.target.clone();
        let desiredTarget = initialView.target.clone();
        let spherical = { ...initialView.spherical };
        let desiredSpherical = { ...initialView.spherical };

        let isAutoTour = true;
        let isPanoramaMode = true;
        let currentHour = 9.0;
        let activeZoneIndex = 0;

        function updateCameraTransform() {
            spherical.phi = Math.max(0.28, Math.min(Math.PI / 2 - 0.08, spherical.phi));
            spherical.radius = Math.max(12, Math.min(86, spherical.radius));

            const sinPhiRadius = spherical.radius * Math.sin(spherical.phi);
            camera.position.x = currentTarget.x + sinPhiRadius * Math.sin(spherical.theta);
            camera.position.y = currentTarget.y + spherical.radius * Math.cos(spherical.phi);
            camera.position.z = currentTarget.z + sinPhiRadius * Math.cos(spherical.theta);
            camera.lookAt(currentTarget);
        }

        const infoCard = document.getElementById("info-card");
        let isCardVisible = true;

        function showInfoCard() {
            isCardVisible = true;
            infoCard.style.opacity = "1";
            infoCard.style.transform = "translateY(0)";
            infoCard.style.pointerEvents = "auto";
        }

        function hideInfoCard() {
            isCardVisible = false;
            infoCard.style.opacity = "0";
            infoCard.style.transform = "translateY(-8px)";
            infoCard.style.pointerEvents = "none";
        }

        // 小螢幕直向裝置預設將資訊卡先收合，確保 3D 視野不被遮擋（可隨時點「簡介」展開）
        if (window.innerWidth < 640 && window.innerHeight < 700) {
            hideInfoCard();
        }

        function focusOnZone(idx, pauseAuto = false) {
            const stop = TOUR_STOPS[idx];
            if (!stop) return;
            activeZoneIndex = idx;
            isPanoramaMode = false;
            if (pauseAuto) setAutoTour(false);

            const portraitZoomAdjust = window.innerHeight > window.innerWidth ? 5 : 0;
            desiredTarget.set(stop.pos.x, stop.pos.y, stop.pos.z);
            desiredSpherical = {
                radius: stop.radius + portraitZoomAdjust,
                theta: stop.theta,
                phi: stop.phi
            };

            document.getElementById("card-tag").textContent = stop.tag;
            document.getElementById("card-title").textContent = stop.title;
            document.getElementById("card-desc").textContent = stop.desc;
            if (window.innerWidth >= 640 || pauseAuto) {
                showInfoCard();
            }

            document.querySelectorAll(".zone-btn").forEach((btn, i) => {
                btn.classList.toggle("active-zone", i === idx);
            });

            soundEngine.playSparkle(stop.note);
        }

        function resetToPanorama() {
            setAutoTour(false);
            isPanoramaMode = true;
            const pano = getResponsivePanoramaView();
            desiredTarget.copy(pano.target);
            desiredSpherical = { ...pano.spherical };
            soundEngine.playSparkle("G5");
        }

        // --- 桌面滑鼠與手機觸控手勢 ---
        let isDragging = false;
        let prevPointer = { x: 0, y: 0 };
        let pointerDownPos = { x: 0, y: 0 };
        let initialPinchDist = null;
        let initialPinchRadius = null;

        const raycaster = new THREE.Raycaster();
        const mouseNDC = new THREE.Vector2();
        let lastHoverCheck = 0;

        domElem.addEventListener("mousedown", (e) => {
            isDragging = true;
            prevPointer = { x: e.clientX, y: e.clientY };
            pointerDownPos = { x: e.clientX, y: e.clientY };
        });

        window.addEventListener("mousemove", (e) => {
            if (isDragging) {
                isPanoramaMode = false;
                setAutoTour(false);
                const dx = e.clientX - prevPointer.x;
                const dy = e.clientY - prevPointer.y;
                desiredSpherical.theta -= dx * 0.0065;
                desiredSpherical.phi -= dy * 0.0065;
                prevPointer = { x: e.clientX, y: e.clientY };
                domElem.style.cursor = "grabbing";
                return;
            }

            // 節流更新桌面游標懸停提示
            const now = performance.now();
            if (e.target === domElem && now - lastHoverCheck > 80) {
                lastHoverCheck = now;
                const rect = domElem.getBoundingClientRect();
                mouseNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
                mouseNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
                raycaster.setFromCamera(mouseNDC, camera);
                const hits = raycaster.intersectObjects(interactiveObjects, false);
                domElem.style.cursor = hits.length > 0 ? "pointer" : "grab";
            }
        });

        window.addEventListener("mouseup", (e) => {
            if (isDragging) {
                const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
                if (dist < 6) handleCanvasTap(e.clientX, e.clientY);
            }
            isDragging = false;
            domElem.style.cursor = "grab";
        });

        domElem.addEventListener("wheel", (e) => {
            e.preventDefault();
            isPanoramaMode = false;
            setAutoTour(false);
            desiredSpherical.radius += e.deltaY * 0.025;
            desiredSpherical.radius = Math.max(12, Math.min(86, desiredSpherical.radius));
        }, { passive: false });

        domElem.addEventListener("touchstart", (e) => {
            if (e.touches.length === 1) {
                isDragging = true;
                prevPointer = { x: e.touches[0].clientX, y: e.touches[0].clientY };
                pointerDownPos = { x: e.touches[0].clientX, y: e.touches[0].clientY };
                initialPinchDist = null;
            } else if (e.touches.length === 2) {
                isDragging = false;
                isPanoramaMode = false;
                setAutoTour(false);
                initialPinchDist = Math.hypot(
                    e.touches[0].clientX - e.touches[1].clientX,
                    e.touches[0].clientY - e.touches[1].clientY
                );
                initialPinchRadius = desiredSpherical.radius;
            }
        }, { passive: false });

        domElem.addEventListener("touchmove", (e) => {
            e.preventDefault();
            if (e.touches.length === 1 && isDragging) {
                isPanoramaMode = false;
                setAutoTour(false);
                const dx = e.touches[0].clientX - prevPointer.x;
                const dy = e.touches[0].clientY - prevPointer.y;
                desiredSpherical.theta -= dx * 0.008;
                desiredSpherical.phi -= dy * 0.008;
                prevPointer = { x: e.touches[0].clientX, y: e.touches[0].clientY };
            } else if (e.touches.length === 2 && initialPinchDist) {
                const currentDist = Math.hypot(
                    e.touches[0].clientX - e.touches[1].clientX,
                    e.touches[0].clientY - e.touches[1].clientY
                );
                const scale = initialPinchDist / Math.max(10, currentDist);
                desiredSpherical.radius = Math.max(12, Math.min(86, initialPinchRadius * scale));
            }
        }, { passive: false });

        domElem.addEventListener("touchend", (e) => {
            if (isDragging && e.changedTouches.length === 1) {
                const t = e.changedTouches[0];
                const dist = Math.hypot(t.clientX - pointerDownPos.x, t.clientY - pointerDownPos.y);
                if (dist < 10) handleCanvasTap(t.clientX, t.clientY);
            }
            if (e.touches.length === 0) {
                isDragging = false;
                initialPinchDist = null;
            }
        });

        function triggerNpcInteraction(npcObj) {
            npcObj.jumpTimer = 1.4;
            soundEngine.playSparkle("A5");
            document.getElementById("card-tag").textContent = "🎈 樂園遊客互動";
            document.getElementById("card-title").textContent = npcObj.config.name;
            document.getElementById("card-desc").textContent = npcObj.config.quote;
            showInfoCard();
        }

        function handleCanvasTap(clientX, clientY) {
            const rect = domElem.getBoundingClientRect();
            mouseNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
            mouseNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
            raycaster.setFromCamera(mouseNDC, camera);
            const hits = raycaster.intersectObjects(interactiveObjects, false);
            if (hits.length > 0) {
                const { type, data } = hits[0].object.userData;
                if (type === "landmark") {
                    currentHour = data.time;
                    timeSlider.value = currentHour;
                    focusOnZone(data.id, true);
                } else if (type === "npc") {
                    isPanoramaMode = false;
                    setAutoTour(false);
                    desiredTarget.copy(data.group.position);
                    desiredSpherical.radius = 16;
                    triggerNpcInteraction(data);
                }
            }
        }

        // --- 日夜光影與時間軸（預配置 Color 物件，避免每幀 GC） ---
        const timeDisplay = document.getElementById("time-display");
        const phaseDisplay = document.getElementById("phase-display");
        const parkStatusBadge = document.getElementById("park-status-badge");
        const timeSlider = document.getElementById("time-slider");

        const _skyColor = new THREE.Color();
        const _sunColor = new THREE.Color();

        function updateDayNightCycle(hour) {
            const h = Math.floor(hour);
            const m = Math.floor((hour - h) * 60);
            const ampm = h >= 12 ? "PM" : "AM";
            const h12 = h > 12 ? h - 12 : h;
            timeDisplay.textContent = `${String(h12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${ampm}`;

            const dayProgress = (hour - 6) / 13;
            const sunAngle = dayProgress * Math.PI;
            sunLight.position.set(Math.cos(sunAngle) * 35, Math.sin(sunAngle) * 38, 16);

            let sunIntensity = 1.25;
            let nightEmissive = 0.2;
            let spotPower = 0;

            if (hour < 12.5) {
                _skyColor.setHex(0x7dd3fc);
                _sunColor.setHex(0xfffbeb);
                sunIntensity = 1.3;
                phaseDisplay.textContent = "晨光開園歡樂";
                parkStatusBadge.textContent = "✨ 開園";
            } else if (hour < 16.5) {
                _skyColor.setHex(0x38bdf8);
                _sunColor.setHex(0xffffff);
                sunIntensity = 1.35;
                phaseDisplay.textContent = "日間花車大遊行";
                parkStatusBadge.textContent = "🎶 遊行";
            } else if (hour < 19.0) {
                _skyColor.setHex(0xfb7185);
                _sunColor.setHex(0xfdba74);
                sunIntensity = 1.05;
                nightEmissive = 0.55;
                phaseDisplay.textContent = "魔幻黃昏時刻";
                parkStatusBadge.textContent = "🌇 夕陽";
            } else {
                _skyColor.setHex(0x090d16);
                _sunColor.setHex(0x818cf8);
                sunIntensity = 0.35;
                nightEmissive = 1.35;
                spotPower = 2.4;
                phaseDisplay.textContent = "城堡光雕與煙火秀";
                parkStatusBadge.textContent = "🎆 煙火";
            }

            scene.background.lerp(_skyColor, 0.15);
            scene.fog.color.copy(scene.background);
            sunLight.color.lerp(_sunColor, 0.15);
            sunLight.intensity = sunIntensity;
            castleSpotlight.intensity = spotPower;
            ambientLight.intensity = hour >= 19.0 ? 0.32 : 0.62;

            // 星空透明度隨黃昏至夜晚平滑淡入
            starMaterial.opacity = hour >= 17.5 ? Math.min(0.92, (hour - 17.5) / 1.8) : 0;

            nightLights.forEach((mat) => {
                mat.emissiveIntensity = nightEmissive;
            });
        }

        // --- UI 按鈕與快捷鍵綁定 ---
        const btnAutoTour = document.getElementById("btn-auto-tour");
        const autoIcon = document.getElementById("auto-icon");
        const autoText = document.getElementById("auto-text");
        const btnAudio = document.getElementById("btn-audio");

        function setAutoTour(state) {
            isAutoTour = state;
            autoIcon.textContent = isAutoTour ? "⏸" : "▶";
            autoText.textContent = isAutoTour ? "自動導覽" : "繼續導覽";
        }

        function launchFireworksDouble() {
            spawnFireworkBurst((Math.random() - 0.5) * 6, 15 + Math.random() * 4, -2 + (Math.random() - 0.5) * 4);
            setTimeout(() => spawnFireworkBurst((Math.random() - 0.5) * 8, 17, -1), 350);
        }

        async function toggleAudio() {
            await soundEngine.init();
            const nextMute = !soundEngine.muted;
            soundEngine.setMuted(nextMute);
            btnAudio.textContent = nextMute ? "🔇" : "🔊";
            btnAudio.setAttribute("aria-pressed", String(!nextMute));
        }

        btnAutoTour.addEventListener("click", () => setAutoTour(!isAutoTour));
        document.getElementById("btn-panorama").addEventListener("click", resetToPanorama);
        document.getElementById("btn-fireworks").addEventListener("click", launchFireworksDouble);
        btnAudio.addEventListener("click", toggleAudio);

        document.getElementById("btn-close-card").addEventListener("click", hideInfoCard);
        document.getElementById("btn-toggle-card-mobile").addEventListener("click", () => {
            if (isCardVisible) hideInfoCard();
            else showInfoCard();
        });

        document.getElementById("btn-interact-npc").addEventListener("click", () => {
            const targetNpc = npcCharacters[activeZoneIndex % npcCharacters.length];
            triggerNpcInteraction(targetNpc);
        });

        timeSlider.addEventListener("input", (e) => {
            setAutoTour(false);
            currentHour = parseFloat(e.target.value);
            let closestIdx = 0;
            let minDiff = 99;
            TOUR_STOPS.forEach((s, idx) => {
                const diff = Math.abs(s.time - currentHour);
                if (diff < minDiff) {
                    minDiff = diff;
                    closestIdx = idx;
                }
            });
            if (closestIdx !== activeZoneIndex) focusOnZone(closestIdx, false);
        });

        document.querySelectorAll(".zone-btn").forEach((btn) => {
            btn.addEventListener("click", () => {
                const idx = parseInt(btn.getAttribute("data-zone"), 10);
                currentHour = TOUR_STOPS[idx].time;
                timeSlider.value = currentHour;
                focusOnZone(idx, true);
            });
        });

        // 支援 PWA Manifest Shortcuts 參數
        const params = new URLSearchParams(window.location.search);
        const queryAction = params.get("mode") || "";

        document.getElementById("btn-enter-park").addEventListener("click", async () => {
            document.getElementById("welcome-modal").style.display = "none";
            await soundEngine.init();
            soundEngine.setMuted(false);
            btnAudio.textContent = "🔊";
            if (queryAction === "fireworks") {
                currentHour = 20.0;
                timeSlider.value = currentHour;
                focusOnZone(4, true);
                launchFireworksDouble();
            } else if (queryAction === "panorama") {
                resetToPanorama();
            } else {
                focusOnZone(0, false);
                setAutoTour(true);
            }
        });

        // 鍵盤操作支援（桌面體驗強化）
        window.addEventListener("keydown", (e) => {
            if (document.getElementById("welcome-modal").style.display !== "none") return;
            if (e.target.tagName === "INPUT") return;

            if (e.code === "Space") {
                e.preventDefault();
                setAutoTour(!isAutoTour);
            } else if (e.key >= "1" && e.key <= "5") {
                const idx = parseInt(e.key, 10) - 1;
                currentHour = TOUR_STOPS[idx].time;
                timeSlider.value = currentHour;
                focusOnZone(idx, true);
            } else if (e.key === "r" || e.key === "R") {
                resetToPanorama();
            } else if (e.key === "f" || e.key === "F") {
                launchFireworksDouble();
            } else if (e.key === "m" || e.key === "M") {
                toggleAudio();
            }
        });

        // RWD 視窗尺寸與螢幕旋轉自適應
        function handleResize() {
            camera.aspect = window.innerWidth / window.innerHeight;
            camera.updateProjectionMatrix();
            renderer.setSize(window.innerWidth, window.innerHeight);
            renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
            if (isPanoramaMode) {
                const pano = getResponsivePanoramaView();
                desiredTarget.copy(pano.target);
                desiredSpherical.radius = pano.spherical.radius;
            }
        }
        window.addEventListener("resize", handleResize);
        window.addEventListener("orientationchange", () => setTimeout(handleResize, 120));

        // 切換分頁時保護音訊與動畫時計
        document.addEventListener("visibilitychange", () => {
            soundEngine.handleVisibilityChange(document.hidden);
        });

        // --- 主動畫迴圈 ---
        const clock = new THREE.Clock();
        let fireworkCooldown = 0;

        function animate() {
            requestAnimationFrame(animate);
            const delta = Math.min(clock.getDelta(), 0.05);
            const elapsed = clock.getElapsedTime();

            if (isAutoTour) {
                currentHour += delta * 0.34;
                if (currentHour > 21.4) currentHour = 9.0;
                timeSlider.value = currentHour.toFixed(2);

                let targetZone = 0;
                for (let i = 0; i < TOUR_STOPS.length; i++) {
                    if (currentHour >= TOUR_STOPS[i].time - 0.45) targetZone = i;
                }
                if (targetZone !== activeZoneIndex) focusOnZone(targetZone, false);

                desiredSpherical.theta += delta * 0.14;
            }

            updateDayNightCycle(currentHour);
            starField.rotation.y += delta * 0.008;

            dumboSpinner.rotation.y += delta * 0.95;
            dumboElephants.forEach((item) => {
                item.mesh.position.y = Math.sin(elapsed * 2.5 + item.offset) * 0.42;
            });
            rotatingProps.forEach((prop) => {
                prop.rotation.y += delta * 1.4;
            });

            const coasterAng = elapsed * 1.6;
            spaceCoaster.position.set(-1.5 + Math.cos(coasterAng) * 3.4, 2.45, 3.6 + Math.sin(coasterAng) * 3.4);
            spaceCoaster.rotation.y = -coasterAng;

            const mineAng = elapsed * 1.4;
            mineCart.position.set(-2.2 + Math.cos(mineAng) * 3.2, 2.45 + Math.sin(mineAng) * 0.75, -3.4 + Math.sin(mineAng) * 3.2);
            mineCart.rotation.y = -mineAng;

            const boatAng = elapsed * 0.25;
            riverboat.position.set(Math.cos(boatAng) * 4.9, 0.05, Math.sin(boatAng) * 4.9);
            riverboat.rotation.y = -boatAng;

            const monoAng = -elapsed * 0.28;
            monorailTrain.position.set(Math.cos(monoAng) * 25.2, 2.95, Math.sin(monoAng) * 25.2);
            monorailTrain.rotation.y = -monoAng;

            const trainAng = elapsed * 0.22;
            disneyTrain.position.set(Math.cos(trainAng) * 22.5, 0.1, Math.sin(trainAng) * 22.5);
            disneyTrain.rotation.y = -trainAng;

            paradeFloats.forEach((pf) => {
                const pAng = elapsed * 0.35 + pf.offset;
                pf.group.position.set(Math.cos(pAng) * 8.7, 0.05, -1 + Math.sin(pAng) * 8.7);
                pf.group.rotation.y = -pAng;
            });

            npcCharacters.forEach((npc) => {
                npc.phase += delta * 1.35;
                const wx = npc.config.home.x + Math.cos(npc.phase) * npc.config.radius;
                const wz = npc.config.home.z + Math.sin(npc.phase) * npc.config.radius;
                const dx = wx - npc.group.position.x;
                const dz = wz - npc.group.position.z;
                if (Math.hypot(dx, dz) > 0.001) npc.group.rotation.y = Math.atan2(dx, dz);
                npc.group.position.x = wx;
                npc.group.position.z = wz;

                if (npc.jumpTimer > 0) {
                    npc.jumpTimer -= delta;
                    npc.group.position.y = Math.abs(Math.sin(npc.jumpTimer * 12)) * 0.65;
                    npc.armR.rotation.z = Math.PI * 0.85 + Math.sin(npc.jumpTimer * 24) * 0.4;
                } else {
                    npc.group.position.y = Math.abs(Math.sin(npc.phase * 4)) * 0.06;
                    npc.armR.rotation.z = Math.sin(npc.phase * 4) * 0.2;
                }
            });

            if (currentHour >= 19.3) {
                fireworkCooldown -= delta;
                if (fireworkCooldown <= 0) {
                    spawnFireworkBurst((Math.random() - 0.5) * 8, 15 + Math.random() * 4, -2 + (Math.random() - 0.5) * 4);
                    fireworkCooldown = 1.45;
                }
            }

            for (let i = fireworkParticles.length - 1; i >= 0; i--) {
                const p = fireworkParticles[i];
                p.life -= delta;
                p.vel.y -= 4.5 * delta;
                p.mesh.position.addScaledVector(p.vel, delta);
                p.mesh.scale.setScalar(Math.max(0.01, p.life));
                if (p.life <= 0) {
                    worldGroup.remove(p.mesh);
                    fireworkParticles.splice(i, 1);
                }
            }

            currentTarget.lerp(desiredTarget, 0.07);
            spherical.radius += (desiredSpherical.radius - spherical.radius) * 0.08;
            spherical.theta += (desiredSpherical.theta - spherical.theta) * 0.08;
            spherical.phi += (desiredSpherical.phi - spherical.phi) * 0.08;
            updateCameraTransform();

            renderer.render(scene, camera);
        }

        updateDayNightCycle(currentHour);
        updateCameraTransform();
        animate();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initApp);
    } else {
        initApp();
    }
})();
