(function () {
  "use strict";

  var TARGET_LEVEL = 38;
  var BOSS_LEVEL = 28;
  var SECRET_LEVEL = 4000;
  var SECRET_BOSS_HP = 3000000; // 3.000.000 HP en slechts 1 punt schade per klik
  var SECRET_SAVE_KEY = "dungeon-crusher-level4000-hp-v2";
  var SECRET_SAVE_EVERY = 20; // Bewaar om de 20 tikken (en bij het verlaten van de pagina)
  var LEVEL_STEP = 3; // Verspringt telkens met 3 levels na 3 verslagen monsters
  var MONSTERS_PER_LEVEL = 3;
  var BOSS_MAX_HP = 10;
  var BOSS_INTRO_SHIELD_MS = 560;
  var MODAL_TAP_GUARD_MS = 380;

  // Strenge limieten op FX voor 0ms vertraging op Android
  var MAX_ACTIVE_COINS = 8;
  var MAX_ACTIVE_STARS = 7;
  var MAX_ACTIVE_NUMS = 8;

  // Roulette afmetingen
  var TILE_WIDTH = 82;
  var TILE_GAP = 8;
  var TILE_STRIDE = TILE_WIDTH + TILE_GAP;
  var WIN_TILE_INDEX = 38;
  var TOTAL_REEL_TILES = 45;
  var SPIN_DURATION_MS = 5100;

  var PRELOAD_ASSETS = [
    "assets/bg_lava.jpg",
    "assets/bg_crypt.jpg",
    "assets/bg_crystal.jpg",
    "assets/bg_forest.jpg",
    "assets/monster_goblin.png",
    "assets/monster_skeleton.png",
    "assets/monster_drow.png",
    "assets/monster_spider.png",
    "assets/monster_chest.png",
    "assets/boss_tsasuke.png",
    "assets/icon_shard_chest.png",
    "assets/icon_shard_cluster.png",
    "assets/gift_wrapped.jpg",
    "assets/hero_paladin.jpg",
    "assets/hero_sorceress.jpg",
    "assets/hero_demon.jpg",
    "assets/hero_valkyrie.jpg",
    "assets/hero_tsasuke.jpg",
    "assets/hero_drow.jpg",
    "assets/hero_skeleton.jpg",
    "assets/hero_goblin.jpg",
    "assets/hero_spider.jpg",
    "assets/hero_chest.jpg"
  ];

  for (var p = 0; p < PRELOAD_ASSETS.length; p++) {
    var preImg = new Image();
    preImg.src = PRELOAD_ASSETS[p];
  }

  // =========================================================
  // LICHTGEWICHT WEB AUDIO GELUIDSEFFECTEN (ZONDER LOSSE MP3'S)
  // =========================================================
  var AudioCtx = window.AudioContext || window.webkitAudioContext;
  var audioCtx = null;
  var masterGain = null;
  var noiseBuffer = null;
  var soundEnabled = true;
  var lastSlashAudioMs = 0;
  var lastCoinAudioMs = 0;

  function ensureAudio() {
    if (!soundEnabled || !AudioCtx) return null;
    if (!audioCtx) {
      try {
        audioCtx = new AudioCtx();
        masterGain = audioCtx.createGain();
        masterGain.gain.value = 0.42;
        masterGain.connect(audioCtx.destination);

        // Korte witte-ruisbuffer voor zwaardslagen
        var len = Math.floor(audioCtx.sampleRate * 0.09);
        noiseBuffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
        var data = noiseBuffer.getChannelData(0);
        for (var i = 0; i < len; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
        }
      } catch (err) {
        return null;
      }
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(function () {});
    }
    return audioCtx;
  }

  function sfxSlash(isBoss) {
    var nowMs = performance.now();
    if (nowMs - lastSlashAudioMs < 50) return;
    lastSlashAudioMs = nowMs;

    var ac = ensureAudio();
    if (!ac) return;
    var t = ac.currentTime;

    if (noiseBuffer) {
      var src = ac.createBufferSource();
      src.buffer = noiseBuffer;
      var filt = ac.createBiquadFilter();
      filt.type = "bandpass";
      filt.frequency.setValueAtTime(isBoss ? 1400 : 2100, t);
      filt.Q.value = 1.2;
      var ng = ac.createGain();
      ng.gain.setValueAtTime(0.32, t);
      ng.gain.exponentialRampToValueAtTime(0.01, t + 0.07);
      src.connect(filt);
      filt.connect(ng);
      ng.connect(masterGain);
      src.start(t);
    }

    var osc = ac.createOscillator();
    var og = ac.createGain();
    osc.type = isBoss ? "sawtooth" : "triangle";
    osc.frequency.setValueAtTime(isBoss ? 290 : 380 + Math.random() * 70, t);
    osc.frequency.exponentialRampToValueAtTime(isBoss ? 75 : 105, t + 0.065);
    og.gain.setValueAtTime(0.34, t);
    og.gain.exponentialRampToValueAtTime(0.01, t + 0.068);
    osc.connect(og);
    og.connect(masterGain);
    osc.start(t);
    osc.stop(t + 0.072);
  }

  function sfxCoin() {
    var nowMs = performance.now();
    if (nowMs - lastCoinAudioMs < 150) return;
    lastCoinAudioMs = nowMs;

    var ac = ensureAudio();
    if (!ac) return;
    var t = ac.currentTime;

    var osc = ac.createOscillator();
    var g = ac.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1318, t);
    osc.frequency.setValueAtTime(1760, t + 0.038);
    g.gain.setValueAtTime(0.2, t);
    g.gain.exponentialRampToValueAtTime(0.008, t + 0.11);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(t);
    osc.stop(t + 0.115);
  }

  function sfxBossAlarm() {
    var ac = ensureAudio();
    if (!ac) return;
    var t = ac.currentTime;
    var freqs = [110, 164.8, 220];
    for (var i = 0; i < freqs.length; i++) {
      var osc = ac.createOscillator();
      var g = ac.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(freqs[i], t);
      osc.frequency.linearRampToValueAtTime(freqs[i] * 0.96, t + 0.52);
      g.gain.setValueAtTime(0.01, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.08);
      g.gain.exponentialRampToValueAtTime(0.008, t + 0.55);

      var lp = ac.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 680;
      osc.connect(lp);
      lp.connect(g);
      g.connect(masterGain);
      osc.start(t);
      osc.stop(t + 0.56);
    }
  }

  function sfxLevel38Chime() {
    var ac = ensureAudio();
    if (!ac) return;
    var t = ac.currentTime;
    var notes = [523.25, 659.25, 783.99, 1046.5];
    for (var i = 0; i < notes.length; i++) {
      var st = t + i * 0.075;
      var osc = ac.createOscillator();
      var g = ac.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(notes[i], st);
      g.gain.setValueAtTime(0.25, st);
      g.gain.exponentialRampToValueAtTime(0.008, st + 0.34);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(st);
      osc.stop(st + 0.35);
    }
  }

  function sfxWheelTick(progress) {
    var ac = ensureAudio();
    if (!ac) return;
    var t = ac.currentTime;
    var osc = ac.createOscillator();
    var g = ac.createGain();
    osc.type = "triangle";
    var pitch = 840 - progress * 220;
    osc.frequency.setValueAtTime(pitch, t);
    osc.frequency.exponentialRampToValueAtTime(240, t + 0.024);
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.008, t + 0.026);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(t);
    osc.stop(t + 0.028);
  }

  // Droevig aflopend deuntje voor de anticlimax na Level 4000
  function sfxAnticlimax() {
    var ac = ensureAudio();
    if (!ac) return;
    var t = ac.currentTime;
    var notes = [392, 369.99, 349.23, 329.63];
    for (var i = 0; i < notes.length; i++) {
      var isLast = i === notes.length - 1;
      var st = t + i * 0.3;
      var len = isLast ? 0.9 : 0.26;
      var osc = ac.createOscillator();
      var g = ac.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(notes[i], st);
      if (isLast) osc.frequency.linearRampToValueAtTime(notes[i] * 0.9, st + len);
      g.gain.setValueAtTime(0.26, st);
      g.gain.exponentialRampToValueAtTime(0.008, st + len);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(st);
      osc.stop(st + len + 0.02);
    }
  }

  function sfxGiftFanfare() {
    var ac = ensureAudio();
    if (!ac) return;
    var t = ac.currentTime;
    var melody = [
      { f: 523.25, d: 0.00, len: 0.16 },
      { f: 659.25, d: 0.11, len: 0.16 },
      { f: 783.99, d: 0.22, len: 0.18 },
      { f: 1046.5, d: 0.35, len: 0.62 },
      { f: 1318.5, d: 0.42, len: 0.55 }
    ];
    for (var i = 0; i < melody.length; i++) {
      var n = melody[i];
      var st = t + n.d;
      var osc = ac.createOscillator();
      var g = ac.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(n.f, st);
      g.gain.setValueAtTime(0.26, st);
      g.gain.exponentialRampToValueAtTime(0.008, st + n.len);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(st);
      osc.stop(st + n.len + 0.02);
    }
  }

  // =========================================================
  // SPELDATA & DROPS
  // =========================================================
  var DROP_POOL = [
    { id: "paladin",   name: "Justice",         img: "assets/hero_paladin.jpg",      rarity: "rarity-gold",   qty: 25, contain: false },
    { id: "sorceress", name: "Ignis",           img: "assets/hero_sorceress.jpg",    rarity: "rarity-purple", qty: 34, contain: false },
    { id: "valkyrie",  name: "Elior",           img: "assets/hero_valkyrie.jpg",     rarity: "rarity-gold",   qty: 47, contain: false },
    { id: "demon",     name: "Balrog",          img: "assets/hero_demon.jpg",        rarity: "rarity-purple", qty: 50, contain: false },
    { id: "drow",      name: "Drow Master",     img: "assets/hero_drow.jpg",         rarity: "rarity-blue",   qty: 28, contain: false },
    { id: "tsasuke",   name: "Tasukete",        img: "assets/hero_tsasuke.jpg",      rarity: "rarity-purple", qty: 38, contain: false },
    { id: "gift",      name: "Secret Santa Gift", img: "assets/gift_wrapped.jpg",    rarity: "rarity-mythic", qty: 100, contain: false, isGift: true },
    { id: "skeleton",  name: "Eyiolfr",         img: "assets/hero_skeleton.jpg",     rarity: "rarity-blue",   qty: 37, contain: false },
    { id: "goblin",    name: "Goblin King",     img: "assets/hero_goblin.jpg",       rarity: "rarity-blue",   qty: 23, contain: false },
    { id: "spider",    name: "Arachna",         img: "assets/hero_spider.jpg",       rarity: "rarity-blue",   qty: 19, contain: false },
    { id: "chest",     name: "Mimic",           img: "assets/hero_chest.jpg",        rarity: "rarity-gold",   qty: 40, contain: false },
    { id: "shards",    name: "Hero Shards",     img: "assets/icon_shard_cluster.png", rarity: "rarity-purple", qty: 30, contain: true }
  ];

  var GIFT_DROP = DROP_POOL[6];
  var TASUKETE_DROP = DROP_POOL[5];
  var NON_GIFT_DROPS = DROP_POOL.filter(function (d) { return !d.isGift; });

  var BIOMES = {
    lava: {
      biomeClass: "biome-lava",
      particleColor: "rgba(255, 138, 43, ",
      particleRise: -0.65,
      monsters: [
        { name: "Goblin Sneak", sprite: "assets/monster_goblin.png" },
        { name: "Goblin Slayer", sprite: "assets/monster_goblin.png" },
        { name: "Snaga", sprite: "assets/monster_goblin.png" },
        { name: "Goblin Rogue", sprite: "assets/monster_goblin.png" },
        { name: "Goblin Murderer", sprite: "assets/monster_goblin.png" }
      ]
    },
    crypt: {
      biomeClass: "biome-crypt",
      particleColor: "rgba(82, 242, 150, ",
      particleRise: -0.42,
      monsters: [
        { name: "Skeleton", sprite: "assets/monster_skeleton.png" },
        { name: "Walker", sprite: "assets/monster_skeleton.png" },
        { name: "Bones", sprite: "assets/monster_skeleton.png" },
        { name: "Skeleton Viking", sprite: "assets/monster_skeleton.png" },
        { name: "Wild Bones", sprite: "assets/monster_skeleton.png" }
      ]
    },
    crystal: {
      biomeClass: "biome-crystal",
      particleColor: "rgba(196, 120, 255, ",
      particleRise: -0.45,
      monsters: [
        { name: "Drow Guard", sprite: "assets/monster_drow.png" },
        { name: "Drow Assassin", sprite: "assets/monster_drow.png" },
        { name: "Drow Master", sprite: "assets/monster_drow.png" },
        { name: "Drow Darkspear", sprite: "assets/monster_drow.png" },
        { name: "Drow Warrior", sprite: "assets/monster_drow.png" }
      ]
    },
    forest: {
      biomeClass: "biome-forest",
      particleColor: "rgba(232, 245, 138, ",
      particleRise: -0.28,
      monsters: [
        { name: "Forest Spider", sprite: "assets/monster_spider.png" },
        { name: "Green Spider", sprite: "assets/monster_spider.png" },
        { name: "Ash Spider", sprite: "assets/monster_spider.png" },
        { name: "Venom Spider", sprite: "assets/monster_spider.png" }
      ]
    },
    abyss4000: {
      biomeClass: "biome-crystal",
      particleColor: "rgba(244, 63, 94, ",
      particleRise: -1.05,
      monsters: []
    }
  };

  var CHEST_MONSTER = { name: "Chest", sprite: "assets/monster_chest.png", isChest: true };
  var BOSS_TASUKETE = { name: "Tasukete", sprite: "assets/boss_tsasuke.png", isBoss: true };
  var SECRET_BOSS_TASUKETE = { name: "Tasukete", sprite: "assets/boss_tsasuke.png", isBoss: true, isSecret4000: true };

  // DOM-referenties
  var viewport = document.getElementById("game-viewport");
  var biomeBg = document.getElementById("biome-bg");
  var biomeVignette = document.getElementById("biome-vignette");
  var stageFade = document.getElementById("stage-fade");
  var hudClickDamage = document.getElementById("hud-click-damage");
  var hudLevelText = document.getElementById("hud-level-text");
  var hudKillText = document.getElementById("hud-kill-text");
  var hudMonsterCounter = document.getElementById("hud-monster-counter");
  var hudBossTimer = document.getElementById("hud-boss-timer");
  var hudTimerText = document.getElementById("hud-timer-text");

  var bossSplash = document.getElementById("boss-splash");
  var corpsePoolEls = [
    document.getElementById("corpse-pool-0"),
    document.getElementById("corpse-pool-1")
  ];
  var activeActor = document.getElementById("active-actor");
  var activeSprite = document.getElementById("active-sprite");
  var bossAura = document.getElementById("boss-aura");
  var queueActor = document.getElementById("queue-actor");
  var queueSprite = document.getElementById("queue-sprite");

  var enemyHud = document.getElementById("enemy-hud");
  var enemyName = document.getElementById("enemy-name");
  var enemyHpFill = document.getElementById("enemy-hp-fill");
  var enemyHpText = document.getElementById("enemy-hp-text");

  var secret4000Banner = document.getElementById("secret4000-banner");
  var secret4000Hint = document.getElementById("secret4000-hint");
  var btnReopenGift = document.getElementById("btn-reopen-gift");

  var level38Overlay = document.getElementById("level38-modal-overlay");
  var btnOpenPackScreen = document.getElementById("btn-open-pack-screen");

  var cacheScreenOverlay = document.getElementById("cache-screen-overlay");
  var rouletteViewport = document.getElementById("roulette-viewport");
  var rouletteStrip = document.getElementById("roulette-strip");
  var cacheOpenBtnWrap = document.getElementById("cache-open-btn-wrap");
  var cacheOpeningStatus = document.getElementById("cache-opening-status");
  var btnSpinPack = document.getElementById("btn-spin-pack");
  var btnOpenAllPacks = document.getElementById("btn-open-all-packs");
  var cacheDropGrid = document.getElementById("cache-drop-grid");

  var congratsOverlay = document.getElementById("congrats-modal-overlay");
  var congratsBarFill = document.getElementById("congrats-bar-fill");
  var congratsBarText = document.getElementById("congrats-bar-text");
  var btnCongratsOk = document.getElementById("btn-congrats-ok");

  var secret4000Modal = document.getElementById("secret4000-modal-overlay");
  var btnStartSecret4000 = document.getElementById("btn-start-secret4000");

  // Kunnen null zijn als de browser nog een oude index.html in de cache heeft
  var victory4000Modal = document.getElementById("victory4000-modal-overlay");
  var btnVictory4000Ok = document.getElementById("btn-victory4000-ok");
  var btnRestartGame = document.getElementById("btn-restart-game");

  var btnFullscreen = document.getElementById("btn-fullscreen");
  var btnSoundToggle = document.getElementById("btn-sound-toggle");

  var state = {
    level: 0,
    killsInLevel: 0,
    monstersPerLevel: MONSTERS_PER_LEVEL,
    currentBiomeKey: "lava",
    currentEnemy: null,
    queuedEnemy: null,
    enemyHp: 1,
    enemyMaxHp: 1,
    clickDamage: 1,
    bossUnlockTime: 0,
    bossTimeLeft: 30.0,
    finished: false,
    inSecret4000: false,
    secret4000Hits: 0,
    modalUnlockTime: 0,
    isSpinning: false,
    spinAnimId: 0,
    totalSpawns: 0,
    lastKillTime: 0,
    walkInProgress: 1,
    flinchProgress: 1
  };

  function formatNumberDots(n) {
    return String(Math.max(0, Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  }

  // =========================================================
  // VOORAF GERENDERDE OFFSCREEN SPRITES VOOR CANVAS FX
  // =========================================================
  function createCoinSprite() {
    var c = document.createElement("canvas");
    c.width = 28;
    c.height = 28;
    var g = c.getContext("2d");
    var grad = g.createRadialGradient(10, 9, 2, 14, 14, 12);
    grad.addColorStop(0, "#fff8b8");
    grad.addColorStop(0.5, "#f5b822");
    grad.addColorStop(1, "#9a5806");
    g.beginPath();
    g.arc(14, 14, 11, 0, Math.PI * 2);
    g.fillStyle = grad;
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = "#422202";
    g.stroke();
    return c;
  }

  function createStarSprite(outerColor) {
    var c = document.createElement("canvas");
    c.width = 96;
    c.height = 96;
    var g = c.getContext("2d");
    g.translate(48, 48);

    g.fillStyle = outerColor;
    g.globalAlpha = 0.75;
    g.beginPath();
    g.moveTo(0, -45);
    g.lineTo(8, -8);
    g.lineTo(45, 0);
    g.lineTo(8, 8);
    g.lineTo(0, 45);
    g.lineTo(-8, 8);
    g.lineTo(-45, 0);
    g.lineTo(-8, -8);
    g.closePath();
    g.fill();

    g.fillStyle = "#ffffff";
    g.globalAlpha = 1;
    g.beginPath();
    g.moveTo(0, -32);
    g.lineTo(5, -5);
    g.lineTo(32, 0);
    g.lineTo(5, 5);
    g.lineTo(0, 32);
    g.lineTo(-5, 5);
    g.lineTo(-32, 0);
    g.lineTo(-5, -5);
    g.closePath();
    g.fill();
    return c;
  }

  var coinCanvasSprite = createCoinSprite();
  var blueStarSprite = createStarSprite("#38bdf8");
  var purpleStarSprite = createStarSprite("#c084fc");

  var fxCanvas = document.getElementById("fx-canvas");
  var fxCtx = fxCanvas.getContext("2d");
  var viewW = 380;
  var viewH = 720;

  var particles = [];
  var activeCoins = [];
  var activeStars = [];
  var activeNums = [];

  var corpseStates = [
    { active: false, t: 0, dur: 0.32, isBoss: false },
    { active: false, t: 0, dur: 0.32, isBoss: false }
  ];
  var nextCorpseSlot = 0;

  function triggerCorpseAnim(enemy) {
    var slot = nextCorpseSlot;
    nextCorpseSlot = (nextCorpseSlot + 1) % 2;
    var el = corpsePoolEls[slot];
    var st = corpseStates[slot];
    el.src = enemy.sprite;
    el.style.maxHeight = enemy.isBoss ? "262px" : (enemy.isChest ? "150px" : "195px");
    st.active = true;
    st.t = 0;
    st.isBoss = !!enemy.isBoss;
    st.dur = enemy.isBoss ? 0.52 : 0.30;
  }

  function spawnHitStar(x, y, isPurple) {
    if (activeStars.length >= MAX_ACTIVE_STARS) {
      activeStars.shift();
    }
    activeStars.push({
      x: x,
      y: y,
      rot: (Math.random() - 0.5) * 0.9,
      t: 0,
      dur: 0.18,
      purple: !!isPurple
    });
  }

  function spawnDamageNumber(x, y, amount, isBoss) {
    if (activeNums.length >= MAX_ACTIVE_NUMS) {
      activeNums.shift();
    }
    activeNums.push({
      x: x + (Math.random() - 0.5) * 20,
      y: y,
      text: String(amount),
      t: 0,
      dur: 0.40,
      big: !!isBoss
    });
  }

  function spawnCoinsSparse(originX, originY, requestedCount, now) {
    var dtKill = now - state.lastKillTime;
    state.lastKillTime = now;

    var count = requestedCount;
    if (dtKill < 170) {
      count = activeCoins.length >= 4 ? 0 : 1;
    } else if (dtKill < 300) {
      count = Math.min(count, 2);
    }

    var available = MAX_ACTIVE_COINS - activeCoins.length;
    if (available <= 0 || count <= 0) return;
    count = Math.min(count, available);

    var floorY = originY + 56;
    for (var i = 0; i < count; i++) {
      activeCoins.push({
        x: originX + (Math.random() - 0.5) * 26,
        y: originY + (Math.random() - 0.5) * 14,
        vx: -2.2 - Math.random() * 2.8,
        vy: -3.8 - Math.random() * 3.5,
        floorY: floorY + (Math.random() - 0.5) * 10,
        bounces: 0,
        t: 0,
        dur: 0.48
      });
    }
  }

  // =========================================================
  // CACHE OF SHARDS, CONGRATULATIONS & SECRET LEVEL 4000
  // =========================================================
  function buildDropGrid() {
    cacheDropGrid.innerHTML = "";
    for (var i = 0; i < DROP_POOL.length; i++) {
      var item = DROP_POOL[i];
      var cell = document.createElement("div");
      cell.className = "drop-grid-cell" + (item.isGift ? " cell-mythic" : "");

      var img = document.createElement("img");
      img.src = item.img;
      img.alt = item.name;
      img.draggable = false;
      img.className = "drop-grid-img" + (item.contain ? " contain-img" : "");

      var dot = document.createElement("span");
      dot.className = "drop-info-dot";
      dot.textContent = "i";

      cell.appendChild(img);
      cell.appendChild(dot);
      cacheDropGrid.appendChild(cell);
    }
  }

  function buildRouletteStrip() {
    rouletteStrip.innerHTML = "";
    rouletteStrip.classList.remove("visible");
    rouletteStrip.style.transform = "translate3d(24px, 0, 0)";

    for (var i = 0; i < TOTAL_REEL_TILES; i++) {
      var drop;
      if (i === WIN_TILE_INDEX) {
        drop = GIFT_DROP;
      } else if (i === WIN_TILE_INDEX - 1) {
        drop = TASUKETE_DROP;
      } else if (i === 14) {
        drop = GIFT_DROP;
      } else {
        drop = NON_GIFT_DROPS[(i * 7 + 3) % NON_GIFT_DROPS.length];
      }

      var tile = document.createElement("div");
      tile.className = "reel-tile " + drop.rarity;
      if (i === WIN_TILE_INDEX) {
        tile.id = "winning-reel-tile";
      }

      var img = document.createElement("img");
      img.src = drop.img;
      img.alt = drop.name;
      img.draggable = false;
      img.className = "reel-tile-img" + (drop.contain ? " contain-img" : "");

      var qty = document.createElement("span");
      qty.className = "reel-shard-qty";
      qty.textContent = String(drop.qty);

      tile.appendChild(img);
      tile.appendChild(qty);
      rouletteStrip.appendChild(tile);
    }
  }

  function openCacheOfShardsScreen() {
    if (state.spinAnimId) {
      cancelAnimationFrame(state.spinAnimId);
      state.spinAnimId = 0;
    }
    state.isSpinning = false;

    level38Overlay.classList.add("hidden");
    congratsOverlay.classList.add("hidden");
    secret4000Modal.classList.add("hidden");

    cacheOpenBtnWrap.classList.remove("hidden");
    cacheOpeningStatus.classList.add("hidden");
    btnOpenAllPacks.disabled = false;

    buildRouletteStrip();
    cacheScreenOverlay.classList.remove("hidden");
  }

  function startPackSpin() {
    if (state.isSpinning) return;
    state.isSpinning = true;
    ensureAudio();

    cacheOpenBtnWrap.classList.add("hidden");
    cacheOpeningStatus.classList.remove("hidden");
    btnOpenAllPacks.disabled = true;
    rouletteStrip.classList.add("visible");

    var rViewW = rouletteViewport.clientWidth;
    var winCenterX = WIN_TILE_INDEX * TILE_STRIDE + TILE_WIDTH / 2;
    var startX = 36;
    var targetX = rViewW / 2 - winCenterX;
    var spinStart = performance.now();
    var lastTickIndex = -1;

    function stepSpin(now) {
      var elapsed = now - spinStart;
      var t = Math.min(1, elapsed / SPIN_DURATION_MS);
      var ease = 1 - Math.pow(1 - t, 4.5);
      var currentX = startX + (targetX - startX) * ease;
      rouletteStrip.style.transform = "translate3d(" + currentX.toFixed(2) + "px, 0, 0)";

      // Speel een roulette-tikje telkens wanneer een nieuw vakje onder de pijl doorschuift
      var centerOffset = rViewW / 2 - currentX;
      var curTileIndex = Math.floor(centerOffset / TILE_STRIDE);
      if (curTileIndex !== lastTickIndex && curTileIndex >= 0) {
        lastTickIndex = curTileIndex;
        sfxWheelTick(t);
      }

      if (t < 1) {
        state.spinAnimId = requestAnimationFrame(stepSpin);
      } else {
        state.spinAnimId = 0;
        var winTile = document.getElementById("winning-reel-tile");
        if (winTile) winTile.classList.add("winner-lock");
        setTimeout(function () {
          showCongratulationsModal(false);
        }, 720);
      }
    }

    state.spinAnimId = requestAnimationFrame(stepSpin);
  }

  function showCongratulationsModal(isReopenFrom4000) {
    sfxGiftFanfare();
    congratsOverlay.classList.remove("hidden");

    if (isReopenFrom4000) {
      congratsBarFill.style.transition = "none";
      congratsBarFill.style.width = "100%";
      congratsBarText.textContent = "100/100";
      return;
    }

    congratsBarFill.style.transition = "none";
    congratsBarFill.style.width = "0%";
    congratsBarText.textContent = "0/100";

    setTimeout(function () {
      congratsBarFill.style.transition = "width 0.9s cubic-bezier(0.22, 0.88, 0.32, 1)";
      congratsBarFill.style.width = "100%";

      var countStart = performance.now();
      function countUp(now) {
        var p = Math.min(1, (now - countStart) / 880);
        congratsBarText.textContent = Math.round(p * 100) + "/100";
        if (p < 1) requestAnimationFrame(countUp);
      }
      requestAnimationFrame(countUp);
    }, 120);
  }

  function onCongratsOkClicked() {
    congratsOverlay.classList.add("hidden");
    cacheScreenOverlay.classList.add("hidden");

    if (state.inSecret4000) {
      return;
    }

    sfxBossAlarm();
    state.modalUnlockTime = performance.now() + 260;
    secret4000Modal.classList.remove("hidden");
  }

  // Voortgang van Level 4000. Zonder werkende opslag speelt alles gewoon door.
  function loadSecretBossHp() {
    try {
      var raw = window.localStorage.getItem(SECRET_SAVE_KEY);
      if (raw !== null && /^\d{1,7}$/.test(raw)) {
        return Math.min(SECRET_BOSS_HP, parseInt(raw, 10));
      }
    } catch (err) {}
    return SECRET_BOSS_HP;
  }

  function saveSecretBossHp() {
    if (!state.inSecret4000) return;
    try {
      // Nooit hoger dan wat er al stond, zodat een tweede tabblad niets kan terugdraaien
      window.localStorage.setItem(
        SECRET_SAVE_KEY,
        String(Math.min(state.enemyHp, loadSecretBossHp()))
      );
    } catch (err) {}
  }

  function defeatSecretBoss(now) {
    state.finished = true;
    saveSecretBossHp();

    enemyHpFill.style.width = "0%";
    enemyHpText.textContent = "0";
    secret4000Banner.classList.add("hidden");
    bossSplash.classList.add("hidden");

    // Baas valt om en laat welgeteld 1 muntje vallen
    triggerCorpseAnim(state.currentEnemy);
    activeActor.classList.add("hidden");
    sfxCoin();
    spawnCoinsSparse(viewW * 0.48, viewH * 0.56, 1, now);

    setTimeout(function () {
      enemyHud.classList.add("hidden");
      if (!victory4000Modal) {
        closeVictory4000();
        return;
      }
      sfxAnticlimax();
      state.modalUnlockTime = performance.now() + 1500;
      victory4000Modal.classList.remove("hidden");
    }, 1400);
  }

  function closeVictory4000() {
    if (victory4000Modal) victory4000Modal.classList.add("hidden");
    secret4000Hint.textContent = "Tasukete is even naar buiten.";
    secret4000Banner.classList.add("is-victory");
    if (btnRestartGame) btnRestartGame.classList.remove("hidden");
    secret4000Banner.classList.remove("hidden");
  }

  // Helemaal opnieuw vanaf level 0, met een baas die weer al zijn HP heeft
  function restartGame() {
    if (!state.inSecret4000 || !state.finished) return;

    try {
      window.localStorage.removeItem(SECRET_SAVE_KEY);
    } catch (err) {}

    btnRestartGame.classList.add("hidden");
    secret4000Banner.classList.remove("is-victory");

    state.finished = false;
    state.secret4000Hits = 0;
    state.totalSpawns = 0;
    state.walkInProgress = 1;
    state.flinchProgress = 1;
    setupLevel(0, true);
  }

  function startSecretLevel4000() {
    level38Overlay.classList.add("hidden");
    cacheScreenOverlay.classList.add("hidden");
    congratsOverlay.classList.add("hidden");
    secret4000Modal.classList.add("hidden");
    secret4000Banner.classList.add("hidden");

    state.finished = false;
    state.inSecret4000 = true;
    state.secret4000Hits = 0;
    state.level = SECRET_LEVEL;
    state.clickDamage = 1;
    state.currentBiomeKey = "abyss4000";

    biomeBg.className = "biome-bg biome-crystal";
    biomeVignette.classList.add("abyss-4000");
    hudLevelText.classList.add("level-secret");

    triggerStageFlash(true);
    sfxBossAlarm();

    state.currentEnemy = SECRET_BOSS_TASUKETE;
    state.queuedEnemy = null;
    state.enemyMaxHp = SECRET_BOSS_HP;
    // Ga verder waar de speler stopte. Al verslagen? Dan rest er nog 1 tik.
    state.enemyHp = Math.max(1, loadSecretBossHp());
    state.bossUnlockTime = performance.now() + 450;

    bossSplash.classList.remove("hidden");
    setTimeout(function () {
      bossSplash.classList.add("hidden");
    }, 1250);

    renderActors(false);
    updateHud();
  }

  // =========================================================
  // LEVELPROGRESSIE MET STAPPEN VAN +3 EN BOSS OP LEVEL 28
  // =========================================================
  function computeNextLevel(currentLvl) {
    if (currentLvl < BOSS_LEVEL && currentLvl + LEVEL_STEP >= BOSS_LEVEL) {
      return BOSS_LEVEL;
    }
    var next = currentLvl + LEVEL_STEP;
    return next >= TARGET_LEVEL ? TARGET_LEVEL : next;
  }

  function getBiomeKeyForLevel(lvl) {
    if (lvl === SECRET_LEVEL) return "abyss4000";
    if (lvl < 10) return "lava";
    if (lvl < 20) return "crypt";
    if (lvl <= 28) return "crystal";
    return "forest";
  }

  function getClickPowerForLevel(lvl) {
    if (lvl === SECRET_LEVEL) return 1;
    return Math.max(1, Math.round(1 + lvl * 2.4 + Math.pow(lvl, 1.35)));
  }

  function pickMonsterForLevel(lvl) {
    if (lvl === BOSS_LEVEL) return BOSS_TASUKETE;
    state.totalSpawns++;
    if (state.totalSpawns % 7 === 4) {
      return CHEST_MONSTER;
    }
    var bKey = getBiomeKeyForLevel(lvl);
    var pool = BIOMES[bKey].monsters;
    var idx = (lvl + state.killsInLevel + state.totalSpawns) % pool.length;
    return pool[idx];
  }

  function updateHud() {
    hudClickDamage.textContent = String(state.clickDamage);
    hudLevelText.textContent = "Level " + state.level;

    if (state.inSecret4000) {
      hudMonsterCounter.classList.remove("hidden");
      hudBossTimer.classList.add("hidden");
      hudKillText.textContent = "SECRET BOSS";
    } else if (state.level === BOSS_LEVEL && !state.finished) {
      hudMonsterCounter.classList.add("hidden");
      hudBossTimer.classList.remove("hidden");
      hudTimerText.textContent = state.bossTimeLeft.toFixed(1) + " sec.";
    } else {
      hudMonsterCounter.classList.remove("hidden");
      hudBossTimer.classList.add("hidden");
      hudKillText.textContent = state.killsInLevel + " / " + state.monstersPerLevel;
    }

    if (state.currentEnemy && !state.finished) {
      enemyHud.classList.remove("hidden");
      enemyName.textContent = state.currentEnemy.name;
      enemyName.classList.toggle("is-boss-name", !!state.currentEnemy.isBoss);

      if (state.inSecret4000) {
        enemyHpFill.style.width = "100%";
        enemyHpText.textContent = formatNumberDots(state.enemyHp);
      } else {
        var pct = Math.max(0, Math.min(100, (state.enemyHp / state.enemyMaxHp) * 100));
        enemyHpFill.style.width = pct.toFixed(1) + "%";
        enemyHpText.textContent = String(Math.max(0, state.enemyHp));
      }
    }
  }

  function renderActors(animateWalkIn) {
    if (state.finished || !state.currentEnemy) {
      activeActor.classList.add("hidden");
      queueActor.classList.add("hidden");
      enemyHud.classList.add("hidden");
      return;
    }

    activeActor.classList.remove("hidden");
    activeSprite.src = state.currentEnemy.sprite;
    activeSprite.classList.toggle("is-boss", !!state.currentEnemy.isBoss);
    activeSprite.classList.toggle("is-boss-4000", !!state.currentEnemy.isSecret4000);
    activeSprite.classList.toggle("is-chest", !!state.currentEnemy.isChest);

    bossAura.classList.toggle("hidden", !state.currentEnemy.isBoss);
    bossAura.classList.toggle("aura-4000", !!state.currentEnemy.isSecret4000);

    if (animateWalkIn) {
      state.walkInProgress = 0;
    } else {
      state.walkInProgress = 1;
      activeActor.style.transform = "translate3d(0, 0, 0)";
    }

    if (state.queuedEnemy) {
      queueActor.classList.remove("hidden");
      queueSprite.src = state.queuedEnemy.sprite;
      queueSprite.classList.toggle("is-chest", !!state.queuedEnemy.isChest);
    } else {
      queueActor.classList.add("hidden");
    }
  }

  function triggerStageFlash(isBossFlash) {
    stageFade.classList.toggle("boss-flash", !!isBossFlash);
    stageFade.classList.add("active");
    setTimeout(function () {
      stageFade.classList.remove("active");
      stageFade.classList.remove("boss-flash");
    }, isBossFlash ? 140 : 70);
  }

  function setupLevel(lvl, isInitial) {
    state.inSecret4000 = false;
    biomeVignette.classList.remove("abyss-4000");
    hudLevelText.classList.remove("level-secret");
    secret4000Banner.classList.add("hidden");

    state.level = lvl;
    state.killsInLevel = 0;
    state.clickDamage = getClickPowerForLevel(lvl);

    if (lvl >= TARGET_LEVEL) {
      triggerLevel38Modal();
      return;
    }

    var newBiome = getBiomeKeyForLevel(lvl);
    if (newBiome !== state.currentBiomeKey || isInitial) {
      state.currentBiomeKey = newBiome;
      biomeBg.className = "biome-bg " + BIOMES[newBiome].biomeClass;
    }

    if (lvl === BOSS_LEVEL) {
      triggerStageFlash(true);
      sfxBossAlarm();
      state.currentEnemy = BOSS_TASUKETE;
      state.queuedEnemy = null;
      state.enemyMaxHp = state.clickDamage * BOSS_MAX_HP;
      state.enemyHp = state.enemyMaxHp;
      state.bossTimeLeft = 30.0;
      state.bossUnlockTime = performance.now() + BOSS_INTRO_SHIELD_MS;

      bossSplash.classList.remove("hidden");
      setTimeout(function () {
        if (state.level === BOSS_LEVEL) bossSplash.classList.add("hidden");
      }, 1250);
    } else {
      if (!isInitial) {
        triggerStageFlash(false);
      }
      bossSplash.classList.add("hidden");
      state.currentEnemy = pickMonsterForLevel(lvl);
      state.queuedEnemy = state.monstersPerLevel > 1 ? pickMonsterForLevel(lvl) : null;
      state.enemyMaxHp = state.clickDamage;
      state.enemyHp = state.enemyMaxHp;
    }

    renderActors(!isInitial);
    updateHud();
  }

  function triggerLevel38Modal() {
    state.finished = true;
    state.inSecret4000 = false;
    state.level = TARGET_LEVEL;
    state.killsInLevel = state.monstersPerLevel;

    sfxLevel38Chime();

    state.currentBiomeKey = "forest";
    biomeBg.className = "biome-bg biome-forest";
    biomeVignette.classList.remove("abyss-4000");
    hudLevelText.classList.remove("level-secret");

    hudLevelText.textContent = "Level " + TARGET_LEVEL;
    hudMonsterCounter.classList.remove("hidden");
    hudBossTimer.classList.add("hidden");
    hudKillText.textContent = state.monstersPerLevel + " / " + state.monstersPerLevel;

    renderActors(false);

    cacheScreenOverlay.classList.add("hidden");
    congratsOverlay.classList.add("hidden");
    secret4000Modal.classList.add("hidden");
    secret4000Banner.classList.add("hidden");
    state.modalUnlockTime = performance.now() + MODAL_TAP_GUARD_MS;
    level38Overlay.classList.remove("hidden");
  }

  // =========================================================
  // KLIK-AFHANDELING
  // =========================================================
  function handleAttackTap(clientX, clientY) {
    if (state.finished || !state.currentEnemy) return;

    var now = performance.now();
    var rect = viewport.getBoundingClientRect();
    var tapX = clientX - rect.left;
    var tapY = clientY - rect.top;

    var actorCenterX = viewW * 0.5 + (tapX - viewW * 0.5) * 0.35;
    var actorCenterY = Math.min(Math.max(tapY, viewH * 0.34), viewH * 0.65);

    var isBoss = !!state.currentEnemy.isBoss;

    if (isBoss && now < state.bossUnlockTime) {
      spawnHitStar(actorCenterX, actorCenterY, true);
      return;
    }

    sfxSlash(isBoss);
    spawnHitStar(actorCenterX, actorCenterY, isBoss);
    spawnDamageNumber(actorCenterX, actorCenterY - 26, state.clickDamage, isBoss);

    if (state.inSecret4000) {
      state.enemyHp = Math.max(0, state.enemyHp - 1);
      state.secret4000Hits++;
      state.flinchProgress = 0;
      enemyHpText.textContent = formatNumberDots(state.enemyHp);

      if (state.enemyHp <= 0) {
        defeatSecretBoss(now);
        return;
      }
      if (state.secret4000Hits % SECRET_SAVE_EVERY === 0) saveSecretBossHp();

      if (state.secret4000Hits >= 12) {
        secret4000Banner.classList.remove("hidden");
        secret4000Hint.textContent =
          "Nog maar " + formatNumberDots(state.enemyHp) +
          (state.enemyHp === 1 ? " tik te gaan..." : " tikken te gaan...");
      }
      return;
    }

    state.enemyHp = Math.max(0, state.enemyHp - state.clickDamage);

    if (state.enemyHp > 0) {
      state.flinchProgress = 0;
      updateHud();
      return;
    }

    var defeated = state.currentEnemy;
    triggerCorpseAnim(defeated);
    sfxCoin();

    var coinCount = defeated.isBoss ? 8 : (defeated.isChest ? 4 : 2);
    spawnCoinsSparse(viewW * 0.48, viewH * 0.56, coinCount, now);

    if (defeated.isBoss) {
      setupLevel(computeNextLevel(state.level), false);
      return;
    }

    state.killsInLevel++;

    if (state.killsInLevel >= state.monstersPerLevel) {
      setupLevel(computeNextLevel(state.level), false);
      return;
    }

    state.currentEnemy = state.queuedEnemy || pickMonsterForLevel(state.level);
    var remainingAfterCurrent = state.monstersPerLevel - state.killsInLevel - 1;
    state.queuedEnemy = remainingAfterCurrent > 0 ? pickMonsterForLevel(state.level) : null;
    state.enemyMaxHp = state.clickDamage;
    state.enemyHp = state.enemyMaxHp;

    renderActors(true);
    updateHud();
  }

  viewport.addEventListener("pointerdown", function (e) {
    if (
      e.target.closest("#btn-fullscreen") ||
      e.target.closest("#btn-sound-toggle") ||
      e.target.closest("#level38-modal-overlay") ||
      e.target.closest("#cache-screen-overlay") ||
      e.target.closest("#congrats-modal-overlay") ||
      e.target.closest("#secret4000-modal-overlay") ||
      e.target.closest("#victory4000-modal-overlay") ||
      e.target.closest("#secret4000-banner")
    ) {
      return;
    }
    e.preventDefault();
    handleAttackTap(e.clientX, e.clientY);
  });

  btnOpenPackScreen.addEventListener("click", function () {
    if (performance.now() < state.modalUnlockTime) return;
    openCacheOfShardsScreen();
  });

  btnSpinPack.addEventListener("click", startPackSpin);
  btnOpenAllPacks.addEventListener("click", startPackSpin);
  btnCongratsOk.addEventListener("click", onCongratsOkClicked);

  btnStartSecret4000.addEventListener("click", function () {
    if (performance.now() < state.modalUnlockTime) return;
    startSecretLevel4000();
  });

  if (btnVictory4000Ok) {
    btnVictory4000Ok.addEventListener("click", function () {
      var now = performance.now();
      if (now < state.modalUnlockTime) {
        // Wie nog doorklikt (of een autoclicker) sluit de pop-up niet per ongeluk
        state.modalUnlockTime = now + 700;
        return;
      }
      closeVictory4000();
    });
  }

  if (btnRestartGame) btnRestartGame.addEventListener("click", restartGame);

  window.addEventListener("pagehide", saveSecretBossHp);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") saveSecretBossHp();
  });

  btnReopenGift.addEventListener("click", function () {
    showCongratulationsModal(true);
  });

  btnFullscreen.addEventListener("click", function () {
    var docEl = document.documentElement;
    if (!document.fullscreenElement) {
      if (docEl.requestFullscreen) docEl.requestFullscreen().catch(function () {});
    } else if (document.exitFullscreen) {
      document.exitFullscreen().catch(function () {});
    }
  });

  btnSoundToggle.addEventListener("click", function () {
    soundEnabled = !soundEnabled;
    btnSoundToggle.classList.toggle("sound-muted", !soundEnabled);
    if (soundEnabled) ensureAudio();
  });

  // =========================================================
  // RENDER-LOOP OP ÉÉN CANVAS
  // =========================================================
  var lastFrameTime = performance.now();

  function resizeCanvas() {
    var rect = viewport.getBoundingClientRect();
    viewW = Math.max(300, Math.floor(rect.width));
    viewH = Math.max(500, Math.floor(rect.height));
    fxCanvas.width = viewW;
    fxCanvas.height = viewH;
  }

  function initParticles() {
    particles = [];
    for (var i = 0; i < 20; i++) {
      particles.push({
        x: Math.random() * viewW,
        y: Math.random() * viewH,
        r: 1.2 + Math.random() * 2.2,
        vx: (Math.random() - 0.5) * 0.45,
        vy: -0.25 - Math.random() * 0.55,
        alpha: 0.2 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  function mainLoop(now) {
    var dt = Math.min(0.06, (now - lastFrameTime) / 1000);
    lastFrameTime = now;

    if (state.level === BOSS_LEVEL && !state.finished && !state.inSecret4000) {
      state.bossTimeLeft = Math.max(0, state.bossTimeLeft - dt);
      hudTimerText.textContent = state.bossTimeLeft.toFixed(1) + " sec.";
      if (state.bossTimeLeft <= 0) {
        state.bossTimeLeft = 30.0;
        state.enemyHp = state.enemyMaxHp;
        updateHud();
      }
    }

    if (state.walkInProgress < 1) {
      state.walkInProgress = Math.min(1, state.walkInProgress + dt / 0.13);
      var easeW = 1 - Math.pow(1 - state.walkInProgress, 3);
      var offsetX = (1 - easeW) * 115;
      activeActor.style.transform = "translate3d(" + offsetX.toFixed(1) + "px, 0, 0)";
    } else if (state.flinchProgress < 1) {
      state.flinchProgress = Math.min(1, state.flinchProgress + dt / 0.11);
      var flinchX = Math.sin(state.flinchProgress * Math.PI) * 7;
      activeActor.style.transform = "translate3d(" + flinchX.toFixed(1) + "px, 0, 0)";
    }

    for (var cIdx = 0; cIdx < 2; cIdx++) {
      var cs = corpseStates[cIdx];
      if (!cs.active) continue;
      cs.t += dt;
      var cp = Math.min(1, cs.t / cs.dur);
      var cEl = corpsePoolEls[cIdx];
      var slideX = -50 - cp * 135;
      var slideY = cp * 14;
      var rot = -cp * 80;
      var sc = 1 - cp * 0.18;
      cEl.style.opacity = (1 - cp).toFixed(2);
      cEl.style.transform =
        "translate3d(" + slideX.toFixed(1) + "%, " + slideY.toFixed(1) + "px, 0) rotate(" + rot.toFixed(1) + "deg) scale(" + sc.toFixed(2) + ")";
      if (cp >= 1) {
        cs.active = false;
        cEl.style.opacity = "0";
      }
    }

    fxCtx.clearRect(0, 0, viewW, viewH);

    var biome = BIOMES[state.currentBiomeKey] || BIOMES.lava;
    for (var i = 0; i < particles.length; i++) {
      var pt = particles[i];
      pt.phase += 0.03;
      pt.x += pt.vx + Math.sin(pt.phase) * 0.2;
      pt.y += biome.particleRise + pt.vy * 0.4;

      if (pt.y < -8) { pt.y = viewH + 8; pt.x = Math.random() * viewW; }
      if (pt.x < -8) pt.x = viewW + 8;
      if (pt.x > viewW + 8) pt.x = -8;

      var pAlpha = Math.max(0.1, Math.min(0.85, pt.alpha + Math.sin(pt.phase) * 0.18));
      fxCtx.beginPath();
      fxCtx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      fxCtx.fillStyle = biome.particleColor + pAlpha.toFixed(2) + ")";
      fxCtx.fill();
    }

    for (var m = activeCoins.length - 1; m >= 0; m--) {
      var coin = activeCoins[m];
      coin.t += dt;
      coin.vy += 22 * dt;
      coin.x += coin.vx * (dt * 60);
      coin.y += coin.vy * (dt * 60) * 0.25;

      if (coin.y >= coin.floorY) {
        coin.y = coin.floorY;
        if (coin.bounces < 1) {
          coin.vy = -coin.vy * 0.42;
          coin.bounces++;
        } else {
          coin.vy = 0;
          coin.vx *= 0.9;
        }
      }

      var cProg = coin.t / coin.dur;
      if (cProg >= 1) {
        activeCoins.splice(m, 1);
        continue;
      }
      fxCtx.globalAlpha = cProg > 0.72 ? (1 - cProg) / 0.28 : 1;
      fxCtx.drawImage(coinCanvasSprite, coin.x - 8, coin.y - 8, 16, 16);
    }

    for (var s = activeStars.length - 1; s >= 0; s--) {
      var st = activeStars[s];
      st.t += dt;
      var sp = st.t / st.dur;
      if (sp >= 1) {
        activeStars.splice(s, 1);
        continue;
      }
      var scale = sp < 0.35 ? 0.35 + (sp / 0.35) * 0.75 : 1.1 + ((sp - 0.35) / 0.65) * 0.2;
      var size = 96 * scale;
      fxCtx.save();
      fxCtx.globalAlpha = sp < 0.35 ? 1 : 1 - (sp - 0.35) / 0.65;
      fxCtx.translate(st.x, st.y);
      fxCtx.rotate(st.rot);
      fxCtx.drawImage(st.purple ? purpleStarSprite : blueStarSprite, -size / 2, -size / 2, size, size);
      fxCtx.restore();
    }

    if (activeNums.length > 0) {
      fxCtx.textAlign = "center";
      fxCtx.textBaseline = "middle";
      fxCtx.lineJoin = "round";
      for (var n = activeNums.length - 1; n >= 0; n--) {
        var dn = activeNums[n];
        dn.t += dt;
        var np = dn.t / dn.dur;
        if (np >= 1) {
          activeNums.splice(n, 1);
          continue;
        }
        var floatY = dn.y - np * 46;
        fxCtx.globalAlpha = np > 0.65 ? (1 - np) / 0.35 : 1;
        fxCtx.font = dn.big ? "900 22px Cinzel, Georgia, serif" : "900 19px Cinzel, Georgia, serif";
        fxCtx.lineWidth = 3.5;
        fxCtx.strokeStyle = "#1b0e00";
        fxCtx.strokeText(dn.text, dn.x, floatY);
        fxCtx.fillStyle = dn.big ? "#fff07c" : "#ffe24a";
        fxCtx.fillText(dn.text, dn.x, floatY);
      }
    }

    fxCtx.globalAlpha = 1;
    requestAnimationFrame(mainLoop);
  }

  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();
  buildDropGrid();
  initParticles();
  setupLevel(0, true);
  requestAnimationFrame(mainLoop);
})();
