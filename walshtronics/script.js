(() => {
'use strict';

const byId = id => document.getElementById(id);
const sides = ['top', 'bottom'];
const tags = { top: 'sydney', bottom: 'adam' };
const colors = { top: '#f6bacd', bottom: '#819de0' };
const HOLD_MS = 550;
const BURST_MS = 700;
const counterKinds = ['Flying','First strike','Deathtouch','Hexproof','Lifelink','Menace','Reach','Trample','Vigilance','+1/+1'];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const panels = {};
const timer = byId('timer');
const clock = timer.querySelector('span');
const gameOver = byId('game-over');
const restart = byId('start-dialog');
const menu = byId('device-menu');
const menuKey = byId('side-menu');
const pages = Object.fromEntries(['game','giant','season','history','settings'].map(id => [id, byId(id + '-screen')]));
let currentPage = 'game';
let giantSide = 'bottom';

function newTimer() { return { running: false, elapsed: 0, startTime: null, paused: false }; }
function newPlayer(name) { return {name, life: 40, wins: 0, losses: 0, journal: []}; }
function defaults() {
    return {players: {top: newPlayer('Sydney'), bottom: newPlayer('Adam')},
        timer: newTimer(), games: [], startingLife: 40, activeStartLife: 40, giants: {}};
}

// Full saves keep the original JSON format. A much smaller, revision-bound
// checkpoint covers live scoring without copying or rewriting the archive.
const MAIN = 'walshtronicsLifeLogger';
const LIVE = MAIN + '.play';
let frame = 0, task = 0, dirty = false, blocked = false;
const warning = byId('save-error');
function storageWarning(message = 'Couldn’t save. Export a backup in Options before closing.') {
    warning.textContent = message;
    warning.hidden = false;
}
function normalize(data) {
    const fresh = defaults();
    const result = {...fresh, ...data, players: {}, timer: {...fresh.timer, ...data.timer}};
    for (const side of sides) {
        result.players[side] = {...fresh.players[side], ...data.players?.[side]};
    }
    result.activeStartLife ??= result.startingLife;
    return result;
}
function readState() {
    try {
        const data = normalize(JSON.parse(localStorage.getItem(MAIN)) || {});
        const live = JSON.parse(localStorage.getItem(LIVE));
        if (live && live.revision === data.revision) {
            for (const side of sides) Object.assign(data.players[side], live.players[side]);
            data.timer = live.timer;
        }
        return data;
    } catch {
        blocked = true;
        storageWarning('Couldn’t read the saved game. Restore a backup in Options. The original save is untouched.');
        return defaults();
    }
}
let state = readState();
function cancelWrite() {
    if (frame) cancelAnimationFrame(frame);
    if (task) clearTimeout(task);
    frame = task = 0;
}
function saveState() {
    cancelWrite();
    dirty = false;
    if (blocked) return;
    try {
        const revision = (state.revision || 0) + 1;
        localStorage.setItem(MAIN, JSON.stringify({...state, revision}));
        state.revision = revision;
        localStorage.removeItem(LIVE);
        warning.hidden = true;
    } catch {
        // A partial save must never get attached to the wrong match.
        blocked = true;
        storageWarning();
    }
}
function writePlay() {
    cancelWrite();
    if (!dirty || blocked) return;
    const players = {};
    for (const side of sides) {
        const {life, journal} = state.players[side];
        players[side] = {life, journal};
    }
    try {
        localStorage.setItem(LIVE, JSON.stringify({revision: state.revision, players, timer: state.timer}));
        dirty = false;
        warning.hidden = true;
    } catch { storageWarning(); }
}
function schedulePlay() {
    dirty = true;
    if (!frame && !task) {
        frame = requestAnimationFrame(() => {
            frame = 0;
            task = setTimeout(writePlay, 0);
        });
    }
}
function signed(n) { return (n > 0 ? '+' : '') + String(n).replace('-', '−'); }
function formatTime(seconds) {
    return String(Math.floor(seconds / 60)).padStart(2,'0') + ':' + String(seconds % 60).padStart(2,'0');
}
let clockTick = 0;
function updateTimer() {
    clearTimeout(clockTick);
    const t = state.timer;
    if (t.running) {
        const ms = Math.max(0, Date.now() - t.startTime);
        t.elapsed = Math.floor(ms / 1000);
        if (!document.hidden) clockTick = setTimeout(updateTimer, 1005 - ms % 1000);
    }
    const value = formatTime(t.elapsed);
    if (clock.textContent !== value) clock.textContent = value;
    const mode = t.running ? 'running' : t.paused ? 'paused' : 'ready';
    if (timer.dataset.mode !== mode) {
        timer.dataset.mode = mode;
        timer.setAttribute('aria-label', t.running ? 'Pause timer' : t.paused ? 'Resume timer' : 'Start timer');
    }
}
function startClock() {
    const t = state.timer;
    t.startTime = Date.now() - t.elapsed * 1000;
    t.running = true;
    t.paused = false;
    updateTimer();
}
timer.onclick = () => {
    if (state.timer.running) {
        updateTimer();
        state.timer.running = false;
        state.timer.paused = true;
        updateTimer();
    } else startClock();
    schedulePlay();
};

// Short synthesized clicks are opt-in. All visual feedback works in silence.
let audio;
function feedback(full = false) {
    if (state.vibration !== false && navigator.vibrate && navigator.userActivation?.hasBeenActive) {
        try { navigator.vibrate(full ? 18 : 8); } catch {}
    }
    if (!state.keySounds || !window.AudioContext) return;
    try {
        audio ??= new AudioContext({latencyHint:'interactive'});
        if (audio.state === 'suspended') audio.resume().catch(() => {});
        const t = audio.currentTime;
        const click = audio.createOscillator();
        const envelope = audio.createGain();
        click.type = 'triangle';
        click.frequency.setValueAtTime(full ? 960 : 660, t);
        click.frequency.exponentialRampToValueAtTime(125, t + .038);
        envelope.gain.setValueAtTime(.001, t);
        envelope.gain.exponentialRampToValueAtTime(.14, t + .002);
        envelope.gain.exponentialRampToValueAtTime(.001, t + .04);
        click.connect(envelope).connect(audio.destination);
        click.start(t);
        click.stop(t + .042);
    } catch { /* Some devices restrict sound until a user gesture. */ }
}

function paintLife(side) {
    const {life} = panels[side];
    const value = String(state.players[side].life);
    life.firstChild.data = value;
    const digits = String(Math.max(2, value.length));
    if (life.dataset.digits !== digits) life.dataset.digits = digits;
}
function drawJournal(side) {
    const {log, undo} = panels[side];
    const entries = state.players[side].journal;
    undo.hidden = !entries.length;
    const lines = document.createDocumentFragment();
    for (let i = entries.length - 1; i >= 0 && lines.childElementCount < 4; i--) {
        if (!entries[i].change) continue;
        const row = document.createElement('div');
        const from = document.createElement('span');
        const diff = document.createElement('b');
        from.textContent = entries[i].start;
        diff.textContent = signed(entries[i].change);
        row.append(from, diff);
        lines.append(row);
    }
    log.replaceChildren(lines);
}
function settle(side) {
    const panel = panels[side];
    clearTimeout(panel.timeout);
    panel.burst = null;
    panel.bubble.classList.remove('visible');
    drawJournal(side);
}
function showChange(side, n) {
    const panel = panels[side];
    clearTimeout(panel.timeout);
    panel.bubble.textContent = signed(n);
    panel.bubble.classList.toggle('visible', !!n);
    panel.timeout = setTimeout(() => settle(side), BURST_MS);
}
// One journal row per rapid sequence. Keep individual steps so Undo can
// reverse a single tap or the complete five-point hold, even after a reload.
function score(side, press, full = false) {
    const panel = panels[side], player = state.players[side];
    const delta = press.step * (full ? 4 : 1);
    if (!state.timer.running && !state.timer.paused) startClock();
    if (!panel.burst) {
        panel.burst = {start: player.life, change: 0, end: player.life, steps: []};
        player.journal.push(panel.burst);
    }
    const entry = panel.burst;
    if (full) entry.steps[entry.steps.length - 1] += delta;
    else entry.steps.push(delta);
    player.life += delta;
    entry.end = player.life;
    entry.change += delta;
    paintLife(side);
    if (player.life <= 0) {
        finishGame(side, press);
    } else {
        if (panel.undo.hidden) panel.undo.hidden = false;
        showChange(side, entry.change);
        schedulePlay();
    }
    feedback(full);
}
function revertStep(side) {
    const player = state.players[side];
    const entry = player.journal.at(-1);
    if (!entry) return;
    const last = entry.steps?.pop() ?? entry.change;
    player.life -= last;
    if (!entry.steps?.length) player.journal.pop();
    else {
        entry.change -= last;
        entry.end = player.life;
    }
    paintLife(side);
    settle(side);
    return -last;
}

function release(side, pointerId) {
    const panel = panels[side], press = panel.press;
    if (!press || (pointerId != null && press.pointerId !== pointerId)) return;
    clearTimeout(press.timer);
    press.ring?.cancel();
    panel.press = null;
    press.key.classList.remove('down');
    panel.dial.classList.remove('charging','complete');
    panel.indicator.textContent = '±5';
}
function stopInputs() {
    for (const side of sides) release(side);
    clearTimeout(menuHold);
}
function playing() {
    return currentPage === 'game' && !gameOver.open && !restart.open && menu.hidden && byId('boot').hidden;
}
function startPress(side, key, event) {
    if (!playing()) return;
    const panel = panels[side];
    if (panel.press?.key === key) return;
    release(side);
    const step = Number(key.dataset.step);
    const press = {
        key, step, pointerId: event.pointerId, x: event.clientX, y: event.clientY,
        idle: !state.timer.running && !state.timer.paused
    };
    panel.press = press;
    key.classList.add('down');
    panel.dial.classList.add('charging');
    panel.indicator.textContent = signed(step * 5);
    score(side, press);
    if (panel.press !== press) return;
    if (!reduced.matches) {
        press.ring = panel.fill.animate([{strokeDashoffset:100},{strokeDashoffset:0}],
            {duration:HOLD_MS, easing:'linear', fill:'forwards'});
    }
    press.timer = setTimeout(() => {
        if (panel.press !== press || !playing()) return;
        panel.dial.classList.add('complete');
        score(side, press, true);
    }, HOLD_MS);
}
for (const side of sides) {
    const tag = tags[side];
    const root = byId(tag);
    const panel = panels[side] = {
        root, name:byId(tag+'-name'), life:byId(tag+'-life'), log:byId(side+'-journal'),
        bubble:byId(side+'-combo'), undo:byId('undo-'+side), dial:root.querySelector('.dial'),
        fill:root.querySelector('.fill'), indicator:root.querySelector('.dial b'),
        burst:null, press:null, timeout:0
    };
    for (const key of root.querySelectorAll('[data-step]')) {
        key.onpointerdown = event => {
            if (event.button !== 0 || !playing()) return;
            // Pointer capture and timers are independent on opposite sides.
            try { key.setPointerCapture(event.pointerId); } catch {}
            startPress(side, key, event);
        };
        key.onpointermove = event => {
            const press = panel.press;
            if (press?.pointerId === event.pointerId &&
                Math.hypot(event.clientX - press.x, event.clientY - press.y) > 36) {
                release(side, event.pointerId);
            }
        };
        key.onlostpointercapture = key.onpointercancel = key.onpointerup =
            event => release(side, event.pointerId);
        key.oncontextmenu = event => event.preventDefault();
        key.onclick = event => {
            // Keyboard and assistive clicks do not generate a pointer press.
            if (event.detail || event.pointerType || !playing() || panel.press) return;
            score(side, {step:Number(key.dataset.step),idle:!state.timer.running && !state.timer.paused});
        };
    }
    panel.undo.onclick = () => {
        if (!playing()) return;
        release(side);
        const change = revertStep(side);
        if (change) showChange(side, change);
        schedulePlay();
        feedback();
    };
}

function render() {
    for (const side of sides) {
        const {name} = state.players[side], panel = panels[side];
        panel.name.textContent = name;
        panel.undo.setAttribute('aria-label','Undo last change for ' + name);
        for (const key of panel.root.querySelectorAll('[data-step]')) {
            key.setAttribute('aria-label', name + (Number(key.dataset.step) > 0 ? ' plus one' : ' minus one'));
        }
        byId('edit-' + side).setAttribute('aria-label','Edit ' + name + ' record');
        paintLife(side);
        settle(side);
    }
    byId('custom-life').value = state.startingLife;
    for (const amount of [20,30,40,50]) byId('life-'+amount).setAttribute('aria-pressed', state.startingLife === amount);
    updateTimer();
}
function showWinner() {
    const loser = state.players.top.life <= 0 ? 'top' : 'bottom';
    const winner = loser === 'top' ? 'bottom' : 'top';
    byId('winner-text').textContent = state.players[winner].name + ' wins!';
    byId('scoreline').textContent = state.players[winner].life + ' to ' + state.players[loser].life;
    byId('final-time').textContent = 'Game time ' + formatTime(state.timer.elapsed);
    byId('undo-button').disabled = !state.undo;
    gameOver.style.setProperty('--accent', state.players[winner].color || colors[winner]);
    gameOver.showModal();
}
function finishGame(loser, press) {
    stopInputs();
    for (const side of sides) settle(side);
    updateTimer();
    const winner = loser === 'top' ? 'bottom' : 'top';
    const a = state.players[winner], b = state.players[loser];
    // The opponent can score while a first, lethal hold is charging.
    const undoToIdle = press.idle && !a.journal.length && !state.timer.paused;
    state.undo = {loser, timer:undoToIdle ? newTimer() : {...state.timer}};
    state.timer.running = false;
    updateTimer();
    a.wins++;
    b.losses++;
    const now = new Date();
    state.games.push({
        winner:a.name, loser:b.name, winnerSide:winner, startLife:state.activeStartLife,
        finishedAt:now.toISOString(), winnerLife:a.life, loserLife:b.life,
        duration:state.timer.elapsed, date:now.toLocaleDateString()
    });
    showWinner();
    saveState();
}
function undoGame() {
    if (!state.undo || !gameOver.open) return;
    if (typeof state.undo === 'string') {
        // Older releases stored a complete pre-victory snapshot.
        const restored = normalize(JSON.parse(state.undo));
        restored.revision = state.revision;
        state = restored;
    } else {
        const {loser, timer} = state.undo;
        const winner = loser === 'top' ? 'bottom' : 'top';
        state.games.pop();
        state.players[winner].wins--;
        state.players[loser].losses--;
        revertStep(loser);
        state.timer = timer;
        delete state.undo;
    }
    if (state.timer.running) startClock();
    gameOver.close();
    render();
    saveState();
    feedback();
}
function nextGame() {
    stopInputs();
    if (gameOver.open) gameOver.close();
    if (restart.open) restart.close();
    state.giants = {};
    state.activeStartLife = state.startingLife;
    delete state.undo;
    for (const side of sides) {
        state.players[side].life = state.startingLife;
        state.players[side].journal = [];
    }
    state.timer = newTimer();
    navigateTo('game');
    render();
    saveState();
}
function askNewGame() {
    if (gameOver.open || restart.open) return;
    toggleMenu(false);
    stopInputs();
    byId('start-detail').textContent = 'Both players will start at ' + state.startingLife +
        ' life. The current game won’t count toward your record.';
    restart.showModal();
}
byId('undo-button').onclick = undoGame;
gameOver.oncancel = event => event.preventDefault();
byId('next-game-button').onclick = nextGame;
byId('quick-new').onclick = byId('new-game').onclick = askNewGame;
byId('confirm-new').onclick = nextGame;
byId('cancel-new').onclick = () => restart.close();

let menuHold, heldMenu = false;
function toggleMenu(open) {
    stopInputs();
    menu.hidden = byId('menu-shade').hidden = !open;
    menuKey.setAttribute('aria-expanded', String(open));
    pages[currentPage].inert = open;
    if (open) menu.querySelector('.active').focus({preventScroll:true});
}
menuKey.onpointerdown = event => {
    if (event.button || !event.isPrimary) return;
    heldMenu = false;
    if (!playing()) return;
    try { menuKey.setPointerCapture(event.pointerId); } catch {}
    menuHold = setTimeout(() => {
        heldMenu = true;
        askNewGame();
    }, 650);
};
menuKey.onpointerup = menuKey.onlostpointercapture = menuKey.onpointercancel = () => clearTimeout(menuHold);
menuKey.oncontextmenu = event => event.preventDefault();
menuKey.onclick = event => {
    if (event.detail && heldMenu) { heldMenu = false; return; }
    toggleMenu(menu.hidden);
};
byId('menu-shade').onclick = () => toggleMenu(false);
function markPage() {
    for (const button of menu.querySelectorAll('[data-page]')) {
        const active = button.dataset.page === currentPage;
        button.classList.toggle('active', active);
        button.setAttribute('aria-current',active ? 'page' : 'false');
    }
}
function navigateTo(page) {
    toggleMenu(false);
    if (!pages[page] || page === currentPage) return;
    pages[currentPage].hidden = true;
    currentPage = page;
    if (page === 'season') updateSeason();
    if (page === 'history') updateHistory();
    if (page === 'giant') drawGiant();
    pages[page].hidden = false;
    pages[page].scrollTop = 0;
    markPage();
}
for (const button of menu.querySelectorAll('[data-page]')) button.onclick = () => navigateTo(button.dataset.page);
for (const back of document.querySelectorAll('.return-game')) back.onclick = () => navigateTo('game');
byId('open-giant').onclick = () => navigateTo('giant');
document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || gameOver.open || restart.open) return;
    if (!menu.hidden) { toggleMenu(false); menuKey.focus(); }
    else if (currentPage !== 'game') navigateTo('game');
});

