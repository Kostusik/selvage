import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Auth, homeFor } from '../core/auth';
import { BasketStore } from '../core/basket';
import { Icon } from '../ui/icon';

@Component({
  selector: 'app-site-layout',
  imports: [Icon, RouterLink, RouterLinkActive, RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a href="#main" class="btn btn-primary sr-only fixed top-3 left-3 z-50 focus:not-sr-only" (click)="skip($event, main)">Skip to content</a>
    <header class="edge sticky top-0 z-40 bg-white">
      <div class="shell flex h-16 items-center gap-1 sm:gap-4">
        <a routerLink="/" class="mr-auto flex min-h-11 items-center gap-3 text-[1.7rem] font-bold tracking-[-0.05em]">Selvage<span class="flex gap-1 max-[25rem]:hidden" aria-hidden="true"><i class="dot bg-cobalt"></i><i class="dot bg-pink"></i><i class="dot bg-ink"></i></span></a>
        <nav class="flex items-center font-semibold" aria-label="Main">
          <a routerLink="/fabrics" routerLinkActive="on" class="tab">Fabrics</a>
          <a routerLink="/plan" routerLinkActive="on" class="tab max-sm:hidden!">How much?</a>
          <a [routerLink]="home()" routerLinkActive="on" class="tab"><app-icon name="user" class="sm:hidden" /><span class="max-sm:sr-only">{{ label() }}</span></a>
          <a routerLink="/basket" routerLinkActive="on" class="tab" [attr.aria-label]="'Basket, ' + basket.count() + (basket.count() === 1 ? ' piece' : ' pieces')"><app-icon name="basket" />@if (basket.count()) { <span class="num ml-1.5 grid h-6 min-w-6 place-items-center rounded-full bg-cobalt px-1.5 text-sm text-white">{{ basket.count() }}</span> }</a>
        </nav>
      </div>
    </header>
    <main #main id="main" tabindex="-1" class="min-h-[75dvh] overflow-x-clip outline-none"><router-outlet /></main>
    <footer class="mt-28 bg-cobalt text-white">
      <div class="shell grid gap-x-16 gap-y-10 py-14 md:grid-cols-[1.4fr_1fr_auto]">
        <div><p class="headline">Measure twice</p><p class="mt-5 max-w-md">Selvage is a portfolio project. The shop and its prices are invented, every cloth is woven by code, and nothing you order costs real money.</p></div>
        <p class="leading-relaxed"><span class="font-bold">Vævergade 7, Copenhagen</span><br />Come and touch everything<br />Tuesday to Saturday, 10 to 18</p>
        <nav class="grid content-start font-semibold" aria-label="Footer"><a routerLink="/fabrics" class="min-h-11 content-center underline-offset-4 hover:underline">All fabrics</a><a routerLink="/plan" class="min-h-11 content-center underline-offset-4 hover:underline">How much do I need?</a><a routerLink="/account" class="min-h-11 content-center underline-offset-4 hover:underline">Your orders</a><a routerLink="/login" class="min-h-11 content-center underline-offset-4 hover:underline">Demo accounts</a></nav>
      </div>
    </footer>
  `,
  styles: `
    .tab { display: flex; align-items: center; min-height: 2.75rem; min-width: 2.75rem; justify-content: center; padding-inline: clamp(0.55rem, 1.2vw, 1.1rem); border-radius: 0.35rem; }
    .tab:hover { background: #e9edff; }
    .tab.on { text-decoration: underline 2px dashed #1f3bff; text-underline-offset: 0.45em; }
    .dot { width: 0.6rem; height: 0.6rem; border-radius: 50%; }
    /* The loose threads along the edge of a cloth. */
    .edge::after { content: ''; position: absolute; inset: 100% 0 auto; height: 6px; background: repeating-linear-gradient(90deg, #fff 0 2px, transparent 2px 5px); pointer-events: none; }
  `,
})
export class SiteLayout {
  private readonly auth = inject(Auth);
  protected readonly basket = inject(BasketStore);
  protected readonly home = computed(() => (this.auth.user() ? homeFor(this.auth.user()!) : '/login'));
  protected readonly label = computed(() => (!this.auth.user() ? 'Log in' : this.auth.user()!.role === 'admin' ? 'Workshop' : 'Your orders'));
  protected skip(event: Event, main: HTMLElement) {
    event.preventDefault();
    main.focus();
  }
}
