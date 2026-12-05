const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const TILE_SIZE = 48;
const MAP_COLS = 38;
const MAP_ROWS = 28;

// Справочник культур
const CROPS = {
    parsnip: {
        name: 'Пастернак',
        seedName: 'Семена пастернака',
        seedPrice: 20,
        sellPrice: 45,
        daysToGrow: 3,
        color: '#f5e6ab',
        topColor: '#2ecc71',
        icon: '🥕'
    },
    potato: {
        name: 'Картофель',
        seedName: 'Семена картофеля',
        seedPrice: 50,
        sellPrice: 110,
        daysToGrow: 4,
        color: '#d4a373',
        topColor: '#27ae60',
        icon: '🥔'
    },
    strawberry: {
        name: 'Клубника',
        seedName: 'Семена клубники',
        seedPrice: 100,
        sellPrice: 240,
        daysToGrow: 5,
        color: '#e74c3c',
        topColor: '#1e8449',
        icon: '🍓'
    }
};

// Справочник рыб по локациям
const FISH_BY_LOCATION = {
    farm: [
        { id: 'fish_carp', name: 'Карп', sellPrice: 45, icon: '🐟', difficulty: 0.75 },
        { id: 'fish_trout', name: 'Форель', sellPrice: 80, icon: '🐠', difficulty: 1.05 },
        { id: 'fish_catfish', name: 'Золотой сом', sellPrice: 150, icon: '🐡', difficulty: 1.35 }
    ],
    beach: [
        { id: 'fish_seabass', name: 'Морской окунь', sellPrice: 85, icon: '🐟', difficulty: 0.95 },
        { id: 'fish_crab', name: 'Тропический краб', sellPrice: 120, icon: '🦀', difficulty: 1.2 },
        { id: 'fish_catfish', name: 'Золотой сом', sellPrice: 150, icon: '🐡', difficulty: 1.35 }
    ]
};

// Рецепты крафта
const CRAFT_RECIPES = [
    {
        id: 'place_fence',
        name: 'Деревянный забор',
        desc: 'Ставится на землю для ограждения',
        icon: '🪵',
        costWood: 5,
        result: { id: 'place_fence', name: 'Забор', type: 'placeable', placeType: 'fence', icon: '🚧', count: 1 }
    },
    {
        id: 'place_scarecrow',
        name: 'Пугало',
        desc: 'Ускоряет рост грядок вокруг себя',
        icon: '🎃',
        costWood: 15,
        result: { id: 'place_scarecrow', name: 'Пугало', type: 'placeable', placeType: 'scarecrow', icon: '🎃', count: 1 }
    },
    {
        id: 'place_chest',
        name: 'Декоративный сундук',
        desc: 'Уютный сундук для вашего двора',
        icon: '🧰',
        costWood: 25,
        result: { id: 'place_chest', name: 'Сундук', type: 'placeable', placeType: 'chest', icon: '🧰', count: 1 }
    }
];

// Начальное состояние игры
let state = {
    location: 'farm', // 'farm' | 'beach'
    day: 1,
    minutes: 360,
    money: 500,
    energy: 100,
    maxEnergy: 100,
    selectedSlot: 0,
    inventory: [
        { id: 'hoe', name: 'Мотыга', type: 'tool', icon: '⛏️', count: 1 },
        { id: 'axe', name: 'Топор', type: 'tool', icon: '🪓', count: 1 },
        { id: 'can', name: 'Лейка', type: 'tool', icon: '💧', count: 1 },
        { id: 'rod', name: 'Удочка', type: 'tool', icon: '🎣', count: 1 },
        { id: 'seed_parsnip', name: 'Семена пастернака', type: 'seed', crop: 'parsnip', icon: '🌱', count: 6 },
        { id: 'seed_potato', name: 'Семена картофеля', type: 'seed', crop: 'potato', icon: '🥔', count: 3 },
        null, null, null
    ],
    player: {
        x: 14 * TILE_SIZE,
        y: 10 * TILE_SIZE,
        speed: 3.4,
        dir: 'down',
        walkFrame: 0,
        actionTimer: 0,
        actionMax: 14,
        activeToolId: null
    },
    farmTiles: {},
    placedObjects: {},
    beachForage: [], // { id, c, r, kind: 'shell' | 'starfish' }
    trees: [],
    npcs: [
        {
            id: 'robin',
            name: 'Робин',
            avatar: '👩‍🦰',
            hairColor: '#d35400',
            shirtColor: '#e67e22',
            pantsColor: '#2c3e50',
            location: 'farm',
            x: 20 * TILE_SIZE,
            y: 12 * TILE_SIZE,
            dir: 'down',
            walkFrame: 0,
            hearts: 1,
            talkedToday: false,
            giftedToday: false,
            moveTimer: 0,
            vx: 0,
            vy: 0,
            quotes: [
                'Если нарубишь дерева топором, сможешь смастерить забор или пугало!',
                'Я обожаю запах свежеспиленной сосны по утрам.',
                'Твоя ферма с каждым днём выглядит всё уютнее!'
            ]
        },
        {
            id: 'abigail',
            name: 'Эбигейл',
            avatar: '👩🏻‍🎤',
            hairColor: '#8e44ad',
            shirtColor: '#34495e',
            pantsColor: '#1f2d3d',
            location: 'beach',
            x: 16 * TILE_SIZE,
            y: 13 * TILE_SIZE,
            dir: 'down',
            walkFrame: 0,
            hearts: 1,
            talkedToday: false,
            giftedToday: false,
            moveTimer: 0,
            vx: 0,
            vy: 0,
            quotes: [
                'На пляже часто попадаются красивые ракушки и морские звёзды!',
                'Шум морских волн помогает отдохнуть после долгого дня на грядках.',
                'О, привет! Принёс что-нибудь интересное с фермы или берега?'
            ]
        }
    ]
};

// Частицы для анимации полива, ударов и эффектов
let particles = [];

function spawnParticles(x, y, type) {
    const count = type === 'water' ? 12 : 8;
    for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
        const speed = 1 + Math.random() * 2.2;
        let color = '#f5e6ab';
        let size = 4;

        if (type === 'water') {
            color = Math.random() > 0.4 ? '#5dade2' : '#aed6f1';
            size = 3.5;
        } else if (type === 'dirt') {
            color = Math.random() > 0.5 ? '#8d5b3c' : '#6e452b';
            size = 4;
        } else if (type === 'wood') {
            color = Math.random() > 0.4 ? '#d38b45' : '#8e562e';
            size = 4.5;
        } else if (type === 'plant') {
            color = '#58d68d';
            size = 3.5;
        } else if (type === 'sand') {
            color = Math.random() > 0.4 ? '#f9e79f' : '#f4d03f';
            size = 3.5;
        }

        particles.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 1.2,
            life: 24 + Math.random() * 12,
            maxLife: 36,
            color,
            size
        });
    }
}

function updateAndDrawParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.12;
        p.life -= 1;

        if (p.life <= 0) {
            particles.splice(i, 1);
            continue;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

// Состояние рыбалки
let fishing = {
    active: false,
    holding: false,
    barY: 110,
    barVel: 0,
    fishY: 115,
    fishTargetY: 115,
    progress: 45,
    currentFish: FISH_BY_LOCATION.farm[0],
    bobberPos: null
};

let activeNpc = null;

// Карты: 0 = трава, 1 = вода, 2 = тропинка, 3 = песок
const farmMap = [];
const beachMap = [];
const decorMap = {};
let transitionCooldown = 0;

function spawnBeachForage() {
    const spots = [
        [7, 11, 'shell'], [11, 14, 'starfish'], [15, 11, 'shell'],
        [19, 15, 'starfish'], [23, 12, 'shell'], [26, 16, 'starfish'],
        [9, 18, 'shell'], [17, 19, 'starfish'], [24, 19, 'shell']
    ];
    state.beachForage = spots.map(([c, r, kind], idx) => ({
        id: `forage_${idx}_${c}_${r}`,
        c,
        r,
        kind
    }));
}

function initMap() {
    for (let r = 0; r < MAP_ROWS; r++) {
        farmMap[r] = [];
        beachMap[r] = [];
        for (let c = 0; c < MAP_COLS; c++) {
            // Карта фермы
            if (r >= MAP_ROWS - 3 || (r > 15 && c > 27 && c < 34 && r < 22)) {
                farmMap[r][c] = 1;
            } else if (r === MAP_ROWS - 4 || (r >= 14 && r <= 23 && c >= 26 && c <= 35 && farmMap[r][c] !== 1)) {
                farmMap[r][c] = 3;
            } else if ((c === 14 && r >= 8 && r <= 16) || (r === 12 && c >= 10 && c <= MAP_COLS - 1)) {
                farmMap[r][c] = 2;
            } else {
                farmMap[r][c] = 0;
            }

            // Карта пляжа: верхняя часть — тропинка/трава, середина — пляж, низ — море
            if (r >= MAP_ROWS - 6) {
                beachMap[r][c] = 1;
            } else if (r >= 8 && r < MAP_ROWS - 6) {
                beachMap[r][c] = 3;
            } else if (r === 12 && c <= 14) {
                beachMap[r][c] = 2;
            } else {
                beachMap[r][c] = 0;
            }

            // Декор на траве фермы
            if (farmMap[r][c] === 0 && !((c >= 12 && c <= 16 && r >= 4 && r <= 8))) {
                const seed = (r * 31 + c * 17) % 19;
                if (seed === 0) decorMap[`${c},${r}`] = { kind: 'flower', petal: '#ff7675', ox: 14, oy: 20 };
                else if (seed === 4) decorMap[`${c},${r}`] = { kind: 'flower', petal: '#ffeaa7', ox: 30, oy: 15 };
                else if (seed === 9) decorMap[`${c},${r}`] = { kind: 'flower', petal: '#a29bfe', ox: 22, oy: 32 };
                else if (seed === 13) decorMap[`${c},${r}`] = { kind: 'tuft', ox: 16, oy: 24 };
            }
        }
    }

    const treeCoords = [
        [4, 4], [6, 3], [3, 8], [5, 14], [4, 19], [7, 21],
        [29, 4], [32, 6], [31, 10], [24, 5], [26, 8], [9, 19], [2, 12]
    ];
    state.trees = treeCoords.map(([c, r]) => ({
        c, r,
        hp: 3,
        regrowDays: 0,
        shake: 0,
        swayOffset: Math.random() * Math.PI * 2
    }));

    spawnBeachForage();
}

function getCurrentMap() {
    return state.location === 'beach' ? beachMap : farmMap;
}

function switchLocation(targetLoc) {
    if (transitionCooldown > 0 || state.location === targetLoc) return;
    transitionCooldown = 35;
    state.location = targetLoc;

    if (targetLoc === 'beach') {
        state.player.x = 2 * TILE_SIZE;
        state.player.y = 12 * TILE_SIZE;
        state.player.dir = 'right';
        showToast('Вы пришли на Солнечный пляж!');
    } else {
        state.player.x = (MAP_COLS - 3) * TILE_SIZE;
        state.player.y = 12 * TILE_SIZE;
        state.player.dir = 'left';
        showToast('Вы вернулись на ферму.');
    }
    saveGame();
}

const BUILDINGS = {
    house: { c: 12, r: 4, w: 5, h: 4, doorC: 14, doorR: 8 },
    shippingBin: { c: 18, r: 7, w: 2, h: 1 },
    shopStall: { c: 21, r: 9, w: 3, h: 2 }
};

function loadGame() {
    const saved = localStorage.getItem('cozy_valley_full_v1');
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            state = {
                ...state,
                ...parsed,
                location: parsed.location || 'farm',
                beachForage: Array.isArray(parsed.beachForage) && parsed.beachForage.length > 0
                    ? parsed.beachForage
                    : state.beachForage,
                player: { ...state.player, ...(parsed.player || {}), actionTimer: 0 }
            };
        } catch (e) {
            console.warn('Ошибка загрузки сохранения');
        }
    }
}

function saveGame() {
    localStorage.setItem('cozy_valley_full_v1', JSON.stringify(state));
}

function showToast(text) {
    const container = document.getElementById('toast-container');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    container.appendChild(el);
    setTimeout(() => el.remove(), 2500);
}

// Инвентарь
function addItem(itemTemplate) {
    const existing = state.inventory.find(s => s && s.id === itemTemplate.id);
    if (existing) {
        existing.count += itemTemplate.count;
        renderHotbar();
        return true;
    }
    const emptyIndex = state.inventory.findIndex(s => s === null);
    if (emptyIndex !== -1) {
        state.inventory[emptyIndex] = { ...itemTemplate };
        renderHotbar();
        return true;
    }
    showToast('Инвентарь полон!');
    return false;
}

function getWoodCount() {
    const wood = state.inventory.find(s => s && s.id === 'wood');
    return wood ? wood.count : 0;
}

function removeWood(amount) {
    const idx = state.inventory.findIndex(s => s && s.id === 'wood');
    if (idx === -1) return;
    state.inventory[idx].count -= amount;
    if (state.inventory[idx].count <= 0) state.inventory[idx] = null;
    renderHotbar();
}

function consumeSelectedItem(amount = 1) {
    const item = state.inventory[state.selectedSlot];
    if (!item) return;
    item.count -= amount;
    if (item.count <= 0) state.inventory[state.selectedSlot] = null;
    renderHotbar();
}

function getTargetTile() {
    const centerX = state.player.x + TILE_SIZE / 2;
    const centerY = state.player.y + TILE_SIZE / 2;
    let c = Math.floor(centerX / TILE_SIZE);
    let r = Math.floor(centerY / TILE_SIZE);

    if (state.player.dir === 'up') r -= 1;
    if (state.player.dir === 'down') r += 1;
    if (state.player.dir === 'left') c -= 1;
    if (state.player.dir === 'right') c += 1;

    return { c, r };
}

function isBlocked(nextX, nextY, ignoreNpcs = false) {
    const map = getCurrentMap();
    const pad = 11;
    const corners = [
        [nextX + pad, nextY + 22],
        [nextX + TILE_SIZE - pad, nextY + 22],
        [nextX + pad, nextY + TILE_SIZE - 4],
        [nextX + TILE_SIZE - pad, nextY + TILE_SIZE - 4]
    ];

    for (const [px, py] of corners) {
        const c = Math.floor(px / TILE_SIZE);
        const r = Math.floor(py / TILE_SIZE);
        if (c < 0 || r < 0 || c >= MAP_COLS || r >= MAP_ROWS) return true;
        if (map[r][c] === 1) return true;

        if (state.location === 'farm') {
            const h = BUILDINGS.house;
            if (c >= h.c && c < h.c + h.w && r >= h.r && r < h.r + h.h) return true;

            const sb = BUILDINGS.shippingBin;
            if (c >= sb.c && c < sb.c + sb.w && r >= sb.r && r < sb.r + sb.h) return true;

            const st = BUILDINGS.shopStall;
            if (c >= st.c && c < st.c + st.w && r >= st.r && r < st.r + st.h) return true;

            for (const t of state.trees) {
                if (t.regrowDays === 0 && t.c === c && t.r === r) return true;
            }

            if (state.placedObjects[`${c},${r}`]) return true;
        }
    }

    if (!ignoreNpcs) {
        for (const npc of state.npcs) {
            if (npc.location === state.location && Math.hypot(nextX - npc.x, nextY - npc.y) < 32) {
                return true;
            }
        }
    }

    return false;
}

