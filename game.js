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

// Более спокойный справочник рыб
const FISH_TYPES = [
    { id: 'fish_carp', name: 'Карп', sellPrice: 45, icon: '🐟', difficulty: 0.75 },
    { id: 'fish_trout', name: 'Форель', sellPrice: 80, icon: '🐠', difficulty: 1.05 },
    { id: 'fish_catfish', name: 'Золотой сом', sellPrice: 150, icon: '🐡', difficulty: 1.35 }
];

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
        walkFrame: 0
    },
    farmTiles: {}, // "c,r": { tilled, watered, crop, daysGrown }
    placedObjects: {}, // "c,r": 'fence' | 'scarecrow' | 'chest'
    trees: [],
    npcs: [
        {
            id: 'robin',
            name: 'Робин',
            avatar: '👩‍🦰',
            hairColor: '#d35400',
            shirtColor: '#e67e22',
            x: 20 * TILE_SIZE,
            y: 12 * TILE_SIZE,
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
            x: 26 * TILE_SIZE,
            y: 15 * TILE_SIZE,
            hearts: 1,
            talkedToday: false,
            giftedToday: false,
            moveTimer: 0,
            vx: 0,
            vy: 0,
            quotes: [
                'Возле пруда сегодня отличный клёв, попробуй закинуть удочку!',
                'Иногда мне хочется исследовать самые дальние уголки долины.',
                'О, привет! Принёс что-нибудь интересное с фермы?'
            ]
        }
    ]
};

// Состояние рыбалки
let fishing = {
    active: false,
    holding: false,
    barY: 130,
    barVel: 0,
    fishY: 100,
    fishTargetY: 60,
    progress: 35,
    currentFish: FISH_TYPES[0],
    bobberPos: null
};

let activeNpc = null;

// Карта: 0 = трава, 1 = вода, 2 = тропинка, 3 = песок
const baseMap = [];