// Season records can be adjusted independently of the saved match list.
function editSeason(side) {
    const player = state.players[side];
    const wins = prompt(player.name + ' wins', player.wins);
    if (wins === null) return;
    const losses = prompt(player.name + ' losses', player.losses);
    if (losses === null) return;
    const validCount = value => Number.isSafeInteger(Number(value)) && Number(value) >= 0;
    if (!validCount(wins) || !validCount(losses)) return alert('Enter whole numbers of wins and losses.');
    player.wins = Number(wins);
    player.losses = Number(losses);
    saveState();
    updateSeason();
}
function el(tag, text, className) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (className) node.className = className;
    return node;
}
function updateSeason() {
    const panel = byId('match-stats');
    panel.replaceChildren();
    function section(title, lines) {
        const card = el('section', null, 'stat-card');
        card.append(el('h2', title));
        for (const [name,value] of lines) {
            const row = el('p',null,'stat-row');
            row.append(el('span',name),el('strong',value));
            card.append(row);
        }
        panel.append(card);
    }
    const summary = () => ({duration:0, wins:0, streak:0, best:0});
    const records = {top:summary(), bottom:summary()};
    const games = state.games;
    let time = 0, min = Infinity, max = 0, life = 0, starts = 0;
    for (const game of games) {
        time += game.duration;
        min = Math.min(min,game.duration);
        max = Math.max(max,game.duration);
        if (Number.isFinite(game.startLife)) { life += game.startLife; starts++; }
        let winner = game.winnerSide;
        if (!winner && state.players.top.name !== state.players.bottom.name) {
            winner = sides.find(side => state.players[side].name === game.winner);
        }
        for (const side of sides) {
            const rec = records[side];
            if (winner === side) {
                rec.duration += game.duration;
                rec.wins++;
                rec.best = Math.max(rec.best, ++rec.streak);
            } else rec.streak = 0;
        }
    }
    section('Match history', [
        ['Recorded games', games.length],
        ['Average length', games.length ? formatTime(Math.round(time / games.length)) : '—'],
        ['Fastest / longest', games.length ? formatTime(min)+' / '+formatTime(max) : '—'],
        ['Average starting life', starts ? Number((life / starts).toFixed(1)) : '—'],
        ['Last played', games.at(-1)?.date ?? '—']
    ]);
    for (const side of sides) {
        const {name,wins,losses} = state.players[side], rec = records[side];
        section(name, [
            ['Season wins / losses',wins + ' / ' + losses],
            ['Season win rate',wins+losses ? Math.round(100*wins/(wins+losses))+'%' : '—'],
            ['Average win time',rec.wins ? formatTime(Math.round(rec.duration/rec.wins)) : '—'],
            ['Current / best win streak',rec.streak + ' / ' + rec.best]
        ]);
        const tag = tags[side];
        byId('season-'+tag+'-name').textContent = name;
        byId(tag+'-wins').textContent = wins;
        byId(tag+'-losses').textContent = losses;
    }
}
let historyCursor = 0;
function updateHistory() {
    const list = byId('history-list');
    list.replaceChildren();
    historyCursor = state.games.length;
    if (!historyCursor) list.append(el('p', 'Your finished games will appear here.','empty'));
    moreHistory();
}
function moreHistory() {
    const batch = document.createDocumentFragment();
    const stop = Math.max(0, historyCursor - 25);
    while (historyCursor > stop) {
        const game = state.games[--historyCursor];
        const card = el('article',null,'history-card');
        const title = el('div');
        title.append(el('h2',game.winner+' won'), el('p','Defeated '+game.loser));
        let date = game.date;
        if (game.finishedAt && Number.isFinite(Date.parse(game.finishedAt))) {
            date += ' · ' + new Date(game.finishedAt).toLocaleTimeString([], {hour:'numeric', minute:'2-digit'});
        }
        title.append(el('small', date));
        const result = el('div');
        if (Number.isFinite(game.winnerLife) && Number.isFinite(game.loserLife)) {
            result.append(el('strong',game.winnerLife + (game.loserLife < 0 ? ' to ' : ' – ') + game.loserLife,'final-score'));
        }
        result.append(el('small',formatTime(game.duration)));
        card.append(title,result);
        batch.append(card);
    }
    byId('history-list').append(batch);
    byId('show-more').hidden = historyCursor === 0;
}
byId('show-more').onclick = moreHistory;