function triggerActionAnim(toolId) {
    state.player.actionTimer = state.player.actionMax;
    state.player.activeToolId = toolId;
}

function collectForageAt(c, r) {
    if (state.location !== 'beach') return false;
    const idx = state.beachForage.findIndex(f => Math.abs(f.c - c) <= 1 && Math.abs(f.r - r) <= 1);
    if (idx === -1) return false;

    const found = state.beachForage[idx];
    const itemInfo = found.kind === 'starfish'
        ? { id: 'forage_starfish', name: 'Морская звезда', type: 'forage', sellPrice: 95, icon: '⭐', count: 1 }
        : { id: 'forage_shell', name: 'Ракушка', type: 'forage', sellPrice: 60, icon: '🐚', count: 1 };

    if (addItem(itemInfo)) {
        triggerActionAnim('hand');
        spawnParticles(found.c * TILE_SIZE + 24, found.r * TILE_SIZE + 24, 'sand');
        state.beachForage.splice(idx, 1);
        showToast(`Найдено: ${itemInfo.name} ${itemInfo.icon}`);
        saveGame();
        return true;
    }
    return false;
}

// Использование инструмента / предмета
function useCurrentTool() {
    if (fishing.active) return;

    const map = getCurrentMap();
    const { c, r } = getTargetTile();
    if (c < 0 || r < 0 || c >= MAP_COLS || r >= MAP_ROWS) return;

    const item = state.inventory[state.selectedSlot];
    const key = `${c},${r}`;
    const tile = state.farmTiles[key];
    const tileCenterX = c * TILE_SIZE + TILE_SIZE / 2;
    const tileCenterY = r * TILE_SIZE + TILE_SIZE / 2;

    // Подбор ракушек/звёзд на пляже
    if (collectForageAt(c, r)) return;

    // Продажа у ящика отгрузки на ферме
    if (state.location === 'farm') {
        const sb = BUILDINGS.shippingBin;
        if (c >= sb.c && c < sb.c + sb.w && r >= sb.r && r < sb.r + sb.h) {
            if (item && (item.type === 'crop' || item.type === 'fish' || item.type === 'forage')) {
                const total = item.sellPrice * item.count;
                state.money += total;
                triggerActionAnim('hand');
                showToast(`Продано: ${item.name} (+${total} з.)`);
                state.inventory[state.selectedSlot] = null;
                renderHotbar();
                updateHUD();
                saveGame();
            } else {
                showToast('Возьмите урожай, рыбу или ракушки, чтобы продать!');
            }
            return;
        }
    }

    if (!item) return;

    // 1. Мотыга (только на ферме)
    if (item.id === 'hoe') {
        if (state.location === 'farm' && map[r][c] === 0 && !tile && !state.placedObjects[key]) {
            if (!spendEnergy(3)) return;
            triggerActionAnim('hoe');
            state.farmTiles[key] = { tilled: true, watered: false, crop: null, daysGrown: 0 };
            delete decorMap[key];
            spawnParticles(tileCenterX, tileCenterY, 'dirt');
        }
    }
    // 2. Топор (только на ферме)
    else if (item.id === 'axe' && state.location === 'farm') {
        const tree = state.trees.find(t => t.c === c && t.r === r && t.regrowDays === 0);
        if (tree) {
            if (!spendEnergy(4)) return;
            triggerActionAnim('axe');
            tree.hp -= 1;
            tree.shake = 12;
            spawnParticles(tileCenterX, tileCenterY, 'wood');
            if (tree.hp <= 0) {
                tree.regrowDays = 3;
                addItem({ id: 'wood', name: 'Древесина', type: 'resource', icon: '🪵', count: 5 });
                showToast('Дерево срублено! +5 древесины');
            }
        } else if (state.placedObjects[key]) {
            triggerActionAnim('axe');
            spawnParticles(tileCenterX, tileCenterY, 'wood');
            delete state.placedObjects[key];
            showToast('Постройка разобрана');
        }
    }
    // 3. Лейка
    else if (item.id === 'can') {
        if (state.location === 'farm' && tile && tile.tilled && !tile.watered) {
            if (!spendEnergy(2)) return;
            triggerActionAnim('can');
            tile.watered = true;
            spawnParticles(tileCenterX, tileCenterY - 6, 'water');
        }
    }
    // 4. Удочка (на ферме и на пляже)
    else if (item.id === 'rod') {
        if (map[r][c] === 1) {
            if (!spendEnergy(5)) return;
            triggerActionAnim('rod');
            startFishing(c, r);
        } else {
            showToast('Подойдите к воде, чтобы закинуть удочку!');
        }
    }
    // 5. Семена
    else if (item.type === 'seed') {
        if (state.location === 'farm' && tile && tile.tilled && !tile.crop) {
            triggerActionAnim('seed');
            tile.crop = item.crop;
            tile.daysGrown = 0;
            spawnParticles(tileCenterX, tileCenterY, 'plant');
            consumeSelectedItem(1);
        }
    }
    // 6. Размещаемые крафт-объекты
    else if (item.type === 'placeable') {
        if (state.location === 'farm' && (map[r][c] === 0 || map[r][c] === 3) && !tile && !state.placedObjects[key]) {
            triggerActionAnim('hand');
            state.placedObjects[key] = item.placeType;
            spawnParticles(tileCenterX, tileCenterY, 'wood');
            consumeSelectedItem(1);
            showToast(`Установлено: ${item.name}`);
        }
    }

    saveGame();
}

// Взаимодействие
function interact() {
    if (fishing.active) return;

    const { c, r } = getTargetTile();
    const key = `${c},${r}`;
    const tile = state.farmTiles[key];

    const nearbyNpc = state.npcs.find(
        npc => npc.location === state.location && Math.hypot(npc.x - state.player.x, npc.y - state.player.y) < 68
    );
    if (nearbyNpc) {
        openDialogue(nearbyNpc);
        return;
    }

    if (collectForageAt(c, r)) return;

    if (state.location === 'farm' && tile && tile.crop) {
        const cropInfo = CROPS[tile.crop];
        if (tile.daysGrown >= cropInfo.daysToGrow) {
            if (addItem({
                id: `crop_${tile.crop}`,
                name: cropInfo.name,
                type: 'crop',
                sellPrice: cropInfo.sellPrice,
                icon: cropInfo.icon,
                count: 1
            })) {
                triggerActionAnim('hand');
                spawnParticles(c * TILE_SIZE + 24, r * TILE_SIZE + 24, 'plant');
                showToast(`Собрано: ${cropInfo.name}!`);
                tile.crop = null;
                tile.daysGrown = 0;
                saveGame();
            }
            return;
        }
    }

    if (state.location === 'farm') {
        const h = BUILDINGS.house;
        if (c === h.doorC && (r === h.doorR - 1 || r === h.doorR)) {
            sleepNextDay();
            return;
        }

        const st = BUILDINGS.shopStall;
        if (c >= st.c && c < st.c + st.w && r >= st.r && r < st.r + st.h) {
            openShop();
            return;
        }

        const sb = BUILDINGS.shippingBin;
        if (c >= sb.c && c < sb.c + sb.w && r >= sb.r && r < sb.r + sb.h) {
            useCurrentTool();
        }
    }
}

