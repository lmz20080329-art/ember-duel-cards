// Ember Duel — pure rules engine. No DOM in here: the same state machine
// drives the browser table (main.js), the screenshot set-pieces and the
// Node logic test, so what is tested is exactly what ships.
import { DECK_RECIPE, makeCard } from "./cards.js";

export const MAX_HP = 20;
export const ENERGY_PER_TURN = 3;
export const HAND_LIMIT = 8;

// Small seeded RNG so ?seed= deals the same duel every time.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffledDeck(rng, owner) {
  const deck = DECK_RECIPE.map((id, i) => makeCard(id, `${owner}-${i}-${id}`));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function duelist(name, rng, owner) {
  return {
    name, hp: MAX_HP, maxHp: MAX_HP, block: 0, reflect: 0, weaken: 0,
    energy: ENERGY_PER_TURN, hand: [], deck: shuffledDeck(rng, owner),
    discard: [], suitsPlayed: {},
  };
}

export function newDuel(seed = 1) {
  const rng = mulberry32(seed);
  const state = {
    rng, turn: 1, phase: "player", // player | enemy | won | lost
    player: duelist("You", rng, "p"),
    enemy: duelist("Vex, the Ash Duelist", rng, "e"),
    log: [], lastPlay: null,
  };
  drawCards(state, state.player, 5);
  drawCards(state, state.enemy, 5);
  // Opening ember-shield: 4 Block each, so a turn-one Inferno stings
  // instead of deciding the duel before it starts.
  state.player.block = 4;
  state.enemy.block = 4;
  log(state, "The duel begins — ember-shields up (4 Block each). First to 0 HP falls.");
  state.intent = planIntent(state);
  return state;
}

export function log(state, text) {
  state.log.push(text);
  if (state.log.length > 30) state.log.shift();
}

export function drawCards(state, who, count) {
  let drawn = 0;
  for (let i = 0; i < count && who.hand.length < HAND_LIMIT; i++) {
    if (who.deck.length === 0) {
      who.deck = who.discard.splice(0);
      for (let k = who.deck.length - 1; k > 0; k--) {
        const j = Math.floor(state.rng() * (k + 1));
        [who.deck[k], who.deck[j]] = [who.deck[j], who.deck[k]];
      }
      if (who.deck.length === 0) break;
      log(state, `${who.name} reshuffles the discard pile.`);
    }
    who.hand.push(who.deck.pop());
    drawn++;
  }
  return drawn;
}

// Damage goes through Block first; reflect bites back once per hit.
function dealDamage(state, attacker, defender, amount, events) {
  const reduced = Math.max(0, amount - attacker.weaken);
  const blocked = Math.min(defender.block, reduced);
  defender.block -= blocked;
  const through = reduced - blocked;
  defender.hp = Math.max(0, defender.hp - through);
  events.push({ type: "damage", target: defender === state.player ? "player" : "enemy",
                amount: through, blocked, weakened: amount - reduced });
  if (defender.reflect > 0 && reduced > 0) {
    const back = defender.reflect;
    attacker.hp = Math.max(0, attacker.hp - back);
    events.push({ type: "reflect", target: attacker === state.player ? "player" : "enemy", amount: back });
    log(state, `Thorns bite back for ${back}.`);
  }
  return through;
}

function checkEnd(state) {
  if (state.enemy.hp <= 0 && state.player.hp > 0) state.phase = "won";
  else if (state.player.hp <= 0) state.phase = "lost";
  return state.phase === "won" || state.phase === "lost";
}

// Play hand[index] for `side` ("player" | "enemy"). Returns animation
// events, or null when the card is unaffordable / the duel is over.
export function playCard(state, side, index) {
  const me = state[side];
  const foe = side === "player" ? state.enemy : state.player;
  const card = me.hand[index];
  if (!card || card.cost > me.energy || state.phase === "won" || state.phase === "lost") return null;
  me.hand.splice(index, 1);
  me.energy -= card.cost;
  me.discard.push(card);
  const events = [{ type: "play", side, card }];
  const parts = [];

  let dmg = card.dmg || 0;
  if (card.finisher && foe.hp <= 8) dmg = card.finisher;
  if (dmg) {
    const through = dealDamage(state, me, foe, dmg, events);
    parts.push(`${through} damage${through < dmg ? ` (${dmg} swung)` : ""}`);
  }
  if (card.block) { me.block += card.block; parts.push(`+${card.block} Block`); }
  if (card.reflect) me.reflect = Math.max(me.reflect, card.reflect);
  if (card.heal) {
    const healed = Math.min(card.heal, me.maxHp - me.hp);
    me.hp += healed;
    events.push({ type: "heal", target: side, amount: healed });
    parts.push(`heal ${healed}`);
  }
  if (card.weaken) { foe.weaken += card.weaken; parts.push(`foe weakened −${card.weaken}`); }
  if (card.energy) { me.energy += card.energy; parts.push(`+${card.energy} Energy`); }
  if (card.draw) { const n = drawCards(state, me, card.draw); parts.push(`draw ${n}`); }

  // Kindling: the second card of a suit in one turn sparks a bonus —
  // Ember burns for 2 more, Tide draws, Thorn guards, Star mends.
  me.suitsPlayed[card.suit] = (me.suitsPlayed[card.suit] || 0) + 1;
  if (me.suitsPlayed[card.suit] === 2) {
    events.push({ type: "kindle", side, suit: card.suit });
    if (card.suit === "ember") { dealDamage(state, me, foe, 2, events); parts.push("Kindled: +2 burn"); }
    if (card.suit === "tide") { drawCards(state, me, 1); parts.push("Kindled: draw 1"); }
    if (card.suit === "thorn") { me.block += 3; parts.push("Kindled: +3 Block"); }
    if (card.suit === "star") {
      const healed = Math.min(3, me.maxHp - me.hp);
      me.hp += healed;
      events.push({ type: "heal", target: side, amount: healed });
      parts.push(`Kindled: heal ${healed}`);
    }
  }

  log(state, `${me.name} plays ${card.name}${parts.length ? " — " + parts.join(", ") : ""}.`);
  state.lastPlay = { side, card };
  checkEnd(state);
  return events;
}

