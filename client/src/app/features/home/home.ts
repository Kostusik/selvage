import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BasketStore } from '../../core/basket';
import { Shop } from '../../core/shop';
import { metres, swatch } from '../../core/text';
import { EuroPipe } from '../../ui/euro-pipe';
import { FabricCard } from '../fabrics/fabric-card';
import { CuttingPlan } from '../plan/cutting-plan';
import { DropScene } from './drop-scene';

@Component({
  selector: 'app-home',
  imports: [CuttingPlan, DropScene, EuroPipe, FabricCard, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-drop-scene />
    @if (shop.fabrics.error()) { <p class="shell mt-10"><span class="notice block">The fabrics did not load. <button class="link font-bold" (click)="shop.fabrics.reload()">Try again</button></span></p> }

    <section class="shell pt-24 sm:pt-32" aria-labelledby="shelf">
      <div class="flex flex-wrap items-end justify-between gap-6"><h2 id="shelf" class="headline max-w-[12ch]">Twelve fabrics, kept well</h2><a routerLink="/fabrics" class="btn btn-line">Filter by fibre and use</a></div>
      <div class="mt-12 grid grid-cols-2 gap-x-5 gap-y-12 md:grid-cols-3 lg:gap-x-10 xl:grid-cols-4">@for (f of shelf(); track f.id) { <app-fabric-card [fabric]="f" /> }</div>
    </section>

    <section class="mt-28 bg-mist py-20 sm:py-28" aria-labelledby="need">
      <div class="shell"><h2 id="need" class="headline max-w-[14ch]">How much do you need?</h2><p class="mt-5 max-w-lg text-lg">Say what you want to sew. We lay the parts on the cloth, so you buy one piece and no guesswork.</p><app-cutting-plan class="mt-12 block" /></div>
    </section>

    @if (ends().length) {
      <section class="shell pt-24 sm:pt-32" aria-labelledby="ends">
        <h2 id="ends" class="headline">Ends of rolls, 30% off</h2>
        <p class="mt-5 max-w-lg text-lg">Pieces under a metre. Enough for a bag, two cushions or a very small coat.</p>
        <ul class="mt-10 grid gap-x-10 sm:grid-cols-2 xl:grid-cols-3">
          @for (r of ends(); track r.rollId) {
            <li class="stitch flex items-center gap-5 py-4">
              <img [src]="swatch(r.fabric.slug, r.colour.slug)" alt="" width="240" height="240" loading="lazy" class="pinked size-20 shrink-0" />
              <p class="min-w-0 flex-1 leading-snug"><a class="font-bold underline-offset-4 hover:underline" [routerLink]="['/fabrics', r.fabric.slug]" [queryParams]="{ colour: r.colour.slug }">{{ r.fabric.name }}, {{ r.colour.name.toLowerCase() }}</a><br /><span class="num text-mute">{{ metres(r.cm) }}, {{ r.cents | euro }}</span></p>
              <button type="button" class="btn btn-sm" [class]="basket.value().remnants.includes(r.rollId) ? 'btn-primary' : 'btn-line'" [attr.aria-pressed]="basket.value().remnants.includes(r.rollId)" [attr.aria-label]="(basket.value().remnants.includes(r.rollId) ? 'Taken: ' : 'Take it: ') + r.fabric.name + ', ' + r.colour.name" (click)="basket.toggleRemnant(r.rollId)">{{ basket.value().remnants.includes(r.rollId) ? 'Taken' : 'Take it' }}</button>
            </li>
          }
        </ul>
      </section>
    }

    <section class="shell grid items-center gap-x-16 gap-y-10 pt-24 sm:pt-32 lg:grid-cols-2" aria-labelledby="touch">
      <div class="relative mx-auto h-72 w-full max-w-lg sm:h-96" aria-hidden="true">@for (s of samples; track s.src; let i = $index) { <img [src]="s.src" alt="" width="240" height="240" loading="lazy" class="pinked absolute size-32 sm:size-44" [style.left.%]="s.x" [style.top.%]="s.y" [style.rotate.deg]="s.r" /> }</div>
      <div><h2 id="touch" class="headline max-w-[12ch]">Touch it before you cut it</h2><p class="mt-5 max-w-md text-lg">Choose five samples, ten centimetres each. They are free, and the letter costs €2.</p><a routerLink="/fabrics" class="btn btn-primary mt-8">Choose samples</a></div>
    </section>
  `,
})
export class HomePage {
  protected readonly shop = inject(Shop);
  protected readonly basket = inject(BasketStore);
  protected readonly metres = metres;
  protected readonly swatch = swatch;
  protected readonly shelf = computed(() => (this.shop.fabrics.hasValue() ? this.shop.fabrics.value() : []));
  protected readonly ends = computed(() => this.shelf().flatMap((fabric) => fabric.colours.flatMap((colour) => colour.remnants.map((r) => ({ ...r, fabric, colour })))));
  protected readonly samples = [
    { src: swatch('kvist-tartan', 'south'), x: 4, y: 8, r: -9 },
    { src: swatch('drop-gauze', 'cobalt'), x: 34, y: 0, r: 6 },
    { src: swatch('wide-cord', 'tobacco'), x: 60, y: 14, r: -4 },
    { src: swatch('harbour-linen', 'sage'), x: 16, y: 46, r: 11 },
    { src: swatch('deck-stripe', 'marine'), x: 48, y: 48, r: -12 },
  ];
}