// --- МЕХАНИКА РЫБАЛКИ ---
function startFishing(c, r) {
    const pool = FISH_BY_LOCATION[state.location] || FISH_BY_LOCATION.farm;
    fishing.active = true;
    fishing.holding = false;
    fishing.barY = 110;
    fishing.barVel = 0;
    fishing.fishY = 115;
    fishing.fishTargetY = 115;
    fishing.progress = 45;
    fishing.currentFish = pool[Math.floor(Math.random() * pool.length)];
    fishing.bobberPos = { x: c * TILE_SIZE + 24, y: r * TILE_SIZE + 24 };

    document.getElementById('fishing-bar').style.height = '92px';
    document.getElementById('fishing-overlay').classList.remove('hidden');
}

function updateFishing() {
    if (!fishing.active) return;

    if (fishing.holding) {
        fishing.barVel -= 0.34;
    } else {
        fishing.barVel += 0.26;
    }
    fishing.barVel *= 0.88;
    fishing.barY += fishing.barVel;

    const maxBarY = 220 - 92;
    if (fishing.barY < 0) {
        fishing.barY = 0;
        fishing.barVel = 0;
    }
    if (fishing.barY > maxBarY) {
        fishing.barY = maxBarY;
        fishing.barVel = -fishing.barVel * 0.25;
    }

    if (Math.random() < 0.022) {
        fishing.fishTargetY = 10 + Math.random() * 175;
    }
    const diff = fishing.fishTargetY - fishing.fishY;
    fishing.fishY += Math.sign(diff) * Math.min(Math.abs(diff), fishing.currentFish.difficulty);

    const barTop = fishing.barY;
    const barBottom = fishing.barY + 92;
    const fishCenter = fishing.fishY + 11;

    if (fishCenter >= barTop && fishCenter <= barBottom) {
        fishing.progress += 0.75;
    } else {
        fishing.progress -= 0.18;
    }

    document.getElementById('fishing-bar').style.top = `${fishing.barY}px`;
    document.getElementById('fishing-fish').style.top = `${fishing.fishY}px`;
    document.getElementById('fishing-progress-fill').style.width = `${Math.max(0, Math.min(100, fishing.progress))}%`;

    if (fishing.progress >= 100) {
        endFishing(true);
    } else if (fishing.progress <= 0) {
        endFishing(false);
    }
}

function endFishing(caught) {
    fishing.active = false;
    fishing.bobberPos = null;
    document.getElementById('fishing-overlay').classList.add('hidden');

    if (caught) {
        const f = fishing.currentFish;
        addItem({
            id: f.id,
            name: f.name,
            type: 'fish',
            sellPrice: f.sellPrice,
            icon: f.icon,
            count: 1
        });
        showToast(`Улов! Поймана рыба: ${f.name} ${f.icon}`);
        saveGame();
    } else {
        showToast('Рыба сорвалась с крючка...');
    }
}

// --- ДИАЛОГИ И ПОДАРКИ NPC ---
function openDialogue(npc) {
    activeNpc = npc;
    const box = document.getElementById('dialogue-box');
    document.getElementById('dialogue-avatar').textContent = npc.avatar;
    document.getElementById('dialogue-name').textContent = npc.name;
    document.getElementById('dialogue-hearts').textContent = '❤️'.repeat(npc.hearts) + '🤍'.repeat(5 - npc.hearts);

    if (!npc.talkedToday) {
        npc.talkedToday = true;
        const quote = npc.quotes[Math.floor(Math.random() * npc.quotes.length)];
        document.getElementById('dialogue-text').textContent = quote;
    } else {
        document.getElementById('dialogue-text').textContent = 'Мы сегодня уже болтали, но я всегда рад(а) тебя видеть!';
    }

    box.classList.remove('hidden');
}

document.getElementById('btn-gift-npc').onclick = () => {
    if (!activeNpc) return;
    if (activeNpc.giftedToday) {
        showToast(`${activeNpc.name} уже получил(а) подарок сегодня!`);
        return;
    }
    const item = state.inventory[state.selectedSlot];
    if (!item || item.type === 'tool') {
        showToast('Выберите в хотбаре урожай, рыбу, ракушку или ресурс для подарка!');
        return;
    }

    consumeSelectedItem(1);
    activeNpc.giftedToday = true;
    activeNpc.hearts = Math.min(5, activeNpc.hearts + 1);
    document.getElementById('dialogue-hearts').textContent = '❤️'.repeat(activeNpc.hearts) + '🤍'.repeat(5 - activeNpc.hearts);
    document.getElementById('dialogue-text').textContent = `Ого, ${item.name}! Огромное спасибо, мне очень приятно! ❤️`;
    showToast(`Дружба с ${activeNpc.name} выросла!`);
    saveGame();
};

document.getElementById('btn-close-dialogue').onclick = () => {
    document.getElementById('dialogue-box').classList.add('hidden');
    activeNpc = null;
};

// --- КРАФТ И СОЦИАЛЬНОЕ МЕНЮ ---
function openCraftModal() {
    const list = document.getElementById('craft-items');
    const wood = getWoodCount();
    list.innerHTML = `<p style="margin-bottom:10px;font-weight:bold;">Ваша древесина: 🪵 ${wood} шт.</p>`;

    CRAFT_RECIPES.forEach(rec => {
        const row = document.createElement('div');
        row.className = 'shop-row';
        row.innerHTML = `
            <div>
                <strong>${rec.icon} ${rec.name}</strong><br>
                <small>${rec.desc} • Нужно: 🪵 ${rec.costWood}</small>
            </div>
            <button class="buy-btn" ${wood < rec.costWood ? 'disabled' : ''}>Создать</button>
        `;
        row.querySelector('button').onclick = () => {
            if (getWoodCount() >= rec.costWood) {
                if (addItem({ ...rec.result })) {
                    removeWood(rec.costWood);
                    showToast(`Создано: ${rec.name}`);
                    openCraftModal();
                    saveGame();
                }
            }
        };
        list.appendChild(row);
    });

    document.getElementById('craft-modal').classList.remove('hidden');
}

function openSocialModal() {
    const list = document.getElementById('social-list');
    list.innerHTML = '';
    state.npcs.forEach(npc => {
        const locLabel = npc.location === 'beach' ? '🏖️ Пляж' : '🌾 Ферма';
        const row = document.createElement('div');
        row.className = 'shop-row';
        row.innerHTML = `
            <div style="display:flex;align-items:center;gap:10px;">
                <span style="font-size:28px;">${npc.avatar}</span>
                <div>
                    <strong>${npc.name}</strong> <small>(${locLabel})</small><br>
                    <span>${'❤️'.repeat(npc.hearts)}${'🤍'.repeat(5 - npc.hearts)}</span>
                </div>
            </div>
            <small>${npc.giftedToday ? 'Подарок вручён' : 'Можно подарить'}</small>
        `;
        list.appendChild(row);
    });
    document.getElementById('social-modal').classList.remove('hidden');
}

