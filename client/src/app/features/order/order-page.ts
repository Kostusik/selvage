import { ChangeDetectionStrategy, Component, computed, inject, input, resource, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { toApiError } from '../../core/api-error';
import type { Order } from '../../core/models';
import { Shop } from '../../core/shop';
import { metres, swatch, shortDay } from '../../core/text';
import { Toast } from '../../core/toast';
import { EuroPipe } from '../../ui/euro-pipe';
import { Icon } from '../../ui/icon';
import { Modal } from '../../ui/modal';
import { Piece } from './piece';

@Component({
  selector: 'app-order',
  imports: [EuroPipe, Icon, Modal, Piece, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (order.hasValue()) {
      @let o = order.value()!;
      <section class="shell pt-12 sm:pt-16">
        <h1 class="display max-w-[12ch]">{{ heading() }}</h1>
        <p class="mt-6 max-w-xl text-lg">{{ line() }}</p>
        @if (o.status !== 'cancelled') {
          <!-- The way of an order is a seam: the needle has got this far. -->
          <ol class="seam mt-12" [style.--done]="stage()">@for (s of stages; track s; let i = $index) { <li [class.done]="i <= stage()" [attr.aria-current]="i === stage() ? 'step' : null"><i></i>{{ s }}</li> }</ol>
        }
        <div class="mt-14 grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <ul [class.opacity-55]="o.status === 'cancelled'">
            @for (c of o.cuts; track c.id) {
              <li class="stitch grid grid-cols-[7rem_minmax(0,1fr)_auto] items-center gap-5 py-6">
                @if (c.kind === 'sample') { <img [src]="swatch(c.fabricSlug, c.colourSlug)" alt="" width="240" height="240" class="pinked mx-auto size-16" /> } @else { <app-piece [fabric]="c.fabricSlug" [colour]="c.colourSlug" [cm]="c.cm" /> }
                <p class="leading-snug"><span class="title">{{ c.fabric }}</span><br /><span class="text-mute">{{ c.colour }}, {{ c.kind === 'sample' ? 'a sample' : metres(c.cm) }}</span>@if (c.cutAt && o.status === 'new') { <span class="mt-1 flex items-center gap-1.5 font-semibold text-deep"><app-icon name="scissors" />Cut</span> }</p>
                <p class="num title">{{ c.cents ? (c.cents | euro) : 'Free' }}</p>
              </li>
            }
          </ul>
          <div class="card self-start p-6 text-lg sm:p-9">
            <h2 class="title">{{ o.status === 'sent' ? 'Have ready for the courier' : 'To pay the courier' }}</h2>
            <p class="num headline mt-3">{{ o.goodsCents + o.shippingCents | euro }}</p>
            <p class="num mt-2 text-mute">{{ o.shippingCents ? 'With ' + euro(o.shippingCents) + ' for delivery' : 'Delivery is free' }}</p>
            <p class="mt-6"><span class="font-bold">{{ o.name }}</span><br />{{ o.address }}<br />{{ o.phone }}</p>
            <p class="mt-6 text-mute">Ordered on {{ shortDay(o.createdAt) }}. News goes to {{ o.email }}.</p>
            @if (o.canCancel) { <button type="button" class="btn btn-line mt-7" (click)="asking.set(true)">Cancel this order</button> }
          </div>
        </div>
      </section>
      @if (asking()) {
        <app-modal heading="Cancel this order?" (closed)="asking.set(false)"><p class="text-lg">The cloth goes back on its roll and somebody else can have it. Nothing to pay.</p><p class="mt-7 flex flex-wrap gap-3"><button type="button" class="btn btn-primary" [disabled]="pending()" (click)="cancel(o)">Cancel the order</button><button type="button" class="btn btn-line" (click)="asking.set(false)">Keep it</button></p></app-modal>
      }
    } @else if (order.error()) {
      <section class="shell pt-16 sm:pt-24"><h1 class="display max-w-[11ch]">{{ missing() ? 'No such order' : 'The order did not load' }}</h1><p class="mt-6 max-w-md text-lg">{{ missing() ? 'Check the link in your email. Every sign in it counts.' : 'Check your connection.' }}</p>@if (missing()) { <a routerLink="/fabrics" class="btn btn-primary mt-8">See the fabrics</a> } @else { <button class="btn btn-primary mt-8" (click)="order.reload()">Try again</button> }</section>
    } @else { <div class="shell pt-16"><div class="h-96 animate-pulse bg-mist"></div></div> }
  `,
  styles: `
    .seam { position: relative; display: grid; grid-template-columns: repeat(4, 1fr); max-width: 46rem; font-weight: 600; }
    .seam::before, .seam::after { content: ''; position: absolute; top: 0.55rem; left: 0.6rem; height: 0; border-top: 4px dashed #c0caf5; width: 75%; }
    .seam::after { border-color: #1f3bff; width: calc(var(--done) * 25%); animation: sew 1.1s 0.2s cubic-bezier(0.16, 1, 0.3, 1) both; }
    @keyframes sew { from { width: 0; } }
    .seam li { position: relative; z-index: 1; color: #4a5480; }
    .seam i { display: block; width: 1.35rem; height: 1.35rem; margin-bottom: 0.7rem; border-radius: 50%; background: #fff; border: 4px solid #c0caf5; }
    .seam .done { color: #0b1440; }
    .seam .done i { border-color: #1f3bff; background: #1f3bff; }
  `,
})
export class OrderPage {
  private readonly shop = inject(Shop);
  private readonly toast = inject(Toast);
  readonly id = input.required<string>();
  protected readonly metres = metres;
  protected readonly swatch = swatch;
  protected readonly shortDay = shortDay;
  protected readonly euro = new EuroPipe().transform;
  protected readonly fresh = !!(history.state as { fresh?: boolean } | null)?.fresh;
  protected readonly stages = ['Ordered', 'On the table', 'Folded', 'Sent'];
  protected readonly asking = signal(false);
  protected readonly pending = signal(false);
  protected readonly order = resource({ params: () => this.id(), loader: ({ params }) => this.shop.find(params) });
  protected readonly missing = computed(() => toApiError(this.order.error()).code === 'NOT_FOUND');
  protected readonly stage = computed(() => {
    const o = this.order.value()!;
    return o.status === 'sent' ? 3 : o.status === 'cut' ? 2 : o.cuts.some((c) => c.cutAt) ? 1 : 0;
  });
  protected readonly heading = computed(() => {
    const { status } = this.order.value()!;
    return status === 'cancelled' ? 'Order cancelled' : status === 'sent' ? 'It is on its way' : this.fresh ? 'Thank you, we have it' : ['Waiting for the scissors', 'We are cutting', 'Folded and packed'][this.stage()];
  });
  protected readonly line = computed(() => {
    const o = this.order.value()!;
    if (o.status === 'cancelled') return 'The cloth is back on its roll. Nothing was charged.';
    if (o.status === 'sent') return `It left Copenhagen on ${shortDay(o.sentAt!)} and usually takes two to four days.`;
    return this.stage() ? 'The courier picks parcels up every afternoon.' : 'We cut in the order that orders come in, usually the next morning. Until then you can change your mind.';
  });
  protected async cancel(o: Order) {
    this.pending.set(true);
    try {
      this.order.set(await this.shop.cancel(o.publicId));
      this.shop.fabrics.reload();
    } catch (err) {
      this.toast.show(toApiError(err).message);
      this.order.reload();
    } finally {
      this.pending.set(false);
      this.asking.set(false);
    }
  }
}
