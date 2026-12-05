const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Конфигурация мира
const TILE_SIZE = 48;
const MAP_COLS = 36;
const MAP_ROWS = 26;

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

// Состояние игры
let state = {
    day: 1,
    minutes: 360, // 06:00 (в минутах от полуночи)
    money: 500,
    energy: 100,
    maxEnergy: 100,
    selectedSlot: 0,
    inventory: [
        { id: 'hoe', name: 'Мотыга', type: 'tool', icon: '⛏️', count: 1 },
        { id: 'can', name: 'Лейка', type: 'tool', icon: '💧', count: 1 },
        { id: 'scythe', name: 'Серп', type: 'tool', icon: '🌾', count: 1 },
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
        actionAnim: 0
    },
    farmTiles: {}, // ключ "col,row": { tilled, watered, crop, stage, daysGrown }
    trees: []
};

// Типы тайлов базовой карты: 0 = трава, 1 = вода, 2 = тропинка, 3 = песок
const baseMap = [];

function initMap() {
    for (let r = 0; r < MAP_ROWS; r++) {
        baseMap[r] = [];
        for (let c = 0; c < MAP_COLS; c++) {
            // Река внизу и пруд справа
            if (r >= MAP_ROWS - 3 || (r > 15 && c > 26 && c < 33 && r < 21)) {
                baseMap[r][c] = 1;
            } else if (r === MAP_ROWS - 4 || (r >= 14 && r <= 22 && c >= 25 && c <= 34 && baseMap[r][c] !== 1)) {
                baseMap[r][c] = 3;
            } else if ((c === 14 && r >= 8 && r <= 16) || (r === 12 && c >= 10 && c <= 22)) {
                baseMap[r][c] = 2;
            } else {
                baseMap[r][c] = 0;
            }
        }
    }

    // Генерация деревьев по краям
    const treeCoords = [
        [4, 4], [6, 3], [3, 8], [5, 14], [4, 19],
        [28, 4], [31, 6], [30, 10], [23, 5], [25, 8], [8, 19]
    ];
    state.trees = treeCoords.map(([c, r]) => ({ c, r, swayOffset: Math.random() * Math.PI * 2 }));
}

// Интерактивные объекты на карте
const BUILDINGS = {
    house: { c: 12, r: 4, w: 5, h: 4, doorC: 14, doorR: 8 },
    shippingBin: { c: 18, r: 7, w: 2, h: 1 },
    shopStall: { c: 21, r: 9, w: 3, h: 2 }
};

// Загрузка сохранения
function loadGame() {
    const saved = localStorage.getItem('cozy_valley_save');
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            state = { ...state, ...parsed };
        } catch (e) {
            console.warn('Ошибка чтения сохранения');
        }
    }
}

function saveGame() {
    localStorage.setItem('cozy_valley_save', JSON.stringify(state));
}

// Уведомления
function showToast(text) {
    const container = document.getElementById('toast-container');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    container.appendChild(el);
    setTimeout(() => el.remove(), 2500);
}

// Работа с инвентарем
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

function consumeSelectedItem(amount = 1) {
    const item = state.inventory[state.selectedSlot];
    if (!item) return;
    item.count -= amount;
    if (item.count <= 0) {
        state.inventory[state.selectedSlot] = null;
    }
    renderHotbar();
}

// Определение тайла перед игроком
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

// Проверка коллизий
function isBlocked(nextX, nextY) {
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
        if (baseMap[r][c] === 1) return true; // Вода

        // Дом
        const h = BUILDINGS.house;
        if (c >= h.c && c < h.c + h.w && r >= h.r && r < h.r + h.h) return true;

        // Ящик отгрузки
        const sb = BUILDINGS.shippingBin;
        if (c >= sb.c && c < sb.c + sb.w && r >= sb.r && r < sb.r + sb.h) return true;

        // Лавка семян
        const st = BUILDINGS.shopStall;
        if (c >= st.c && c < st.c + st.w && r >= st.r && r < st.r + st.h) return true;

        // Деревья
        for (const t of state.trees) {
            if (t.c === c && t.r === r) return true;
        }
    }
    return false;
}

