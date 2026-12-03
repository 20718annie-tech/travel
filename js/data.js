/**
 * 東京迪士尼樂園 3D 互動地圖 - 園區景點、NPC 與場景配置資料
 */
window.DisneyTourData = (function () {
    const TOUR_STOPS = [
        {
            id: 0,
            time: 9.0,
            timeLabel: "09:00",
            shortName: "世界市集",
            miniName: "市集",
            emoji: "🎪",
            accentClass: "text-amber-300",
            tag: "ZONE 01 • 09:00 世界市集 & 大飯店",
            title: "世界市集 & 東京迪士尼樂園大飯店",
            desc: "穿過維多利亞雙尖塔飯店門面與十字玻璃拱頂商店街，在經典米奇迎賓花壇前拍下開園第一張紀念照！",
            pos: { x: 0, y: 0, z: 14 },
            theta: 0.25,
            phi: 0.85,
            radius: 21,
            note: "C5"
        },
        {
            id: 1,
            time: 11.5,
            timeLabel: "11:30",
            shortName: "西部樂園",
            miniName: "西部",
            emoji: "⛰️",
            accentClass: "text-orange-300",
            tag: "ZONE 02 • 11:30 西部樂園",
            title: "巨雷山礦車 & 馬克吐溫號蒸氣船",
            desc: "搭乘高速礦車穿梭在紀念碑谷赤紅砂岩峰群之間，再到美國河畔欣賞三層甲板「馬克吐溫號」豪華蒸氣船緩緩航行。",
            pos: { x: -14, y: 0, z: 2 },
            theta: -0.75,
            phi: 0.84,
            radius: 21,
            note: "E5"
        },
        {
            id: 2,
            time: 14.5,
            timeLabel: "14:30",
            shortName: "夢幻樂園",
            miniName: "夢幻",
            emoji: "🎠",
            accentClass: "text-pink-300",
            tag: "ZONE 03 • 14:30 夢幻樂園",
            title: "《美女與野獸》城堡 & 飛天小飛象",
            desc: "走進童話故事書！粉紅色法式城堡、粉彩幾何「小小世界」鐘樓，還有在空中上下飛翔旋轉的飛天小飛象。",
            pos: { x: -5, y: 0, z: -13 },
            theta: -2.4,
            phi: 0.86,
            radius: 20,
            note: "G5"
        },
        {
            id: 3,
            time: 17.5,
            timeLabel: "17:30",
            shortName: "明日樂園",
            miniName: "明日",
            emoji: "🚀",
            accentClass: "text-sky-300",
            tag: "ZONE 04 • 17:30 明日樂園",
            title: "太空山 & 星際旅行冒險",
            desc: "黃昏時分來到充滿未來科幻感的明日樂園！純白摺紙尖肋圓頂「太空山」亮起藍色霓虹光環，展開銀河系高速冒險。",
            pos: { x: 14, y: 0, z: -3 },
            theta: 1.35,
            phi: 0.84,
            radius: 20,
            note: "A5"
        },
        {
            id: 4,
            time: 20.0,
            timeLabel: "20:00",
            shortName: "灰姑娘城堡",
            miniName: "城堡",
            emoji: "🎆",
            accentClass: "text-purple-300",
            tag: "ZONE 05 • 20:00 灰姑娘城堡夜空",
            title: "灰姑娘城堡光雕 & 璀璨煙火秀",
            desc: "夜幕降臨，高聳的藍金尖頂灰姑娘城堡披上夢幻紫藍燈光，伴隨音樂盒旋律，朵朵絢麗煙火在城堡上空綻放！",
            pos: { x: 0, y: 2, z: -1 },
            theta: 0.15,
            phi: 0.92,
            radius: 24,
            note: "C6"
        }
    ];

    const NPC_CONFIGS = [
        {
            name: "小美 (米妮髮箍女孩)",
            quote: "「世界市集的玻璃拱頂太夢幻了，先去買爆米花桶吧！」",
            color: 0xf43f5e,
            home: { x: 0, y: 0, z: 10.2 },
            radius: 1.0
        },
        {
            name: "阿凱 (西部牛仔迷)",
            quote: "「巨雷山礦車超刺激！待會還要搭馬克吐溫號遊美國河！」",
            color: 0xd97706,
            home: { x: -8.2, y: 0, z: 7.2 },
            radius: 1.0
        },
        {
            name: "莉莉 (公主城堡粉絲)",
            quote: "「《美女與野獸》粉色城堡加上旋轉小飛象，像走進童話書！」",
            color: 0xec4899,
            home: { x: -3.2, y: 0, z: -9.8 },
            radius: 1.1
        },
        {
            name: "小宇 (星際探險家)",
            quote: "「太空山的白色尖頂超酷，晚上的霓虹光環很有未來感！」",
            color: 0x0ea5e9,
            home: { x: 10.5, y: 0, z: 1.5 },
            radius: 1.1
        },
        {
            name: "晴晴 (煙火攝影師)",
            quote: "「在灰姑娘城堡正前方卡位，準備迎接晚上的璀璨煙火秀！」",
            color: 0x8b5cf6,
            home: { x: 2.2, y: 0, z: 7.6 },
            radius: 1.0
        }
    ];

    const CASTLE_TURRETS = [
        { x: -2.6, z: 2.1, h: 3.6, r: 0.55 },
        { x: 2.6, z: 2.1, h: 3.6, r: 0.55 },
        { x: -2.8, z: -1.8, h: 4.5, r: 0.62 },
        { x: 2.8, z: -1.8, h: 4.5, r: 0.62 },
        { x: -1.45, z: 0.8, h: 6.2, r: 0.52 },
        { x: 1.45, z: 0.8, h: 6.6, r: 0.52 },
        { x: -1.6, z: -1.2, h: 5.4, r: 0.48 },
        { x: 1.6, z: -1.2, h: 5.7, r: 0.48 }
    ];

    const TREE_POSITIONS = [
        [-5, 9], [5, 9], [-9, 7], [9, 7], [-11, -5],
        [8, -9], [11, 5], [-1, -18], [5, -15], [-17, -6]
    ];

    const FIREWORK_PALETTE = [0xf43f5e, 0xfacc15, 0x38bdf8, 0xc084fc, 0x4ade80, 0xfb923c];

    return {
        TOUR_STOPS,
        NPC_CONFIGS,
        CASTLE_TURRETS,
        TREE_POSITIONS,
        FIREWORK_PALETTE
    };
})();