function openShop() {
    const list = document.getElementById('shop-items');
    list.innerHTML = '';

    Object.entries(CROPS).forEach(([cropKey, crop]) => {
        const row = document.createElement('div');
        row.className = 'shop-row';
        row.innerHTML = `
            <div>
                <strong>${crop.icon} ${crop.seedName}</strong><br>
                <small>Рост: ${crop.daysToGrow} дн. • Продажа: ${crop.sellPrice} з.</small>
            </div>
            <button class="buy-btn" ${state.money < crop.seedPrice ? 'disabled' : ''}>
                ${crop.seedPrice} з.
            </button>
        `;
        row.querySelector('button').onclick = () => {
            if (state.money >= crop.seedPrice && addItem({
                id: `seed_${cropKey}`,
                name: crop.seedName,
                type: 'seed',
                crop: cropKey,
                icon: crop.icon,
                count: 1
            })) {
                state.money -= crop.seedPrice;
                updateHUD();
                openShop();
                saveGame();
            }
        };
        list.appendChild(row);
    });

    document.getElementById('shop-modal').classList.remove('hidden');
}

document.getElementById('btn-open-craft').onclick = openCraftModal;
document.getElementById('btn-open-social').onclick = openSocialModal;

document.querySelectorAll('.close-btn').forEach(btn => {
    btn.onclick = () => {
        document.getElementById(btn.dataset.close).classList.add('hidden');
    };
});

// Энергия и смена дня
function spendEnergy(amount) {
    if (state.energy < amount) {
        showToast('Мало энергии! Поспите в доме на ферме.');
        return false;
    }
    state.energy -= amount;
    updateHUD();
    return true;
}

function hasScarecrowNearby(c, r) {
    for (let dc = -3; dc <= 3; dc++) {
        for (let dr = -3; dr <= 3; dr++) {
            if (state.placedObjects[`${c + dc},${r + dr}`] === 'scarecrow') return true;
        }
    }
    return false;
}

function sleepNextDay() {
    state.day += 1;
    state.minutes = 360;
    state.energy = state.maxEnergy;

    for (const key in state.farmTiles) {
        const tile = state.farmTiles[key];
        if (tile.crop && tile.watered) {
            const [c, r] = key.split(',').map(Number);
            tile.daysGrown += hasScarecrowNearby(c, r) ? 1.5 : 1;
        }
        tile.watered = false;
    }

    state.trees.forEach(t => {
        if (t.regrowDays > 0) {
            t.regrowDays -= 1;
            if (t.regrowDays === 0) t.hp = 3;
        }
    });

    spawnBeachForage();

    state.npcs.forEach(npc => {
        npc.talkedToday = false;
        npc.giftedToday = false;
    });

    showToast(`Наступил День ${state.day}! Энергия и пляжные находки обновлены.`);
    updateHUD();
    saveGame();
}

// Хотбар и HUD
function renderHotbar() {
    const hotbar = document.getElementById('hotbar');
    hotbar.innerHTML = '';
    state.inventory.forEach((item, index) => {
        const slot = document.createElement('div');
        slot.className = `slot ${state.selectedSlot === index ? 'active' : ''}`;
        slot.innerHTML = `<span class="slot-key">${index + 1}</span>`;
        if (item) {
            slot.innerHTML += `
                <span class="slot-icon">${item.icon}</span>
                ${item.count > 1 ? `<span class="slot-count">${item.count}</span>` : ''}
            `;
        }
        slot.onclick = () => {
            state.selectedSlot = index;
            renderHotbar();
        };
        hotbar.appendChild(slot);
    });
}

function updateHUD() {
    const locName = state.location === 'beach' ? 'Пляж' : 'Ферма';
    document.getElementById('day-display').textContent = `День ${state.day} • ${locName}`;
    const hrs = Math.floor(state.minutes / 60).toString().padStart(2, '0');
    const mins = (Math.floor(state.minutes % 60 / 10) * 10).toString().padStart(2, '0');
    document.getElementById('time-display').textContent = `${hrs}:${mins}`;
    document.getElementById('money-display').textContent = state.money;

    const energyPct = Math.max(0, (state.energy / state.maxEnergy) * 100);
    const fill = document.getElementById('energy-fill');
    fill.style.height = `${energyPct}%`;
    fill.style.background = energyPct < 25 ? '#e74c3c' : 'linear-gradient(180deg, #2ecc71, #27ae60)';
}

// Ввод с клавиатуры и мыши
const keys = {};
window.addEventListener('keydown', e => {
    keys[e.code] = true;
    if (fishing.active && e.code === 'Space') {
        fishing.holding = true;
        return;
    }
    if (e.code.startsWith('Digit')) {
        const idx = parseInt(e.code.replace('Digit', ''), 10) - 1;
        if (idx >= 0 && idx < state.inventory.length) {
            state.selectedSlot = idx;
            renderHotbar();
        }
    }
    if (e.code === 'Space') useCurrentTool();
    if (e.code === 'KeyE' || e.code === 'Enter') interact();
    if (e.code === 'KeyC') openCraftModal();
    if (e.code === 'KeyN') openSocialModal();
});

window.addEventListener('keyup', e => {
    keys[e.code] = false;
    if (e.code === 'Space') fishing.holding = false;
});

window.addEventListener('mousedown', () => { if (fishing.active) fishing.holding = true; });
window.addEventListener('mouseup', () => { fishing.holding = false; });
window.addEventListener('touchstart', () => { if (fishing.active) fishing.holding = true; });
window.addEventListener('touchend', () => { fishing.holding = false; });

// Мобильный джойстик
let joyVec = { x: 0, y: 0 };
const joyZone = document.getElementById('joystick-zone');
const joyStick = document.getElementById('joystick-stick');

joyZone.addEventListener('touchmove', e => {
    e.preventDefault();
    const touch = e.touches[0];
    const rect = joyZone.getBoundingClientRect();
    let dx = touch.clientX - (rect.left + rect.width / 2);
    let dy = touch.clientY - (rect.top + rect.height / 2);
    const dist = Math.hypot(dx, dy);
    const maxDist = 34;

    if (dist > maxDist) {
        dx = (dx / dist) * maxDist;
        dy = (dy / dist) * maxDist;
    }

    joyStick.style.transform = `translate(${dx}px, ${dy}px)`;
    joyVec.x = dx / maxDist;
    joyVec.y = dy / maxDist;
});

joyZone.addEventListener('touchend', () => {
    joyStick.style.transform = 'translate(0px, 0px)';
    joyVec = { x: 0, y: 0 };
});

document.getElementById('btn-use').addEventListener('touchstart', e => {
    e.preventDefault();
    if (fishing.active) fishing.holding = true;
    else useCurrentTool();
});

document.getElementById('btn-interact').addEventListener('touchstart', e => {
    e.preventDefault();
    interact();
});

// Основной игровой цикл
let lastTime = 0;
let timeAccumulator = 0;

