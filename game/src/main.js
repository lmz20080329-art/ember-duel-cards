// Ember Duel — table wiring: input (mouse, touch, keyboard), Vex's paced
// turn, synthesized sound, drifting embers, and the deterministic
// ?shot=title|play|win|lose set-pieces the screenshots are taken from.
import { makeCard, SUITS } from "./cards.js";
import { newDuel, playCard, endPlayerTurn, beginEnemyTurn, aiStep, log } from "./engine.js";
import { render, cardEl, floatNumber } from "./render.js";

const els = {
  table: document.getElementById("table"),
  enemyBanner: document.getElementById("enemy-banner"),
  playerBanner: document.getElementById("player-banner"),
  enemyHand: document.getElementById("enemy-hand"),
  playerHand: document.getElementById("player-hand"),
  played: document.getElementById("played"),
  log: document.getElementById("log"),
  endTurn: document.getElementById("end-turn"),
  turnBanner: document.getElementById("turnbanner"),
  title: document.getElementById("title-screen"),
  end: document.getElementById("end-screen"),
  endTitle: document.getElementById("end-title"),
  endText: document.getElementById("end-text"),
};

const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed") || Math.floor(Math.random() * 1e9));
let state = newDuel(seed);
let busy = false;
let runToken = 0;
let muted = false;

// ---- tiny synthesized sound (no audio files, works offline) ----
let audio = null;
function tone(freq, dur = 0.12, type = "triangle", gain = 0.06) {
  if (muted) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type; osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, audio.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
    osc.connect(amp).connect(audio.destination);
    osc.start(); osc.stop(audio.currentTime + dur);
  } catch { /* sound is decoration; never break the duel */ }
}
const sfx = {
  play: () => tone(520, 0.09),
  hit: (big) => { tone(big ? 90 : 140, 0.22, "sawtooth", 0.09); if (big) tone(60, 0.3, "square", 0.07); },
  heal: () => { tone(660, 0.12); setTimeout(() => tone(880, 0.16), 90); },
  kindle: () => { tone(990, 0.1); setTimeout(() => tone(1320, 0.18), 80); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.28), i * 150)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.3, "sine"), i * 170)),
};

// ---- drifting embers behind the felt ----
const canvas = document.getElementById("embers");
const ctx = canvas.getContext("2d");
let sparks = [];
function sizeCanvas() {
  canvas.width = innerWidth; canvas.height = innerHeight;
  sparks = Array.from({ length: 70 }, () => ({
    x: Math.random() * canvas.width, y: Math.random() * canvas.height,
    r: 0.8 + Math.random() * 2.2, vy: 0.25 + Math.random() * 0.8,
    sway: Math.random() * Math.PI * 2,
  }));
}
addEventListener("resize", sizeCanvas);
sizeCanvas();
(function drift(t) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (const s of sparks) {
    s.y -= s.vy; s.sway += 0.01;
    if (s.y < -4) { s.y = canvas.height + 4; s.x = Math.random() * canvas.width; }
    ctx.beginPath();
    ctx.arc(s.x + Math.sin(s.sway) * 14, s.y, s.r, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,160,70,.75)";
    ctx.fill();
  }
  requestAnimationFrame(drift);
})(0);

function paint(dealtUids) {
  render(state, els, { dealtUids: dealtUids || new Set() });
}

function showEvents(events) {
  for (const ev of events || []) {
    if (ev.type === "damage") {
      const anchor = ev.target === "player" ? els.playerBanner : els.enemyBanner;
      floatNumber(anchor, ev.amount > 0 ? `−${ev.amount} ❤` : "BLOCKED", ev.amount > 0 ? "#ff6b4a" : "#7dd3fc");
      sfx.hit(ev.amount >= 8);
      if (ev.amount >= 8) { els.table.classList.remove("shake"); void els.table.offsetWidth; els.table.classList.add("shake"); }
    }
    if (ev.type === "reflect") floatNumber(ev.target === "player" ? els.playerBanner : els.enemyBanner, `▲ −${ev.amount}`, "#4ade80");
    if (ev.type === "heal" && ev.amount > 0) {
      floatNumber(ev.target === "player" ? els.playerBanner : els.enemyBanner, `+${ev.amount} ❤`, "#7ee787");
      sfx.heal();
    }
    if (ev.type === "kindle") {
      floatNumber(ev.side === "player" ? els.playerBanner : els.enemyBanner,
        `${SUITS[ev.suit].glyph} KINDLED!`, SUITS[ev.suit].color);
      sfx.kindle();
    }
  }
}

