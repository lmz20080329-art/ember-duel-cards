// Ember Duel — the card pool. Four suits, each a colour AND a shape, so a
// card reads at thumbnail size: Ember ◆ strikes, Tide ● weakens and draws,
// Thorn ▲ guards and reflects, Star ★ heals and surges. Playing two cards
// of one suit in a turn Kindles it (see engine.js) for a bonus.
export const SUITS = {
  ember: { name: "Ember", glyph: "◆", color: "#ff5a3c", dark: "#7a1d0e" },
  tide:  { name: "Tide",  glyph: "●", color: "#38b6ff", dark: "#0e3a5c" },
  thorn: { name: "Thorn", glyph: "▲", color: "#4ade80", dark: "#14532d" },
  star:  { name: "Star",  glyph: "★", color: "#ffc93c", dark: "#6b4e00" },
};

// kind drives the big icon and the AI's valuation; numbers are the effect.
export const CARD_DEFS = {
  jab:       { name: "Ember Jab",   suit: "ember", cost: 1, kind: "attack", dmg: 4,
               text: "Deal 4 damage." },
  lance:     { name: "Flame Lance", suit: "ember", cost: 2, kind: "attack", dmg: 8,
               text: "Deal 8 damage." },
  inferno:   { name: "Inferno",     suit: "ember", cost: 3, kind: "attack", dmg: 13,
               text: "Deal 13 damage." },
  execute:   { name: "Last Spark",  suit: "ember", cost: 1, kind: "attack", dmg: 3, finisher: 7,
               text: "Deal 3. If foe ≤ 8 HP, deal 7 instead." },
  frost:     { name: "Frostbite",   suit: "tide",  cost: 1, kind: "attack", dmg: 3, weaken: 3,
               text: "Deal 3. Foe's next hits −3." },
  insight:   { name: "Deep Insight", suit: "tide", cost: 1, kind: "draw", draw: 2,
               text: "Draw 2 cards." },
  riptide:   { name: "Riptide",     suit: "tide",  cost: 2, kind: "attack", dmg: 6, draw: 1,
               text: "Deal 6. Draw 1." },
  aegis:     { name: "Aegis",       suit: "thorn", cost: 1, kind: "block", block: 6,
               text: "Gain 6 Block." },
  bulwark:   { name: "Bulwark",     suit: "thorn", cost: 2, kind: "block", block: 11,
               text: "Gain 11 Block." },
  thornwall: { name: "Thornwall",   suit: "thorn", cost: 1, kind: "block", block: 4, reflect: 3,
               text: "Gain 4 Block. Reflect 3." },
  mend:      { name: "Mend",        suit: "star",  cost: 1, kind: "heal", heal: 5,
               text: "Heal 5 HP." },
  renewal:   { name: "Renewal",     suit: "star",  cost: 2, kind: "heal", heal: 9, draw: 1,
               text: "Heal 9. Draw 1." },
  surge:     { name: "Star Surge",  suit: "star",  cost: 0, kind: "surge", energy: 1, draw: 1,
               text: "Gain 1 Energy. Draw 1." },
  leech:     { name: "Soul Leech",  suit: "star",  cost: 2, kind: "attack", dmg: 5, heal: 5,
               text: "Deal 5. Heal 5." },
};

// One shared 22-card recipe for both duelists — the duel is won on timing,
// Kindling and reading Vex's intent, not on a stacked deck.
export const DECK_RECIPE = [
  "jab", "jab", "jab", "lance", "lance", "inferno", "execute",
  "frost", "frost", "insight", "insight", "riptide",
  "aegis", "aegis", "bulwark", "thornwall", "thornwall",
  "mend", "mend", "renewal", "surge", "leech",
];

export function makeCard(id, uid) {
  return { ...CARD_DEFS[id], id, uid };
}
