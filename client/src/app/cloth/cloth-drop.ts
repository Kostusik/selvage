import { afterRenderEffect, ChangeDetectionStrategy, Component, DestroyRef, type ElementRef, inject, input, viewChild } from '@angular/core';
import type { Look } from './look';
import { Piece, Stage } from './stage';

const ZOOM = 3;
const METRES = 2.2;
/** Steps a new cloth needs to hang in its folds, and how many of them fit into one frame. */
const REST = 90;
const PER_FRAME = 2;

/** A wall of cloth. When `index` grows, the cloth in front falls and the next one is behind it. When it shrinks, the fallen one is hung again. */
@Component({
  selector: 'app-cloth-drop',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<canvas #canvas class="block size-full" aria-hidden="true"></canvas>`,
  host: { class: 'block' },
})
export class ClothDrop {
  readonly looks = input.required<Look[]>();
  readonly index = input(0);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private stage?: Stage;
  private pieces: (Piece | undefined)[] = [];
  private shown = -1;
  private rest = 0;
  private frame = 0;
  private last = 0;
  private visible = false;
  private hand: { x: number; y: number; dx: number; dy: number; at: number } | null = null;

  constructor() {
    let started = false;
    afterRenderEffect(() => {
      const looks = this.looks();
      const index = this.index();
      if (!started && looks.length) {
        started = true;
        this.start();
      }
      if (this.stage && looks.length) this.show(index);
    });
    inject(DestroyRef).onDestroy(() => {
      cancelAnimationFrame(this.frame);
      this.stop.abort();
      this.watch.forEach((w) => w.disconnect());
      this.stage?.dispose();
    });
  }
  private readonly stop = new AbortController();
  private readonly watch: { disconnect(): void }[] = [];

  private start() {
    const canvas = this.canvas().nativeElement;
    try {
      this.stage = new Stage(canvas);
    } catch {
      return; // No WebGL: the coloured background stays.
    }
    this.stage.renderer.setClearColor('#e9edff');
    let width = 0;
    const fit = () => {
      const { clientWidth: w, clientHeight: h } = canvas;
      if (!w || !h) return;
      this.stage!.view(w, h, METRES, -0.05);
      // A phone's address bar changes the height all the time. Only a new width needs new cloth.
      if (Math.abs(w - width) > 40) {
        width = w;
        for (const p of this.pieces) if (p) this.stage!.remove(p);
        this.pieces = [];
        this.shown = -1;
        this.show(this.index());
      }
      this.wake();
    };
    const size = new ResizeObserver(fit);
    size.observe(canvas);
    const seen = new IntersectionObserver(([e]) => {
      this.visible = e.isIntersecting;
      this.wake();
    });
    seen.observe(canvas);
    this.watch.push(size, seen);
    fit();
    if (this.still) return;
    addEventListener('pointermove', (e) => this.touch(e), { passive: true, signal: this.stop.signal });
  }
  private touch(e: PointerEvent) {
    const box = this.canvas().nativeElement.getBoundingClientRect();
    const [x, y] = this.stage!.at((e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height);
    const now = e.timeStamp;
    const dt = this.hand ? Math.max((now - this.hand.at) / 1000, 0.004) : 1;
    this.hand = { x, y, dx: this.hand && dt < 0.2 ? (x - this.hand.x) / dt : 0, dy: this.hand && dt < 0.2 ? (y - this.hand.y) / dt : 0, at: now };
  }

  /** A cloth that is needed at once gets part of its rest now and settles before your eyes. */
  private piece(i: number, steps = this.still ? REST : REST / 2) {
    const look = this.looks()[i];
    if (!look) return undefined;
    return (this.pieces[i] ??= (() => {
      const { width } = this.stage!;
      const rail = width * 1.06 + 0.1;
      const cols = Math.round(Math.min(84, Math.max(34, rail * 22)));
      const p = this.stage!.add(new Piece(look, { cols, rows: 40, width: rail * 1.34, length: METRES * 1.12, rail, folds: Math.max(2.5, rail * 2.3) + i * 0.4 }, ZOOM, 1));
      // Further back, and larger by as much, so every rail is at the same height in the picture.
      const { x, y, z } = this.stage!.camera.position;
      const grow = (z + i * 0.3) / z;
      p.mesh.position.set(x, y * (1 - grow), -i * 0.3);
      p.mesh.scale.setScalar(grow);
      for (let k = 0; k < steps; k++) p.sim.step();
      p.refresh();
      return p;
    })());
  }
  private show(index: number) {
    if (!this.stage || index === this.shown || !this.stage.width) return;
    const before = this.shown;
    this.shown = index;
    this.rest = 0;
    this.piece(index);
    this.pieces.forEach((p, i) => {
      if (!p) return;
      if (this.still || before < 0) p.mesh.visible = i === index;
      else if (i < index) p.sim.drop();
      else if (i === index && p.sim.falling) {
        p.sim.lift = METRES * 1.2;
        p.sim.hang();
      }
    });
    this.wake();
  }

  private wake() {
    if (!this.stage) return;
    if (this.still) return this.stage.render(0);
    if (this.visible && !this.frame) {
      this.last = performance.now();
      this.frame = requestAnimationFrame(this.tick);
    }
  }
  private readonly tick = (now: number) => {
    this.frame = 0;
    if (!this.visible || !this.stage) return;
    const seconds = Math.min((now - this.last) / 1000, 0.1);
    this.last = now;
    const hand = this.hand && now - this.hand.at < 90 ? this.hand : null;
    let settled = true;
    this.pieces.forEach((p, i) => {
      if (!p) return;
      const { sim } = p;
      if (sim.lift > 0) {
        sim.lift = Math.max(0, sim.lift - Math.max(sim.lift * 6, 0.25) * seconds);
        settled = false;
      }
      sim.hand = i === this.shown ? hand : null;
      if (sim.falling) p.mesh.visible = p.mesh.visible && sim.highest > -METRES - 0.4;
      else p.mesh.visible = i === this.shown || (i > this.shown && i <= this.shown + 1 && !settled);
      if (sim.falling && p.mesh.visible) settled = false;
    });
    this.stage.render(seconds);
    // The next cloth is hung out of sight while nothing else moves, a little in every frame.
    const next = this.pieces[this.shown + 1];
    if (settled && !next && this.piece(this.shown + 1, 0)) {
      this.pieces[this.shown + 1]!.mesh.visible = false;
      this.rest = REST;
    } else if (settled && next && this.rest > 0) {
      for (let k = 0; k < PER_FRAME; k++) next.sim.step();
      this.rest -= PER_FRAME;
    }
    this.frame = requestAnimationFrame(this.tick);
  };
}