// Использование инструмента или предмета
function useCurrentTool() {
    const { c, r } = getTargetTile();
    if (c < 0 || r < 0 || c >= MAP_COLS || r >= MAP_ROWS) return;

    const item = state.inventory[state.selectedSlot];
    const key = `${c},${r}`;
    const tile = state.farmTiles[key];

    state.player.actionAnim = 10;

    // Если в руках урожай — можно продать у ящика
    const sb = BUILDINGS.shippingBin;
    if (c >= sb.c && c < sb.c + sb.w && r >= sb.r && r < sb.r + sb.h) {
        if (item && item.type === 'crop') {
            const total = item.sellPrice * item.count;
            state.money += total;
            showToast(`Продано: ${item.name} (+${total} з.)`);
            state.inventory[state.selectedSlot] = null;
            renderHotbar();
            updateHUD();
            saveGame();
        } else {
            showToast('Возьмите урожай в руки, чтобы продать!');
        }
        return;
    }

    if (!item) return;

    // 1. Мотыга — вспашка
    if (item.id === 'hoe') {
        if (baseMap[r][c] === 0 && !tile) {
            if (!spendEnergy(3)) return;
            state.farmTiles[key] = { tilled: true, watered: false, crop: null, daysGrown: 0 };
        }
    }
    // 2. Лейка — полив
    else if (item.id === 'can') {
        if (tile && tile.tilled && !tile.watered) {
            if (!spendEnergy(2)) return;
            tile.watered = true;
        }
    }
    // 3. Семена — посадка
    else if (item.type === 'seed') {
        if (tile && tile.tilled && !tile.crop) {
            tile.crop = item.crop;
            tile.daysGrown = 0;
            consumeSelectedItem(1);
        }
    }
    // 4. Серп или сбор урожая
    else if (item.id === 'scythe') {
        if (tile && tile.crop) {
            const cropInfo = CROPS[tile.crop];
            if (tile.daysGrown >= cropInfo.daysToGrow) {
                const harvested = addItem({
                    id: `crop_${tile.crop}`,
                    name: cropInfo.name,
                    type: 'crop',
                    sellPrice: cropInfo.sellPrice,
                    icon: cropInfo.icon,
                    count: 1
                });
                if (harvested) {
                    showToast(`Собрано: ${cropInfo.name}!`);
                    tile.crop = null;
                    tile.daysGrown = 0;
                }
            } else {
                showToast('Урожай ещё не созрел');
            }
        }
    }
    saveGame();
}

// Взаимодействие (дверь дома, магазин, сбор созревшего урожая рукой)
function interact() {
    const { c, r } = getTargetTile();
    const key = `${c},${r}`;
    const tile = state.farmTiles[key];

    // Сбор урожая рукой без серпа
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

    // Дверь дома — сон до утра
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

function spendEnergy(amount) {
    if (state.energy < amount) {
        showToast('Мало энергии! Поспите в доме.');
        return false;
    }
    state.energy -= amount;
    updateHUD();
    return true;
}

// Переход на следующий день
function sleepNextDay() {
    state.day += 1;
    state.minutes = 360; // 06:00
    state.energy = state.maxEnergy;

    // Рост политых растений
    for (const key in state.farmTiles) {
        const tile = state.farmTiles[key];
        if (tile.crop && tile.watered) {
            tile.daysGrown += 1;
        }
        tile.watered = false; // Земля высыхает за ночь
    }

    showToast(`Наступил День ${state.day}! Энергия восстановлена.`);
    updateHUD();
    saveGame();
}

// Магазин
function openShop() {
    const modal = document.getElementById('shop-modal');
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
            if (state.money >= crop.seedPrice) {
                const added = addItem({
                    id: `seed_${cropKey}`,
                    name: crop.seedName,
                    type: 'seed',
                    crop: cropKey,
                    icon: crop.icon,
                    count: 1
                });
                if (added) {
                    state.money -= crop.seedPrice;
                    updateHUD();
                    openShop();
                    saveGame();
                }
            }
        };
        list.appendChild(row);
    });

    modal.classList.remove('hidden');
}

document.getElementById('close-shop').onclick = () => {
    document.getElementById('shop-modal').classList.add('hidden');
};

// Отрисовка интерфейса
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

// Управление с клавиатуры
const keys = {};
window.addEventListener('keydown', e => {
    keys[e.code] = true;
    if (e.code.startsWith('Digit')) {
        const idx = parseInt(e.code.replace('Digit', ''), 10) - 1;
        if (idx >= 0 && idx < state.inventory.length) {
            state.selectedSlot = idx;
            renderHotbar();
        }
    }
    if (e.code === 'Space') useCurrentTool();
    if (e.code === 'KeyE' || e.code === 'Enter') interact();
});
window.addEventListener('keyup', e => keys[e.code] = false);

// Клик мышью по канвасу
canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const camX = state.player.x - canvas.width / 2 + TILE_SIZE / 2;
    const camY = state.player.y - canvas.height / 2 + TILE_SIZE / 2;
    const worldX = e.clientX - rect.left + camX;
    const worldY = e.clientY - rect.top + camY;

    const clickC = Math.floor(worldX / TILE_SIZE);
    const clickR = Math.floor(worldY / TILE_SIZE);
    const playerC = Math.floor((state.player.x + TILE_SIZE / 2) / TILE_SIZE);
    const playerR = Math.floor((state.player.y + TILE_SIZE / 2) / TILE_SIZE);

    if (Math.abs(clickC - playerC) <= 1 && Math.abs(clickR - playerR) <= 1) {
        if (clickC > playerC) state.player.dir = 'right';
        else if (clickC < playerC) state.player.dir = 'left';
        else if (clickR > playerR) state.player.dir = 'down';
        else if (clickR < playerR) state.player.dir = 'up';

        interact();
        useCurrentTool();
    }
});

