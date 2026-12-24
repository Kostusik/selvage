import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ClothLength } from '../../cloth/cloth-length';
import { BasketStore } from '../../core/basket';
import { type Colour, lookOf } from '../../core/models';
import { LONG_CM, LONG_OFF, MAX_SAMPLES, MIN_CM, Shop, STEP_CM } from '../../core/shop';
import { metres } from '../../core/text';
import { Toast } from '../../core/toast';
import { Seo } from '../../core/seo';
import { EuroPipe } from '../../ui/euro-pipe';
import { Icon } from '../../ui/icon';
import { Stepper } from '../../ui/stepper';

const START_CM = 150;

@Component({
  selector: 'app-fabric',
  imports: [ClothLength, EuroPipe, Icon, RouterLink, Stepper],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (fabric(); as f) {
      <div class="lg:grid lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)]">
        <div class="bg-mist lg:sticky lg:top-16 lg:h-[calc(100svh-4rem)]"><app-cloth-length #cloth class="h-[62svh] w-full lg:h-full" [look]="look()!" [widthCm]="f.widthCm" [cm]="cm()" /></div>
        <div class="px-[clamp(1.1rem,3.6vw,4rem)] pt-10 lg:pt-14">
          <a routerLink="/fabrics" class="link inline-flex min-h-11 items-center gap-2 font-semibold"><app-icon name="back" />All fabrics</a>
          <h1 class="headline mt-3">{{ f.name }}</h1>
          <p class="mt-4 max-w-lg text-lg">{{ f.about }}</p>
          <fieldset class="mt-8"><legend class="font-bold">Colour: {{ colour()!.name }}</legend><div class="mt-2 -ml-1.5 flex flex-wrap gap-1">
            @for (c of f.colours; track c.id) { <label class="grid size-14 cursor-pointer place-items-center rounded-full has-focus-visible:outline-3 has-focus-visible:outline-ink"><input type="radio" name="colour" class="sr-only" [checked]="c.id === colour()!.id" (change)="choose(c)" [attr.aria-label]="c.name" /><span class="swatch size-10 outline-offset-4 outline-cobalt" [class.outline-3]="c.id === colour()!.id" [style.--a]="c.warp" [style.--b]="c.weft"></span></label> }
          </div></fieldset>

          @if (colour()!.longestCm) {
            <div class="mt-7">
              <div class="flex flex-wrap items-center justify-between gap-3"><label for="length" class="font-bold">Length</label><a routerLink="/plan" [queryParams]="{ fabric: f.slug }" class="link min-h-11 content-center">How much do I need?</a></div>
              <input id="length" type="range" class="range" [min]="min" [max]="most()" [step]="step" [value]="cm()" [attr.aria-valuetext]="metres(cm())" [style.--p]="((cm() - min) / (most() - min)) * 100 + '%'" (input)="cm.set($any($event.target).valueAsNumber)" />
              <div class="mt-2 flex flex-wrap items-center gap-x-6 gap-y-3"><app-stepper label="Length" [min]="min" [max]="colour()!.longestCm" [step]="step" [text]="metres(cm())" [(value)]="cm" /><p class="num text-mute">{{ f.widthCm }} cm wide. The longest piece is {{ metres(colour()!.longestCm) }}.</p></div>
            </div>
            <div class="mt-8 flex flex-wrap items-center gap-x-7 gap-y-4">
              <button type="button" class="btn btn-primary grow sm:grow-0" (click)="add()"><app-icon name="scissors" />{{ basket.cmOf(colour()!.id) ? 'Change to ' : 'Cut ' }}{{ metres(cm()) }}</button>
              <p class="num"><span class="text-3xl font-bold tracking-tight">{{ price() | euro }}</span>@if (cm() >= longCm) { <span class="block text-mute">{{ longOff }}% off from {{ metres(longCm) }}</span> } @else { <span class="block text-mute">{{ f.metreCents | euro }} a metre</span> }</p>
            </div>
          } @else { <p class="notice mt-8 text-lg">{{ colour()!.name }} is sold out. The next roll comes from the mill in a few weeks.</p> }
          <button type="button" class="btn btn-line mt-4" [attr.aria-pressed]="sampled()" (click)="sample()"><app-icon [name]="sampled() ? 'check' : 'plus'" />{{ sampled() ? 'Sample in your basket' : 'Add a free sample' }}</button>

          @for (r of colour()!.remnants; track r.rollId) {
            <div class="mt-6 flex flex-wrap items-center justify-between gap-4 bg-pink px-6 py-4"><p class="num"><span class="font-bold">End of a roll: {{ metres(r.cm) }} for {{ r.cents | euro }}</span><br />30% off, sold in one piece</p><button type="button" class="btn btn-sm btn-white" [attr.aria-pressed]="basket.value().remnants.includes(r.rollId)" (click)="basket.toggleRemnant(r.rollId)">{{ basket.value().remnants.includes(r.rollId) ? 'Taken' : 'Take it' }}</button></div>
          }

          <dl class="facts mt-10 text-lg">
            <div><dt>Made of</dt><dd>{{ f.content }}</dd></div>
            <div><dt>Weight</dt><dd class="num">{{ f.gsm }} g/m², {{ weight() }}</dd></div>
            <div><dt>Good for</dt><dd>{{ f.uses.join(', ') }}</dd></div>
            <div><dt>Care</dt><dd>{{ f.care }}</dd></div>
          </dl>
        </div>
      </div>
    } @else if (shop.fabrics.hasValue()) {
      <section class="shell pt-16 sm:pt-24"><h1 class="display max-w-[10ch]">We never had this one</h1><p class="mt-6 text-lg">Or the last metre is gone for good.</p><a routerLink="/fabrics" class="btn btn-primary mt-8">See the twelve we have</a></section>
    } @else if (shop.fabrics.error()) { <p class="shell mt-12"><span class="notice block">This fabric did not load. <button class="link font-bold" (click)="shop.fabrics.reload()">Try again</button></span></p>
    } @else { <div class="h-[62svh] animate-pulse bg-mist lg:h-[calc(100svh-4rem)] lg:w-1/2"></div> }
  `,
  styles: `
    .facts > div { display: grid; grid-template-columns: 7rem 1fr; gap: 1rem; border-top: 1.5px solid #c0caf5; padding-block: 0.85rem; }
    dt { font-weight: 650; }
    .range { appearance: none; width: 100%; height: 2.75rem; background: linear-gradient(90deg, #1f3bff var(--p), #c0caf5 0) center / 100% 4px no-repeat; cursor: grab; }
    .range::-webkit-slider-thumb { appearance: none; width: 1.75rem; height: 1.75rem; border-radius: 50%; background: #fff; border: 5px solid #1f3bff; }
    .range::-moz-range-thumb { width: 1.1rem; height: 1.1rem; border-radius: 50%; background: #fff; border: 5px solid #1f3bff; }
  `,
})
export class FabricPage {
  protected readonly shop = inject(Shop);
  protected readonly basket = inject(BasketStore);
  private readonly toast = inject(Toast);
  private readonly router = inject(Router);
  private readonly cloth = viewChild<ClothLength>('cloth');
  readonly slug = input.required<string>();
  /** From the address: the colour, and a length from the cutting plan. */
  readonly colourSlug = input<string | undefined>(undefined, { alias: 'colour' });
  readonly wanted = input<string | undefined>(undefined, { alias: 'cm' });

  protected readonly min = MIN_CM;
  protected readonly step = STEP_CM;
  protected readonly longCm = LONG_CM;
  protected readonly longOff = LONG_OFF;
  protected readonly metres = metres;

  protected readonly fabric = computed(() => (this.shop.fabrics.hasValue() ? this.shop.fabrics.value().find((f) => f.slug === this.slug()) : undefined));
  protected readonly colour = computed(() => this.fabric()?.colours.find((c) => c.slug === this.colourSlug()) ?? this.fabric()?.colours[0]);
  protected readonly look = computed(() => (this.fabric() && this.colour() ? lookOf(this.fabric()!, this.colour()!) : null), { equal: (a, b) => JSON.stringify(a) === JSON.stringify(b) });
  /** Starts with the length from the cutting plan or the basket, and stays when only the colour changes. */
  protected readonly cm = linkedSignal<{ id: number; most: number; inBasket: number; wanted: number }, number>({
    source: () => ({ id: this.colour()?.id ?? 0, most: this.colour()?.longestCm ?? 0, inBasket: this.basket.cmOf(this.colour()?.id ?? 0), wanted: Math.round(Number(this.wanted() ?? 0) / STEP_CM) * STEP_CM || 0 }),
    computation: (now, before) => {
      const fresh = !before || before.source.id === 0 || before.source.wanted !== now.wanted;
      const cm = fresh ? now.wanted || now.inBasket || START_CM : before.value;
      return Math.max(MIN_CM, Math.min(cm, now.most || cm));
    },
    equal: Object.is,
  });
  /** The slider covers lengths that people sew with. The buttons go on to the end of the roll. */
  protected readonly most = computed(() => Math.min(this.colour()!.longestCm, Math.max(1200, this.cm())));
  protected readonly price = computed(() => Math.round(((this.fabric()!.metreCents * this.cm()) / 100) * (this.cm() >= LONG_CM ? 1 - LONG_OFF / 100 : 1)));
  protected readonly sampled = computed(() => this.basket.value().samples.includes(this.colour()!.id));
  protected readonly weight = computed(() => {
    const g = this.fabric()!.gsm;
    return g < 125 ? 'light' : g < 260 ? 'medium' : g < 335 ? 'heavy' : 'very heavy';
  });

  constructor() {
    const seo = inject(Seo);
    effect(() => {
      const f = this.fabric();
      if (!f) return;
      seo.set(f.name, `${f.about} ${f.content}, ${f.gsm} g/m², ${f.widthCm} cm wide, €${f.metreCents / 100} a metre.`);
      seo.data({
        '@type': 'Product',
        name: f.name,
        description: f.about,
        material: f.content,
        image: `${location.origin}/og.jpg`,
        offers: { '@type': 'Offer', price: f.metreCents / 100, priceCurrency: 'EUR', availability: `https://schema.org/${f.colours.some((c) => c.longestCm) ? 'InStock' : 'OutOfStock'}` },
      });
    });
  }
  protected choose(c: Colour) {
    void this.router.navigate([], { queryParams: { colour: c.slug }, queryParamsHandling: 'merge', replaceUrl: true, scroll: 'manual' });
  }
  protected add() {
    const c = this.colour()!;
    const known = this.basket.cmOf(c.id);
    this.basket.setLength(c.id, this.cm());
    this.toast.show(`${metres(this.cm())} of ${this.fabric()!.name} ${known ? 'instead of ' + metres(known) : 'is in your basket'}`);
    void this.cloth()?.cut();
  }
  protected sample() {
    if (!this.basket.toggleSample(this.colour()!.id)) this.toast.show(`The envelope is full: ${MAX_SAMPLES} samples at most.`);
  }
}