function giantTracker() {
    state.giants ??= {};
    return state.giants[giantSide] ??= { held: [], previous: null, last: '' };
}
function changeGiant(held, last) {
    const tracker = giantTracker();
    tracker.previous = {held: tracker.held, last: tracker.last};
    tracker.held = held;
    tracker.last = last;
    saveState();
    drawGiant();
}
function drawGiant() {
    const {held, previous, last} = giantTracker();
    for (const side of ['top','bottom']) {
        const tab = byId('giant-'+side);
        tab.textContent = state.players[side].name;
        tab.setAttribute('aria-pressed',side === giantSide);
    }
    byId('giant-count').textContent = held.length+' / 10 counters';
    byId('giant-last').textContent = last;
    byId('giant-roll').disabled = held.length === 10;
    byId('giant-undo').disabled = !previous;
    byId('giant-reset').disabled = !held.length;
    for (const button of byId('giant-kinds').children) button.setAttribute('aria-pressed',held.includes(button.textContent));
}
for (const side of ['top','bottom']) byId('giant-'+side).onclick = () => { giantSide = side; drawGiant(); };
for (const kind of counterKinds) {
    const button = document.createElement('button');
    button.textContent = kind;
    button.onclick = () => {
        const {held} = giantTracker();
        if (held.includes(kind)) changeGiant(held.filter(k=>k!==kind),'Removed '+kind);
        else changeGiant([...held,kind],'Added '+kind);
    };
    byId('giant-kinds').append(button);
}
byId('giant-roll').onclick = () => {
    const {held} = giantTracker();
    const pool = counterKinds.filter(kind=>!held.includes(kind));
    if (!pool.length) return;
    const pick = pool[Math.floor(Math.random()*pool.length)];
    changeGiant([...held,pick],'Rolled '+pick);
};
byId('giant-undo').onclick = () => {
    const tracker = giantTracker();
    if (!tracker.previous) return;
    Object.assign(tracker,tracker.previous,{previous:null});
    saveState(); drawGiant();
};
byId('giant-reset').onclick = () => {
    if (confirm('Clear counters on this Giant?')) changeGiant([],'Counters cleared');
};