function maybeEnd() {
  if (state.phase !== "won" && state.phase !== "lost") return false;
  const won = state.phase === "won";
  els.endTitle.textContent = won ? "★ VICTORY ★" : "DEFEAT";
  els.endText.innerHTML = won
    ? `Vex's ember gutters out on turn ${state.turn}.<br>You stand with <b>${state.player.hp} HP</b> to spare — the table is yours.`
    : `Your ember fades on turn ${state.turn} with Vex at <b>${state.enemy.hp} HP</b>.<br>Block her telegraphed strikes, Kindle your suits, and duel again.`;
  setTimeout(() => { els.end.hidden = false; }, 650);
  if (won) sfx.win(); else sfx.lose();
  return true;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function vexTurn(token) {
  busy = true;
  beginEnemyTurn(state);
  paint();
  await sleep(650);
  while (token === runToken) {
    const events = aiStep(state);
    if (!events) break; // her turn is over; yours has begun inside aiStep
    sfx.play();
    paint();
    showEvents(events);
    if (maybeEnd()) { busy = false; paint(); return; }
    await sleep(900);
  }
  busy = false;
  paint(new Set(state.player.hand.map((c) => c.uid)));
}

function tryPlay(index) {
  if (busy || state.phase !== "player" || !els.title.hidden || !els.end.hidden) return;
  const cardElClicked = els.playerHand.children[index];
  const events = playCard(state, "player", index);
  if (!events) { tone(180, 0.1, "square", 0.04); return; }
  sfx.play();
  if (cardElClicked) cardElClicked.classList.add("played-fly");
  paint();
  showEvents(events);
  maybeEnd();
}

function tryEndTurn() {
  if (busy || state.phase !== "player" || !els.title.hidden) return;
  endPlayerTurn(state);
  paint();
  vexTurn(runToken);
}

function restart(newSeed) {
  runToken++;
  busy = false;
  state = newDuel(newSeed ?? Math.floor(Math.random() * 1e9));
  els.end.hidden = true;
  els.title.hidden = true;
  paint(new Set(state.player.hand.map((c) => c.uid)));
}

els.playerHand.addEventListener("click", (e) => {
  const el = e.target.closest(".card");
  if (el) tryPlay(Number(el.dataset.index));
});
els.playerHand.addEventListener("keydown", (e) => {
  const el = e.target.closest(".card");
  if (el && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); tryPlay(Number(el.dataset.index)); }
});
els.endTurn.addEventListener("click", tryEndTurn);
document.getElementById("restart").addEventListener("click", () => restart());
document.getElementById("again").addEventListener("click", () => restart());
document.getElementById("start").addEventListener("click", () => {
  els.title.hidden = true;
  paint(new Set(state.player.hand.map((c) => c.uid)));
  tone(784, 0.15);
});
document.getElementById("mute").addEventListener("click", (e) => {
  muted = !muted;
  e.target.textContent = muted ? "🔇 Sound off (M)" : "🔊 Sound on (M)";
});
addEventListener("keydown", (e) => {
  if (e.key >= "1" && e.key <= "8") tryPlay(Number(e.key) - 1);
  else if (e.key === " " || e.key === "Enter") {
    if (!els.title.hidden) document.getElementById("start").click();
    else if (!els.end.hidden) restart();
    else { e.preventDefault(); tryEndTurn(); }
  }
  else if (e.key === "r" || e.key === "R") restart();
  else if (e.key === "m" || e.key === "M") document.getElementById("mute").click();
});

// Title-screen fan: three real cards so the cover shows the goods.
const fan = document.getElementById("title-fan");
for (const [id, rot] of [["inferno", -9], ["thornwall", 0], ["renewal", 9]]) {
  const el = cardEl(makeCard(id, `fan-${id}`));
  el.style.transform = `rotate(${rot}deg)`;
  fan.appendChild(el);
}

// ---- deterministic screenshot set-pieces (?shot=…) ----
function shotSetup(kind) {
  const hand = (ids, owner) => ids.map((id, i) => makeCard(id, `${owner}-shot-${i}-${id}`));
  if (kind === "play" || kind === "win" || kind === "lose") {
    state.turn = 4;
    state.player.hand = hand(["lance", "aegis", "mend", "frost", "surge"], "p");
    state.enemy.hand = hand(["jab", "bulwark", "insight", "leech", "jab"], "e");
    state.player.hp = 14; state.player.block = 6; state.player.energy = 2;
    state.enemy.hp = 11; state.enemy.block = 0; state.enemy.energy = 3;
    state.lastPlay = { side: "enemy", card: makeCard("lance", "shot-played") };
    state.log = [
      "You play Thornwall — +4 Block, thorns up.",
      "Vex plays Flame Lance — 2 damage through (6 blocked).",
      "You Kindle ◆ Ember: Ember Jab burns for 2 more.",
      "— Your turn 4. Vex intends ~9 damage. —",
    ];
    state.intent = { damage: 9, guards: true, mends: false, cards: 3 };
    els.title.hidden = true;
  }
  if (kind === "win") {
    state.enemy.hp = 0; state.player.hp = 9; state.phase = "won";
    state.lastPlay = { side: "player", card: makeCard("inferno", "shot-win") };
    log(state, "You play Inferno — 13 damage. Vex falls!");
    els.endTitle.textContent = "★ VICTORY ★";
    els.endText.innerHTML = `Vex's ember gutters out on turn 4.<br>You stand with <b>9 HP</b> to spare — the table is yours.`;
    els.end.hidden = false;
  }
  if (kind === "lose") {
    state.player.hp = 0; state.player.block = 0; state.enemy.hp = 6; state.phase = "lost";
    state.lastPlay = { side: "enemy", card: makeCard("inferno", "shot-lose") };
    log(state, "Vex plays Inferno — 13 damage. You fall.");
    els.endTitle.textContent = "DEFEAT";
    els.endText.innerHTML = `Your ember fades on turn 4 with Vex at <b>6 HP</b>.<br>Block her telegraphed strikes, Kindle your suits, and duel again.`;
    els.end.hidden = false;
  }
  paint();
}

const shot = params.get("shot");
if (shot) shotSetup(shot);
else paint(new Set(state.player.hand.map((c) => c.uid)));

// Handle for automated play-testing in a real browser.
window.__ember = { get state() { return state; }, tryPlay, tryEndTurn, restart };
