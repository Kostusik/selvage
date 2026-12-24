import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { Shop } from '../../core/shop';
import { plural } from '../../core/text';
import { FabricCard } from './fabric-card';

const GROUPS = [
  { key: 'fibre', name: 'Fibre', values: ['linen', 'cotton', 'wool', 'silk'] },
  { key: 'use', name: 'Good for', values: ['clothes', 'curtains', 'cushions', 'table', 'bags'] },
  { key: 'colour', name: 'Colour', values: ['blue', 'white', 'red', 'green', 'yellow', 'dark'] },
] as const;
type Key = (typeof GROUPS)[number]['key'];

@Component({
  selector: 'app-fabrics',
  imports: [FabricCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="shell pt-12 sm:pt-16">
      <h1 class="display">Fabrics</h1>
      <div class="mt-9 grid gap-4">
        @for (g of groups; track g.key) {
          <div class="flex flex-wrap items-center gap-2" role="group" [attr.aria-label]="g.name"><span class="w-24 font-bold max-sm:w-full">{{ g.name }}</span>
            @for (v of g.values; track v) { <button type="button" class="chip capitalize" [attr.aria-pressed]="chosen()[g.key] === v" (click)="pick(g.key, v)">{{ v }}</button> }
          </div>
        }
      </div>
      <div class="stitch mt-9 flex min-h-16 flex-wrap items-center justify-between gap-4 pt-3" aria-live="polite"><p class="text-lg">{{ shop.fabrics.hasValue() ? plural(found().length, 'fabric') : '' }}</p>@if (any()) { <button type="button" class="link min-h-11 font-semibold" (click)="clear()">Show all</button> }</div>
      @if (shop.fabrics.error()) { <p class="notice mt-6">The fabrics did not load. <button class="link font-bold" (click)="shop.fabrics.reload()">Try again</button></p> }
      <h2 class="sr-only">All fabrics</h2>
      <div class="mt-6 grid grid-cols-2 gap-x-5 gap-y-12 md:grid-cols-3 lg:gap-x-10 xl:grid-cols-4">
        @for (f of found(); track f.id) { <app-fabric-card class="animate-rise" [fabric]="f" [family]="colour() ?? ''" [eager]="$index < 4" /> }
        @if (shop.fabrics.isLoading()) { @for (n of [1, 2, 3, 4]; track n) { <div class="aspect-[4/6] animate-pulse bg-mist"></div> } }
      </div>
      @if (shop.fabrics.hasValue() && !found().length) { <div class="card p-8 sm:p-12"><h2 class="title">Nothing on the shelf is all of that</h2><p class="mt-2 text-lg">Let go of one wish and try again.</p></div> }
    </section>
  `,
})
export class FabricsPage {
  protected readonly shop = inject(Shop);
  private readonly router = inject(Router);
  readonly fibre = input<string>();
  readonly use = input<string>();
  readonly colour = input<string>();
  protected readonly groups = GROUPS;
  protected readonly plural = plural;
  protected readonly chosen = computed<Record<Key, string | undefined>>(() => ({ fibre: this.fibre(), use: this.use(), colour: this.colour() }));
  protected readonly any = computed(() => Object.values(this.chosen()).some(Boolean));
  protected readonly found = computed(() => {
    const { fibre, use, colour } = this.chosen();
    return (this.shop.fabrics.hasValue() ? this.shop.fabrics.value() : []).filter((f) => (!fibre || f.fibre === fibre) && (!use || f.uses.includes(use)) && (!colour || f.colours.some((c) => c.family === colour)));
  });
  protected pick(key: Key, value: string) {
    void this.router.navigate([], { queryParams: { [key]: this.chosen()[key] === value ? null : value }, queryParamsHandling: 'merge', replaceUrl: true, scroll: 'manual' });
  }
  protected clear() {
    void this.router.navigate([], { queryParams: {}, replaceUrl: true, scroll: 'manual' });
  }
}