function initMap() {
    for (let r = 0; r < MAP_ROWS; r++) {
        baseMap[r] = [];
        for (let c = 0; c < MAP_COLS; c++) {
            if (r >= MAP_ROWS - 3 || (r > 15 && c > 27 && c < 34 && r < 22)) {
                baseMap[r][c] = 1;
            } else if (r === MAP_ROWS - 4 || (r >= 14 && r <= 23 && c >= 26 && c <= 35 && baseMap[r][c] !== 1)) {
                baseMap[r][c] = 3;
            } else if ((c === 14 && r >= 8 && r <= 16) || (r === 12 && c >= 10 && c <= 23)) {
                baseMap[r][c] = 2;
            } else {
                baseMap[r][c] = 0;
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
            state = { ...state, ...parsed };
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
    const pad = 10;
    const corners = [
        [nextX + pad, nextY + 20],
        [nextX + TILE_SIZE - pad, nextY + 20],
        [nextX + pad, nextY + TILE_SIZE - 4],
        [nextX + TILE_SIZE - pad, nextY + TILE_SIZE - 4]
    ];

    for (const [px, py] of corners) {
        const c = Math.floor(px / TILE_SIZE);
        const r = Math.floor(py / TILE_SIZE);
        if (c < 0 || r < 0 || c >= MAP_COLS || r >= MAP_ROWS) return true;
        if (baseMap[r][c] === 1) return true;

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

    if (!ignoreNpcs) {
        for (const npc of state.npcs) {
            if (Math.hypot(nextX - npc.x, nextY - npc.y) < 32) return true;
        }
    }

    return false;
}

// Использование инструмента / предмета
function useCurrentTool() {
    if (fishing.active) return;

    const { c, r } = getTargetTile();
    if (c < 0 || r < 0 || c >= MAP_COLS || r >= MAP_ROWS) return;

    const item = state.inventory[state.selectedSlot];
    const key = `${c},${r}`;
    const tile = state.farmTiles[key];

    // Продажа у ящика отгрузки
    const sb = BUILDINGS.shippingBin;
    if (c >= sb.c && c < sb.c + sb.w && r >= sb.r && r < sb.r + sb.h) {
        if (item && (item.type === 'crop' || item.type === 'fish')) {
            const total = item.sellPrice * item.count;
            state.money += total;
            showToast(`Продано: ${item.name} (+${total} з.)`);
            state.inventory[state.selectedSlot] = null;
            renderHotbar();
            updateHUD();
            saveGame();
        } else {
            showToast('Возьмите урожай или рыбу, чтобы продать!');
        }
        return;
    }

    if (!item) return;

    // 1. Мотыга
    if (item.id === 'hoe') {
        if (baseMap[r][c] === 0 && !tile && !state.placedObjects[key]) {
            if (!spendEnergy(3)) return;
            state.farmTiles[key] = { tilled: true, watered: false, crop: null, daysGrown: 0 };
        }
    }
    // 2. Топор (рубка деревьев или разбор построек)
    else if (item.id === 'axe') {
        const tree = state.trees.find(t => t.c === c && t.r === r && t.regrowDays === 0);
        if (tree) {
            if (!spendEnergy(4)) return;
            tree.hp -= 1;
            tree.shake = 10;
            if (tree.hp <= 0) {
                tree.regrowDays = 3;
                addItem({ id: 'wood', name: 'Древесина', type: 'resource', icon: '🪵', count: 5 });
                showToast('Дерево срублено! +5 древесины');
            }
        } else if (state.placedObjects[key]) {
            delete state.placedObjects[key];
            showToast('Постройка разобрана');
        }
    }
    // 3. Лейка
    else if (item.id === 'can') {
        if (tile && tile.tilled && !tile.watered) {
            if (!spendEnergy(2)) return;
            tile.watered = true;
        }
    }
    // 4. Удочка
    else if (item.id === 'rod') {
        if (baseMap[r][c] === 1) {
            if (!spendEnergy(5)) return;
            startFishing(c, r);
        } else {
            showToast('Подойдите к воде, чтобы закинуть удочку!');
        }
    }
    // 5. Семена
    else if (item.type === 'seed') {
        if (tile && tile.tilled && !tile.crop) {
            tile.crop = item.crop;
            tile.daysGrown = 0;
            consumeSelectedItem(1);
        }
    }
    // 6. Размещаемые крафт-объекты
    else if (item.type === 'placeable') {
        if ((baseMap[r][c] === 0 || baseMap[r][c] === 3) && !tile && !state.placedObjects[key]) {
            state.placedObjects[key] = item.placeType;
            consumeSelectedItem(1);
            showToast(`Установлено: ${item.name}`);
        }
    }

    saveGame();
}

// Взаимодействие (Сбор урожая, NPC, Дверь, Магазин)
function interact() {
    if (fishing.active) return;

    const { c, r } = getTargetTile();
    const key = `${c},${r}`;
    const tile = state.farmTiles[key];

    // Проверка NPC рядом с игроком
    const nearbyNpc = state.npcs.find(npc => Math.hypot(npc.x - state.player.x, npc.y - state.player.y) < 68);
    if (nearbyNpc) {
        openDialogue(nearbyNpc);
        return;
    }

    // Сбор созревшего урожая
    if (tile && tile.crop) {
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
                showToast(`Собрано: ${cropInfo.name}!`);
                tile.crop = null;
                tile.daysGrown = 0;
                saveGame();
            }
            return;
        }
    }

    // Дверь дома — сон
    const h = BUILDINGS.house;
    if (c === h.doorC && (r === h.doorR - 1 || r === h.doorR)) {
        sleepNextDay();
        return;
    }

    // Лавка семян
    const st = BUILDINGS.shopStall;
    if (c >= st.c && c < st.c + st.w && r >= st.r && r < st.r + st.h) {
        openShop();
        return;
    }

    // Ящик отгрузки
    const sb = BUILDINGS.shippingBin;
    if (c >= sb.c && c < sb.c + sb.w && r >= sb.r && r < sb.r + sb.h) {
        useCurrentTool();
    }
}

// --- МЕХАНИКА РЫБАЛКИ ---
function startFishing(c, r) {
    fishing.active = true;
    fishing.holding = false;
    fishing.barY = 110;
    fishing.barVel = 0;
    fishing.fishY = 115;
    fishing.fishTargetY = 115;
    fishing.progress = 45;
    fishing.currentFish = FISH_TYPES[Math.floor(Math.random() * FISH_TYPES.length)];
    fishing.bobberPos = { x: c * TILE_SIZE + 24, y: r * TILE_SIZE + 24 };

    const barEl = document.getElementById('fishing-bar');
    barEl.style.height = '92px';
    document.getElementById('fishing-overlay').classList.remove('hidden');
}

function updateFishing() {
    if (!fishing.active) return;

    // Плавная физика зелёной шкалы без резких рывков
    if (fishing.holding) {
        fishing.barVel -= 0.34;
    } else {
        fishing.barVel += 0.26;
    }
    fishing.barVel *= 0.88;
    fishing.barY += fishing.barVel;

    const maxBarY = 220 - 92; // высота трека минус высота шкалы
    if (fishing.barY < 0) {
        fishing.barY = 0;
        fishing.barVel = 0;
    }
    if (fishing.barY > maxBarY) {
        fishing.barY = maxBarY;
        fishing.barVel = -fishing.barVel * 0.25;
    }

    // Более плавное перемещение рыбки
    if (Math.random() < 0.022) {
        fishing.fishTargetY = 10 + Math.random() * 175;
    }
    const diff = fishing.fishTargetY - fishing.fishY;
    fishing.fishY += Math.sign(diff) * Math.min(Math.abs(diff), fishing.currentFish.difficulty);

    // Проверка нахождения рыбки в зелёной зоне (высота шкалы 92px)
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
        showToast('Выберите в хотбаре урожай, рыбу или ресурс для подарка!');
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
        const row = document.createElement('div');
        row.className = 'shop-row';
        row.innerHTML = `
            <div style="display:flex;align-items:center;gap:10px;">
                <span style="font-size:28px;">${npc.avatar}</span>
                <div>
                    <strong>${npc.name}</strong><br>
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
        showToast('Мало энергии! Поспите в доме.');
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

    // Рост растений (пугало даёт бонус к скорости роста)
    for (const key in state.farmTiles) {
        const tile = state.farmTiles[key];
        if (tile.crop && tile.watered) {
            const [c, r] = key.split(',').map(Number);
            tile.daysGrown += hasScarecrowNearby(c, r) ? 1.5 : 1;
        }
        tile.watered = false;
    }

    // Отрастание деревьев
    state.trees.forEach(t => {
        if (t.regrowDays > 0) {
            t.regrowDays -= 1;
            if (t.regrowDays === 0) t.hp = 3;
        }
    });

    // Сброс дневных статусов NPC
    state.npcs.forEach(npc => {
        npc.talkedToday = false;
        npc.giftedToday = false;
    });

    showToast(`Наступил День ${state.day}! Энергия восстановлена.`);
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
    document.getElementById('day-display').textContent = `День ${state.day} • Весна`;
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
        state.player.walkFrame += 0.2;
    } else {
        state.player.walkFrame = 0;
    }

    // Прогулки NPC
    state.npcs.forEach(npc => {
        npc.moveTimer -= dt;
        if (npc.moveTimer <= 0) {
            npc.moveTimer = 1800 + Math.random() * 2000;
            const dirs = [[0, 0], [0, 0], [1.1, 0], [-1.1, 0], [0, 1.1], [0, -1.1]];
            [npc.vx, npc.vy] = dirs[Math.floor(Math.random() * dirs.length)];
        }
        if (npc.vx !== 0 || npc.vy !== 0) {
            const nx = npc.x + npc.vx;
            const ny = npc.y + npc.vy;
            if (!isBlocked(nx, ny, true) && Math.hypot(nx - state.player.x, ny - state.player.y) > 40) {
                npc.x = nx;
                npc.y = ny;
            } else {
                npc.vx = 0;
                npc.vy = 0;
            }
        }
    });
}

function drawWorld(timestamp) {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const camX = Math.floor(state.player.x - canvas.width / 2 + TILE_SIZE / 2);
    const camY = Math.floor(state.player.y - canvas.height / 2 + TILE_SIZE / 2);

    ctx.save();
    ctx.translate(-camX, -camY);

    // 1. Почва и вода
    for (let r = 0; r < MAP_ROWS; r++) {
        for (let c = 0; c < MAP_COLS; c++) {
            const x = c * TILE_SIZE;
            const y = r * TILE_SIZE;
            const type = baseMap[r][c];

            if (type === 0) {
                ctx.fillStyle = (r + c) % 2 === 0 ? '#7ec850' : '#76c048';
                ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
                if ((r * 7 + c * 13) % 5 === 0) {
                    ctx.fillStyle = '#5da135';
                    ctx.fillRect(x + 12, y + 16, 4, 8);
                    ctx.fillRect(x + 18, y + 18, 4, 6);
                }
            } else if (type === 1) {
                ctx.fillStyle = '#3498db';
                ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
                const wave = Math.sin(timestamp / 500 + c + r) * 6;
                ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
                ctx.fillRect(x + 10 + wave, y + 18, 18, 3);
            } else if (type === 2) {
                ctx.fillStyle = '#d2b48c';
                ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
            } else if (type === 3) {
                ctx.fillStyle = '#f3d999';
                ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
            }
        }
    }

    // 2. Грядки и урожай
    for (const key in state.farmTiles) {
        const [c, r] = key.split(',').map(Number);
        const tile = state.farmTiles[key];
        const x = c * TILE_SIZE;
        const y = r * TILE_SIZE;

        if (tile.tilled) {
            ctx.fillStyle = tile.watered ? '#5c3a21' : '#8d5b3c';
            ctx.fillRect(x + 3, y + 3, TILE_SIZE - 6, TILE_SIZE - 6);
            ctx.fillStyle = tile.watered ? '#3e2514' : '#6e452b';
            ctx.fillRect(x + 8, y + 12, TILE_SIZE - 16, 4);
            ctx.fillRect(x + 8, y + 26, TILE_SIZE - 16, 4);
        }

        if (tile.crop) {
            const crop = CROPS[tile.crop];
            const progress = Math.min(1, tile.daysGrown / crop.daysToGrow);

            if (progress < 0.4) {
                ctx.fillStyle = '#2ecc71';
                ctx.beginPath();
                ctx.arc(x + 16, y + 24, 4, 0, Math.PI * 2);
                ctx.arc(x + 32, y + 24, 4, 0, Math.PI * 2);
                ctx.fill();
            } else if (progress < 1) {
                ctx.fillStyle = crop.topColor;
                ctx.beginPath();
                ctx.arc(x + 24, y + 24, 13, 0, Math.PI * 2);
                ctx.fill();
            } else {
                ctx.fillStyle = crop.topColor;
                ctx.beginPath();
                ctx.arc(x + 24, y + 20, 15, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = crop.color;
                ctx.beginPath();
                ctx.arc(x + 24, y + 26, 9, 0, Math.PI * 2);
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

        if (type === 'fence') {
            ctx.fillStyle = '#8e562e';
            ctx.fillRect(x + 6, y + 10, 10, 32);
            ctx.fillRect(x + 32, y + 10, 10, 32);
            ctx.fillRect(x + 2, y + 18, 44, 8);
        } else if (type === 'scarecrow') {
            ctx.fillStyle = '#6e3b1e';
            ctx.fillRect(x + 21, y + 14, 6, 30);
            ctx.fillRect(x + 8, y + 20, 32, 5);
            ctx.fillStyle = '#e67e22';
            ctx.beginPath();
            ctx.arc(x + 24, y + 12, 10, 0, Math.PI * 2);
            ctx.fill();
        } else if (type === 'chest') {
            ctx.fillStyle = '#a04000';
            ctx.fillRect(x + 8, y + 14, 32, 26);
            ctx.strokeStyle = '#f1c40f';
            ctx.lineWidth = 2;
            ctx.strokeRect(x + 8, y + 14, 32, 26);
        }
    }

    // Подсветка целевого тайла
    const target = getTargetTile();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(target.c * TILE_SIZE + 2, target.r * TILE_SIZE + 2, TILE_SIZE - 4, TILE_SIZE - 4);

    // 4. Дом, ящик продажи, лавка
    const h = BUILDINGS.house;
    const hx = h.c * TILE_SIZE;
    const hy = h.r * TILE_SIZE;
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
    ctx.fillStyle = state.minutes > 1080 || state.minutes < 360 ? '#f1c40f' : '#85c1e9';
    ctx.fillRect(hx + 28, hy + 80, 34, 34);

    const sb = BUILDINGS.shippingBin;
    ctx.fillStyle = '#8e562e';
    ctx.fillRect(sb.c * TILE_SIZE + 4, sb.r * TILE_SIZE + 6, sb.w * TILE_SIZE - 8, TILE_SIZE - 10);
    ctx.fillStyle = '#f1c40f';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('ПРОДАЖА', sb.c * TILE_SIZE + 14, sb.r * TILE_SIZE + 30);

    const st = BUILDINGS.shopStall;
    ctx.fillStyle = '#d35400';
    ctx.fillRect(st.c * TILE_SIZE, st.r * TILE_SIZE + 20, st.w * TILE_SIZE, st.h * TILE_SIZE - 20);
    for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#e74c3c' : '#ecf0f1';
        ctx.fillRect(st.c * TILE_SIZE + i * 24, st.r * TILE_SIZE, 24, 26);
    }
    ctx.fillStyle = '#fff';
    ctx.fillText('СЕМЕНА', st.c * TILE_SIZE + 42, st.r * TILE_SIZE + 55);

    // 5. Жители (NPC)
    state.npcs.forEach(npc => {
        drawCharacter(npc.x, npc.y, npc.shirtColor, npc.hairColor, false, 0, npc.name);
    });

    // 6. Игрок
    drawCharacter(state.player.x, state.player.y, '#2980b9', '#f1c40f', true, state.player.walkFrame);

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

    // 7. Деревья
    state.trees.forEach(t => {
        const tx = t.c * TILE_SIZE;
        const ty = t.r * TILE_SIZE;
        if (t.regrowDays > 0) {
            // Пенёк
            ctx.fillStyle = '#6e3b1e';
            ctx.fillRect(tx + 16, ty + 28, 16, 14);
            return;
        }
        if (t.shake > 0) t.shake -= 1;
        const shakeX = t.shake > 0 ? Math.sin(t.shake * 2) * 4 : 0;
        const sway = Math.sin(timestamp / 800 + t.swayOffset) * 2 + shakeX;

        ctx.fillStyle = '#6e3b1e';
        ctx.fillRect(tx + 16 + shakeX, ty + 10, 16, 34);
        ctx.fillStyle = '#27ae60';
        ctx.beginPath();
        ctx.arc(tx + 24 + sway, ty - 4, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2ecc71';
        ctx.beginPath();
        ctx.arc(tx + 18 + sway, ty - 10, 18, 0, Math.PI * 2);
        ctx.fill();
    });

    ctx.restore();

    // 8. Освещение дня и ночи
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

function drawCharacter(px, py, shirtColor, headTopColor, isPlayer, walkFrame, label = '') {
    const bob = Math.abs(Math.sin(walkFrame)) * 3;

    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(px + 24, py + 44, 14, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = shirtColor;
    ctx.fillRect(px + 14, py + 22 - bob, 20, 18);

    ctx.fillStyle = '#f5cba7';
    ctx.beginPath();
    ctx.arc(px + 24, py + 15 - bob, 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = headTopColor;
    if (isPlayer) {
        ctx.beginPath();
        ctx.ellipse(px + 24, py + 9 - bob, 16, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(px + 15, py + 2 - bob, 18, 7);
    } else {
        ctx.beginPath();
        ctx.arc(px + 24, py + 11 - bob, 11, Math.PI, 0);
        ctx.fill();
    }

    if (label) {
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(label, px + 24, py - 6);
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