// Мобильный виртуальный джойстик
let joyVec = { x: 0, y: 0 };
const joyZone = document.getElementById('joystick-zone');
const joyStick = document.getElementById('joystick-stick');

joyZone.addEventListener('touchmove', e => {
    e.preventDefault();
    const touch = e.touches[0];
    const rect = joyZone.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    let dx = touch.clientX - centerX;
    let dy = touch.clientY - centerY;
    const dist = Math.hypot(dx, dy);
    const maxDist = 36;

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
    useCurrentTool();
});

document.getElementById('btn-interact').addEventListener('touchstart', e => {
    e.preventDefault();
    interact();
});

// Игровой цикл и отрисовка
let lastTime = 0;
let timeAccumulator = 0;

function update(dt) {
    // Ход игрового времени (1 сек реального времени = 10 игровых минут)
    timeAccumulator += dt;
    if (timeAccumulator >= 1000) {
        timeAccumulator = 0;
        state.minutes += 10;
        if (state.minutes >= 1440) { // Полночь — принудительный сон
            sleepNextDay();
        }
        updateHUD();
    }

    // Движение персонажа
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

        if (Math.abs(vx) > Math.abs(vy)) {
            state.player.dir = vx > 0 ? 'right' : 'left';
        } else {
            state.player.dir = vy > 0 ? 'down' : 'up';
        }

        if (!isBlocked(state.player.x + vx, state.player.y)) state.player.x += vx;
        if (!isBlocked(state.player.x, state.player.y + vy)) state.player.y += vy;

        state.player.walkFrame += 0.2;
    } else {
        state.player.walkFrame = 0;
    }

    if (state.player.actionAnim > 0) state.player.actionAnim--;
}

