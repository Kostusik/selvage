import { ChangeDetectionStrategy, Component, ElementRef, inject, input, signal } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { toApiError } from '../../core/api-error';
import { Auth, homeFor } from '../../core/auth';
import { DEMO_ACCOUNTS } from '../../core/shop';
import { applyServerErrors, readyToSubmit } from '../../ui/form-errors';
import { TextField } from '../../ui/text-field';
import { emailRule, textControl } from '../../ui/validators';

/** Only in-app paths are followed, so a crafted link cannot send people elsewhere after login. */
export const safeReturnUrl = (url: string | undefined) => (url && /^\/(?![/\\])/.test(url) ? url : null);

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, TextField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="shell grid gap-14 pt-10 sm:pt-16 lg:grid-cols-2 lg:gap-24">
      <div class="max-w-lg">
        <h1 class="headline">Log in</h1>
        <form class="mt-9 grid gap-5" [formGroup]="form" (ngSubmit)="submit()" novalidate>
          @if (error()) { <p role="alert" class="notice">{{ error() }}</p> }
          <app-text-field label="Email" type="email" autocomplete="email" [control]="form.controls.email" />
          <app-text-field label="Password" type="password" autocomplete="current-password" [control]="form.controls.password" />
          <button class="btn btn-primary" [disabled]="pending()">{{ pending() ? 'Logging in…' : 'Log in' }}</button>
        </form>
        <p class="mt-6">New here? <a routerLink="/register" [queryParams]="{ returnUrl: returnUrl() }" class="link">Create an account</a></p>
      </div>
      <aside class="card self-start p-6 sm:p-10" aria-labelledby="demo-title">
        <h2 id="demo-title" class="title">Just looking around?</h2>
        <p class="mt-3 max-w-md text-mute">This is a portfolio demo. Enter with either account, no sign-up needed.</p>
        <ul class="mt-7 grid gap-4">
          @for (a of demo; track a.email) {
            <li class="flex flex-wrap items-center justify-between gap-4 border-t border-rule pt-5">
              <p class="leading-snug"><span class="font-semibold">{{ a.role }}</span><br /><span class="text-mute">{{ a.email }}<br />{{ a.password }}</span></p>
              <button type="button" class="btn btn-sm btn-line" [disabled]="pending()" (click)="useDemo(a)">Log in as {{ a.role.toLowerCase() }}</button>
            </li>
          }
        </ul>
      </aside>
    </section>
  `,
})
export class Login {
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly returnUrl = input<string>();
  protected readonly demo = DEMO_ACCOUNTS;
  protected readonly pending = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly form = new FormGroup({ email: textControl('', emailRule), password: textControl() });

  protected useDemo({ email, password }: { email: string; password: string }) {
    this.form.setValue({ email, password });
    return this.submit();
  }

  protected async submit() {
    this.error.set(null);
    if (!readyToSubmit(this.form, this.host.nativeElement)) return;
    this.pending.set(true);
    try {
      const { email, password } = this.form.getRawValue();
      const user = await this.auth.login(email, password);
      await this.router.navigateByUrl(safeReturnUrl(this.returnUrl()) ?? homeFor(user));
    } catch (err) {
      const error = toApiError(err);
      if (!applyServerErrors(this.form, error)) this.error.set(error.message);
    } finally {
      this.pending.set(false);
    }
  }
}
