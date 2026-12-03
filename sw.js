const CACHE_NAME = "tdl-3d-pwa-v1.0.0";

const CORE_ASSETS = [
    "./",
    "./index.html",
    "./manifest.json",
    "./css/styles.css",
    "./js/data.js",
    "./js/sound.js",
    "./js/app.js",
    "./icons/icon.svg",
    "./icons/icon-192.png",
    "./icons/icon-512.png",
    "./icons/icon-maskable-512.png"
];

const CDN_ASSETS = [
    "https://cdn.tailwindcss.com",
    "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js",
    "https://cdnjs.cloudflare.com/ajax/libs/tone/14.8.49/Tone.js"
];

self.addEventListener("install", (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(async (cache) => {
            await cache.addAll(CORE_ASSETS);
            // 盡力快取第三方 CDN，避免單一 CDN 暫時失敗導致安裝中斷
            await Promise.allSettled(
                CDN_ASSETS.map((url) =>
                    fetch(url, { mode: "cors" })
                        .then((res) => {
                            if (res && res.ok) return cache.put(url, res);
                        })
                        .catch(() => null)
                )
            );
        })
    );
});

self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(
                keys
                    .filter((key) => key !== CACHE_NAME)
                    .map((oldKey) => caches.delete(oldKey))
            )
        ).then(() => self.clients.claim())
    );
});

self.addEventListener("message", (event) => {
    if (event.data && event.data.type === "SKIP_WAITING") {
        self.skipWaiting();
    }
});

self.addEventListener("fetch", (event) => {
    const req = event.request;
    if (req.method !== "GET") return;

    const url = new URL(req.url);

    // 導航請求：網路優先，離線時回退至快取首頁
    if (req.mode === "navigate") {
        event.respondWith(
            fetch(req)
                .then((networkRes) => {
                    const clone = networkRes.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put("./index.html", clone));
                    return networkRes;
                })
                .catch(() => caches.match("./index.html"))
        );
        return;
    }

    // 同源靜態資源：快取優先 + 背景更新 (Stale-While-Revalidate)
    if (url.origin === self.location.origin) {
        event.respondWith(
            caches.match(req).then((cached) => {
                const fetchPromise = fetch(req)
                    .then((networkRes) => {
                        if (networkRes && networkRes.ok) {
                            const clone = networkRes.clone();
                            caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
                        }
                        return networkRes;
                    })
                    .catch(() => cached);

                return cached || fetchPromise;
            })
        );
        return;
    }

    // 第三方 CDN 與字型：快取優先，未命中則抓網路並快取
    event.respondWith(
        caches.match(req).then((cached) => {
            if (cached) return cached;
            return fetch(req).then((networkRes) => {
                if (networkRes && (networkRes.ok || networkRes.type === "opaque")) {
                    const clone = networkRes.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
                }
                return networkRes;
            });
        })
    );
});
