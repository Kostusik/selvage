import { ChangeDetectionStrategy, Component, inject, resource } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Auth } from '../../core/auth';
import type { Order } from '../../core/models';
import { Shop } from '../../core/shop';
import { metres, swatch, shortDay } from '../../core/text';
import { EuroPipe } from '../../ui/euro-pipe';
import { Piece } from '../order/piece';

@Component({
  selector: 'app-account',
  imports: [EuroPipe, Piece, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="shell pt-12 sm:pt-16">
      <div class="flex flex-wrap items-end justify-between gap-5"><h1 class="display">Your orders</h1><button type="button" class="btn btn-line" (click)="logout()">Log out</button></div>
      @if (orders.error()) { <p class="notice mt-10">Your orders did not load. <button class="link font-bold" (click)="orders.reload()">Try again</button></p> }
      <ul class="mt-10">
        @for (o of orders.hasValue() ? orders.value() : []; track o.id) {
          <li class="stitch"><a [routerLink]="['/order', o.publicId]" class="group grid items-center gap-x-10 gap-y-5 py-8 md:grid-cols-[minmax(0,1fr)_auto_7rem]">
            <span class="flex flex-wrap items-end gap-3">@for (c of o.cuts; track c.id) { @if (c.kind === 'sample') { <img [src]="swatch(c.fabricSlug, c.colourSlug)" alt="" width="240" height="240" class="pinked size-14" /> } @else { <app-piece [fabric]="c.fabricSlug" [colour]="c.colourSlug" [cm]="c.cm" /> } }</span>
            <span class="block md:w-80"><span class="title block decoration-cobalt decoration-2 underline-offset-4 group-hover:underline">{{ state(o) }}</span><span class="mt-1 block text-mute">{{ list(o) }}</span></span>
            <span class="num title md:text-right">{{ o.goodsCents + o.shippingCents | euro }}</span>
          </a></li>
        } @empty { @if (orders.hasValue()) { <li class="card p-7 sm:p-14"><h2 class="headline">Nothing ordered yet</h2><p class="mt-4 max-w-md text-lg">Order while you are logged in, and it will be here.</p><a routerLink="/fabrics" class="btn btn-primary mt-8">See the fabrics</a></li> } @else if (!orders.error()) { <li class="h-80 animate-pulse bg-mist"></li> } }
      </ul>
    </section>
  `,
})
export class AccountPage {
  private readonly shop = inject(Shop);
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  protected readonly swatch = swatch;
  protected readonly orders = resource({ loader: () => this.shop.mine() });
  protected state = (o: Order) => (o.status === 'cancelled' ? 'Cancelled' : o.status === 'sent' ? `Sent on ${shortDay(o.sentAt!)}` : o.status === 'cut' ? 'Folded, waits for the courier' : `Ordered on ${shortDay(o.createdAt)}`);
  protected list = (o: Order) => o.cuts.map((c) => `${c.kind === 'sample' ? 'a sample' : metres(c.cm)} of ${c.fabric}`).join(', ');
  protected async logout() {
    await this.auth.logout();
    await this.router.navigateByUrl('/');
  }
}