function update(dt) {
    if (transitionCooldown > 0) transitionCooldown -= 1;

    if (fishing.active) {
        updateFishing();
        return;
    }

    timeAccumulator += dt;
    if (timeAccumulator >= 1000) {
        timeAccumulator = 0;
        state.minutes += 10;
        if (state.minutes >= 1440) sleepNextDay();
        updateHUD();
    }

    // Движение игрока
    let vx = joyVec.x;
    let vy = joyVec.y;
    if (keys['KeyW'] || keys['ArrowUp']) vy -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) vy += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) vx -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) vx += 1;

    if (vx !== 0 || vy !== 0) {
        const len = Math.hypot(vx, vy);
        vx = (vx / len) * state.player.speed;
        vy = (vy / len) * state.player.speed;

        state.player.dir = Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 'right' : 'left') : (vy > 0 ? 'down' : 'up');
        if (!isBlocked(state.player.x + vx, state.player.y)) state.player.x += vx;
        if (!isBlocked(state.player.x, state.player.y + vy)) state.player.y += vy;
        state.player.walkFrame += 0.22;
    } else {
        state.player.walkFrame = 0;
    }

    // Переход по краям карты между фермой и пляжем
    const playerCol = Math.floor((state.player.x + TILE_SIZE / 2) / TILE_SIZE);
    if (state.location === 'farm' && playerCol >= MAP_COLS - 2) {
        switchLocation('beach');
        updateHUD();
    } else if (state.location === 'beach' && playerCol <= 1) {
        switchLocation('farm');
        updateHUD();
    }

    if (state.player.actionTimer > 0) {
        state.player.actionTimer -= 1;
        if (state.player.actionTimer === 0) state.player.activeToolId = null;
    }

    // Прогулки NPC в текущей локации
    state.npcs.forEach(npc => {
        if (npc.location !== state.location) return;
        npc.moveTimer -= dt;
        if (npc.moveTimer <= 0) {
            npc.moveTimer = 1800 + Math.random() * 2000;
            const dirs = [[0, 0], [0, 0], [1.05, 0], [-1.05, 0], [0, 1.05], [0, -1.05]];
            [npc.vx, npc.vy] = dirs[Math.floor(Math.random() * dirs.length)];
        }
        if (npc.vx !== 0 || npc.vy !== 0) {
            const nx = npc.x + npc.vx;
            const ny = npc.y + npc.vy;
            if (Math.abs(npc.vx) > Math.abs(npc.vy)) npc.dir = npc.vx > 0 ? 'right' : 'left';
            else npc.dir = npc.vy > 0 ? 'down' : 'up';

            if (!isBlocked(nx, ny, true) && Math.hypot(nx - state.player.x, ny - state.player.y) > 42) {
                npc.x = nx;
                npc.y = ny;
                npc.walkFrame += 0.16;
            } else {
                npc.vx = 0;
                npc.vy = 0;
                npc.walkFrame = 0;
            }
        } else {
            npc.walkFrame = 0;
        }
    });
}

