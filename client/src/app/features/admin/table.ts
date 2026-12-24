import { ChangeDetectionStrategy, Component, computed, inject, resource, signal } from '@angular/core';
import { toApiError } from '../../core/api-error';
import type { Cut, Order } from '../../core/models';
import { Shop } from '../../core/shop';
import { metres, plural, shortDay, swatch } from '../../core/text';
import { Toast } from '../../core/toast';
import { Icon } from '../../ui/icon';

@Component({
  selector: 'app-table',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-wrap items-end justify-between gap-5"><h1 class="headline">Cutting table</h1>
      <div class="flex gap-2" role="group" aria-label="Sort the pieces"><button type="button" class="chip" [attr.aria-pressed]="!byRoll()" (click)="byRoll.set(false)">By order</button><button type="button" class="chip" [attr.aria-pressed]="byRoll()" (click)="byRoll.set(true)">By roll</button></div>
    </div>
    @if (table.error()) { <p class="notice mt-8">The table did not load. <button class="link font-bold" (click)="table.reload()">Try again</button></p> }
    @if (table.hasValue()) {
      <p class="num mt-4 text-lg">{{ waiting().length ? plural(waiting().length, 'piece') + ' to cut, ' + metres(total()) + ' in all' : 'Everything is cut. Sweep the floor.' }}</p>
      <div class="mt-9 grid items-start gap-x-12 gap-y-14 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div class="grid gap-9">
          @for (g of groups(); track g.key) {
            <section>
              <h2 class="flex flex-wrap items-baseline justify-between gap-x-6 pb-3"><span class="title">{{ g.name }}</span><span class="text-mute">{{ g.note }}</span></h2>
              <ul>
                @for (c of g.cuts; track c.id) {
                  <li class="stitch flex items-center gap-3 py-3 sm:gap-5" [class.opacity-70]="c.cutAt">
                    <img [src]="swatch(c.fabricSlug, c.colourSlug)" alt="" width="240" height="240" class="size-11 shrink-0 sm:size-14" [class.pinked]="c.kind === 'sample'" />
                    <p class="num w-18 shrink-0 text-xl sm:w-20 sm:text-2xl font-bold tracking-tight">{{ c.kind === 'sample' ? 'Swatch' : metres(c.cm) }}</p>
                    <p class="min-w-0 flex-1 leading-snug"><span class="font-semibold">{{ c.fabric }}, {{ c.colour.toLowerCase() }}</span><br /><span class="text-mute">{{ byRoll() ? c.customer : c.rollLabel ? 'Roll ' + c.rollLabel : 'From the sample box' }}</span></p>
                    @if (c.cutAt) { <span class="flex min-h-11 items-center gap-2 font-semibold"><app-icon name="check" /><span class="max-sm:sr-only">Cut</span></span> } @else { <button type="button" class="btn btn-sm btn-primary" [disabled]="busy()" [attr.aria-label]="'Cut ' + metres(c.cm) + ' of ' + c.fabric + ' for ' + c.customer" (click)="cut(c)"><app-icon name="scissors" /><span class="max-sm:sr-only">Cut</span></button> }
                  </li>
                }
              </ul>
            </section>
          } @empty { <div class="card p-7 sm:p-10"><h2 class="title">No scissors needed</h2><p class="mt-2 text-lg">New orders appear here.</p></div> }
        </div>
        <div class="grid gap-10">
          <section class="card p-6 sm:p-8"><h2 class="title">Ready to send</h2>
            <ul class="mt-4">
              @for (o of ready(); track o.id) { <li class="stitch py-4"><div class="flex items-start justify-between gap-4"><p class="leading-snug"><span class="font-semibold">{{ o.name }}</span><br /><span class="text-mute">{{ o.address }}<br />{{ plural(o.cuts.length, 'piece') }}</span></p><button type="button" class="btn btn-sm btn-primary" [disabled]="busy()" [attr.aria-label]="'Send the parcel of ' + o.name" (click)="send(o)">Send</button></div></li> } @empty { <li class="text-mute">Parcels appear here when every piece is cut.</li> }
            </ul>
          </section>
          <section><h2 class="title">Sent</h2><ul class="mt-3">@for (o of table.value().sent; track o.id) { <li class="flex justify-between gap-4 border-t border-rule py-3"><span>{{ o.name }}</span><span class="num text-mute">{{ shortDay(o.sentAt!) }}</span></li> }</ul></section>
        </div>
      </div>
    } @else if (!table.error()) { <div class="mt-9 h-96 animate-pulse bg-mist"></div> }
  `,
})
export class TablePage {
  private readonly shop = inject(Shop);
  private readonly toast = inject(Toast);
  protected readonly metres = metres;
  protected readonly swatch = swatch;
  protected readonly plural = plural;
  protected readonly shortDay = shortDay;
  protected readonly byRoll = signal(false);
  protected readonly busy = signal(false);
  protected readonly table = resource({ loader: () => this.shop.table() });
  private readonly open = computed(() => (this.table.hasValue() ? this.table.value().open.filter((o) => o.status === 'new') : []));
  protected readonly ready = computed(() => (this.table.hasValue() ? this.table.value().open.filter((o) => o.status === 'cut') : []));
  private readonly pieces = computed(() => this.open().flatMap((o) => o.cuts.map((c) => ({ ...c, customer: o.name }))));
  protected readonly waiting = computed(() => this.pieces().filter((c) => !c.cutAt));
  protected readonly total = computed(() => this.waiting().reduce((sum, c) => sum + (c.kind === 'sample' ? 0 : c.cm), 0));
  protected readonly groups = computed(() => {
    if (!this.byRoll()) return this.open().map((o) => ({ key: `o${o.id}`, name: o.name, note: `Ordered on ${shortDay(o.createdAt)}`, cuts: this.pieces().filter((c) => c.orderId === o.id) }));
    // One roll on the table at a time saves the walk to the shelf.
    const rolls = [...new Set(this.waiting().map((c) => c.rollLabel))].sort((a, b) => (a ?? '~').localeCompare(b ?? '~'));
    return rolls.map((label) => {
      const cuts = this.waiting().filter((c) => c.rollLabel === label);
      return { key: label ?? 'box', name: label ? `Roll ${label}` : 'Sample box', note: label ? metres(cuts.reduce((s, c) => s + c.cm, 0)) : plural(cuts.length, 'swatch', 'swatches'), cuts };
    });
  });

  private async act(work: () => Promise<unknown>) {
    this.busy.set(true);
    try {
      await work();
    } catch (err) {
      this.toast.show(toApiError(err).message);
    } finally {
      this.table.reload();
      this.busy.set(false);
    }
  }
  protected cut = (c: Cut & { customer: string }) => this.act(async () => {
    const { orderReady } = await this.shop.cut(c.id);
    if (orderReady) this.toast.show(`The order of ${c.customer} is ready to send`);
  });
  protected send = (o: Order) => this.act(async () => {
    await this.shop.sendParcel(o.id);
    this.toast.show(`The parcel of ${o.name} has left`);
  });
}
