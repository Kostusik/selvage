export interface ClothShape {
  cols: number;
  rows: number;
  /** Metres of cloth along the rail and down from it. */
  width: number;
  length: number;
  /** Metres of rail it hangs on. Less rail than cloth makes folds. */
  rail: number;
  folds: number;
  /** Hold the edge only at this many points. Without it, the whole edge is held. */
  hooks?: number;
  gsm: number;
}
const STEP = 1 / 60;
const GRAVITY = 9.8;

/** A net of points held together by distances (position-based Verlet). Units are metres, y points up, the rail is at y = 0. */
export class Cloth {
  readonly pos: Float32Array;
  private readonly old: Float32Array;
  private readonly speed: Float32Array;
  /** 1 while a point of the first row is held by the rail. */
  readonly held: Uint8Array;
  private links: Int32Array;
  private rest: Float32Array;
  private pull: Float32Array;
  private time = 0;
  private debt = 0;
  length: number;
  /** How far the rail is lifted. */
  lift = 0;
  private letGo = -1;
  hand: { x: number; y: number; dx: number; dy: number } | null = null;

  constructor(readonly shape: ClothShape, private readonly wind = 1) {
    const { cols, rows } = shape;
    this.length = shape.length;
    this.pos = new Float32Array(cols * rows * 3);
    this.old = new Float32Array(cols * rows * 3);
    this.speed = new Float32Array(cols * rows * 3);
    this.held = new Uint8Array(cols).fill(1);
    const links: number[] = [];
    const pull: number[] = [];
    const add = (i: number, j: number, k: number, l: number, stiff: number) => {
      if (k < 0 || k >= cols || l >= rows) return;
      links.push(j * cols + i, l * cols + k);
      pull.push(stiff);
    };
    // Top to bottom, so one pass already carries the pull of the rail down.
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        add(i, j, i + 1, j, 1);
        add(i, j, i, j + 1, 1);
        add(i, j, i + 1, j + 1, 0.25);
        add(i, j, i - 1, j + 1, 0.25);
        add(i, j, i + 2, j, 0.16);
        add(i, j, i, j + 2, 0.16);
      }
    this.links = Int32Array.from(links);
    this.pull = Float32Array.from(pull);
    this.rest = new Float32Array(pull.length);
    this.measure();
    this.hang();
  }

  private measure() {
    const { cols, rows, width } = this.shape;
    const [w, h] = [width / (cols - 1), this.length / (rows - 1)];
    for (let k = 0; k < this.rest.length; k++) {
      const [a, b] = [this.links[k * 2], this.links[k * 2 + 1]];
      this.rest[k] = Math.hypot(((b % cols) - (a % cols)) * w, (Math.floor(b / cols) - Math.floor(a / cols)) * h);
    }
  }
  setLength(length: number) {
    if (Math.abs(length - this.length) < 1e-4) return;
    this.length = length;
    this.measure();
  }

  private pin(i: number): [number, number, number] {
    const { cols, rail, folds, width } = this.shape;
    const u = i / (cols - 1);
    // The depth of a fold uses up the cloth that does not fit on the rail.
    const spare = Math.max(0, (width / rail) ** 2 - 1);
    const depth = (Math.sqrt(spare) * rail) / (folds * Math.PI * 1.41 || 1);
    return [(u - 0.5) * rail, this.lift, Math.sin(u * folds * Math.PI * 2) * Math.min(depth, 0.12)];
  }
  private grip() {
    const { cols, hooks } = this.shape;
    this.held.fill(hooks ? 0 : 1);
    for (let k = 0; k < (hooks ?? 0); k++) this.held[Math.round((k / (hooks! - 1)) * (cols - 1))] = 1;
  }
  /** Puts the cloth straight below the rail, at rest. */
  hang() {
    const { cols, rows } = this.shape;
    this.grip();
    this.letGo = -1;
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const [x, y, z] = this.pin(i);
        this.pos.set([x, y - (j / (rows - 1)) * this.length, z], (j * cols + i) * 3);
      }
    this.speed.fill(0);
  }
  /** The rail opens from one end to the other. */
  drop() {
    if (this.letGo < 0) this.letGo = this.time;
  }
  get falling() {
    return this.letGo >= 0;
  }
  get highest() {
    let y = -Infinity;
    for (let k = 1; k < this.pos.length; k += 3) y = Math.max(y, this.pos[k]);
    return y;
  }

  advance(seconds: number) {
    this.debt = Math.min(this.debt + seconds, 0.05);
    while (this.debt >= STEP) {
      this.step();
      this.debt -= STEP;
    }
  }

  step() {
    const { cols, rows, gsm } = this.shape;
    const { pos, old, speed, held } = this;
    this.time += STEP;
    const t = this.time;
    if (this.letGo >= 0) for (let i = 0; i < cols; i++) if (t - this.letGo > (i / cols) * 0.32) held[i] = 0;
    // Light cloth moves more in the same air.
    const air = (this.wind * 260) / (gsm + 120);
    const hand = this.hand;
    old.set(pos);
    for (let p = 0; p < pos.length; p += 3) {
      const x = pos[p];
      const y = pos[p + 1];
      const gust = Math.sin(x * 1.7 + t * 0.9) * Math.sin(t * 0.53 + y * 1.3) + 0.45 * Math.sin(x * 4.1 - t * 1.7 + y * 2.2);
      speed[p] += gust * air * 0.18 * STEP;
      speed[p + 1] -= GRAVITY * STEP;
      speed[p + 2] += gust * air * 0.9 * STEP;
      if (hand) {
        const near = Math.exp(-((x - hand.x) ** 2 + (y - hand.y) ** 2) / 0.03);
        const push = Math.min(Math.hypot(hand.dx, hand.dy), 5);
        speed[p] += near * hand.dx * 6 * STEP;
        speed[p + 1] += near * hand.dy * 6 * STEP;
        speed[p + 2] -= near * (4 + push * 9) * STEP;
      }
      pos[p] += speed[p] * STEP;
      pos[p + 1] += speed[p + 1] * STEP;
      pos[p + 2] += speed[p + 2] * STEP;
    }
    for (let i = 0; i < cols; i++) if (held[i]) pos.set(this.pin(i), i * 3);
    for (let n = 0; n < 6; n++) this.tighten();
    this.reach();
    const keep = this.falling ? 0.996 : 0.984;
    for (let k = 0; k < pos.length; k++) speed[k] = ((pos[k] - old[k]) / STEP) * keep;
  }

  /** Moves the ends of every link towards their right distance. This runs a hundred thousand times a frame, so no objects here. */
  private tighten() {
    const { links, rest, pull, pos, held } = this;
    const cols = this.shape.cols;
    for (let k = 0, n = rest.length; k < n; k++) {
      const a = links[k * 2];
      const b = links[k * 2 + 1];
      const p = a * 3;
      const q = b * 3;
      const dx = pos[q] - pos[p];
      const dy = pos[q + 1] - pos[p + 1];
      const dz = pos[q + 2] - pos[p + 2];
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9;
      const ha = a < cols && held[a] === 1;
      const hb = b < cols && held[b] === 1;
      if (ha && hb) continue;
      const f = ((d - rest[k]) / d) * pull[k] * (ha || hb ? 1 : 0.5);
      if (!ha) {
        pos[p] += dx * f;
        pos[p + 1] += dy * f;
        pos[p + 2] += dz * f;
      }
      if (!hb) {
        pos[q] -= dx * f;
        pos[q + 1] -= dy * f;
        pos[q + 2] -= dz * f;
      }
    }
  }
  /** Cloth does not stretch like rubber: no point gets further from its place on the rail than the cloth is long. */
  private reach() {
    const { cols, rows } = this.shape;
    const { pos, held } = this;
    const h = this.length / (rows - 1);
    for (let i = 0; i < cols; i++) {
      if (!held[i]) continue;
      const t = i * 3;
      for (let j = 1; j < rows; j++) {
        const p = (j * cols + i) * 3;
        const dx = pos[p] - pos[t];
        const dy = pos[p + 1] - pos[t + 1];
        const dz = pos[p + 2] - pos[t + 2];
        const far = (j * h * 1.01) / Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (far >= 1) continue;
        pos[p] = pos[t] + dx * far;
        pos[p + 1] = pos[t + 1] + dy * far;
        pos[p + 2] = pos[t + 2] + dz * far;
      }
    }
  }
}
