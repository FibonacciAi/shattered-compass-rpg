(() => {
  'use strict';

  const SAVE_KEY = 'shattered-compass-save-v1';
  const WORLD_SIZE = 52;
  const VIEW_TILES = 11;
  const TILE = 64;
  const ATLAS_X = [11, 168, 320, 472, 625, 779, 933, 1086, 1243];
  const ATLAS_Y = [8, 198, 386, 578, 736, 899, 1058, 1241];

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const keyOf = (x, y) => `${x},${y}`;
  const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

  const canvas = $('#world');
  const ctx = canvas.getContext('2d');
  const mapCanvas = $('#map-canvas');
  const mapCtx = mapCanvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  mapCtx.imageSmoothingEnabled = false;

  const atlas = new Image();
  atlas.src = 'assets/asterra-atlas.png';
  let atlasReady = false;
  const spriteCache = new Map();

  const terrain = {
    grass:    { col: 0, row: 0, walk: true,  color: '#477f3f', name: 'sunlit grassland' },
    dark:     { col: 1, row: 0, walk: true,  color: '#294f36', name: 'long grass' },
    ocean:    { col: 2, row: 0, walk: false, color: '#174873', name: 'deep water' },
    shallows: { col: 3, row: 0, walk: false, color: '#3b8c9b', name: 'rocky shallows' },
    river:    { col: 4, row: 0, walk: false, color: '#247397', name: 'swift river' },
    mountain: { col: 5, row: 0, walk: false, color: '#625f5b', name: 'mountain' },
    snow:     { col: 6, row: 0, walk: false, color: '#b9c9cc', name: 'snow peak' },
    forest:   { col: 7, row: 0, walk: true,  color: '#174527', name: 'deep forest' },
    swamp:    { col: 0, row: 1, walk: true,  color: '#395343', name: 'mire' },
    desert:   { col: 1, row: 1, walk: true,  color: '#b28a48', name: 'red desert' },
    road:     { col: 2, row: 1, walk: true,  color: '#897354', name: 'old road' },
    bridge:   { col: 3, row: 1, walk: true,  color: '#84633e', name: 'stone bridge' },
    dungeon:  { col: 4, row: 1, walk: true,  color: '#343a3e', name: 'dungeon stone' },
    castle:   { col: 5, row: 1, walk: true,  color: '#716954', name: 'keep courtyard' },
    town:     { col: 6, row: 1, walk: true,  color: '#8b806c', name: 'town square' },
    lava:     { col: 7, row: 1, walk: false, color: '#8e3825', name: 'lava field' },
  };

  const locations = [
    { id: 'dawnkeep', name: 'Dawnkeep', x: 26, y: 25, col: 0, row: 2, kind: 'castle', blurb: 'Seat of the fractured realm.' },
    { id: 'greenbank', name: 'Greenbank', x: 13, y: 17, col: 1, row: 2, kind: 'village', blurb: 'A village beneath the elder pines.' },
    { id: 'glass-shrine', name: 'Shrine of Glass', x: 39, y: 13, col: 2, row: 2, kind: 'shrine', blurb: 'A silent sanctuary of truth.' },
    { id: 'gloam-cavern', name: 'Gloam Cavern', x: 8, y: 38, col: 3, row: 2, kind: 'cave', blurb: 'Warm breath rises from the dark.' },
    { id: 'moongate', name: 'Old Moongate', x: 31, y: 43, col: 4, row: 2, kind: 'gate', blurb: 'An ancient ring awaiting four lights.' },
    { id: 'westwatch', name: 'Westwatch', x: 43, y: 28, col: 5, row: 2, kind: 'keep', blurb: 'A lonely tower on the eastern road.' },
    { id: 'saltmere', name: 'Saltmere Dock', x: 39, y: 39, col: 6, row: 2, kind: 'dock', blurb: 'Weathered pilings above blue water.' },
    { id: 'ashen-tower', name: 'Ashen Tower', x: 24, y: 7, col: 7, row: 2, kind: 'ruin', blurb: 'A ruin above the snowline.' },
  ];

  const npcTemplates = [
    { id: 'rowan', name: 'Gatewarden Rowan', role: 'Keeper of Dawnkeep', x: 25, y: 26, col: 5, row: 3 },
    { id: 'mira', name: 'Mira', role: 'Ranger of Greenbank', x: 14, y: 17, col: 1, row: 3 },
    { id: 'orin', name: 'Orin', role: 'Scholar of Glass', x: 39, y: 14, col: 2, row: 3 },
    { id: 'alia', name: 'Sister Alia', role: 'Healer of Westwatch', x: 42, y: 28, col: 3, row: 3 },
    { id: 'pell', name: 'Old Pell', role: 'Greenbank Elder', x: 12, y: 17, col: 7, row: 3 },
    { id: 'sable', name: 'Sable', role: 'Saltmere Ferrier', x: 39, y: 38, col: 4, row: 3 },
  ];

  const enemyTypes = {
    wolf:     { name: 'Gloam Wolf', col: 0, row: 4, hp: 18, attack: 5, color: '#89919b', gold: 3 },
    skeleton: { name: 'Restless Guard', col: 1, row: 4, hp: 24, attack: 6, color: '#d2ccb5', gold: 5 },
    serpent:  { name: 'Marsh Serpent', col: 2, row: 4, hp: 20, attack: 5, color: '#6fa565', gold: 4 },
    troll:    { name: 'Stone Troll', col: 3, row: 4, hp: 42, attack: 9, color: '#6d8149', gold: 12 },
    wisp:     { name: 'Moon Wisp', col: 4, row: 4, hp: 16, attack: 7, color: '#69c9ed', gold: 7 },
    daemon:   { name: 'Ash Daemon', col: 5, row: 4, hp: 54, attack: 11, color: '#b64f38', gold: 18 },
    sea:      { name: 'Reef Drake', col: 6, row: 4, hp: 32, attack: 8, color: '#45989c', gold: 9 },
    brigand:  { name: 'Road Brigand', col: 7, row: 4, hp: 26, attack: 7, color: '#9d7650', gold: 8 },
  };

  const partyTemplates = {
    hero: { id: 'hero', name: 'Aren', role: 'Wayfarer', col: 0, row: 3, hp: 48, maxHp: 48, mp: 18, maxMp: 18 },
    mira: { id: 'mira', name: 'Mira', role: 'Ranger', col: 1, row: 3, hp: 38, maxHp: 38, mp: 8, maxMp: 8 },
    orin: { id: 'orin', name: 'Orin', role: 'Mage', col: 2, row: 3, hp: 29, maxHp: 29, mp: 30, maxMp: 30 },
    alia: { id: 'alia', name: 'Alia', role: 'Healer', col: 3, row: 3, hp: 34, maxHp: 34, mp: 28, maxMp: 28 },
  };

  const hiddenCaches = [
    { id: 'road-cache', x: 18, y: 29, item: 'food', count: 2, text: 'Beneath a loose roadstone: two wrapped travel loaves.' },
    { id: 'pine-cache', x: 17, y: 14, item: 'potion', count: 1, text: 'A stoppered red cordial rests inside a hollow root.' },
    { id: 'marsh-cache', x: 9, y: 34, item: 'moonstone', count: 1, text: 'Cold blue light answers your hand beneath the mud.' },
    { id: 'desert-cache', x: 44, y: 35, item: 'gold', count: 24, text: 'A weathered purse holds twenty-four crowns.' },
    { id: 'tower-cache', x: 23, y: 9, item: 'potion', count: 2, text: 'Two intact restoratives survived the tower fire.' },
  ];

  const itemInfo = {
    food: { label: 'Food', glyph: '◒', help: 'Restores 5 health to each companion.' },
    potion: { label: 'Tonic', glyph: '⚗', help: 'Restores 22 health to the most wounded companion.' },
    torch: { label: 'Torch', glyph: '♨', help: 'Reveals a wide area around the party.' },
    moonstone: { label: 'Moonstone', glyph: '◈', help: 'A fragment of old celestial glass.' },
    key: { label: 'Key', glyph: '⚿', help: 'Opens old mechanisms.' },
  };

  let world = [];
  let state = null;
  let toastTimer = 0;
  let lastFrame = 0;
  let soundEnabled = false;
  let audioContext = null;

  function seededRandom(seed) {
    let value = seed >>> 0;
    return () => {
      value += 0x6D2B79F5;
      let t = value;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hash2d(x, y, seed = 91) {
    let n = x * 374761393 + y * 668265263 + seed * 1442695041;
    n = (n ^ (n >> 13)) * 1274126177;
    return ((n ^ (n >> 16)) >>> 0) / 4294967295;
  }

  function buildWorld() {
    world = Array.from({ length: WORLD_SIZE }, () => Array(WORLD_SIZE).fill('grass'));
    for (let y = 0; y < WORLD_SIZE; y += 1) {
      for (let x = 0; x < WORLD_SIZE; x += 1) {
        const edge = Math.min(x, y, WORLD_SIZE - 1 - x, WORLD_SIZE - 1 - y);
        const n = hash2d(x, y);
        let tile = n > 0.69 ? 'dark' : 'grass';
        if (edge < 2) tile = 'ocean';
        else if (edge === 2 && n > 0.22) tile = 'shallows';
        else if (y < 11 && x > 16 && x < 37) tile = n > 0.48 ? 'snow' : 'mountain';
        else if (x < 11 && y > 29) tile = n > 0.58 ? 'swamp' : 'dark';
        else if (x > 35 && y > 31) tile = n > 0.23 ? 'desert' : 'grass';
        else if (n > 0.78) tile = 'forest';
        else if (n > 0.68 && x < 34) tile = 'dark';
        world[y][x] = tile;
      }
    }

    // A north-south river divides the realm and creates a meaningful bridge crossing.
    for (let y = 11; y < 42; y += 1) {
      const x = 31 + Math.round(Math.sin(y * 0.47) * 1.3);
      world[y][x] = 'river';
      if (hash2d(x, y, 17) > 0.72 && x + 1 < WORLD_SIZE - 2) world[y][x + 1] = 'river';
    }

    const road = (from, to) => {
      let { x, y } = from;
      let guard = 0;
      while ((x !== to.x || y !== to.y) && guard < 300) {
        guard += 1;
        const horizontal = x !== to.x && (y === to.y || hash2d(x, y, guard) > 0.42);
        if (horizontal) x += Math.sign(to.x - x);
        else if (y !== to.y) y += Math.sign(to.y - y);
        if (world[y][x] === 'river') world[y][x] = 'bridge';
        else if (!['ocean', 'shallows'].includes(world[y][x])) world[y][x] = 'road';
      }
    };

    const byId = (id) => locations.find((place) => place.id === id);
    road({ x: 17, y: 29 }, byId('dawnkeep'));
    road(byId('dawnkeep'), byId('greenbank'));
    road(byId('dawnkeep'), byId('glass-shrine'));
    road(byId('dawnkeep'), byId('westwatch'));
    road(byId('westwatch'), byId('saltmere'));
    road(byId('dawnkeep'), byId('moongate'));
    road(byId('greenbank'), byId('gloam-cavern'));

    for (const place of locations) {
      for (let oy = -1; oy <= 1; oy += 1) {
        for (let ox = -1; ox <= 1; ox += 1) {
          const x = place.x + ox;
          const y = place.y + oy;
          if (x > 2 && y > 2 && x < WORLD_SIZE - 3 && y < WORLD_SIZE - 3 && !['road', 'bridge'].includes(world[y][x])) {
            world[y][x] = place.kind === 'dock' ? 'town' : 'grass';
          }
        }
      }
    }
  }

  function makeEnemies() {
    const random = seededRandom(44129);
    const pool = ['wolf', 'wolf', 'skeleton', 'serpent', 'wisp', 'brigand', 'troll'];
    const enemies = [];
    for (let i = 0; i < 20; i += 1) {
      let x;
      let y;
      let attempts = 0;
      do {
        x = 4 + Math.floor(random() * (WORLD_SIZE - 8));
        y = 4 + Math.floor(random() * (WORLD_SIZE - 8));
        attempts += 1;
      } while ((!terrain[world[y][x]].walk || locations.some((p) => distance({ x, y }, p) < 4) || distance({ x, y }, { x: 17, y: 29 }) < 7) && attempts < 200);
      const type = pool[Math.floor(random() * pool.length)];
      enemies.push({ id: `enemy-${i}`, type, x, y, hp: enemyTypes[type].hp, alive: true, stagger: Math.floor(random() * 3) });
    }
    return enemies;
  }

  function defaultState() {
    return {
      version: 1,
      player: { x: 17, y: 29, facing: 'right' },
      party: [{ ...partyTemplates.hero }],
      virtues: { Truth: 5, Courage: 5, Compassion: 5, Balance: 5 },
      fragments: [],
      inventory: { food: 4, potion: 2, torch: 2, moonstone: 0, key: 0 },
      gold: 18,
      day: 1,
      turn: 0,
      discovered: [],
      visited: [],
      foundCaches: [],
      flags: {},
      mode: 'explore',
      enemies: makeEnemies(),
      messages: [
        { text: 'You wake beside the old east road. Dawnkeep glints beyond the trees.', tone: 'gold' },
        { text: 'The compass at your breast has four darkened points.' },
      ],
    };
  }

  function normalizeLoadedState(saved) {
    const fresh = defaultState();
    const loaded = { ...fresh, ...saved };
    loaded.player = { ...fresh.player, ...(saved.player || {}) };
    loaded.virtues = { ...fresh.virtues, ...(saved.virtues || {}) };
    loaded.inventory = { ...fresh.inventory, ...(saved.inventory || {}) };
    loaded.flags = { ...(saved.flags || {}) };
    loaded.party = (saved.party || fresh.party).map((member) => ({ ...(partyTemplates[member.id] || member), ...member }));
    loaded.enemies = Array.isArray(saved.enemies) ? saved.enemies : fresh.enemies;
    loaded.mode = 'explore';
    return loaded;
  }

  function prepareSprite(col, row) {
    const cacheKey = `${col}:${row}`;
    if (spriteCache.has(cacheKey)) return spriteCache.get(cacheKey);
    const sx = ATLAS_X[col] + 4;
    const sy = ATLAS_Y[row] + 4;
    const sw = ATLAS_X[col + 1] - ATLAS_X[col] - 8;
    const sh = ATLAS_Y[row + 1] - ATLAS_Y[row] - 8;
    const offscreen = document.createElement('canvas');
    offscreen.width = Math.max(1, Math.floor(sw));
    offscreen.height = Math.max(1, Math.floor(sh));
    const offCtx = offscreen.getContext('2d', { willReadFrequently: true });
    offCtx.imageSmoothingEnabled = false;
    offCtx.drawImage(atlas, sx, sy, sw, sh, 0, 0, offscreen.width, offscreen.height);
    try {
      const pixels = offCtx.getImageData(0, 0, offscreen.width, offscreen.height);
      const data = pixels.data;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const looksLikeBackdrop = r < 26 && g < 39 && b < 63 && b > r * 1.15;
        const looksLikeDivider = r > 115 && g > 55 && g < 145 && b < 70;
        if (looksLikeBackdrop || looksLikeDivider) data[i + 3] = 0;
      }
      offCtx.putImageData(pixels, 0, 0);
    } catch (_) {
      // The original atlas remains usable if a browser disallows pixel reads.
    }
    spriteCache.set(cacheKey, offscreen);
    return offscreen;
  }

  function drawAtlasTile(target, col, row, dx, dy, dw, dh, variant = 0) {
    if (!atlasReady) {
      target.fillStyle = '#203a43';
      target.fillRect(dx, dy, dw, dh);
      return;
    }
    const cellW = ATLAS_X[col + 1] - ATLAS_X[col];
    const cellH = ATLAS_Y[row + 1] - ATLAS_Y[row];
    const square = Math.min(cellW - 18, cellH - 30);
    const sx = ATLAS_X[col] + (cellW - square) / 2 + ((variant % 3) - 1) * 1.5;
    const sy = ATLAS_Y[row] + (cellH - square) / 2 + ((variant % 2) ? 1.5 : -1.5);
    target.drawImage(atlas, sx, sy, square, square, dx, dy, dw, dh);
  }

  function drawSprite(target, col, row, dx, dy, dw, dh, alpha = 1) {
    if (!atlasReady || row >= ATLAS_Y.length - 1) return;
    const sprite = prepareSprite(col, row);
    target.save();
    target.globalAlpha = alpha;
    target.drawImage(sprite, dx, dy, dw, dh);
    target.restore();
  }

  function revealAround(x, y, radius = 5) {
    const seen = new Set(state.discovered);
    for (let oy = -radius; oy <= radius; oy += 1) {
      for (let ox = -radius; ox <= radius; ox += 1) {
        if (Math.hypot(ox, oy) <= radius + 0.4) {
          const px = x + ox;
          const py = y + oy;
          if (px >= 0 && py >= 0 && px < WORLD_SIZE && py < WORLD_SIZE) seen.add(keyOf(px, py));
        }
      }
    }
    state.discovered = [...seen];
    for (const place of locations) {
      if (distance(state.player, place) <= 5 && !state.visited.includes(`seen:${place.id}`)) {
        state.visited.push(`seen:${place.id}`);
        addMessage(`${place.name} appears on your chart.`, 'gold');
      }
    }
  }

  function drawWorld(time = 0) {
    if (!state) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const half = Math.floor(VIEW_TILES / 2);
    const originX = state.player.x - half;
    const originY = state.player.y - half;
    const discovered = new Set(state.discovered);

    for (let vy = 0; vy < VIEW_TILES; vy += 1) {
      for (let vx = 0; vx < VIEW_TILES; vx += 1) {
        const wx = originX + vx;
        const wy = originY + vy;
        const dx = vx * TILE;
        const dy = vy * TILE;
        if (wx < 0 || wy < 0 || wx >= WORLD_SIZE || wy >= WORLD_SIZE) {
          ctx.fillStyle = '#02070c';
          ctx.fillRect(dx, dy, TILE, TILE);
          continue;
        }
        const type = terrain[world[wy][wx]];
        const flip = hash2d(wx, wy, 55) > 0.5;
        ctx.save();
        if (flip) {
          ctx.translate(dx + TILE, dy);
          ctx.scale(-1, 1);
          drawAtlasTile(ctx, type.col, type.row, 0, 0, TILE, TILE, Math.floor(hash2d(wx, wy) * 6));
        } else {
          drawAtlasTile(ctx, type.col, type.row, dx, dy, TILE, TILE, Math.floor(hash2d(wx, wy) * 6));
        }
        ctx.restore();
        ctx.fillStyle = 'rgba(3, 10, 17, .09)';
        ctx.fillRect(dx, dy, TILE, TILE);
        ctx.strokeStyle = 'rgba(239, 220, 174, .035)';
        ctx.strokeRect(dx + .5, dy + .5, TILE - 1, TILE - 1);
        if (!discovered.has(keyOf(wx, wy))) {
          ctx.fillStyle = 'rgba(2, 8, 14, .7)';
          ctx.fillRect(dx, dy, TILE, TILE);
        }
      }
    }

    for (const place of locations) {
      const vx = place.x - originX;
      const vy = place.y - originY;
      if (vx < -1 || vy < -1 || vx > VIEW_TILES || vy > VIEW_TILES) continue;
      if (!discovered.has(keyOf(place.x, place.y)) && distance(state.player, place) > 3) continue;
      const bob = Math.sin(time / 700 + place.x) * 1.2;
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,.65)';
      ctx.shadowBlur = 7;
      ctx.shadowOffsetY = 4;
      drawSprite(ctx, place.col, place.row, vx * TILE - 5, vy * TILE - 16 + bob, TILE + 10, TILE + 16);
      ctx.restore();
    }

    for (const npc of activeNpcs()) {
      const vx = npc.x - originX;
      const vy = npc.y - originY;
      if (vx < 0 || vy < 0 || vx >= VIEW_TILES || vy >= VIEW_TILES) continue;
      const bob = Math.sin(time / 310 + npc.x) * 1.4;
      drawShadow(vx * TILE + TILE / 2, vy * TILE + TILE - 9, 15, 7);
      drawSprite(ctx, npc.col, npc.row, vx * TILE + 7, vy * TILE - 2 + bob, 50, 66);
      if (distance(state.player, npc) <= 1) drawInteractionMark(vx * TILE + 32, vy * TILE - 2 + bob, '!');
    }

    for (const enemy of state.enemies) {
      if (!enemy.alive) continue;
      const vx = enemy.x - originX;
      const vy = enemy.y - originY;
      if (vx < 0 || vy < 0 || vx >= VIEW_TILES || vy >= VIEW_TILES) continue;
      const data = enemyTypes[enemy.type];
      const bob = Math.sin(time / 250 + enemy.x * 1.4) * 2;
      drawShadow(vx * TILE + TILE / 2, vy * TILE + TILE - 8, 17, 7);
      drawSprite(ctx, data.col, data.row, vx * TILE + 3, vy * TILE - 5 + bob, 58, 69);
      if (distance(state.player, enemy) <= 2) {
        const ratio = clamp(enemy.hp / data.hp, 0, 1);
        ctx.fillStyle = 'rgba(2,7,12,.8)';
        ctx.fillRect(vx * TILE + 11, vy * TILE + 4, 42, 4);
        ctx.fillStyle = ratio > .4 ? '#c06954' : '#f06a5e';
        ctx.fillRect(vx * TILE + 11, vy * TILE + 4, 42 * ratio, 4);
      }
    }

    const px = half * TILE;
    const py = half * TILE;
    const pulse = 0.5 + Math.sin(time / 280) * 0.12;
    ctx.save();
    ctx.strokeStyle = `rgba(255, 224, 139, ${pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(px + TILE / 2, py + TILE - 7, 23, 11, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    drawShadow(px + TILE / 2, py + TILE - 8, 18, 8);
    const playerBob = Math.sin(time / 260) * 1.3;
    drawSprite(ctx, 0, 3, px + 3, py - 7 + playerBob, 58, 72);

    drawCompassRose();
    drawLocationLabel();
  }

  function drawShadow(x, y, rx, ry) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.43)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawInteractionMark(x, y, label) {
    ctx.save();
    ctx.fillStyle = '#f5d27c';
    ctx.strokeStyle = '#38200f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#201306';
    ctx.font = '700 11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y + .5);
    ctx.restore();
  }

  function drawCompassRose() {
    const x = canvas.width - 34;
    const y = 35;
    ctx.save();
    ctx.globalAlpha = .82;
    ctx.fillStyle = 'rgba(3,10,17,.78)';
    ctx.strokeStyle = 'rgba(226,184,92,.65)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e2b85c';
    ctx.beginPath();
    ctx.moveTo(x, y - 16);
    ctx.lineTo(x + 5, y + 3);
    ctx.lineTo(x, y);
    ctx.lineTo(x - 5, y + 3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e8dcc0';
    ctx.font = '700 8px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('N', x, y - 24);
    ctx.restore();
  }

  function drawLocationLabel() {
    const place = locations.find((p) => distance(state.player, p) <= 1);
    if (!place) return;
    const text = place.name;
    ctx.save();
    ctx.font = '600 12px Cinzel, Georgia, serif';
    const width = ctx.measureText(text).width + 26;
    const x = (canvas.width - width) / 2;
    ctx.fillStyle = 'rgba(3, 10, 17, .88)';
    ctx.strokeStyle = 'rgba(226, 184, 92, .6)';
    ctx.fillRect(x, 14, width, 29);
    ctx.strokeRect(x + .5, 14.5, width - 1, 28);
    ctx.fillStyle = '#f5e6c1';
    ctx.textAlign = 'center';
    ctx.fillText(text, canvas.width / 2, 33);
    ctx.restore();
  }

  function renderLoop(time) {
    if (time - lastFrame > 28) {
      drawWorld(time);
      lastFrame = time;
    }
    requestAnimationFrame(renderLoop);
  }

  function activeNpcs() {
    return npcTemplates.filter((npc) => {
      if (npc.id === 'mira' && state?.party.some((member) => member.id === 'mira')) return false;
      if (npc.id === 'orin' && state?.party.some((member) => member.id === 'orin')) return false;
      if (npc.id === 'alia' && state?.party.some((member) => member.id === 'alia')) return false;
      return true;
    });
  }

  function isOverlayOpen() {
    return !$('#dialogue-panel').hidden || !$('#map-panel').hidden || !$('#help-panel').hidden;
  }

  function attemptMove(dx, dy) {
    if (!state || isOverlayOpen()) return;
    if (state.mode === 'attack') {
      attackDirection(dx, dy);
      return;
    }
    const target = { x: state.player.x + dx, y: state.player.y + dy };
    state.player.facing = dx < 0 ? 'left' : dx > 0 ? 'right' : dy < 0 ? 'up' : 'down';
    if (target.x < 0 || target.y < 0 || target.x >= WORLD_SIZE || target.y >= WORLD_SIZE) {
      addMessage('The world falls away into unnavigable sea.');
      tone('blocked');
      return;
    }
    const enemy = state.enemies.find((candidate) => candidate.alive && candidate.x === target.x && candidate.y === target.y);
    if (enemy) {
      state.mode = 'attack';
      updateModeBanner(`Battle: ${enemyTypes[enemy.type].name}`);
      attackDirection(dx, dy);
      return;
    }
    const tile = terrain[world[target.y][target.x]];
    if (!tile.walk) {
      addMessage(`The ${tile.name} bars your way.`);
      showToast(`${tile.name} — impassable`);
      tone('blocked');
      return;
    }
    state.player.x = target.x;
    state.player.y = target.y;
    advanceTurn();
    revealAround(target.x, target.y);
    inspectCurrentTile();
    enemyPhase();
    updateAll();
    tone('step');
  }

  function advanceTurn(amount = 1) {
    state.turn += amount;
    state.day = 1 + Math.floor(state.turn / 96);
    if (state.turn > 0 && state.turn % 30 === 0) {
      for (const member of state.party) member.mp = clamp(member.mp + 1, 0, member.maxMp);
    }
  }

  function inspectCurrentTile() {
    const npc = activeNpcs().find((person) => distance(state.player, person) <= 1);
    const place = locations.find((candidate) => distance(state.player, candidate) <= 1);
    const enemy = nearestLivingEnemy(2);
    if (npc) showToast(`T — Talk to ${npc.name}`);
    else if (place) showToast(`E — Enter ${place.name}`);
    else if (enemy) showToast(`F — Ready an attack`);
    else showToast(terrain[world[state.player.y][state.player.x]].name);
  }

  function nearestLivingEnemy(radius = 1) {
    return state.enemies
      .filter((enemy) => enemy.alive && distance(state.player, enemy) <= radius)
      .sort((a, b) => distance(state.player, a) - distance(state.player, b))[0];
  }

  function enemyPhase() {
    if (isSanctuary(state.player.x, state.player.y)) return;
    const occupied = new Set(state.enemies.filter((enemy) => enemy.alive).map((enemy) => keyOf(enemy.x, enemy.y)));
    for (const enemy of state.enemies) {
      if (!enemy.alive) continue;
      const range = distance(state.player, enemy);
      if (range === 1) {
        enemyStrike(enemy);
        continue;
      }
      if (range > 7) continue;
      enemy.stagger = (enemy.stagger + 1) % 2;
      if (enemy.stagger !== 0) continue;
      const options = [];
      const dx = Math.sign(state.player.x - enemy.x);
      const dy = Math.sign(state.player.y - enemy.y);
      if (Math.abs(state.player.x - enemy.x) >= Math.abs(state.player.y - enemy.y)) {
        options.push([dx, 0], [0, dy]);
      } else {
        options.push([0, dy], [dx, 0]);
      }
      options.push([0, 0]);
      occupied.delete(keyOf(enemy.x, enemy.y));
      for (const [ox, oy] of options) {
        const nx = enemy.x + ox;
        const ny = enemy.y + oy;
        if (nx < 1 || ny < 1 || nx >= WORLD_SIZE - 1 || ny >= WORLD_SIZE - 1) continue;
        if (!terrain[world[ny][nx]].walk || occupied.has(keyOf(nx, ny)) || (nx === state.player.x && ny === state.player.y) || isSanctuary(nx, ny)) continue;
        enemy.x = nx;
        enemy.y = ny;
        break;
      }
      occupied.add(keyOf(enemy.x, enemy.y));
    }
  }

  function isSanctuary(x, y) {
    return locations.some((place) => ['castle', 'village', 'shrine', 'keep'].includes(place.kind) && distance({ x, y }, place) <= 1);
  }

  function enemyStrike(enemy) {
    const data = enemyTypes[enemy.type];
    const target = state.party.reduce((lowest, member) => (member.hp < lowest.hp ? member : lowest), state.party[0]);
    const guard = state.flags.guarding ? 3 : 0;
    const damage = Math.max(1, data.attack - guard + Math.floor(Math.random() * 4) - 1);
    target.hp = Math.max(0, target.hp - damage);
    addMessage(`${data.name} strikes ${target.name} for ${damage}.`, 'danger');
    tone('hurt');
    state.flags.guarding = false;
    if (target.hp <= 0) addMessage(`${target.name} falls!`, 'danger');
    if (state.party.every((member) => member.hp <= 0)) handleDefeat();
  }

  function attackAction() {
    if (!state || isOverlayOpen()) return;
    const enemy = nearestLivingEnemy(1);
    if (enemy) {
      attackEnemy(enemy);
      return;
    }
    state.mode = state.mode === 'attack' ? 'explore' : 'attack';
    updateModeBanner(state.mode === 'attack' ? 'Attack — choose a direction' : '');
    if (state.mode === 'attack') addMessage('Choose a direction for the party’s attack.');
  }

  function attackDirection(dx, dy) {
    const x = state.player.x + dx;
    const y = state.player.y + dy;
    const enemy = state.enemies.find((candidate) => candidate.alive && candidate.x === x && candidate.y === y);
    state.mode = 'explore';
    updateModeBanner('');
    if (!enemy) {
      addMessage('Your weapons cut only air.');
      tone('blocked');
      return;
    }
    attackEnemy(enemy);
  }

  function attackEnemy(enemy) {
    const data = enemyTypes[enemy.type];
    const conscious = state.party.filter((member) => member.hp > 0);
    const base = 5 + conscious.length * 3 + Math.floor(Math.random() * 7);
    const courageBonus = Math.floor(state.virtues.Courage / 15);
    const damage = base + courageBonus;
    enemy.hp -= damage;
    addMessage(`Your fellowship hits ${data.name} for ${damage}.`, 'good');
    tone('attack');
    advanceTurn();
    if (enemy.hp <= 0) {
      enemy.alive = false;
      state.gold += data.gold;
      addMessage(`${data.name} is vanquished. You recover ${data.gold} crowns.`, 'gold');
      if (enemy.id === 'courage-guardian' && !state.fragments.includes('Courage')) {
        state.fragments.push('Courage');
        state.virtues.Courage = clamp(state.virtues.Courage + 22, 0, 100);
        addMessage('The red point of the compass blazes awake: Courage restored.', 'gold');
        openNarrative('The Ember Point', 'The cavern guardian collapses into harmless stones. From its heart rises the ember point of the compass, warm but unburning.', [
          { label: 'Take the ember point', action: closeOverlays },
        ], 5, 4);
      }
    } else {
      enemyStrike(enemy);
    }
    updateAll();
  }

  function handleDefeat() {
    addMessage('Darkness takes the road. Dawnkeep’s healers find you before the end.', 'danger');
    state.player.x = 26;
    state.player.y = 26;
    state.gold = Math.max(0, state.gold - 10);
    for (const member of state.party) {
      member.hp = Math.max(1, Math.ceil(member.maxHp * .55));
      member.mp = Math.ceil(member.maxMp * .5);
    }
    state.mode = 'explore';
    revealAround(state.player.x, state.player.y);
    saveGame(false);
  }

  function talkAction() {
    if (!state || isOverlayOpen()) return;
    const npc = activeNpcs().find((person) => distance(state.player, person) <= 1);
    if (!npc) {
      addMessage('No one nearby answers.');
      showToast('No one is close enough to talk');
      return;
    }
    openNpcDialogue(npc);
    tone('open');
  }

  function openNpcDialogue(npc) {
    if (npc.id === 'rowan') {
      if (!state.flags.compassQuest) {
        openDialogue(npc, 'You carry the broken compass. Regent Elowen feared it lost. Four points once answered to Truth, Courage, Compassion, and Balance. Will you wake them again?', [
          {
            label: 'I give my word. I will restore it.',
            action: () => {
              state.flags.compassQuest = true;
              state.virtues.Truth = clamp(state.virtues.Truth + 8, 0, 100);
              addMessage('Quest begun: restore the four points of the Shattered Compass.', 'gold');
              openDialogue(npc, 'Then begin with deeds, not proclamations. Greenbank hungers. The Glass Shrine waits. Gloam Cavern tests the bold. The Old Moongate judges the whole.', [
                { label: 'I understand.', action: closeOverlays },
              ]);
              updateAll();
            },
          },
          { label: 'Tell me first what danger follows.', action: () => openDialogue(npc, 'Without the compass, old roads bend, moon-gates fail, and fearful hearts turn against each other. The danger is not one enemy. It is a realm losing its direction.', [{ label: 'Then I will help.', action: () => { state.flags.compassQuest = true; state.virtues.Truth += 5; closeOverlays(); updateAll(); } }]) },
          { label: 'Not yet.', action: closeOverlays },
        ]);
      } else if (state.fragments.length === 4) {
        openEnding(npc);
      } else {
        openDialogue(npc, `The compass shows ${state.fragments.length} awakened point${state.fragments.length === 1 ? '' : 's'}. ${questHint()}`, [
          { label: 'I will continue.', action: closeOverlays },
          { label: 'Rest here and tend our wounds.', action: () => { healParty(999); closeOverlays(); addMessage('Dawnkeep’s healers restore the fellowship.', 'good'); updateAll(); } },
        ]);
      }
      return;
    }

    if (npc.id === 'mira') {
      if (!state.flags.greenbankHelped) {
        openDialogue(npc, 'Three families reached us from the burned north road. Our stores will not last the week. We need food more than speeches.', [
          {
            label: 'Share two travel loaves with the families.',
            disabled: state.inventory.food < 2,
            action: () => {
              state.inventory.food -= 2;
              state.flags.greenbankHelped = true;
              if (!state.fragments.includes('Compassion')) state.fragments.push('Compassion');
              state.virtues.Compassion = clamp(state.virtues.Compassion + 24, 0, 100);
              recruit('mira');
              openDialogue(npc, 'You gave what you might need yourself. That is rarer than charity from abundance. The green point wakes—and I will guide you through the wild.', [
                { label: 'Welcome to the fellowship.', action: closeOverlays },
              ]);
              addMessage('The green compass point awakens: Compassion restored.', 'gold');
              updateAll();
            },
          },
          {
            label: 'Give ten crowns for supplies.',
            disabled: state.gold < 10,
            action: () => {
              state.gold -= 10;
              state.inventory.food += 2;
              state.virtues.Compassion = clamp(state.virtues.Compassion + 8, 0, 100);
              openDialogue(npc, 'It helps, and I thank you. Yet merchants cannot sell what the road does not bring. If you find spare food, remember us.', [{ label: 'I will.', action: closeOverlays }]);
              updateAll();
            },
          },
          { label: 'I cannot spare anything.', action: closeOverlays },
        ]);
      } else {
        openDialogue(npc, 'The village fires burn steadily tonight. Whatever comes next, Greenbank remembers.', [{ label: 'Farewell.', action: closeOverlays }]);
      }
      return;
    }

    if (npc.id === 'orin') {
      if (!state.fragments.includes('Truth')) {
        openDialogue(npc, 'The shrine asks a simple question that pride makes difficult: what guides a hero when no witness watches?', [
          {
            label: 'Truth—the same answer in darkness or daylight.',
            action: () => {
              state.fragments.push('Truth');
              state.virtues.Truth = clamp(state.virtues.Truth + 24, 0, 100);
              recruit('orin');
              openDialogue(npc, 'The glass does not flatter you; it clarifies you. The silver point wakes. My studies belong on the road now.', [{ label: 'Join us, Orin.', action: closeOverlays }]);
              addMessage('The silver compass point awakens: Truth restored.', 'gold');
              updateAll();
            },
          },
          { label: 'Reputation—so others remember the deed.', action: () => { state.virtues.Truth = clamp(state.virtues.Truth - 2, 0, 100); openDialogue(npc, 'Reputation requires an audience. The shrine asks what remains when none can applaud.', [{ label: 'Let me reconsider.', action: () => openNpcDialogue(npc) }]); updateAll(); } },
          { label: 'Victory—the result makes the method worthy.', action: () => { state.virtues.Balance = clamp(state.virtues.Balance - 2, 0, 100); openDialogue(npc, 'A victory bought by falsehood inherits its weakness. Think again.', [{ label: 'I will.', action: closeOverlays }]); updateAll(); } },
        ]);
      } else {
        openDialogue(npc, 'Silver glass remembers every honest answer. It also remembers the kind silence that lets another keep their dignity.', [{ label: 'I will remember.', action: closeOverlays }]);
      }
      return;
    }

    if (npc.id === 'alia') {
      if (state.fragments.includes('Courage')) {
        openDialogue(npc, 'Courage brought you through Gloam Cavern. Mercy must bring you home. I can keep this fellowship standing, if you will have me.', [
          { label: 'Join us, Alia.', action: () => { recruit('alia'); state.virtues.Balance = clamp(state.virtues.Balance + 6, 0, 100); closeOverlays(); updateAll(); } },
          { label: 'Westwatch needs you more.', action: () => { state.virtues.Compassion = clamp(state.virtues.Compassion + 6, 0, 100); state.flags.aliaStayed = true; closeOverlays(); updateAll(); } },
        ]);
      } else {
        openDialogue(npc, 'The stones beneath Gloam Cavern answer only to someone willing to act despite fear. Courage is not the absence of it.', [{ label: 'I will go.', action: closeOverlays }]);
      }
      return;
    }

    if (npc.id === 'pell') {
      openDialogue(npc, state.flags.greenbankHelped ? 'Kindness travels farther than any road. Greenbank has already sent word of yours.' : 'Mira speaks plainly because hunger does not leave room for ornament. Search the old east road if your pack is light.', [{ label: 'Thank you.', action: closeOverlays }]);
      return;
    }

    if (npc.id === 'sable') {
      openDialogue(npc, 'Saltmere still has smoked fish and ferry bread. Four crowns buys two days of food.', [
        { label: 'Buy two food for four crowns.', disabled: state.gold < 4, action: () => { state.gold -= 4; state.inventory.food += 2; addMessage('Sable wraps two portions for the road.', 'good'); closeOverlays(); updateAll(); } },
        { label: 'Ask about the Old Moongate.', action: () => openDialogue(npc, 'It listens for the other three compass points. Truth without courage is idle. Courage without compassion is cruel. Only together do they become balance.', [{ label: 'That is enough.', action: closeOverlays }]) },
        { label: 'Leave.', action: closeOverlays },
      ]);
    }
  }

  function enterAction() {
    if (!state || isOverlayOpen()) return;
    const place = locations
      .filter((candidate) => distance(state.player, candidate) <= 1)
      .sort((a, b) => distance(state.player, a) - distance(state.player, b))[0];
    if (!place) {
      addMessage('There is no doorway, gate, or device within reach.');
      return;
    }
    if (!state.visited.includes(place.id)) state.visited.push(place.id);
    tone('open');

    if (place.id === 'dawnkeep') {
      const rowan = npcTemplates.find((npc) => npc.id === 'rowan');
      openNpcDialogue(rowan);
    } else if (place.id === 'greenbank') {
      openNarrative(place.name, state.flags.greenbankHelped ? 'Cooking fires glow beneath the pines. The refugee families eat beside their hosts.' : 'A worried village shares what little remains. Mira watches the northern road.', [
        { label: 'Speak with the villagers.', action: () => { closeOverlays(); const mira = npcTemplates.find((npc) => npc.id === 'mira'); if (distance(state.player, mira) <= 3) openNpcDialogue(mira); } },
        { label: 'Rest safely until dawn.', action: () => { camp(true); closeOverlays(); } },
        { label: 'Return to the road.', action: closeOverlays },
      ], place.col, place.row);
    } else if (place.id === 'glass-shrine') {
      const orin = npcTemplates.find((npc) => npc.id === 'orin');
      openNpcDialogue(orin);
    } else if (place.id === 'gloam-cavern') {
      enterCavern(place);
    } else if (place.id === 'moongate') {
      enterMoongate(place);
    } else if (place.id === 'westwatch') {
      openNarrative(place.name, 'Blue banners pull taut in the high wind. Westwatch’s bell has not rung in years, but its infirmary remains warm.', [
        { label: 'Rest and recover.', action: () => { healParty(18); closeOverlays(); addMessage('The watch healers tend the fellowship.', 'good'); updateAll(); } },
        { label: 'Return outside.', action: closeOverlays },
      ], place.col, place.row);
    } else if (place.id === 'saltmere') {
      const sable = npcTemplates.find((npc) => npc.id === 'sable');
      openNpcDialogue(sable);
    } else if (place.id === 'ashen-tower') {
      if (!state.flags.towerSearched) {
        state.flags.towerSearched = true;
        state.inventory.key += 1;
        state.virtues.Courage = clamp(state.virtues.Courage + 4, 0, 100);
        openNarrative(place.name, 'At the highest intact stair, you find a brass key wrapped in a scorched banner. Something enormous moves below the snowline.', [{ label: 'Take the key and leave.', action: closeOverlays }], place.col, place.row);
        addMessage('You found the Ashen Key.', 'gold');
      } else {
        openNarrative(place.name, 'Wind moves through the empty tower. Nothing else remains.', [{ label: 'Leave.', action: closeOverlays }], place.col, place.row);
      }
    }
    updateAll();
  }

  function enterCavern(place) {
    if (state.fragments.includes('Courage')) {
      openNarrative(place.name, 'The cavern is quiet now. Warm red crystals illuminate the marks of your trial.', [{ label: 'Leave.', action: closeOverlays }], place.col, place.row);
      return;
    }
    let guardian = state.enemies.find((enemy) => enemy.id === 'courage-guardian');
    if (!guardian) {
      const spots = [[-1, 0], [0, 1], [1, 0], [0, -1]];
      const spot = spots.find(([ox, oy]) => terrain[world[state.player.y + oy][state.player.x + ox]].walk) || [1, 0];
      guardian = { id: 'courage-guardian', type: 'troll', x: state.player.x + spot[0], y: state.player.y + spot[1], hp: 52, alive: true, stagger: 0 };
      state.enemies.push(guardian);
    } else if (!guardian.alive) {
      guardian.alive = true;
      guardian.hp = 52;
      guardian.x = state.player.x + 1;
      guardian.y = state.player.y;
    }
    openNarrative(place.name, 'The stone floor rises into a hulking guardian. Fear tells you to flee. The sleeping ember point hangs behind it.', [
      { label: 'Stand your ground.', action: () => { closeOverlays(); state.mode = 'attack'; updateModeBanner('Courage trial — attack a direction'); addMessage('The Stone Troll blocks the cavern mouth.', 'danger'); } },
      { label: 'Retreat for now.', action: closeOverlays },
    ], 3, 4);
  }

  function enterMoongate(place) {
    const required = ['Truth', 'Courage', 'Compassion'];
    const missing = required.filter((virtue) => !state.fragments.includes(virtue));
    if (!missing.length && !state.fragments.includes('Balance')) {
      state.fragments.push('Balance');
      state.virtues.Balance = clamp(state.virtues.Balance + 28, 0, 100);
      openNarrative('The Old Moongate', 'Silver, red, and green light meet in the ring. None overwhelms the others. A golden fourth point forms where their shadows cross: Balance.', [
        { label: 'Complete the compass.', action: () => { closeOverlays(); addMessage('The golden compass point awakens: Balance restored.', 'gold'); updateAll(); } },
      ], place.col, place.row);
    } else if (state.fragments.includes('Balance')) {
      openNarrative(place.name, 'The restored gate hums like a distant choir. Its road will open when Asterra is ready.', [{ label: 'Leave.', action: closeOverlays }], place.col, place.row);
    } else {
      openNarrative(place.name, `The ring remains dark. Its inner stones whisper: “${missing.join(', ')} must find ${missing.length === 1 ? 'its' : 'their'} place.”`, [{ label: 'I will return.', action: closeOverlays }], place.col, place.row);
    }
  }

  function searchAction() {
    if (!state || isOverlayOpen()) return;
    const cache = hiddenCaches.find((candidate) => distance(state.player, candidate) <= 1 && !state.foundCaches.includes(candidate.id));
    if (!cache) {
      addMessage('You search carefully but find nothing hidden.');
      advanceTurn();
      enemyPhase();
      updateAll();
      return;
    }
    state.foundCaches.push(cache.id);
    if (cache.item === 'gold') state.gold += cache.count;
    else state.inventory[cache.item] = (state.inventory[cache.item] || 0) + cache.count;
    addMessage(cache.text, 'gold');
    tone('find');
    advanceTurn();
    updateAll();
  }

  function camp(safe = false) {
    if (!state || (isOverlayOpen() && !safe)) return;
    if (!safe && nearestLivingEnemy(5)) {
      addMessage('Danger is too near to make camp.', 'danger');
      return;
    }
    if (state.inventory.food <= 0) {
      addMessage('You have no food for camp.');
      return;
    }
    state.inventory.food -= 1;
    advanceTurn(12);
    for (const member of state.party) {
      member.hp = clamp(member.hp + (safe ? 20 : 11), 0, member.maxHp);
      member.mp = clamp(member.mp + (safe ? 12 : 7), 0, member.maxMp);
    }
    addMessage(safe ? 'You rest safely beneath a friendly roof.' : 'The fellowship rests, eats, and watches the stars.', 'good');
    revealAround(state.player.x, state.player.y);
    updateAll();
    tone('rest');
  }

  function waitAction() {
    if (!state || isOverlayOpen()) return;
    advanceTurn();
    state.flags.guarding = true;
    enemyPhase();
    addMessage('You hold position and watch the road.');
    updateAll();
  }

  function healParty(amount) {
    for (const member of state.party) member.hp = clamp(member.hp + amount, 0, member.maxHp);
  }

  function useItem(item) {
    if (!state || state.inventory[item] <= 0) return;
    if (item === 'potion') {
      const target = state.party.reduce((lowest, member) => (member.hp / member.maxHp < lowest.hp / lowest.maxHp ? member : lowest), state.party[0]);
      if (target.hp >= target.maxHp) {
        showToast('Everyone is already at full health');
        return;
      }
      state.inventory.potion -= 1;
      target.hp = clamp(target.hp + 22, 0, target.maxHp);
      addMessage(`${target.name} drinks a restorative tonic.`, 'good');
    } else if (item === 'food') {
      state.inventory.food -= 1;
      healParty(5);
      addMessage('The fellowship shares a quick meal.', 'good');
    } else if (item === 'torch') {
      state.inventory.torch -= 1;
      revealAround(state.player.x, state.player.y, 9);
      addMessage('Torchlight reveals forgotten paths nearby.', 'gold');
    } else {
      showToast(itemInfo[item].help);
      return;
    }
    tone('use');
    updateAll();
  }

  function recruit(id) {
    if (state.party.some((member) => member.id === id) || state.party.length >= 4) return;
    state.party.push({ ...partyTemplates[id] });
    addMessage(`${partyTemplates[id].name} joins the fellowship.`, 'good');
    tone('join');
  }

  function openEnding(npc) {
    if (state.flags.completed) {
      openDialogue(npc, 'Asterra’s roads hold. The restored compass points not north, but toward whatever virtue the moment requires.', [{ label: 'Walk the realm again.', action: closeOverlays }]);
      return;
    }
    openDialogue(npc, 'All four points shine. The compass can guide one kind of realm first. What lesson should Asterra build upon?', [
      { label: 'Truth, so no peace depends on a lie.', action: () => finishGame('Truth') },
      { label: 'Compassion, so no victory abandons the weak.', action: () => finishGame('Compassion') },
      { label: 'Courage, so fear never chooses our future.', action: () => finishGame('Courage') },
      { label: 'Balance, so every virtue corrects the others.', action: () => finishGame('Balance') },
    ]);
  }

  function finishGame(choice) {
    state.flags.completed = true;
    state.flags.ending = choice;
    state.virtues[choice] = clamp(state.virtues[choice] + 15, 0, 100);
    saveGame(false);
    openNarrative('Asterra, Reoriented', `You set ${choice} at the compass crown. Dawnkeep’s bells carry the choice across forest, mire, mountain, and sea. The realm is not perfected. It is pointed forward—and the road remains yours.`, [
      { label: 'Continue exploring Asterra.', action: closeOverlays },
      { label: 'Begin a new chronicle.', action: () => startNewGame(true) },
    ], 0, 2);
    addMessage(`Chronicle complete — ${choice} crowns the restored compass.`, 'gold');
    updateAll();
  }

  function openDialogue(npc, text, choices) {
    closeOverlays(false);
    const panel = $('#dialogue-panel');
    $('#dialogue-role').textContent = npc.role;
    $('#dialogue-speaker').textContent = npc.name;
    $('#dialogue-text').textContent = text;
    renderPortrait(npc.col, npc.row);
    renderChoices(choices);
    panel.hidden = false;
    state.mode = 'dialogue';
  }

  function openNarrative(title, text, choices, col = 0, row = 2) {
    openDialogue({ name: title, role: 'The Chronicle', col, row }, text, choices);
  }

  function renderChoices(choices) {
    const root = $('#dialogue-choices');
    root.innerHTML = '';
    choices.forEach((choice, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.disabled = Boolean(choice.disabled);
      button.innerHTML = `<span class="choice-index">${index + 1}</span><span>${choice.label}${choice.disabled ? ' — unavailable' : ''}</span>`;
      button.addEventListener('click', () => {
        if (!choice.disabled) {
          tone('select');
          choice.action();
        }
      });
      root.appendChild(button);
    });
  }

  function renderPortrait(col, row) {
    const root = $('#dialogue-portrait');
    root.innerHTML = '';
    const portrait = document.createElement('canvas');
    portrait.width = 112;
    portrait.height = 136;
    portrait.style.width = '100%';
    portrait.style.height = '100%';
    portrait.style.objectFit = 'contain';
    const portraitCtx = portrait.getContext('2d');
    portraitCtx.imageSmoothingEnabled = false;
    const gradient = portraitCtx.createLinearGradient(0, 0, 0, 136);
    gradient.addColorStop(0, '#102d3d');
    gradient.addColorStop(1, '#050d18');
    portraitCtx.fillStyle = gradient;
    portraitCtx.fillRect(0, 0, 112, 136);
    if (row <= 2) drawSprite(portraitCtx, col, row, 4, 4, 104, 128);
    else drawSprite(portraitCtx, col, row, 7, 1, 98, 132);
    root.appendChild(portrait);
  }

  function closeOverlays(resetMode = true) {
    $('#dialogue-panel').hidden = true;
    $('#map-panel').hidden = true;
    $('#help-panel').hidden = true;
    if (state && resetMode) {
      state.mode = 'explore';
      updateModeBanner('');
    }
  }

  function openMap() {
    if (!state) return;
    closeOverlays();
    canvas.scrollIntoView({ behavior: 'auto', block: 'center' });
    drawMap();
    $('#map-panel').hidden = false;
    state.mode = 'overlay';
    tone('open');
  }

  function drawMap() {
    const width = mapCanvas.width;
    const scale = width / WORLD_SIZE;
    const seen = new Set(state.discovered);
    mapCtx.fillStyle = '#02070c';
    mapCtx.fillRect(0, 0, width, width);
    for (let y = 0; y < WORLD_SIZE; y += 1) {
      for (let x = 0; x < WORLD_SIZE; x += 1) {
        if (!seen.has(keyOf(x, y))) {
          mapCtx.fillStyle = '#0a1520';
        } else {
          mapCtx.fillStyle = terrain[world[y][x]].color;
        }
        mapCtx.fillRect(Math.floor(x * scale), Math.floor(y * scale), Math.ceil(scale), Math.ceil(scale));
      }
    }
    for (const place of locations) {
      if (!seen.has(keyOf(place.x, place.y))) continue;
      mapCtx.fillStyle = '#e2b85c';
      mapCtx.strokeStyle = '#2a1608';
      mapCtx.lineWidth = 1;
      mapCtx.beginPath();
      mapCtx.arc((place.x + .5) * scale, (place.y + .5) * scale, 4.4, 0, Math.PI * 2);
      mapCtx.fill();
      mapCtx.stroke();
    }
    mapCtx.fillStyle = '#fff3ae';
    mapCtx.shadowColor = '#fff3ae';
    mapCtx.shadowBlur = 8;
    mapCtx.beginPath();
    mapCtx.arc((state.player.x + .5) * scale, (state.player.y + .5) * scale, 4.6, 0, Math.PI * 2);
    mapCtx.fill();
    mapCtx.shadowBlur = 0;
  }

  function openHelp() {
    closeOverlays();
    canvas.scrollIntoView({ behavior: 'auto', block: 'center' });
    $('#help-panel').hidden = false;
    state.mode = 'overlay';
    tone('open');
  }

  function openInventory() {
    if (!state) return;
    closeOverlays();
    const card = $('#inventory-card');
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    card.animate([
      { boxShadow: '0 0 0 1px rgba(226,184,92,.2)' },
      { boxShadow: '0 0 0 3px rgba(226,184,92,.7), 0 0 34px rgba(226,184,92,.2)' },
      { boxShadow: '0 0 0 1px rgba(226,184,92,.2)' },
    ], { duration: 700 });
    showToast('Select food, tonic, or torch to use it');
  }

  function openJournal() {
    const progress = currentQuest();
    const places = locations.filter((place) => state.visited.includes(`seen:${place.id}`)).map((place) => place.name).join(', ') || 'none yet';
    openNarrative('The Traveler’s Chronicle', `${progress.title}: ${progress.text} Known places: ${places}. Compass points awakened: ${state.fragments.join(', ') || 'none'}.`, [
      { label: 'Return to the road.', action: closeOverlays },
    ], 7, 5);
  }

  function questHint() {
    if (!state.fragments.includes('Compassion')) return 'Greenbank’s hungry families need more than coin.';
    if (!state.fragments.includes('Truth')) return 'Orin waits at the Shrine of Glass.';
    if (!state.fragments.includes('Courage')) return 'The ember point sleeps in Gloam Cavern.';
    if (!state.fragments.includes('Balance')) return 'Carry the three awakened points to the Old Moongate.';
    return 'Bring the restored compass home to Dawnkeep.';
  }

  function currentQuest() {
    if (!state.flags.compassQuest) {
      return { title: 'Reach Dawnkeep', text: 'Follow the old road east and speak with Gatewarden Rowan.', progress: state.visited.includes('dawnkeep') ? 80 : 22 };
    }
    if (state.fragments.length < 4) {
      return { title: 'Restore the Compass', text: questHint(), progress: 10 + state.fragments.length * 22.5 };
    }
    if (!state.flags.completed) {
      return { title: 'Return to Dawnkeep', text: 'The four compass points shine. Gatewarden Rowan is waiting.', progress: 94 };
    }
    return { title: 'Asterra Reoriented', text: `${state.flags.ending} crowns the compass. Explore any road left unseen.`, progress: 100 };
  }

  function renderParty() {
    const root = $('#party-list');
    root.innerHTML = '';
    for (const member of state.party) {
      const card = document.createElement('div');
      card.className = `party-member${member.hp / member.maxHp < .35 ? ' is-wounded' : ''}`;
      const avatar = document.createElement('canvas');
      avatar.className = 'party-avatar';
      avatar.width = 42;
      avatar.height = 46;
      const avatarCtx = avatar.getContext('2d');
      avatarCtx.imageSmoothingEnabled = false;
      avatarCtx.fillStyle = '#07111f';
      avatarCtx.fillRect(0, 0, 42, 46);
      drawSprite(avatarCtx, member.col, member.row, 2, -2, 38, 50);
      const meta = document.createElement('div');
      meta.className = 'party-meta';
      meta.innerHTML = `<strong>${member.name}</strong><span>${member.role}</span><div class="hp-track"><i style="width:${clamp(member.hp / member.maxHp * 100, 0, 100)}%"></i></div>`;
      const stats = document.createElement('div');
      stats.className = 'party-stats';
      stats.innerHTML = `<b>${member.hp}/${member.maxHp}</b>${member.mp} MP`;
      card.append(avatar, meta, stats);
      root.appendChild(card);
    }
    $('#party-count').textContent = `${state.party.length} / 4`;
  }

  function renderVirtues() {
    const root = $('#virtue-list');
    root.innerHTML = '';
    for (const [name, value] of Object.entries(state.virtues)) {
      const awakened = state.fragments.includes(name);
      const item = document.createElement('div');
      item.className = 'virtue';
      item.innerHTML = `<span class="virtue-name">${awakened ? '✦' : '◇'} ${name}</span><span class="virtue-track"><i style="width:${value}%"></i></span><span class="virtue-value">${value}</span>`;
      root.appendChild(item);
    }
    const score = Math.round(Object.values(state.virtues).reduce((sum, value) => sum + value, 0) / 4);
    $('#compass-score').textContent = `${score}%`;
  }

  function renderInventory() {
    const root = $('#inventory-grid');
    root.innerHTML = '';
    for (const item of Object.keys(itemInfo)) {
      const count = state.inventory[item] || 0;
      const slot = document.createElement('button');
      slot.type = 'button';
      slot.className = `item-slot${count <= 0 ? ' is-empty' : ''}`;
      slot.title = itemInfo[item].help;
      slot.disabled = count <= 0;
      slot.innerHTML = `<span class="item-label">${itemInfo[item].label}</span><span class="item-glyph">${itemInfo[item].glyph}</span><span class="item-count">${count}</span>`;
      slot.addEventListener('click', () => useItem(item));
      root.appendChild(slot);
    }
    while (root.children.length < 8) {
      const empty = document.createElement('span');
      empty.className = 'item-slot is-empty';
      root.appendChild(empty);
    }
    $('#gold-value').textContent = state.gold;
  }

  function renderMessages() {
    const root = $('#message-log');
    const recent = state.messages.slice(-8).reverse();
    root.innerHTML = recent.map((message) => `<p class="${message.tone || ''}">${escapeHtml(message.text)}</p>`).join('');
  }

  function updateAll() {
    if (!state) return;
    renderParty();
    renderVirtues();
    renderInventory();
    renderMessages();
    const quest = currentQuest();
    $('#quest-title').textContent = quest.title;
    $('#quest-text').textContent = quest.text;
    $('#quest-progress').style.width = `${quest.progress}%`;
    $('#day-value').textContent = state.day;
    const phases = ['New Moon', 'Waxing Crescent', 'First Quarter', 'Waxing Moon', 'Full Moon', 'Waning Moon', 'Last Quarter', 'Darkening Crescent'];
    const phase = Math.floor(state.turn / 12) % phases.length;
    $('#moon-name').textContent = phases[phase];
    $('#moon-disc').style.boxShadow = `inset ${Math.round((phase - 3.5) * 1.6)}px 0 0 #53677a, 0 0 6px rgba(242,230,201,.35)`;
    const nearest = locations.slice().sort((a, b) => distance(state.player, a) - distance(state.player, b))[0];
    $('#location-name').textContent = distance(state.player, nearest) <= 1 ? nearest.name : terrain[world[state.player.y][state.player.x]].name.replace(/\b\w/g, (c) => c.toUpperCase());
    $('#screen-reader-state').textContent = `${$('#location-name').textContent}. Day ${state.day}. ${quest.title}. ${quest.text}`;
  }

  function addMessage(text, toneName = '') {
    if (!state) return;
    state.messages.push({ text, tone: toneName });
    if (state.messages.length > 60) state.messages.shift();
    renderMessages();
  }

  function showToast(text) {
    const toast = $('#context-toast');
    toast.textContent = text;
    toast.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 1900);
  }

  function updateModeBanner(text) {
    const banner = $('#mode-banner');
    banner.textContent = text;
    banner.hidden = !text;
  }

  function saveGame(withNotice = true) {
    if (!state) return;
    try {
      const saved = { ...state, mode: 'explore' };
      localStorage.setItem(SAVE_KEY, JSON.stringify(saved));
      $('#continue-game').hidden = false;
      if (withNotice) {
        addMessage('Chronicle saved on this device.', 'good');
        showToast('Game saved');
        tone('save');
      }
    } catch (_) {
      addMessage('This browser refused local saving.', 'danger');
    }
  }

  function loadGame() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      state = normalizeLoadedState(JSON.parse(raw));
      revealAround(state.player.x, state.player.y);
      showGame();
      addMessage('The chronicle opens where you left it.', 'gold');
      updateAll();
      return true;
    } catch (_) {
      return false;
    }
  }

  function startNewGame(skipIntro = false) {
    state = defaultState();
    revealAround(state.player.x, state.player.y);
    showGame();
    updateAll();
    saveGame(false);
    if (!skipIntro) {
      window.setTimeout(() => {
        openNarrative('The Broken North Road', 'A blue-cloaked traveler wakes beneath a sky divided by two moons. In your hand, an ancient compass has four dark points. The old road runs east toward Dawnkeep.', [
          { label: 'Rise and follow the road.', action: () => { closeOverlays(); showToast('Follow the stone road east'); } },
          { label: 'Search the roadside first.', action: () => { closeOverlays(); searchAction(); } },
        ], 0, 3);
      }, 280);
    }
  }

  function showGame() {
    $('#splash').hidden = true;
    $('#game-shell').hidden = false;
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  function tone(kind) {
    if (!soundEnabled) return;
    try {
      audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
      const notes = {
        step: [115, .025, .018], blocked: [85, .05, .03], attack: [190, .08, .05], hurt: [68, .12, .055],
        open: [330, .08, .04], select: [440, .05, .035], find: [523, .12, .05], rest: [220, .24, .035],
        use: [392, .1, .04], join: [392, .22, .05], save: [659, .12, .035],
      };
      const [frequency, duration, volume] = notes[kind] || notes.select;
      const osc = audioContext.createOscillator();
      const gain = audioContext.createGain();
      osc.type = kind === 'hurt' ? 'sawtooth' : 'triangle';
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(volume, audioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(.0001, audioContext.currentTime + duration);
      osc.connect(gain).connect(audioContext.destination);
      osc.start();
      osc.stop(audioContext.currentTime + duration);
    } catch (_) {
      soundEnabled = false;
    }
  }

  function handleAction(action) {
    const actions = {
      talk: talkAction,
      attack: attackAction,
      enter: enterAction,
      search: searchAction,
      camp,
      map: openMap,
      inventory: openInventory,
      save: () => saveGame(true),
      help: openHelp,
      journal: openJournal,
      wait: waitAction,
      'close-overlay': closeOverlays,
    };
    if (actions[action]) actions[action]();
  }

  function handleKey(event) {
    if ($('#splash') && !$('#splash').hidden) return;
    const key = event.key.toLowerCase();
    if (isOverlayOpen()) {
      if (key === 'escape') {
        event.preventDefault();
        closeOverlays();
      } else if (!$('#dialogue-panel').hidden && /^[1-9]$/.test(key)) {
        const choice = $$('#dialogue-choices button')[Number(key) - 1];
        if (choice && !choice.disabled) choice.click();
      }
      return;
    }
    const movement = {
      arrowup: [0, -1], w: [0, -1],
      arrowdown: [0, 1], s: [0, 1],
      arrowleft: [-1, 0], a: [-1, 0],
      arrowright: [1, 0], d: [1, 0],
    };
    if (movement[key]) {
      attemptMove(...movement[key]);
      event.preventDefault();
      return;
    }
    const keyActions = { t: 'talk', f: 'attack', e: 'enter', g: 'search', c: 'camp', m: 'map', i: 'inventory', '?': 'help', ' ': 'wait' };
    if ((event.metaKey || event.ctrlKey) && key === 's') {
      event.preventDefault();
      saveGame(true);
    } else if (keyActions[key]) {
      event.preventDefault();
      handleAction(keyActions[key]);
    } else if (key === 'escape' && state.mode === 'attack') {
      state.mode = 'explore';
      updateModeBanner('');
    }
  }

  function bindEvents() {
    $('#new-game').addEventListener('click', () => startNewGame(false));
    $('#continue-game').addEventListener('click', loadGame);
    $('#dialogue-close').addEventListener('click', closeOverlays);
    $('#clear-log').addEventListener('click', () => { state.messages = []; renderMessages(); });
    $('#sound-toggle').addEventListener('click', (event) => {
      soundEnabled = !soundEnabled;
      event.currentTarget.textContent = soundEnabled ? '♫' : '♪';
      event.currentTarget.setAttribute('aria-pressed', String(soundEnabled));
      if (soundEnabled) tone('open');
    });
    $$('[data-action]').forEach((button) => button.addEventListener('click', () => handleAction(button.dataset.action)));
    $$('[data-move]').forEach((button) => button.addEventListener('click', () => {
      const vectors = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
      attemptMove(...vectors[button.dataset.move]);
    }));
    canvas.addEventListener('click', (event) => {
      if (!state || isOverlayOpen()) return;
      const rect = canvas.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width * VIEW_TILES;
      const y = (event.clientY - rect.top) / rect.height * VIEW_TILES;
      const center = VIEW_TILES / 2;
      const dx = x - center;
      const dy = y - center;
      if (Math.abs(dx) > Math.abs(dy)) attemptMove(Math.sign(dx), 0);
      else attemptMove(0, Math.sign(dy));
    });
    window.addEventListener('keydown', handleKey);
    window.addEventListener('beforeunload', () => saveGame(false));
  }

  atlas.addEventListener('load', () => {
    atlasReady = true;
    spriteCache.clear();
    if (state) updateAll();
  });

  buildWorld();
  bindEvents();
  $('#continue-game').hidden = !localStorage.getItem(SAVE_KEY);
  requestAnimationFrame(renderLoop);
})();