function drawWorld(timestamp) {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const map = getCurrentMap();
    const isBeach = state.location === 'beach';

    const camX = Math.floor(state.player.x - canvas.width / 2 + TILE_SIZE / 2);
    const camY = Math.floor(state.player.y - canvas.height / 2 + TILE_SIZE / 2);

    ctx.save();
    ctx.translate(-camX, -camY);

    // 1. Почва, берег, вода и цветы
    for (let r = 0; r < MAP_ROWS; r++) {
        for (let c = 0; c < MAP_COLS; c++) {
            const x = c * TILE_SIZE;
            const y = r * TILE_SIZE;
            const type = map[r][c];

            if (type === 0) {
                ctx.fillStyle = (r + c) % 2 === 0 ? '#7ec850' : '#76c048';
                ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

                const dec = decorMap[`${c},${r}`];
                if (dec && !isBeach) {
                    const sway = Math.sin(timestamp / 650 + c * 1.3 + r) * 1.8;
                    if (dec.kind === 'flower') {
                        ctx.strokeStyle = '#3d8b2a';
                        ctx.lineWidth = 2;
                        ctx.beginPath();
                        ctx.moveTo(x + dec.ox, y + dec.oy + 6);
                        ctx.lineTo(x + dec.ox + sway, y + dec.oy);
                        ctx.stroke();
                        ctx.fillStyle = dec.petal;
                        ctx.beginPath();
                        ctx.arc(x + dec.ox + sway, y + dec.oy - 2, 4.5, 0, Math.PI * 2);
                        ctx.fill();
                        ctx.fillStyle = '#f39c12';
                        ctx.beginPath();
                        ctx.arc(x + dec.ox + sway, y + dec.oy - 2, 2, 0, Math.PI * 2);
                        ctx.fill();
                    } else if (dec.kind === 'tuft') {
                        ctx.fillStyle = '#5da135';
                        ctx.beginPath();
                        ctx.moveTo(x + dec.ox - 5, y + dec.oy + 5);
                        ctx.lineTo(x + dec.ox - 2 + sway, y + dec.oy - 5);
                        ctx.lineTo(x + dec.ox + 1, y + dec.oy + 5);
                        ctx.lineTo(x + dec.ox + 4 + sway, y + dec.oy - 4);
                        ctx.lineTo(x + dec.ox + 7, y + dec.oy + 5);
                        ctx.fill();
                    }
                }
            } else if (type === 1) {
                ctx.fillStyle = isBeach ? '#1f8ac0' : '#3498db';
                ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
                if (r > 0 && map[r - 1][c] !== 1) {
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
                    ctx.fillRect(x, y, TILE_SIZE, 6);
                }
                const wave = Math.sin(timestamp / 500 + c + r) * 6;
                ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
                ctx.fillRect(x + 10 + wave, y + 18, 18, 3);
            } else if (type === 2) {
                ctx.fillStyle = '#d2b48c';
                ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
                ctx.fillStyle = 'rgba(139, 90, 43, 0.14)';
                ctx.fillRect(x + 6, y + 10, 6, 3);
                ctx.fillRect(x + 28, y + 32, 7, 3);
            } else if (type === 3) {
                ctx.fillStyle = isBeach ? '#f9e79f' : '#f3d999';
                ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
            }
        }
    }

    // Указатели перехода на краях карты
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.font = 'bold 12px sans-serif';
    if (!isBeach) {
        ctx.fillText('ПЛЯЖ →', (MAP_COLS - 3) * TILE_SIZE, 11 * TILE_SIZE + 24);
    } else {
        ctx.fillText('← ФЕРМА', 1 * TILE_SIZE, 11 * TILE_SIZE + 24);
    }

    if (!isBeach) {
        // 2. Грядки и урожай
        for (const key in state.farmTiles) {
            const [c, r] = key.split(',').map(Number);
            const tile = state.farmTiles[key];
            const x = c * TILE_SIZE;
            const y = r * TILE_SIZE;

            if (tile.tilled) {
                ctx.fillStyle = tile.watered ? '#5c3a21' : '#8d5b3c';
                ctx.beginPath();
                ctx.roundRect(x + 3, y + 3, TILE_SIZE - 6, TILE_SIZE - 6, 6);
                ctx.fill();

                ctx.fillStyle = tile.watered ? '#3e2514' : '#6e452b';
                ctx.fillRect(x + 8, y + 13, TILE_SIZE - 16, 4);
                ctx.fillRect(x + 8, y + 27, TILE_SIZE - 16, 4);
            }

            if (tile.crop) {
                const crop = CROPS[tile.crop];
                const progress = Math.min(1, tile.daysGrown / crop.daysToGrow);
                const sway = Math.sin(timestamp / 500 + c + r) * 1.5;

                if (progress < 0.4) {
                    ctx.fillStyle = '#2ecc71';
                    ctx.beginPath();
                    ctx.arc(x + 16 + sway * 0.5, y + 24, 4.5, 0, Math.PI * 2);
                    ctx.arc(x + 32 + sway * 0.5, y + 24, 4.5, 0, Math.PI * 2);
                    ctx.fill();
                } else if (progress < 1) {
                    ctx.fillStyle = crop.topColor;
                    ctx.beginPath();
                    ctx.arc(x + 24 + sway, y + 23, 13, 0, Math.PI * 2);
                    ctx.fill();
                } else {
                    ctx.fillStyle = crop.topColor;
                    ctx.beginPath();
                    ctx.arc(x + 24 + sway, y + 19, 15, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillStyle = crop.color;
                    ctx.beginPath();
                    ctx.arc(x + 24 + sway, y + 26, 9.5, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        }

        // 3. Скрафченные объекты на карте
        for (const key in state.placedObjects) {
            const [c, r] = key.split(',').map(Number);
            const type = state.placedObjects[key];
            const x = c * TILE_SIZE;
            const y = r * TILE_SIZE;

            ctx.fillStyle = 'rgba(0,0,0,0.22)';
            ctx.beginPath();
            ctx.ellipse(x + 24, y + 41, 16, 6, 0, 0, Math.PI * 2);
            ctx.fill();

            if (type === 'fence') {
                ctx.fillStyle = '#8e562e';
                ctx.fillRect(x + 6, y + 10, 10, 32);
                ctx.fillRect(x + 32, y + 10, 10, 32);
                ctx.fillRect(x + 2, y + 18, 44, 8);
                ctx.fillStyle = '#a4683c';
                ctx.fillRect(x + 7, y + 11, 8, 4);
                ctx.fillRect(x + 33, y + 11, 8, 4);
            } else if (type === 'scarecrow') {
                ctx.fillStyle = '#6e3b1e';
                ctx.fillRect(x + 21, y + 14, 6, 30);
                ctx.fillRect(x + 8, y + 20, 32, 5);
                ctx.fillStyle = '#e67e22';
                ctx.beginPath();
                ctx.arc(x + 24, y + 12, 10, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#7f4f24';
                ctx.fillRect(x + 12, y + 4, 24, 4);
                ctx.fillRect(x + 17, y - 3, 14, 7);
            } else if (type === 'chest') {
                ctx.fillStyle = '#a04000';
                ctx.fillRect(x + 8, y + 14, 32, 26);
                ctx.strokeStyle = '#f1c40f';
                ctx.lineWidth = 2;
                ctx.strokeRect(x + 8, y + 14, 32, 26);
                ctx.fillStyle = '#f1c40f';
                ctx.fillRect(x + 22, y + 23, 4, 6);
            }
        }
    } else {
        // Ракушки и морские звёзды на пляже
        state.beachForage.forEach(f => {
            const fx = f.c * TILE_SIZE + 24;
            const fy = f.r * TILE_SIZE + 24;
            ctx.fillStyle = 'rgba(0,0,0,0.18)';
            ctx.beginPath();
            ctx.ellipse(fx, fy + 8, 9, 4, 0, 0, Math.PI * 2);
            ctx.fill();

            if (f.kind === 'starfish') {
                ctx.fillStyle = '#ff7675';
                ctx.beginPath();
                for (let i = 0; i < 5; i++) {
                    const a1 = (i * Math.PI * 2) / 5 - Math.PI / 2;
                    const a2 = a1 + Math.PI / 5;
                    ctx.lineTo(fx + Math.cos(a1) * 11, fy + Math.sin(a1) * 11);
                    ctx.lineTo(fx + Math.cos(a2) * 5, fy + Math.sin(a2) * 5);
                }
                ctx.closePath();
                ctx.fill();
            } else {
                ctx.fillStyle = '#ffeaa7';
                ctx.beginPath();
                ctx.arc(fx, fy, 8, Math.PI, 0);
                ctx.closePath();
                ctx.fill();
                ctx.strokeStyle = '#d4ac0d';
                ctx.lineWidth = 1.5;
                ctx.stroke();
            }
        });
    }

    // Подсветка целевого тайла
    const target = getTargetTile();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(target.c * TILE_SIZE + 2, target.r * TILE_SIZE + 2, TILE_SIZE - 4, TILE_SIZE - 4);

    // 4. Дом, ящик продажи, лавка (только на ферме)
    if (!isBeach) {
        const h = BUILDINGS.house;
        const hx = h.c * TILE_SIZE;
        const hy = h.r * TILE_SIZE;
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath();
        ctx.ellipse(hx + (h.w * TILE_SIZE) / 2, hy + h.h * TILE_SIZE + 2, h.w * TILE_SIZE * 0.48, 12, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#e6b87d';
        ctx.fillRect(hx, hy + 40, h.w * TILE_SIZE, h.h * TILE_SIZE - 40);
        ctx.fillStyle = '#c0392b';
        ctx.beginPath();
        ctx.moveTo(hx - 10, hy + 45);
        ctx.lineTo(hx + (h.w * TILE_SIZE) / 2, hy - 15);
        ctx.lineTo(hx + h.w * TILE_SIZE + 10, hy + 45);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#6e3b1e';
        ctx.fillRect(h.doorC * TILE_SIZE + 8, hy + h.h * TILE_SIZE - 44, 32, 44);
        ctx.fillStyle = '#f1c40f';
        ctx.beginPath();
        ctx.arc(h.doorC * TILE_SIZE + 34, hy + h.h * TILE_SIZE - 20, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = state.minutes > 1080 || state.minutes < 360 ? '#f1c40f' : '#85c1e9';
        ctx.fillRect(hx + 28, hy + 80, 34, 34);
        ctx.strokeStyle = '#6e3b1e';
        ctx.lineWidth = 2;
        ctx.strokeRect(hx + 28, hy + 80, 34, 34);

        const sb = BUILDINGS.shippingBin;
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(sb.c * TILE_SIZE + 6, sb.r * TILE_SIZE + TILE_SIZE - 4, sb.w * TILE_SIZE - 12, 6);
        ctx.fillStyle = '#8e562e';
        ctx.fillRect(sb.c * TILE_SIZE + 4, sb.r * TILE_SIZE + 6, sb.w * TILE_SIZE - 8, TILE_SIZE - 10);
        ctx.fillStyle = '#f1c40f';
        ctx.font = 'bold 12px sans-serif';
        ctx.fillText('ПРОДАЖА', sb.c * TILE_SIZE + 14, sb.r * TILE_SIZE + 30);

        const st = BUILDINGS.shopStall;
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(st.c * TILE_SIZE + 6, st.r * TILE_SIZE + st.h * TILE_SIZE - 2, st.w * TILE_SIZE - 12, 8);
        ctx.fillStyle = '#d35400';
        ctx.fillRect(st.c * TILE_SIZE, st.r * TILE_SIZE + 20, st.w * TILE_SIZE, st.h * TILE_SIZE - 20);
        for (let i = 0; i < 6; i++) {
            ctx.fillStyle = i % 2 === 0 ? '#e74c3c' : '#ecf0f1';
            ctx.fillRect(st.c * TILE_SIZE + i * 24, st.r * TILE_SIZE, 24, 26);
        }
        ctx.fillStyle = '#fff';
        ctx.fillText('СЕМЕНА', st.c * TILE_SIZE + 42, st.r * TILE_SIZE + 55);
    }

    // 5. Жители (NPC) в текущей локации
    state.npcs.forEach(npc => {
        if (npc.location !== state.location) return;
        drawDetailedCharacter({
            x: npc.x,
            y: npc.y,
            dir: npc.dir,
            walkFrame: npc.walkFrame,
            shirtColor: npc.shirtColor,
            pantsColor: npc.pantsColor,
            hairColor: npc.hairColor,
            isPlayer: false,
            actionProgress: 0,
            toolId: null,
            label: npc.name
        });
    });

    // 6. Игрок с анимацией действия
    const actionProgress = state.player.actionTimer > 0
        ? 1 - state.player.actionTimer / state.player.actionMax
        : 0;

    drawDetailedCharacter({
        x: state.player.x,
        y: state.player.y,
        dir: state.player.dir,
        walkFrame: state.player.walkFrame,
        shirtColor: '#2980b9',
        pantsColor: '#1b4f72',
        hairColor: '#f1c40f',
        isPlayer: true,
        actionProgress,
        toolId: state.player.activeToolId,
        label: ''
    });

    // Поплавок при рыбалке
    if (fishing.active && fishing.bobberPos) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(state.player.x + 24, state.player.y + 18);
        ctx.lineTo(fishing.bobberPos.x, fishing.bobberPos.y);
        ctx.stroke();

        ctx.fillStyle = '#e74c3c';
        ctx.beginPath();
        ctx.arc(fishing.bobberPos.x, fishing.bobberPos.y + Math.sin(timestamp / 150) * 3, 6, 0, Math.PI * 2);
        ctx.fill();
    }

    // 7. Деревья с тенями (на ферме)
    if (!isBeach) {
        state.trees.forEach(t => {
            const tx = t.c * TILE_SIZE;
            const ty = t.r * TILE_SIZE;

            ctx.fillStyle = 'rgba(0,0,0,0.22)';
            ctx.beginPath();
            ctx.ellipse(tx + 24, ty + 42, t.regrowDays > 0 ? 12 : 22, 8, 0, 0, Math.PI * 2);
            ctx.fill();

            if (t.regrowDays > 0) {
                ctx.fillStyle = '#6e3b1e';
                ctx.fillRect(tx + 16, ty + 28, 16, 14);
                ctx.fillStyle = '#a0683c';
                ctx.fillRect(tx + 16, ty + 28, 16, 3);
                return;
            }
            if (t.shake > 0) t.shake -= 1;
            const shakeX = t.shake > 0 ? Math.sin(t.shake * 2.2) * 5 : 0;
            const sway = Math.sin(timestamp / 800 + t.swayOffset) * 2 + shakeX;

            ctx.fillStyle = '#6e3b1e';
            ctx.fillRect(tx + 16 + shakeX, ty + 12, 16, 32);
            ctx.fillStyle = '#218c53';
            ctx.beginPath();
            ctx.arc(tx + 24 + sway, ty - 2, 28, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#2ecc71';
            ctx.beginPath();
            ctx.arc(tx + 18 + sway, ty - 9, 18, 0, Math.PI * 2);
            ctx.fill();
        });
    }

    // 8. Частицы эффектов
    updateAndDrawParticles();

    ctx.restore();

    // 9. Освещение дня и ночи
    let darkness = 0;
    if (state.minutes >= 1080) {
        darkness = Math.min(0.65, ((state.minutes - 1080) / 360) * 0.65);
    } else if (state.minutes < 420) {
        darkness = Math.max(0, ((420 - state.minutes) / 60) * 0.35);
    }
    if (darkness > 0) {
        ctx.fillStyle = `rgba(15, 23, 52, ${darkness})`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
}

function drawDetailedCharacter({
    x, y, dir, walkFrame, shirtColor, pantsColor, hairColor,
    isPlayer, actionProgress, toolId, label
}) {
    const bob = walkFrame > 0 ? Math.abs(Math.sin(walkFrame)) * 3 : 0;
    const legSwing = walkFrame > 0 ? Math.sin(walkFrame) * 5 : 0;
    const swingAngle = actionProgress > 0 ? Math.sin(actionProgress * Math.PI) * 1.15 - 0.45 : 0;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(x + 24, y + 44, 14, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pantsColor;
    ctx.fillRect(x + 16, y + 34 + legSwing * 0.5, 6, 9 - legSwing * 0.3);
    ctx.fillRect(x + 26, y + 34 - legSwing * 0.5, 6, 9 + legSwing * 0.3);

    ctx.fillStyle = shirtColor;
    ctx.beginPath();
    ctx.roundRect(x + 14, y + 21 - bob, 20, 15, 4);
    ctx.fill();

    ctx.fillStyle = shirtColor;
    ctx.fillRect(x + 10, y + 22 - bob - legSwing * 0.4, 5, 11);
    ctx.fillStyle = '#f5cba7';
    ctx.beginPath();
    ctx.arc(x + 12.5, y + 33 - bob - legSwing * 0.4, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(x + 35, y + 24 - bob);
    ctx.rotate(swingAngle);
    ctx.fillStyle = shirtColor;
    ctx.fillRect(-2, -2, 5, 11);
    ctx.fillStyle = '#f5cba7';
    ctx.beginPath();
    ctx.arc(0.5, 9, 3, 0, Math.PI * 2);
    ctx.fill();

    if (actionProgress > 0 && toolId) {
        if (toolId === 'hoe' || toolId === 'axe') {
            ctx.strokeStyle = '#7f4f24';
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ctx.moveTo(0, 8);
            ctx.lineTo(14, -10);
            ctx.stroke();

            ctx.fillStyle = toolId === 'axe' ? '#bdc3c7' : '#95a5a6';
            ctx.fillRect(10, -14, 10, 6);
        } else if (toolId === 'can') {
            ctx.fillStyle = '#5dade2';
            ctx.fillRect(2, 2, 12, 9);
            ctx.fillRect(12, 0, 5, 3);
        }
    }
    ctx.restore();

    ctx.fillStyle = '#f5cba7';
    ctx.beginPath();
    ctx.arc(x + 24, y + 14 - bob, 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2c3e50';
    let eyeOffsetX = 0;
    let eyeOffsetY = 1;
    if (dir === 'left') eyeOffsetX = -4;
    else if (dir === 'right') eyeOffsetX = 4;
    else if (dir === 'up') eyeOffsetY = -10;

    if (dir !== 'up') {
        ctx.beginPath();
        ctx.arc(x + 20.5 + eyeOffsetX, y + 14 - bob + eyeOffsetY, 1.8, 0, Math.PI * 2);
        ctx.arc(x + 27.5 + eyeOffsetX, y + 14 - bob + eyeOffsetY, 1.8, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.fillStyle = hairColor;
    if (isPlayer) {
        ctx.beginPath();
        ctx.ellipse(x + 24, y + 8 - bob, 16, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e67e22';
        ctx.fillRect(x + 15, y + 1 - bob, 18, 7);
    } else {
        ctx.beginPath();
        ctx.arc(x + 24, y + 11 - bob, 11.5, Math.PI, 0);
        ctx.fill();
        ctx.fillRect(x + 12.5, y + 10 - bob, 4, 9);
        ctx.fillRect(x + 31.5, y + 10 - bob, 4, 9);
    }

    if (label) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
        ctx.fillRect(x + 2, y - 16, 44, 14);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(label, x + 24, y - 5);
        ctx.textAlign = 'left';
    }
}

function gameLoop(timestamp) {
    const dt = timestamp - lastTime;
    lastTime = timestamp;

    update(dt);
    drawWorld(timestamp);

    requestAnimationFrame(gameLoop);
}

initMap();
loadGame();
renderHotbar();
updateHUD();
requestAnimationFrame(gameLoop);
