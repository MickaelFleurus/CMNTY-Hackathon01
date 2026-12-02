// Golem style pick screen + the "golem-style-pick" event (docs/game-design-v2.md
// → "The golem awakening flow"). When the golem wakes (first wave-end), the game
// pauses and the player picks 1 of 3 styles for this life. The pick fires:
//
//   getTreeRoot().trigger("golem-style-pick", { style })
//
// where style is "guardian" | "berserker" | "warden". Guardian/Berserker
// behaviors live in their own systems (golem-guardian.js / golem-berserker.js);
// they listen for this event.
//
// Interaction mirrors the level-up screen (upgrades.js): paused root, fixed()
// UI, manual hit-testing (hover/click don't fire while paused), keys 1-3.
import { GOLEM_STYLES, TEXT_SCALE } from "../config.js";
import { isFocusClick } from "../util/focusClick.js";

const STYLES = [
  {
    id: "guardian",
    name: "Guardian",
    desc: "Defensive auras and a shield that protect you while you roam near the golem. The stay-home build - exploring is riskier.",
    key: "1",
  },
  {
    id: "berserker",
    name: "Berserker",
    desc: "Fights mobs itself: swipes and charges, kills for you. Holds well alone - the explorer build. Go after chests.",
    key: "2",
  },
  {
    id: "warden",
    name: "Warden",
    desc: "Crowd control: slows and holds the horde.",
    key: "3",
  },
];

export function startGolemStyles() {
  const root = getTreeRoot();
  let open = false;

  const show = () => {
    const root = getTreeRoot();
    if (open || root.paused) return;
    open = true;
    root.paused = true;

    const ui = add([fixed(), z(1000), "golem-style-ui"]);

    // Layout: portrait phones get full-width stacked rows, like the level-up
    // screen (upgrades.js). Three 260*1.35 columns need 1113 px and the short
    // side is only 720 game px, so the outer cards hung off both screen edges
    // - and the clickable rects with them.
    const portrait = width() < height();
    const tsFit = TEXT_SCALE > 1 ? 1.35 : 1; // card size bump on touch devices
    const headerTop = 90;
    // Cap the title: at 1.6x it is 1127 px wide on a 720 px phone and ran off
    // both edges, over the minimap and the counters.
    const titleSize = Math.min(34 * TEXT_SCALE, width() * 0.09);

    // dim + title
    ui.add([
      rect(width(), height()),
      pos(0, 0),
      color(10, 8, 18),
      opacity(0.62),
    ]);
    const title = ui.add([
      text("THE GOLEM WAKES - CHOOSE ITS STYLE", { size: titleSize, width: width() - 32, align: "center" }),
      pos(width() / 2, headerTop),
      anchor("top"),
      color(GOLEM_STYLES.titleColor[0], GOLEM_STYLES.titleColor[1], GOLEM_STYLES.titleColor[2]),
    ]);
    // Subtitle packs under the title's real height (it wraps to 2 lines).
    const sub = ui.add([
      text(portrait ? "This choice lasts until you die. Tap a card." : "This choice lasts until you die. Keys 1-3, or click a card.", {
        size: 15 * TEXT_SCALE,
        width: width() - 32,
        align: "center",
      }),
      pos(width() / 2, headerTop + title.height + 8),
      anchor("top"),
      color(170, 170, 190),
    ]);

    const cw = portrait ? width() - 32 : GOLEM_STYLES.cardW * tsFit;
    // Portrait rows size themselves from their content: the name is 38 px and
    // the wrapped description ~90 px at 1.6x, so a fixed 110 * 1.35 row was
    // both overlapping (name/desc drawn 30 px apart) and 10 px too short.
    const rowW = () => cw;
    const ch = portrait ? 26 + 38 + 8 + 96 + 14 : GOLEM_STYLES.cardH * tsFit;
    const gap = portrait ? 14 : 30;
    const cardsTop = headerTop + title.height + 8 + sub.height + 14;

    const cards = [];
    STYLES.forEach((s, i) => {
      // portrait: rows down the screen; landscape: three columns (unchanged)
      const x = portrait ? 16 : (width() - (STYLES.length * cw + (STYLES.length - 1) * gap)) / 2 + i * (cw + gap);
      const y = portrait ? cardsTop + i * (ch + gap) : height() / 2 - ch / 2 + 20;
      const card = ui.add([
        pos(x, y),
        rect(cw, ch, { radius: 8 }),
        color(24, 22, 38),
        outline(3, rgb(120, 110, 160)),
        z(1),
      ]);
      card.add([
        text(s.name, { size: (portrait ? 24 : 26) * TEXT_SCALE }),
        pos(portrait ? 20 : cw / 2, portrait ? 14 : 26),
        anchor(portrait ? "topleft" : "top"),
        color(GOLEM_STYLES.titleColor[0], GOLEM_STYLES.titleColor[1], GOLEM_STYLES.titleColor[2]),
      ]);
      // Name height is ~38 px at 1.6x; the description starts below it, not at
      // a fixed 30 px offset that the name overran.
      const nameH = portrait ? 42 : 0;
      card.add([
        // narrow the text column in portrait so it clears the key hint
        text(s.desc, { size: 14 * TEXT_SCALE, width: portrait ? rowW() - 150 : cw - 40 }),
        pos(portrait ? 20 : cw / 2, portrait ? 14 + nameH : 72),
        anchor(portrait ? "topleft" : "top"),
        color(200, 200, 215),
      ]);
      card.add([
        text(s.locked ? "LOCKED" : `Press ${s.key}`, { size: 15 * TEXT_SCALE }),
        pos(portrait ? cw - 16 : cw / 2, portrait ? ch / 2 : ch - 40),
        anchor(portrait ? "right" : "top"),
        color(s.locked ? rgb(120, 100, 110) : rgb(255, 220, 90)),
      ]);
      if (!s.locked) cards.push({ s, card, x, y });
    });

    // manual hit-testing (paused root: hover/click comps don't fire)
    const cardAt = (p) => cards.find((c) => p.x >= c.x && p.x <= c.x + cw && p.y >= c.y && p.y <= c.y + ch);

    let hover = null;
    const moveH = onMouseMove(() => {
      const c = cardAt(mousePos());
      if (c === hover) return;
      hover = c;
      cards.forEach((k) => (k.card.outline.color = k === hover ? rgb(255, 220, 90) : rgb(120, 110, 160)));
    });
    const clickH = onMousePress(() => {
      if (isFocusClick()) return; // the click that refocused the window
      const c = cardAt(mousePos());
      if (c) pick(c.s.id);
    });
    const keyH = onKeyPress("1", () => pick("guardian"));
    const keyH2 = onKeyPress("2", () => pick("berserker"));
    const keyH3 = onKeyPress("3", () => pick("warden"));

    function pick(styleId) {
      if (!open) return;
      open = false;
      root.paused = false;
      ui.destroy();
      moveH.cancel();
      clickH.cancel();
      keyH.cancel();
      keyH2.cancel();
      keyH3.cancel();
      getTreeRoot().trigger("golem-style-pick", { style: styleId });
    }
  };

  // The golem wakes at the end of wave 1 - show the pick right after the
  // wave-end fanfare (cycle.js needs a beat to finish its aftermath before
  // the screen freezes for the pick).
  root.on("golem-awake", () => {
    wait(GOLEM_STYLES.openDelay, show);
  });
}
