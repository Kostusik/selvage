import { afterRenderEffect, ChangeDetectionStrategy, Component, computed, DestroyRef, type ElementRef, inject, input, signal, untracked, viewChild } from '@angular/core';
import type { Look } from './look';
import { Piece, Stage } from './stage';

/** Room above the rail, in metres. */
const TOP = 0.16;

/** One piece on a rail, as long as the customer wants it, next to a tape measure. */
@Component({
  selector: 'app-cloth-length',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <canvas #canvas class="absolute inset-0 size-full" aria-hidden="true"></canvas>
    <svg class="pointer-events-none absolute inset-0 size-full overflow-hidden" aria-hidden="true">
      <g [attr.transform]="'translate(0 ' + rail() + ')'">
        <path [attr.d]="'M' + left() + ' 0H' + right()" stroke="#0b1440" stroke-width="7" stroke-linecap="round" />
        <g [attr.transform]="'translate(' + (right() + 16) + ' 0)'">
          <rect width="34" height="4000" y="-6" rx="3" fill="#ff9db4" />
          @for (t of ticks(); track t.cm) { <path [attr.d]="'M0 ' + t.y + 'h' + t.w" stroke="#0b1440" stroke-width="1.5" />@if (t.label) { <text x="31" [attr.y]="t.y - 5" text-anchor="end" font-size="13" font-weight="600" fill="#0b1440">{{ t.label }}</text> } }
        </g>
      </g>
    </svg>
    @if (cutting()) { <svg class="snip" viewBox="0 0 48 32" [style.top.px]="rail() - 4" [style.--from.px]="left() - 30" [style.--to.px]="right()" aria-hidden="true"><g fill="none" stroke="#0b1440" stroke-width="3.500"><circle cx="9" cy="7" r="5" /><circle cx="9" cy="25" r="5" /><path d="m13 10 32 13M13 22 45 9" /></g></svg> }
  `,
  styles: `
    .snip { position: absolute; left: 0; width: 48px; animation: snip 0.42s linear both; }
    @keyframes snip { from { transform: translateX(var(--from)); } to { transform: translateX(var(--to)); } }
  `,
  host: { class: 'relative block overflow-hidden' },
})
export class ClothLength {
  readonly look = input.required<Look>();
  readonly widthCm = input.required<number>();
  readonly cm = input.required<number>();
  protected readonly cutting = signal(false);

  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** Size of the canvas, and metres visible in it. */
  private readonly box = signal({ w: 1, h: 1 });
  private readonly metres = signal(2);
  private readonly scale = computed(() => this.box().h / this.metres());
  protected readonly rail = computed(() => TOP * this.scale());
  private readonly half = computed(() => (this.widthCm() / 100) * 0.4 * this.scale() + 14);
  protected readonly left = computed(() => this.box().w / 2 - this.half() - 18);
  protected readonly right = computed(() => this.box().w / 2 + this.half() - 18);
  protected readonly ticks = computed(() => {
    const k = this.scale() / 100;
    const step = k * 10 > 13 ? 10 : 20;
    return Array.from({ length: Math.floor((this.metres() * 100) / step) }, (_, i) => (i + 1) * step).map((cm) => ({ cm, y: cm * k, w: cm % 50 ? 9 : 16, label: cm % 50 ? '' : String(cm) }));
  });

  private stage?: Stage;
  private piece?: Piece;
  private key = '';
  private frame = 0;
  private last = 0;
  private visible = false;
  private hand: { x: number; y: number; dx: number; dy: number; at: number } | null = null;
  private readonly watch: { disconnect(): void }[] = [];
  private readonly stop = new AbortController();

  constructor() {
    afterRenderEffect(() => {
      const [look, width] = [this.look(), this.widthCm()];
      this.cm();
      untracked(() => {
        if (!this.stage && !this.start()) return;
        this.weave(look, width);
        this.wake();
      });
    });
    inject(DestroyRef).onDestroy(() => {
      cancelAnimationFrame(this.frame);
      this.stop.abort();
      this.watch.forEach((w) => w.disconnect());
      this.stage?.dispose();
    });
  }

  /** The whole width and the tape fit into the picture, and so does the length, up to three metres. */
  private wanted = () => Math.max(Math.min(3.3, Math.max(1.5, this.cm() / 100 + 0.42)), (this.box().h * this.widthCm() * 0.008) / Math.max(120, this.box().w - 112));
  /** Longer cloth leaves the picture at the bottom, so more of it is not simulated. */
  private hung = () => Math.min(this.cm() / 100, 3.5);

  private start() {
    const canvas = this.canvas().nativeElement;
    try {
      this.stage = new Stage(canvas, { transparent: true });
    } catch {
      this.start = () => false;
      return false;
    }
    this.metres.set(this.wanted());
    const size = new ResizeObserver(() => {
      if (!canvas.clientWidth) return;
      this.box.set({ w: canvas.clientWidth, h: canvas.clientHeight });
      this.wake();
    });
    size.observe(canvas);
    const seen = new IntersectionObserver(([e]) => {
      this.visible = e.isIntersecting;
      this.wake();
    });
    seen.observe(canvas);
    this.watch.push(size, seen);
    this.box.set({ w: canvas.clientWidth, h: canvas.clientHeight });
    if (!this.still)
      canvas.addEventListener('pointermove', (e) => {
        const [x, y] = this.stage!.at(e.offsetX / canvas.clientWidth, e.offsetY / canvas.clientHeight);
        const dt = this.hand ? Math.max((e.timeStamp - this.hand.at) / 1000, 0.004) : 1;
        this.hand = { x: x - this.shift(), y, dx: dt < 0.2 ? (x - this.shift() - this.hand!.x) / dt : 0, dy: dt < 0.2 ? (y - this.hand!.y) / dt : 0, at: e.timeStamp };
      }, { passive: true, signal: this.stop.signal });
    return true;
  }
  /** The cloth hangs left of the middle and leaves room for the tape. */
  private shift = () => -18 / this.scale();

  private weave(look: Look, widthCm: number) {
    const key = JSON.stringify([look, widthCm]);
    if (key === this.key) return;
    this.key = key;
    if (this.piece) this.stage!.remove(this.piece);
    const width = widthCm / 100;
    this.piece = this.stage!.add(new Piece(look, { cols: 46, rows: 50, width, length: this.hung(), rail: width * 0.8, folds: look.gsm > 300 ? 3.5 : 5.5 }, 1.6, 0.8));
    for (let k = 0; k < (this.still ? 160 : 40); k++) this.piece.sim.step();
  }
  /** Cuts the piece off the rail and hangs the next one. */
  async cut() {
    if (this.still || !this.piece || this.cutting()) return;
    this.cutting.set(true);
    this.piece.sim.drop();
    await new Promise((r) => setTimeout(r, 850));
    this.cutting.set(false);
    if (!this.piece) return;
    this.piece.sim.lift = 1.2;
    this.piece.sim.hang();
  }

  private wake() {
    if (!this.stage || !this.piece) return;
    if (this.still) {
      this.metres.set(this.wanted());
      this.piece.setLength(this.hung());
      for (let k = 0; k < 60; k++) this.piece.sim.step();
      this.draw(0);
      return;
    }
    if (this.visible && !this.frame) {
      this.last = performance.now();
      this.frame = requestAnimationFrame(this.tick);
    }
  }
  private readonly tick = (now: number) => {
    this.frame = 0;
    if (!this.visible || !this.piece) return;
    const seconds = Math.min((now - this.last) / 1000, 0.1);
    this.last = now;
    const k = 1 - Math.exp(-7 * seconds);
    const { sim } = this.piece;
    const [m, to] = [this.metres(), this.wanted()];
    if (Math.abs(to - m) > 0.002) this.metres.set(m + (to - m) * k);
    if (Math.abs(this.hung() - sim.length) > 0.002) this.piece.setLength(sim.length + (this.hung() - sim.length) * k);
    if (sim.lift > 0) sim.lift = Math.max(0, sim.lift - Math.max(sim.lift * 6, 0.2) * seconds);
    sim.hand = this.hand && now - this.hand.at < 90 ? this.hand : null;
    this.draw(seconds);
    this.frame = requestAnimationFrame(this.tick);
  };
  private seen = '';
  private draw(seconds: number) {
    const { w, h } = this.box();
    const view = `${w} ${h} ${this.metres()}`;
    if (view !== this.seen) this.stage!.view(w, h, this.metres(), TOP);
    this.seen = view;
    this.piece!.mesh.position.x = this.shift();
    this.stage!.render(seconds);
  }
}
