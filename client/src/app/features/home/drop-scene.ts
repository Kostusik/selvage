import { afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, type ElementRef, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ClothDrop } from '../../cloth/cloth-drop';
import { lookOf } from '../../core/models';
import { Shop } from '../../core/shop';
import { EuroPipe } from '../../ui/euro-pipe';

/** The first one carries the headline, the others their own label. */
const SHOW = [
  { fabric: 'harbour-linen', colour: 'cobalt', line: '' },
  { fabric: 'picnic-gingham', colour: 'lemon', line: 'Woven, not printed. Both sides are the right side.' },
  { fabric: 'stage-velvet', colour: 'wine', line: 'It eats light, which is why theatres hang it.' },
  { fabric: 'kvist-tartan', colour: 'north', line: 'Our own tartan, named after nobody.' },
];

@Component({
  selector: 'app-drop-scene',
  imports: [ClothDrop, EuroPipe, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section #track class="track relative" aria-label="Fabrics on the rail">
      <div class="sticky top-16 h-[calc(100svh-4rem)] overflow-hidden bg-cobalt">
        <app-cloth-drop class="absolute inset-0" [looks]="looks()" [index]="index()" />
        <div class="hero shell absolute inset-0 flex flex-col justify-end pb-10 text-white sm:pb-14" [class.gone]="index() > 0" [attr.inert]="index() > 0 ? '' : null">
          <h1 class="text-[clamp(3.9rem,13.2vw,14rem)] leading-[0.82] font-bold tracking-[-0.055em]">Good cloth,<br />cut to length</h1>
          <div class="mt-7 flex flex-wrap items-center gap-x-9 gap-y-5 sm:mt-10"><a routerLink="/fabrics" class="btn btn-white">See all fabrics</a><p class="max-w-md text-lg font-medium">Linen, cotton, wool and silk by the metre. Every piece comes from one roll, never sewn together.</p></div>
        </div>
        @for (s of labels(); track s.f.slug; let i = $index) {
          <div class="tag label absolute max-w-[21rem] px-9 pt-8 pb-7" [class.on]="index() === i + 1" [class.right]="i % 2 === 1" [attr.inert]="index() === i + 1 ? null : ''">
            <h2 class="text-4xl leading-none font-bold tracking-[-0.04em]">{{ s.f.name }}</h2>
            <p class="mt-3 text-lg leading-snug">{{ s.line }}</p>
            <p class="num mt-4 text-mute">{{ s.f.content }}<br />{{ s.f.widthCm }} cm wide, {{ s.f.metreCents | euro }} a metre</p>
            <a [routerLink]="['/fabrics', s.f.slug]" [queryParams]="{ colour: s.c.slug }" class="link mt-2 inline-flex min-h-11 items-center font-bold">Cut a piece</a>
          </div>
        }
      </div>
    </section>
  `,
  styles: `
    .track { height: 340svh; }
    @media (prefers-reduced-motion: reduce) { .track { height: calc(100svh - 4rem); } }
    .hero { transition: opacity 0.25s, transform 0.5s cubic-bezier(0.5, 0, 0.9, 0.4); }
    .hero.gone { opacity: 0; transform: translateY(18vh); }
    .tag { left: clamp(1.1rem, 8vw, 9rem); bottom: 14%; transform: translateY(-120vh) rotate(-9deg); transition: transform 0.35s ease-in; }
    .tag.right { left: auto; right: clamp(1.1rem, 8vw, 9rem); }
    .tag.on { transform: rotate(-2deg); transition: transform 0.75s 0.3s cubic-bezier(0.2, 1.2, 0.35, 1); }
    .tag.right.on { transform: rotate(1.6deg); }
  `,
})
export class DropScene {
  private readonly shop = inject(Shop);
  private readonly track = viewChild.required<ElementRef<HTMLElement>>('track');
  protected readonly index = signal(0);
  private readonly shown = computed(() => {
    const all = this.shop.fabrics.hasValue() ? this.shop.fabrics.value() : [];
    return SHOW.flatMap(({ fabric, colour, line }) => {
      const f = all.find((x) => x.slug === fabric);
      const c = f?.colours.find((x) => x.slug === colour);
      return f && c ? [{ f, c, line }] : [];
    });
  });
  protected readonly labels = computed(() => this.shown().slice(1));
  protected readonly looks = computed(() => this.shown().map(({ f, c }) => lookOf(f, c)));

  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const read = () => {
        const box = this.track().nativeElement.getBoundingClientRect();
        const way = box.height - innerHeight;
        const p = way > 50 ? Math.min(1, Math.max(0, -box.top / way)) : 0;
        this.index.set(Math.min(SHOW.length - 1, Math.floor(p * SHOW.length + 0.28)));
      };
      addEventListener('scroll', read, { passive: true });
      destroy.onDestroy(() => removeEventListener('scroll', read));
      read();
    });
  }
}