function startTurn(state, who, drawCount) {
  who.block = 0;
  who.reflect = 0;
  who.energy = ENERGY_PER_TURN;
  who.suitsPlayed = {};
  drawCards(state, who, drawCount);
}

export function endPlayerTurn(state) {
  if (state.phase !== "player") return;
  state.phase = "enemy";
  state.player.weaken = 0; // weaken only blunts the turn it was suffered for
  log(state, "— Vex's turn —");
}

// Vex telegraphs her plan: the total damage she can swing next turn, so
// the player can decide to block, heal, weaken or race her.
export function planIntent(state) {
  const plan = chooseAiPlays(state);
  const damage = plan.reduce((sum, c) => {
    let d = c.dmg || 0;
    if (c.finisher && state.player.hp <= 8) d = c.finisher;
    return sum + Math.max(0, d - state.enemy.weaken);
  }, 0);
  const guards = plan.some((c) => c.block);
  const mends = plan.some((c) => c.heal);
  return { damage, guards, mends, cards: plan.length };
}

// Greedy but readable AI: lethal first, mend when hurt, guard against a
// big telegraphed hand, otherwise spend energy on the best value cards,
// preferring a second card of a suit to Kindle it.
export function chooseAiPlays(state) {
  const me = state.enemy;
  const sim = { energy: me.energy, hand: [...me.hand], hp: me.hp, suits: {} };
  const plan = [];
  const value = (c) => {
    let v = (c.dmg || 0) * 1.15 + (c.block || 0) * 0.8 + (c.draw || 0) * 2.2
      + (c.energy || 0) * 2 + (c.weaken || 0) * 0.9 + (c.reflect || 0) * 0.7;
    if (c.finisher && state.player.hp <= 8) v += (c.finisher - c.dmg) * 1.15;
    if (c.heal) v += Math.min(c.heal, me.maxHp - sim.hp) * (sim.hp <= 9 ? 1.25 : 0.45);
    if (sim.suits[c.suit] === 1) v += 2.4; // Kindle bonus is real value
    if (c.block && state.player.hp > 14 && sim.hp > 12) v -= 1.5; // don't turtle early
    return v / (c.cost + 0.55);
  };
  for (;;) {
    const affordable = sim.hand.filter((c) => c.cost <= sim.energy);
    if (!affordable.length) break;
    affordable.sort((a, b) => value(b) - value(a));
    const pick = affordable[0];
    if (value(pick) < 0.9 && plan.length) break;
    plan.push(pick);
    sim.hand.splice(sim.hand.indexOf(pick), 1);
    sim.energy -= pick.cost + 0 - (pick.energy || 0);
    sim.hp = Math.min(me.maxHp, sim.hp + (pick.heal || 0));
    sim.suits[pick.suit] = (sim.suits[pick.suit] || 0) + 1;
    if (plan.length >= 5) break;
  }
  return plan;
}

// One AI card at a time so the table can animate each play; returns the
// events, or null when Vex is done and the player's turn begins.
export function aiStep(state) {
  if (state.phase !== "enemy") return null;
  const plan = chooseAiPlays(state);
  if (!plan.length) {
    state.enemy.weaken = 0;
    state.turn++;
    startTurn(state, state.player, 2);
    state.phase = "player";
    state.intent = planIntent(state);
    log(state, `— Your turn ${state.turn}. Vex intends ~${state.intent.damage} damage. —`);
    return null;
  }
  const index = state.enemy.hand.indexOf(plan[0]);
  return playCard(state, "enemy", index);
}

export function beginEnemyTurn(state) {
  startTurn(state, state.enemy, 2);
}