function drawWorld(timestamp) {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const camX = Math.floor(state.player.x - canvas.width / 2 + TILE_SIZE / 2);
    const camY = Math.floor(state.player.y - canvas.height / 2 + TILE_SIZE / 2);

    ctx.save();
    ctx.translate(-camX, -camY);

    // 1. Отрисовка земли и воды
    for (let r = 0; r < MAP_ROWS; r++) {
        for (let c = 0; c < MAP_COLS; c++) {
            const x = c * TILE_SIZE;
            const y = r * TILE_SIZE;
            const type = baseMap[r][c];

            if (type === 0) {
                ctx.fillStyle = (r + c) % 2 === 0 ? '#7ec850' : '#76c048';
                ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
                // Мелкие травинки
                if ((r * 7 + c * 13) % 5 === 0) {
                    ctx.fillStyle = '#5da135';
                    ctx.fillRect(x + 12, y + 16, 4, 8);
                    ctx.fillRect(x + 18, y + 18, 4, 6);
                }
            } else if (type === 1) {
                ctx.fillStyle = '#3498db';
                ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
                // Анимированные блики воды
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

    // 2. Вспаханные грядки и растения
    for (const key in state.farmTiles) {
        const [c, r] = key.split(',').map(Number);
        const tile = state.farmTiles[key];
        const x = c * TILE_SIZE;
        const y = r * TILE_SIZE;

        if (tile.tilled) {
            ctx.fillStyle = tile.watered ? '#5c3a21' : '#8d5b3c';
            ctx.fillRect(x + 3, y + 3, TILE_SIZE - 6, TILE_SIZE - 6);

            // Борозды
            ctx.fillStyle = tile.watered ? '#3e2514' : '#6e452b';
            ctx.fillRect(x + 8, y + 12, TILE_SIZE - 16, 4);
            ctx.fillRect(x + 8, y + 26, TILE_SIZE - 16, 4);
        }

        if (tile.crop) {
            const crop = CROPS[tile.crop];
            const progress = Math.min(1, tile.daysGrown / crop.daysToGrow);

            if (progress < 0.4) {
                // Семена / ростки
                ctx.fillStyle = '#2ecc71';
                ctx.beginPath();
                ctx.arc(x + 16, y + 24, 4, 0, Math.PI * 2);
                ctx.arc(x + 32, y + 24, 4, 0, Math.PI * 2);
                ctx.fill();
            } else if (progress < 1) {
                // Кустик
                ctx.fillStyle = crop.topColor;
                ctx.beginPath();
                ctx.arc(x + 24, y + 24, 13, 0, Math.PI * 2);
                ctx.fill();
            } else {
                // Созревший плод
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

    // 3. Подсветка целевого тайла перед игроком
    const target = getTargetTile();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(target.c * TILE_SIZE + 2, target.r * TILE_SIZE + 2, TILE_SIZE - 4, TILE_SIZE - 4);

    // 4. Дом фермера
    const h = BUILDINGS.house;
    const hx = h.c * TILE_SIZE;
    const hy = h.r * TILE_SIZE;
    // Стены
    ctx.fillStyle = '#e6b87d';
    ctx.fillRect(hx, hy + 40, h.w * TILE_SIZE, h.h * TILE_SIZE - 40);
    // Крыша
    ctx.fillStyle = '#c0392b';
    ctx.beginPath();
    ctx.moveTo(hx - 10, hy + 45);
    ctx.lineTo(hx + (h.w * TILE_SIZE) / 2, hy - 15);
    ctx.lineTo(hx + h.w * TILE_SIZE + 10, hy + 45);
    ctx.closePath();
    ctx.fill();
    // Дверь
    ctx.fillStyle = '#6e3b1e';
    ctx.fillRect(h.doorC * TILE_SIZE + 8, hy + h.h * TILE_SIZE - 44, 32, 44);
    // Окно (светится вечером)
    ctx.fillStyle = state.minutes > 1080 || state.minutes < 360 ? '#f1c40f' : '#85c1e9';
    ctx.fillRect(hx + 28, hy + 80, 34, 34);

    // 5. Ящик отгрузки (Shipping Bin)
    const sb = BUILDINGS.shippingBin;
    ctx.fillStyle = '#8e562e';
    ctx.fillRect(sb.c * TILE_SIZE + 4, sb.r * TILE_SIZE + 6, sb.w * TILE_SIZE - 8, TILE_SIZE - 10);
    ctx.fillStyle = '#f1c40f';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('ПРОДАЖА', sb.c * TILE_SIZE + 14, sb.r * TILE_SIZE + 30);

    // 6. Лавка семян
    const st = BUILDINGS.shopStall;
    ctx.fillStyle = '#d35400';
    ctx.fillRect(st.c * TILE_SIZE, st.r * TILE_SIZE + 20, st.w * TILE_SIZE, st.h * TILE_SIZE - 20);
    // Полосатый навес
    for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#e74c3c' : '#ecf0f1';
        ctx.fillRect(st.c * TILE_SIZE + i * 24, st.r * TILE_SIZE, 24, 26);
    }
    ctx.fillStyle = '#fff';
    ctx.fillText('СЕМЕНА', st.c * TILE_SIZE + 42, st.r * TILE_SIZE + 55);

    // 7. Персонаж
    drawPlayer();

    // 8. Деревья
    state.trees.forEach(t => {
        const tx = t.c * TILE_SIZE;
        const ty = t.r * TILE_SIZE;
        const sway = Math.sin(timestamp / 800 + t.swayOffset) * 2;

        // Ствол
        ctx.fillStyle = '#6e3b1e';
        ctx.fillRect(tx + 16, ty + 10, 16, 34);
        // Крона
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

    // 9. Освещение (Смена дня и ночи)
    let darkness = 0;
    if (state.minutes >= 1080) { // После 18:00 темнеет
        darkness = Math.min(0.65, ((state.minutes - 1080) / 360) * 0.65);
    } else if (state.minutes < 420) { // Рассвет с 06:00 до 07:00
        darkness = Math.max(0, ((420 - state.minutes) / 60) * 0.35);
    }

    if (darkness > 0) {
        ctx.fillStyle = `rgba(15, 23, 52, ${darkness})`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
}

function drawPlayer() {
    const px = state.player.x;
    const py = state.player.y;
    const bob = Math.abs(Math.sin(state.player.walkFrame)) * 3;

    // Тень
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(px + 24, py + 44, 14, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Тело (комбинезон)
    ctx.fillStyle = '#2980b9';
    ctx.fillRect(px + 14, py + 22 - bob, 20, 18);

    // Голова
    ctx.fillStyle = '#f5cba7';
    ctx.beginPath();
    ctx.arc(px + 24, py + 15 - bob, 11, 0, Math.PI * 2);
    ctx.fill();

    // Соломенная шляпа фермера
    ctx.fillStyle = '#f1c40f';
    ctx.beginPath();
    ctx.ellipse(px + 24, py + 9 - bob, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(px + 15, py + 2 - bob, 18, 7);
}

function gameLoop(timestamp) {
    const dt = timestamp - lastTime;
    lastTime = timestamp;

    update(dt);
    drawWorld(timestamp);

    requestAnimationFrame(gameLoop);
}

// Запуск игры
initMap();
loadGame();
renderHotbar();
updateHUD();
requestAnimationFrame(gameLoop);