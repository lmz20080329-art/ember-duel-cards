// Ember Duel — DOM rendering of the table. Pure view: it reads engine
// state and paints banners, hands, the played card and the log; all rules
// stay in engine.js. Cards are real buttons, so mouse, touch and keyboard
// focus all reach them.
import { SUITS } from "./cards.js";

const KIND_ART = { attack: "⚔", block: "🛡", heal: "✚", draw: "☰", surge: "⚡" };

export function cardEl(card, { keyHint = null, affordable = true, dealt = false } = {}) {
  const suit = SUITS[card.suit];
  const el = document.createElement("div");
  el.className = "card" + (affordable ? "" : " unaffordable") + (dealt ? " dealt" : "");
  el.style.setProperty("--suit", suit.color);
  el.style.setProperty("--suit-dark", suit.dark);
  el.setAttribute("role", "button");
  el.tabIndex = 0;
  el.setAttribute("aria-label", `${card.name}, cost ${card.cost}. ${card.text}`);
  const headline = card.dmg ? `${card.dmg}${card.finisher ? "→" + card.finisher : ""} ⚔`
    : card.block ? `${card.block} 🛡`
    : card.heal ? `+${card.heal} ✚`
    : card.draw ? `Draw ${card.draw}` : `+${card.energy} ⚡`;
  el.innerHTML = `
    <div class="cost">${card.cost}</div>
    <div class="suitband">${suit.glyph} ${card.name}</div>
    <div class="art">${KIND_ART[card.kind]}</div>
    <div class="big">${headline}</div>
    <div class="text">${card.text}</div>
    ${keyHint ? `<div class="key">${keyHint}</div>` : ""}`;
  return el;
}

function bannerEl(who, side, extraChips) {
  const pct = Math.max(0, (who.hp / who.maxHp) * 100);
  const chips = [
    who.block > 0 ? `<span class="chip block">🛡 Block ${who.block}</span>` : "",
    who.reflect > 0 ? `<span class="chip block">▲ Reflect ${who.reflect}</span>` : "",
    who.weaken > 0 ? `<span class="chip intent">● Weakened −${who.weaken}</span>` : "",
    ...extraChips,
    `<span class="chip pile">Deck ${who.deck.length} · Discard ${who.discard.length}</span>`,
  ].join("");
  return `
    <div class="avatar">${side === "enemy" ? "♞" : "♟"}</div>
    <div class="who">
      <div class="name">${who.name}</div>
      <div class="hpbar"><div class="hpfill" style="width:${pct}%"></div>
        <div class="hptext">❤ ${who.hp} / ${who.maxHp} HP</div></div>
    </div>
    <div class="chips">${chips}</div>`;
}

export function render(state, els, { dealtUids = new Set() } = {}) {
  const { enemy, player } = state;
  const intent = state.intent || { damage: 0, guards: false, mends: false };
  const intentText = state.phase === "player"
    ? `⚠ Vex intends ~${intent.damage} ⚔${intent.guards ? " + guard" : ""}${intent.mends ? " + mend" : ""}`
    : state.phase === "won" ? "★ Vex defeated"
    : state.phase === "lost" ? "♞ Vex wins the duel"
    : "⚔ Vex is playing…";
  els.enemyBanner.innerHTML = bannerEl(enemy, "enemy",
    [`<span class="chip intent">${intentText}</span>`,
     `<span class="chip energy">⚡ ${enemy.energy}</span>`]);
  els.playerBanner.innerHTML = bannerEl(player, "player",
    [`<span class="chip energy">⚡ Energy ${player.energy} / 3</span>`,
     `<span class="chip">Turn ${state.turn}</span>`]);

  els.enemyHand.innerHTML = "";
  enemy.hand.forEach((card, i) => {
    const back = document.createElement("div");
    back.className = "card back";
    back.textContent = "◆";
    back.style.transform = `rotate(${(i - (enemy.hand.length - 1) / 2) * 4}deg) translateY(${Math.abs(i - (enemy.hand.length - 1) / 2) * 5}px)`;
    back.title = "One of Vex's cards";
    els.enemyHand.appendChild(back);
  });

  els.playerHand.innerHTML = "";
  player.hand.forEach((card, i) => {
    const el = cardEl(card, {
      keyHint: i + 1,
      affordable: state.phase === "player" && card.cost <= player.energy,
      dealt: dealtUids.has(card.uid),
    });
    const mid = (player.hand.length - 1) / 2;
    el.style.transform = `rotate(${(i - mid) * 3.2}deg) translateY(${Math.abs(i - mid) * 7}px)`;
    el.dataset.index = i;
    els.playerHand.appendChild(el);
  });

  els.played.innerHTML = state.lastPlay
    ? ""
    : `<div class="empty">Played cards<br>land here</div>`;
  if (state.lastPlay) {
    const el = cardEl(state.lastPlay.card);
    el.title = state.lastPlay.side === "player" ? "You played this" : "Vex played this";
    els.played.appendChild(el);
  }

  els.log.innerHTML = state.log.slice(-6).map((line) => `<div>${line}</div>`).join("");
  els.endTurn.disabled = state.phase !== "player";
  els.endTurn.textContent = state.phase === "player" ? "End Turn ⏎"
    : state.phase === "enemy" ? "Vex's turn…" : "Duel over";
  els.turnBanner.textContent =
    state.phase === "player" ? `— Your turn ${state.turn} · click a card or press 1–${player.hand.length} —`
    : state.phase === "enemy" ? "— Vex strikes —"
    : state.phase === "won" ? "★ Victory ★" : "The ember fades…";
}

// A floating damage / heal number over a duelist's banner.
export function floatNumber(anchorEl, text, color) {
  const r = anchorEl.getBoundingClientRect();
  const el = document.createElement("div");
  el.className = "floatnum";
  el.textContent = text;
  el.style.color = color;
  el.style.left = `${r.left + r.width / 2 - 30 + (Math.random() * 70 - 35)}px`;
  el.style.top = `${r.top + 6}px`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1100);
}
