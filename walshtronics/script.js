/* ============================================================
   LIFE LEDGER V2
   PART 1
   Core State / Input / Combo Engine
============================================================ */
document.addEventListener("DOMContentLoaded", () => {

const DEFAULT_STATE = {
    players: {
        top: {
            name: "Sydney",
            life: 40,
            wins: 0,
            losses: 0,
            journal: []
        },
        bottom: {
            name: "Adam",
            life: 40,
            wins: 0,
            losses: 0,
            journal: []
        }
    },

    timer: {
        running: false,
        elapsed: 0,
        startTime: null
    },

    games: [],
    activeStartLife: null,
    startingLife: 40
};

let state = loadState();
let lastState = state.undo || null;


/* ============================================================
   Elements
============================================================ */

const topPlayer = document.getElementById("sydney");
const bottomPlayer = document.getElementById("adam");

const topLife = document.getElementById("sydney-life");
const bottomLife = document.getElementById("adam-life");

const topName = document.getElementById("sydney-name");
const bottomName = document.getElementById("adam-name");

const timer = document.getElementById("timer");

const gameOver = document.getElementById("game-over");
const winnerText = document.getElementById("winner-text");
const finalTime = document.getElementById("final-time");


/* ============================================================
   Floating Combo State
============================================================ */

const combo = {

    top:{
        amount:0,
        startLife:null,
        timer:null
    },

    bottom:{
        amount:0,
        startLife:null,
        timer:null
    }

};


/* ============================================================
   Create Floating Combo Indicators
============================================================ */

function createComboBubble(player){

    const bubble=document.createElement("div");

    bubble.className="combo-bubble";

    bubble.id=player+"-combo";

    bubble.style.opacity=0;

    document
        .getElementById(player==="top"?"sydney":"adam")
        .appendChild(bubble);

}

createComboBubble("top");
createComboBubble("bottom");

function createJournal(player){

    const journal=document.createElement("div");

    journal.className="life-journal";

    journal.id=player+"-journal";

    document
        .getElementById(player==="top"?"sydney":"adam")
        .appendChild(journal);

}

createJournal("top");
createJournal("bottom");


/* ============================================================
   Tap Controls
============================================================ */

for (const [player, panel] of [["top", topPlayer], ["bottom", bottomPlayer]]) {
    for (const button of panel.querySelectorAll("[data-step]")) {
        const step = Number(button.dataset.step);
        let holdTimer;
        button.onpointerdown = event => {
            if (!event.isPrimary || event.button !== 0 || gameOverVisible()) return;
            button.setPointerCapture(event.pointerId);
            changeLife(player, step);
            if (gameOverVisible()) return;
            holdTimer = setTimeout(() => {
                if (!gameOverVisible()) changeLife(player, step * 4);
            }, 550);
        };
        button.onlostpointercapture = button.onpointercancel = button.onpointerup = () => clearTimeout(holdTimer);
        button.oncontextmenu = event => event.preventDefault();
        button.onclick = event => {
            if (event.detail === 0 && !gameOverVisible()) changeLife(player, step);
        };
    }
}
/* ============================================================
   Combo Bubble
============================================================ */

function updateComboBubble(player){

    const bubble = document.getElementById(player + "-combo");

    bubble.getAnimations().forEach(animation => animation.cancel());
    const value = combo[player].amount;

    if(value === 0){

        bubble.textContent = "";
        bubble.style.opacity = 0;
        bubble.style.transform = "translate(-50%,-20%)";

        return;

    }

    bubble.textContent = (value > 0 ? "+" : "") + value;

    bubble.style.opacity = 1;
    bubble.style.transform = "translate(-50%,-80%)";

    bubble.animate([
        {
            transform: "translate(-50%,-40%) scale(.9)",
            opacity: .3
        },
        {
            transform: "translate(-50%,-80%) scale(1.15)",
            opacity: 1
        }
    ],{
        duration: 120,
        fill: "forwards"
    });

}
function commitCombo(player){

    clearTimeout(combo[player].timer);
    combo[player].timer = null;

    if(gameOverVisible()) return;

    if(combo[player].amount === 0) {
        combo[player].startLife = null;
        return;
    }

    state.players[player].journal.push({

        start: combo[player].startLife,
        change: combo[player].amount,
        end: state.players[player].life

    });

    const bubble = document.getElementById(player + "-combo");

    bubble.getAnimations().forEach(a => a.cancel());

    bubble.style.opacity = 0;
    bubble.style.transform = "translate(-50%,-50%)";
    bubble.textContent = "";

    combo[player].amount = 0;
    combo[player].startLife = null;

    saveState();

}
function renderJournal(player){

    const panel = document.getElementById(player + "-journal");

    panel.innerHTML = "";

    const entries = state.players[player].journal;

    entries.slice(-3).forEach(entry => {

        const row = document.createElement("div");

        row.className = "journal-row";

        row.innerHTML = `
            <span class="old-life">${Number(entry.start)}</span>
            <span class="change">${entry.change > 0 ? "+" : ""}${Number(entry.change)}</span>
        `;

        panel.appendChild(row);

    });

    const current = document.createElement("div");

    current.className = "journal-current";
    current.textContent = state.players[player].life;

    panel.appendChild(current);

}
/* ============================================================
   Life Change
============================================================ */

function changeLife(player,amount){

    lastState=JSON.stringify(state);

    if(!state.timer.running && !state.timer.paused){

        state.timer.running=true;

        state.timer.startTime=Date.now();

    }

    if(combo[player].startLife===null){

        combo[player].startLife=
            state.players[player].life;

    }

    state.players[player].life+=amount;

    combo[player].amount+=amount;

    updateComboBubble(player);

    clearTimeout(combo[player].timer);

    combo[player].timer=setTimeout(()=>{

        commitCombo(player);

        render();

    },700);

    checkWinner();

    saveState();

    render();

}



function checkWinner(){

    let winner = null;
    let loser = null;


    if(state.players.top.life <= 0){

        winner = "bottom";
        loser = "top";

    }


    if(state.players.bottom.life <= 0){

        winner = "top";
        loser = "bottom";

    }


    if(winner){

        finishGame(winner, loser);

    }

}



function finishGame(winner, loser){
    document.getElementById("undo-button").disabled = false;

    state.undo = lastState;
    updateTimer();


    state.timer.running = false;


    state.players[winner].wins++;
    state.players[loser].losses++;


    state.games.push({

        winner:
        state.players[winner].name,

        loser:
        state.players[loser].name,

        winnerSide: winner,
        startLife: state.activeStartLife,
        finishedAt: new Date().toISOString(),
        winnerLife: state.players[winner].life,
        loserLife: state.players[loser].life,
        duration: state.timer.elapsed,

        date:
        new Date().toLocaleDateString()

    });


    winnerText.textContent =
    "🏆 " + state.players[winner].name + " Wins!";


    finalTime.textContent =
    "Time: " + formatTime(state.timer.elapsed);


    gameOver.classList.remove("hidden");


    saveState();

}



function nextGame(){
    state.giants = {};
    state.activeStartLife = state.startingLife;
    delete state.undo;
    lastState = null;

    clearTimeout(combo.top.timer);
    clearTimeout(combo.bottom.timer);

    combo.top.timer = null;
    combo.bottom.timer = null;

    combo.top.amount = 0;
    combo.bottom.amount = 0;

    combo.top.startLife = null;
    combo.bottom.startLife = null;

    state.players.top.life = state.startingLife;
    state.players.bottom.life = state.startingLife;

    state.players.top.journal = [];
    state.players.bottom.journal = [];

    state.timer = {

        running: false,
        elapsed: 0,
        startTime: null

    };

    const topBubble = document.getElementById("top-combo");
    const bottomBubble = document.getElementById("bottom-combo");

    topBubble.getAnimations().forEach(a => a.cancel());
    bottomBubble.getAnimations().forEach(a => a.cancel());

    topBubble.textContent = "";
    bottomBubble.textContent = "";

    topBubble.style.opacity = 0;
    bottomBubble.style.opacity = 0;

    topBubble.style.transform = "translate(-50%,-50%)";
    bottomBubble.style.transform = "translate(-50%,-50%)";

    document.getElementById("top-journal").innerHTML = "";
    document.getElementById("bottom-journal").innerHTML = "";

    gameOver.classList.add("hidden");

    saveState();

    render();

}



function undoGame(){

    if(lastState){

        state = JSON.parse(lastState);

    }


    gameOver.classList.add("hidden");
combo.top.amount = 0;
combo.bottom.amount = 0;

combo.top.startLife = null;
combo.bottom.startLife = null;

clearTimeout(combo.top.timer);
clearTimeout(combo.bottom.timer);

document.getElementById("top-combo").textContent = "";
document.getElementById("bottom-combo").textContent = "";

document.getElementById("top-combo").style.opacity = 0;
document.getElementById("bottom-combo").style.opacity = 0;
    saveState();

    render();

}



function render(){

    topLife.textContent = state.players.top.life;
    bottomLife.textContent = state.players.bottom.life;

    topName.textContent = state.players.top.name;
    bottomName.textContent = state.players.bottom.name;

    for (const side of ["top", "bottom"]) {
        const name = state.players[side].name;
        const panel = side === "top" ? topPlayer : bottomPlayer;
        for (const button of panel.querySelectorAll("[data-step]")) {
            const amount = Number(button.dataset.step);
            button.setAttribute("aria-label", name + (amount > 0 ? " plus " : " minus ") + Math.abs(amount));
        }
        document.getElementById("edit-" + side).textContent = "Edit " + name + " record";
    }
    document.getElementById("custom-life").value = state.startingLife;
    for (const amount of [20, 30, 40, 50]) document.getElementById("life-" + amount).setAttribute("aria-pressed", state.startingLife === amount);
    renderJournal("top");
    renderJournal("bottom");

    updateTimer();

}



function updateTimer(){

    if(state.timer.running){

        state.timer.elapsed =
        Math.floor(
            (Date.now()-state.timer.startTime)/1000
        );

    }


    timer.textContent =
    (state.timer.paused ? "▷ " : "") + formatTime(state.timer.elapsed);

}



function formatTime(seconds){

    let minutes =
    Math.floor(seconds/60);

    let secs =
    seconds % 60;


    return (
        String(minutes).padStart(2,"0")
        + ":" +
        String(secs).padStart(2,"0")
    );

}



function gameOverVisible(){

    return !gameOver.classList.contains("hidden");

}



function saveState(){

    const save = state;

    localStorage.setItem(
        "walshtronicsLifeLogger",
        JSON.stringify(save)
    );

}



function loadState(){

    const saved = localStorage.getItem("walshtronicsLifeLogger");

    if(!saved){
        DEFAULT_STATE.activeStartLife = 40;
        return JSON.parse(JSON.stringify(DEFAULT_STATE));
    }

    try{

        const loaded = JSON.parse(saved);

        return {
            ...DEFAULT_STATE,
            ...loaded,
            players:{
                top:{
                    ...DEFAULT_STATE.players.top,
                    ...loaded.players?.top
                },
                bottom:{
                    ...DEFAULT_STATE.players.bottom,
                    ...loaded.players?.bottom
                }
            }
        };

    }catch(err){

        console.warn("Corrupted save detected. Resetting.");

        localStorage.removeItem("walshtronicsLifeLogger");

        return JSON.parse(JSON.stringify(DEFAULT_STATE));

    }

}
// ============= NAVIGATION & SETTINGS =============

const pages = {
    game: document.getElementById("game-screen"),
    season: document.getElementById("season-screen"),
    history: document.getElementById("history-screen"),
    giant: document.getElementById("giant-screen"),
    settings: document.getElementById("settings-screen")
};

let currentPage = 'game';


// Wait for DOM to be ready, then set up nav and settings
function setupUI() {

   const navButtons = document.querySelectorAll("nav button");
    
    if (navButtons.length === 0) {
        console.error("Navigation buttons not found!");
        return;

    }
    
    const menu = document.getElementById("device-menu");
    const menuKey = document.getElementById("side-menu");
    function toggleMenu(open) {
        menu.hidden = !open;
        menuKey.setAttribute("aria-expanded", String(open));
    }
    menuKey.onclick = () => toggleMenu(menu.hidden);
    document.addEventListener("keydown", event => {
        if (event.key === "Escape" && !menu.hidden) {
            toggleMenu(false);
            menuKey.focus();
        }
    });

    // Setup navigation
    navButtons.forEach(button => {
        button.onclick = (e) => {
            e.preventDefault();
            toggleMenu(false);
            navigateTo(button.dataset.page);
        };
    });
    
    // Initialize first page as active
    document.querySelector('nav button[data-page="game"]').classList.add("active");
    
    // Setup settings buttons
    setupSettingsButtons();
}

function setupSettingsButtons() {
    for (const side of ["top", "bottom"]) {
        const field = document.getElementById("name-" + side);
        const color = document.getElementById("color-" + side);
        const panel = side === "top" ? topPlayer : bottomPlayer;
        color.value = state.players[side].color || (side === "top" ? "#f6bacd" : "#7189c9");
        function applyColor() {
            panel.style.setProperty("--accent", color.value);
            const [r, g, b] = color.value.slice(1).match(/../g).map(channel => {
                const value = parseInt(channel, 16) / 255;
                return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
            });
            panel.style.setProperty("--key-ink", .2126*r + .7152*g + .0722*b > .24 ? "#242130" : "#fff");
        }
        applyColor();
        color.onchange = () => {
            state.players[side].color = color.value;
            applyColor();
            saveState();
        };
        field.value = state.players[side].name;
        field.onchange = () => {
            field.value = field.value.trim() || state.players[side].name;
            state.players[side].name = field.value;
            saveState();
            render();
        };
        document.getElementById("edit-" + side).onclick = () => editSeason(side);
    }
    document.getElementById("undo-button").onclick = undoGame;
    document.getElementById("next-game-button").onclick = nextGame;
    document.getElementById("quick-new").onclick = () => document.getElementById("new-game").click();
    document.getElementById("open-giant").onclick = () => navigateTo("giant");
    document.getElementById("giant-back").onclick = () => navigateTo("game");
    document.getElementById("replay").onclick = animateWordmark;


    timer.onclick = () => {
        if (state.timer.running) {
            updateTimer();
            state.timer.running = false;
            state.timer.paused = true;
        } else {
            state.timer.startTime = Date.now() - state.timer.elapsed * 1000;
            state.timer.running = true;
            state.timer.paused = false;
        }
        updateTimer();
        saveState();
    };
    document.getElementById("apply-life").onclick = () => {
        const field = document.getElementById("custom-life");
        if (field.value && field.reportValidity()) updateSettingsLife(field.valueAsNumber);
    };
    document.getElementById("life-50").onclick = () => updateSettingsLife(50);
    document.getElementById("life-20")?.addEventListener("click", () => updateSettingsLife(20));
    document.getElementById("life-30")?.addEventListener("click", () => updateSettingsLife(30));
    document.getElementById("life-40")?.addEventListener("click", () => updateSettingsLife(40));

    document.getElementById("new-game")?.addEventListener("click", () => {

        if (confirm("Start a new game?")) {
            nextGame();
        }

    });

    document.getElementById("reset-season")?.addEventListener("click", () => {

        if (!confirm("Reset season?")) return;

        state.players.top.wins = 0;
        state.players.top.losses = 0;
        state.players.bottom.wins = 0;
        state.players.bottom.losses = 0;

        saveState();
        updateSeason();

    });

    document.getElementById("clear-history")?.addEventListener("click", () => {

        if (!confirm("Clear history?")) return;

        state.games = [];
        saveState();
        updateHistory();

    });

    document.getElementById("reset-all")?.addEventListener("click", () => {

        if (!confirm("Erase everything?")) return;

        localStorage.removeItem("walshtronicsLifeLogger");
        location.reload();

    });

}

// Call setup when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setupUI);
} else {
    setupUI();
}

function navigateTo(newPage) {
    if (!pages[newPage] || newPage === currentPage) return;
    pages[currentPage].style.display = "none";
    if (newPage === "season") updateSeason();
    if (newPage === "giant") drawGiant();
    if (newPage === "history") updateHistory();
    pages[newPage].style.display = newPage === "game" ? "flex" : "block";
    for (const button of document.querySelectorAll("nav [data-page]")) {
        button.classList.toggle("active", button.dataset.page === newPage);
        button.setAttribute("aria-current", button.dataset.page === newPage ? "page" : "false");
    }
    currentPage = newPage;
}

function editSeason(player){

    const name = state.players[player].name;

    const wins = prompt(
        `Enter ${name}'s wins:`,
        state.players[player].wins
    );

    if(wins === null) return;


    const losses = prompt(
        `Enter ${name}'s losses:`,
        state.players[player].losses
    );

    if(losses === null) return;


    state.players[player].wins =
        Math.max(0, Number(wins) || 0);


    state.players[player].losses =
        Math.max(0, Number(losses) || 0);


    saveState();

    updateSeason();

}
function updateSeason(){
    drawStats();

    console.log("Season update started");



    const adamName = document.getElementById("season-adam-name");

    if(!adamName){
        console.error("Season HTML missing");
        return;
    }

    adamName.textContent = state.players.bottom.name;

    document.getElementById("season-sydney-name").textContent =
        state.players.top.name;

    document.getElementById("adam-wins").textContent =
        state.players.bottom.wins;

    document.getElementById("adam-losses").textContent =
        state.players.bottom.losses;

    document.getElementById("sydney-wins").textContent =
        state.players.top.wins;

    document.getElementById("sydney-losses").textContent =
        state.players.top.losses;


    console.log("Season update complete");

}

function updateHistory(){

    let list = document.getElementById("history-list");

    if(state.games.length === 0){
        list.innerHTML = "<p>No games played yet.</p>";
        return;
    }

    list.innerHTML = "";

    [...state.games].reverse().forEach(game => {
        let card = document.createElement("div");
        card.className = "history-card";
        for (const [tag, value] of [["h2", game.winner + " won"], ["p", "Defeated " + game.loser], ["p", formatTime(game.duration)], ["p", game.date]]) {
            const element = document.createElement(tag);
            element.textContent = value;
            card.appendChild(element);
        }
        if (Number.isFinite(game.winnerLife) && Number.isFinite(game.loserLife)) {
            const score = document.createElement("strong");
            score.className = "final-score";
            score.textContent = game.winnerLife + " – " + game.loserLife;
            score.setAttribute("aria-label", "Final life totals " + score.textContent);
            card.appendChild(score);
        }
        list.appendChild(card);
    });
}

// ============= SETTINGS =============

function updateSettingsLife(amount){

    state.startingLife = Number(amount);

    saveState();
    render();
}
let wakeLock = null;

async function requestWakeLock() {
  if (state.keepAwake === false) return;
  try {
    if ('wakeLock' in navigator && wakeLock === null) {
      wakeLock = await navigator.wakeLock.request('screen');

      wakeLock.addEventListener('release', () => {
        wakeLock = null;
        console.log('Wake Lock released');
      });

      console.log('Wake Lock active');
    }
  } catch (err) {
    console.error('Wake Lock failed:', err);
  }
}

// Request when page loads
window.addEventListener('load', requestWakeLock);

// Re-request when returning to the app
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    requestWakeLock();
  }
});
// Register PWA Service Worker

