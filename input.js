// Lecture de la manette. Aucune dépendance au navigateur : testable avec Node.
const DEAD = 0.15;

// Zone morte radiale : ignore le jeu mécanique du stick, puis repart de zéro.
export function stick(x = 0, y = 0) {
  const n = Math.hypot(x, y);
  if (n < DEAD) return [0, 0];
  const k = Math.min(1, (n - DEAD) / (1 - DEAD)) / n;
  return [x * k, y * k];
}

export function pickPad(list) {
  const pads = [...(list || [])].filter((p) => p && p.connected);
  return pads.find((p) => p.mapping === "standard") || pads[0] || null;
}

export function readPad(p) {
  const v = (i) => p.buttons[i]?.value ?? 0;
  const on = (i) => !!p.buttons[i]?.pressed;
  return {
    move: stick(p.axes[0], p.axes[1]),
    look: stick(p.axes[2], p.axes[3]),
    boost: v(7), glide: v(6),
    flap: on(0), fire: on(1), pause: on(9),
    held: p.buttons.flatMap((b, i) => (b.pressed || b.value > 0.3 ? [i] : [])),
  };
}

// Les 7 commandes dont le jeu a besoin.
export const NEEDED = ["ls", "rs", "0", "1", "6", "7", "9"];
export function seenIn(s) {
  const out = s.held.map(String).filter((i) => NEEDED.includes(i));
  if (Math.hypot(...s.move) > 0.5) out.push("ls");
  if (Math.hypot(...s.look) > 0.5) out.push("rs");
  return out;
}