let wakeLock = null;
async function syncWakeLock() {
    if (!navigator.wakeLock) return;
    try {
        if (state.keepAwake === false || document.hidden) {
            if (wakeLock) await wakeLock.release();
        } else if (!wakeLock) {
            const lock = await navigator.wakeLock.request('screen');
            if (wakeLock || state.keepAwake === false || document.hidden) return lock.release();
            wakeLock = lock;
            lock.addEventListener('release', () => { if (wakeLock === lock) wakeLock = null; });
        }
    } catch { /* Low power mode or a hidden document can deny wake lock. */ }
}

for (const side of sides) {
    const name = byId('name-'+side), color = byId('color-'+side);
    const root = panels[side].root;
    function applyColor() {
        root.style.setProperty('--accent',color.value);
        const [r,g,b] = color.value.slice(1).match(/../g).map(hex => {
            const v = parseInt(hex,16) / 255;
            return v <= .04045 ? v / 12.92 : ((v+.055)/1.055)**2.4;
        });
        root.style.setProperty('--key-ink', .2126*r + .7152*g + .0722*b > .21 ? '#151621' : '#ffffff');
    }
    color.value = state.players[side].color || colors[side];
    applyColor();
    color.onchange = () => {
        state.players[side].color = color.value;
        applyColor();
        saveState();
    };
    name.value = state.players[side].name;
    name.onchange = () => {
        name.value = name.value.trim() || state.players[side].name;
        state.players[side].name = name.value;
        render();
        saveState();
    };
    byId('edit-'+side).onclick = () => editSeason(side);
}
function startingLife(value) {
    state.startingLife = value;
    render();
    saveState();
}
for (const value of [20,30,40,50]) byId('life-'+value).onclick = () => startingLife(value);
byId('apply-life').onclick = () => {
    const field = byId('custom-life');
    if (field.reportValidity()) startingLife(field.valueAsNumber);
};
for (const [id,key,fallback] of [['screen-look','screenLook','butter'],['digit-face','digitFace','console']]) {
    const select = byId(id);
    select.value = state[key] || fallback;
    document.body.dataset[key] = select.value;
    select.onchange = () => {
        state[key] = select.value;
        document.body.dataset[key] = select.value;
        saveState();
    };
}
byId('buzz-option').hidden = !navigator.vibrate;
for (const [id,field,initial] of [
    ['show-journal','showJournal',true], ['keep-awake','keepAwake',true],
    ['startup-chime','startupChime',true], ['key-sounds','keySounds',false], ['vibration','vibration',true]
]) {
    const toggle = byId(id);
    toggle.checked = state[field] ?? initial;
    toggle.onchange = () => {
        state[field] = toggle.checked;
        if (field === 'showJournal') document.body.classList.toggle('hide-journal',!state.showJournal);
        if (field === 'keepAwake') syncWakeLock();
        if ((field === 'keySounds' || field === 'vibration') && toggle.checked) feedback();
        saveState();
    };
}
document.body.classList.toggle('hide-journal',state.showJournal === false);
byId('reset-season').onclick = () => {
    if (!confirm('Reset both season records? Your match history will be kept.')) return;
    for (const side of sides) state.players[side].wins = state.players[side].losses = 0;
    saveState();
};
byId('clear-history').onclick = () => {
    if (!confirm('Clear match history? Season wins and losses will be kept.')) return;
    state.games = [];
    byId('history-list').replaceChildren();
    saveState();
};
byId('reset-all').onclick = () => {
    if (!confirm('Erase all games, settings and records from this device?')) return;
    cancelWrite();
    dirty = false;
    try {
        localStorage.removeItem(LIVE);
        localStorage.removeItem(MAIN);
        location.reload();
    } catch { storageWarning(); }
};
byId('export-save').onclick = () => {
    updateTimer();
    const backup = JSON.stringify({format:'Walshtronics Life Logger',version:1,state},null,2);
    const url = URL.createObjectURL(new Blob([backup],{type:'application/json'}));
    const link = el('a');
    link.href = url;
    link.download = 'walshtronics-life-logger.json';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),10000);
};
function validBackup(backup) {
    const data = backup?.state;
    const validTracker = t => Array.isArray(t?.held) && t.held.every(k => counterKinds.includes(k));
    return backup?.format === 'Walshtronics Life Logger' && backup.version === 1 &&
        Array.isArray(data?.games) && data.timer && Number.isFinite(data.timer.elapsed) &&
        Number.isInteger(data.startingLife) && data.startingLife > 0 && data.startingLife <= 9999 &&
        sides.every(side => {
            const p = data.players?.[side];
            return typeof p?.name === 'string' && Number.isFinite(p.life) &&
                Array.isArray(p.journal) && p.journal.every(e => e && Number.isFinite(e.change) &&
                    Number.isFinite(e.start) && (!e.steps || (Array.isArray(e.steps) && e.steps.every(Number.isFinite))));
        }) &&
        data.games.every(g => g && typeof g.winner === 'string' && typeof g.loser === 'string' && Number.isFinite(g.duration)) &&
        Object.values(data.giants ?? {}).every(g => validTracker(g) && (!g.previous || validTracker(g.previous)));
}
byId('import-save').onchange = async event => {
    const file = event.target.files[0];
    if (!file) return;
    try {
        const backup = JSON.parse(await file.text());
        if (!validBackup(backup)) throw Error();
        if (!confirm('Replace this device’s game, options and records with the backup?')) return;
        cancelWrite();
        dirty = false;
        try {
            localStorage.setItem(MAIN, JSON.stringify({...backup.state, revision:(state.revision || 0) + 1}));
            localStorage.removeItem(LIVE);
            location.reload();
        } catch { storageWarning('Couldn’t restore the backup. Check available storage.'); }
    } catch { alert('Choose a valid Walshtronics Life Logger backup.'); }
    finally { event.target.value = ''; }
};

function suspend() {
    stopInputs();
    writePlay();
}
window.addEventListener('blur', suspend);
window.addEventListener('pagehide', suspend);
document.addEventListener('visibilitychange', () => {
    if (document.hidden) suspend();
    else updateTimer();
    syncWakeLock();
});
window.addEventListener('pageshow', () => { updateTimer(); syncWakeLock(); });

if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./service-worker.js', {updateViaCache:'none'}).catch(() => {
        console.warn('Offline installation unavailable.');
    });
}
function playStartup(event) {
    // Unlock audio on the replay tap. Never queue a blocked launch sound.
    let sound = null;
    if (state.startupChime !== false && window.AudioContext) {
        try {
            audio ??= new AudioContext({latencyHint:'interactive'});
            if (audio.state !== 'running' && event?.isTrusted) {
                audio.resume().catch(() => {});
            }
            sound = audio;
        } catch { /* Startup also works without audio. */ }
    }
    animateWordmark(sound);
}
byId('replay').onclick = playStartup;
markPage();
render();
if (state.players.top.life <= 0 || state.players.bottom.life <= 0) showWinner();
else playStartup();
})();
