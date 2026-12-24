import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Auth } from '../../core/auth';

@Component({
  selector: 'app-admin-layout',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="bg-ink text-white">
      <div class="shell flex min-h-16 flex-wrap items-stretch">
        <a routerLink="/" class="mr-3 flex sm:mr-6 items-center text-xl sm:text-2xl font-bold tracking-tight">Selvage</a>
        <nav class="flex font-semibold" aria-label="Workshop">
          @for (l of links; track l.path) { <a [routerLink]="l.path" routerLinkActive="bg-cobalt" [routerLinkActiveOptions]="{ exact: true }" ariaCurrentWhenActive="page" class="flex min-h-16 items-center px-3 sm:px-6">{{ l.name }}</a> }
        </nav>
        <button type="button" class="link ml-auto min-h-16 font-semibold" (click)="logout()">Log out</button>
      </div>
    </header>
    <main class="shell min-h-dvh overflow-x-clip pt-9 pb-24"><router-outlet /></main>
  `,
})
export class AdminLayout {
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  protected readonly links = [
    { path: '/admin', name: 'Cutting table' },
    { path: '/admin/rolls', name: 'Rolls' },
  ];
  protected async logout() {
    await this.auth.logout();
    await this.router.navigateByUrl('/');
  }
}