if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./service-worker.js")
    .then(() => {
        console.log("Life Ledger is ready offline");
    });
}

const byId = id => document.getElementById(id);
const counterKinds = ['Flying','First strike','Deathtouch','Hexproof','Lifelink','Menace','Reach','Trample','Vigilance','+1/+1'];
let giantSide = 'bottom';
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
function drawStats() {
    const panel = byId('match-stats');
    panel.replaceChildren();
    function row(label,value) {
        const line = document.createElement('p');
        line.textContent = label+' · '+value;
        panel.append(line);
    }
    const games = state.games;
    const times = games.map(g=>g.duration).filter(Number.isFinite);
    const mean = values => values.reduce((sum,n)=>sum+n,0)/values.length;
    const duration = values => values.length ? formatTime(Math.round(mean(values))) : '—';
    row('Recorded games',games.length);
    row('Average length',duration(times));
    row('Fastest / longest',times.length ? formatTime(Math.min(...times))+' / '+formatTime(Math.max(...times)) : '—');
    row('Last played',games.at(-1)?.date ?? '—');
    const starts = games.map(g=>g.startLife).filter(Number.isFinite);
    row('Average starting life',starts.length ? Number(mean(starts).toFixed(1)) : '—');
    const winners = games.map(g=>g.winnerSide ?? (['top','bottom'].filter(s=>state.players[s].name===g.winner).length===1 ? ['top','bottom'].find(s=>state.players[s].name===g.winner) : null));
    for (const side of ['top','bottom']) {
        const {name,wins,losses} = state.players[side];
        const heading = document.createElement('h2');heading.textContent=name;panel.append(heading);
        row('Season wins / losses',wins+' / '+losses);
        row('Season win rate',wins+losses ? Math.round(100*wins/(wins+losses))+'%' : '—');
        row('Average win time',duration(games.filter((g,i)=>winners[i]===side).map(g=>g.duration).filter(Number.isFinite)));
        let streak=0,best=0;
        for (const winner of winners) {streak=winner===side ? streak+1 : 0;best=Math.max(best,streak);}
        row('Current / best win streak',streak+' / '+best);
    }
}
function applyOptions() {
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
    byId('show-journal').checked = state.showJournal !== false;
    byId('keep-awake').checked = state.keepAwake !== false;
    document.body.classList.toggle('hide-journal',state.showJournal===false);
}
byId('show-journal').onchange = event => { state.showJournal=event.target.checked;applyOptions();saveState(); };
byId('keep-awake').onchange = async event => {
    state.keepAwake=event.target.checked;saveState();
    if (state.keepAwake) await requestWakeLock(); else if (wakeLock) await wakeLock.release();
};
byId('export-save').onclick = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify({format:'Walshtronics Life Logger',version:1,state},null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='walshtronics-life-logger.json';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),10000);
};
byId('import-save').onchange = async event => {
    try {
        const file=event.target.files[0];if (!file) return;
        const backup=JSON.parse(await file.text());
        const data=backup.state;
        if (backup.format!=='Walshtronics Life Logger'||backup.version!==1||!Array.isArray(data?.games)||!data.timer||!Number.isFinite(data.startingLife)||
            !['top','bottom'].every(side=>typeof data.players?.[side]?.name==='string' && Number.isFinite(data.players[side].life) && Array.isArray(data.players[side].journal))||
            !data.games.every(g=>g && typeof g.winner==='string' && typeof g.loser==='string' && Number.isFinite(g.duration))||
            !Object.values(data.giants??{}).every(g=>Array.isArray(g?.held)&&g.held.every(k=>counterKinds.includes(k)))) throw Error();
        if (confirm('Replace this device’s game, options and records with the backup?')) {
            localStorage.setItem('walshtronicsLifeLogger',JSON.stringify(data));location.reload();
        }
    } catch { alert('Choose a valid Walshtronics Life Logger backup.'); }
    event.target.value='';
};
applyOptions();

render();
setInterval(updateTimer, 1000);
if (state.players.top.life <= 0 || state.players.bottom.life <= 0) {
    const winner = state.players.top.life <= 0 ? "bottom" : "top";
    winnerText.textContent = state.players[winner].name + " wins!";
    finalTime.textContent = "Time: " + formatTime(state.timer.elapsed);
    document.getElementById("undo-button").disabled = !lastState;
    gameOver.classList.remove("hidden");
}
animateWordmark();
});