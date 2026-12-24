import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, linkedSignal, signal } from '@angular/core';
import { FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { toApiError } from '../../core/api-error';
import { Auth } from '../../core/auth';
import { BasketStore } from '../../core/basket';
import type { Quote } from '../../core/models';
import { FREE_SHIPPING_CENTS, MIN_CM, Shop, STEP_CM } from '../../core/shop';
import { metres, swatch } from '../../core/text';
import { EuroPipe } from '../../ui/euro-pipe';
import { applyServerErrors, readyToSubmit } from '../../ui/form-errors';
import { Icon } from '../../ui/icon';
import { Stepper } from '../../ui/stepper';
import { TextField } from '../../ui/text-field';
import { emailRule, phoneRule, textControl } from '../../ui/validators';
import { Piece } from '../order/piece';

@Component({
  selector: 'app-basket',
  imports: [EuroPipe, Icon, Piece, ReactiveFormsModule, RouterLink, Stepper, TextField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="shell pt-12 sm:pt-16">
      <h1 class="display">Basket</h1>
      @if (!basket.count()) {
        <div class="card mt-10 p-7 sm:p-14"><h2 class="headline">Not a single thread</h2><p class="mt-4 max-w-md text-lg">Choose a fabric, or start with five free samples.</p><a routerLink="/fabrics" class="btn btn-primary mt-8">See the fabrics</a></div>
      } @else if (shop.fabrics.error()) { <p class="notice mt-10">The fabrics did not load. <button class="link font-bold" (click)="shop.fabrics.reload()">Try again</button></p>
      } @else if (shop.fabrics.hasValue()) {
        <div class="mt-10 grid items-start gap-x-16 gap-y-14 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <div>
            <ul>
              @for (l of lines(); track l.key) {
                <li class="stitch grid grid-cols-[7rem_minmax(0,1fr)_auto] items-center gap-x-5 gap-y-3 py-6 max-sm:grid-cols-[5.5rem_minmax(0,1fr)_auto]">
                  @if (l.kind === 'sample') { <img [src]="swatch(l.fabric.slug, l.colour.slug)" alt="" width="240" height="240" class="pinked mx-auto size-16" /> } @else { <app-piece class="max-sm:origin-left max-sm:scale-[0.78]" [fabric]="l.fabric.slug" [colour]="l.colour.slug" [cm]="l.cm" /> }
                  <div class="min-w-0"><h2 class="title"><a [routerLink]="['/fabrics', l.fabric.slug]" [queryParams]="{ colour: l.colour.slug }" class="underline-offset-4 hover:underline">{{ l.fabric.name }}</a></h2><p class="text-mute">{{ l.colour.name }}{{ l.kind === 'sample' ? ', a sample' : l.kind === 'remnant' ? ', end of a roll, ' + metres(l.cm) : '' }}</p>
                    @if (l.kind === 'length') { <app-stepper class="mt-2 inline-block" [label]="'Length of ' + l.fabric.name + ', ' + l.colour.name" [min]="min" [max]="Math.max(l.colour.longestCm, min)" [step]="step" [text]="metres(l.cm)" [value]="l.cm" (valueChange)="basket.setLength(l.colour.id, $event)" /> }
                    @if (l.problem) { <p class="mt-2 font-semibold text-hot">{{ l.problem }}@if (l.kind === 'length' && l.colour.longestCm >= min) {&ngsp;<button type="button" class="link" (click)="basket.setLength(l.colour.id, l.colour.longestCm)">Take {{ metres(l.colour.longestCm) }}</button> }</p> }
                  </div>
                  <div class="flex flex-col items-end gap-1"><p class="num title">{{ l.kind === 'sample' ? 'Free' : l.cents === null ? '' : (l.cents | euro) }}</p><button type="button" class="-mr-2 grid size-11 place-items-center rounded-md hover:bg-mist" [attr.aria-label]="'Remove ' + l.fabric.name + ', ' + l.colour.name" (click)="remove(l)"><app-icon name="x" /></button></div>
                </li>
              }
            </ul>
            <dl class="num stitch grid gap-2 pt-6 text-lg">
              @if (sums(); as q) {
                <div class="flex justify-between"><dt>Cloth</dt><dd>{{ q.goodsCents | euro }}</dd></div>
                <div class="flex justify-between"><dt>Delivery</dt><dd>{{ q.shippingCents ? (q.shippingCents | euro) : 'Free' }}</dd></div>
                @if (q.goodsCents && q.shippingCents) { <p class="text-mute">{{ free - q.goodsCents | euro }} more and delivery is free.</p> }
                <div class="mt-3 flex items-baseline justify-between"><dt class="title">Together</dt><dd class="headline">{{ q.goodsCents + q.shippingCents | euro }}</dd></div>
              } @else if (basket.quote.error()) { <p class="notice">The total did not load. <button type="button" class="link font-bold" (click)="basket.quote.reload()">Try again</button></p> }
            </dl>
          </div>
          <form class="card grid gap-5 p-6 sm:p-9 lg:sticky lg:top-24" [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <h2 class="title">Where does it go?</h2>
            @if (error()) { <p role="alert" class="notice">{{ error() }}</p> }
            <app-text-field label="Name" autocomplete="name" [control]="form.controls.name" />
            <app-text-field label="Email" type="email" autocomplete="email" [control]="form.controls.email" />
            <app-text-field label="Phone" type="tel" autocomplete="tel" [control]="form.controls.phone" />
            <app-text-field label="Address" [multiline]="true" hint="Street, city, postcode and country." [control]="form.controls.address" />
            <button class="btn btn-primary" [disabled]="pending() || !sums() || !!sums()!.problems.length">{{ pending() ? 'Sending…' : 'Order for ' + total() }}</button>
            <p class="text-mute">You pay the courier. Cancel for free until we make the first cut.@if (auth.ready() && !auth.user()) {&ngsp;<a routerLink="/login" [queryParams]="{ returnUrl: '/basket' }" class="link">Log in</a> to keep the order in your account. }</p>
          </form>
        </div>
      } @else { <div class="mt-10 h-96 animate-pulse bg-mist"></div> }
    </section>
  `,
})
export class BasketPage {
  protected readonly basket = inject(BasketStore);
  protected readonly shop = inject(Shop);
  protected readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly Math = Math;
  protected readonly min = MIN_CM;
  protected readonly step = STEP_CM;
  protected readonly free = FREE_SHIPPING_CENTS;
  protected readonly metres = metres;
  protected readonly swatch = swatch;
  protected readonly pending = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly form = new FormGroup({
    name: textControl('', Validators.minLength(2), Validators.maxLength(80)),
    email: textControl('', emailRule),
    phone: textControl('', phoneRule),
    address: textControl('', Validators.minLength(10), Validators.maxLength(200)),
  });

  /** The last total stays on the page while the next one is on its way. */
  protected readonly sums = linkedSignal<Quote | undefined, Quote | undefined>({ source: () => (this.basket.quote.hasValue() ? this.basket.quote.value() : undefined), computation: (now, before) => now ?? (this.basket.quote.isLoading() ? before?.value : undefined) });
  protected readonly total = computed(() => (this.sums() ? new EuroPipe().transform(this.sums()!.goodsCents + this.sums()!.shippingCents) : '…'));
  protected readonly lines = computed(() => {
    const all = (this.shop.fabrics.value() ?? []).flatMap((fabric) => fabric.colours.map((colour) => ({ fabric, colour })));
    const b = this.basket.value();
    const q = this.sums();
    const problem = (key: 'colourId' | 'rollId', id: number) => q?.problems.find((p) => p[key] === id)?.message ?? '';
    return [
      ...b.lengths.flatMap(({ colourId, cm }) => all.filter((x) => x.colour.id === colourId).map((x) => ({ ...x, key: `l${colourId}`, kind: 'length' as const, id: colourId, cm, cents: q?.lines.find((l) => l.kind === 'length' && l.colourId === colourId)?.cents ?? null, problem: problem('colourId', colourId) }))),
      ...b.remnants.flatMap((id) => all.flatMap((x) => x.colour.remnants.filter((r) => r.rollId === id).map((r) => ({ ...x, key: `r${id}`, kind: 'remnant' as const, id, cm: r.cm, cents: r.cents, problem: problem('rollId', id) })))),
      ...b.samples.flatMap((id) => all.filter((x) => x.colour.id === id).map((x) => ({ ...x, key: `s${id}`, kind: 'sample' as const, id, cm: 10, cents: 0, problem: '' }))),
    ];
  });

  constructor() {
    const { controls } = this.form;
    effect(() => {
      const user = this.auth.user();
      if (!user || user.role === 'admin') return;
      for (const key of ['name', 'email', 'phone'] as const) if (!controls[key].value) controls[key].setValue(user[key]);
    });
    // Things that left the shop since the last visit leave the basket too.
    effect(() => {
      if (!this.shop.fabrics.hasValue()) return;
      const colours = this.shop.fabrics.value().flatMap((f) => f.colours);
      const b = this.basket.value();
      const known = { lengths: b.lengths.filter((l) => colours.some((c) => c.id === l.colourId)), remnants: b.remnants.filter((id) => colours.some((c) => c.remnants.some((r) => r.rollId === id))), samples: b.samples.filter((id) => colours.some((c) => c.id === id)) };
      if (known.lengths.length + known.remnants.length + known.samples.length < this.basket.count()) this.basket.value.set(known);
    });
  }
  protected remove(l: { kind: string; id: number }) {
    if (l.kind === 'length') this.basket.removeLength(l.id);
    else if (l.kind === 'remnant') this.basket.toggleRemnant(l.id);
    else this.basket.toggleSample(l.id);
  }
  protected async submit() {
    this.error.set(null);
    if (!readyToSubmit(this.form, this.host.nativeElement)) return;
    this.pending.set(true);
    try {
      const order = await this.shop.order({ ...this.basket.value(), ...this.form.getRawValue() });
      this.shop.fabrics.reload();
      await this.router.navigate(['/order', order.publicId], { state: { fresh: true } });
      this.basket.clear();
    } catch (err) {
      const error = toApiError(err);
      if (error.code === 'NOT_ENOUGH') {
        this.shop.fabrics.reload();
        this.basket.quote.reload();
      }
      if (!applyServerErrors(this.form, error)) this.error.set(error.message);
    } finally {
      this.pending.set(false);
    }
  }
}
