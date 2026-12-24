import { ChangeDetectionStrategy, Component, ElementRef, inject, input, signal } from '@angular/core';
import { FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { toApiError } from '../../core/api-error';
import { Auth } from '../../core/auth';
import { applyServerErrors, readyToSubmit } from '../../ui/form-errors';
import { TextField } from '../../ui/text-field';
import { emailRule, matches, phoneRule, textControl } from '../../ui/validators';
import { safeReturnUrl } from './login';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink, TextField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="shell grid items-center gap-x-16 pt-10  sm:pt-16 lg:grid-cols-2">
      <div class="max-w-lg">
        <h1 class="headline">Create an account</h1>
        <p class="mt-5 text-lg text-mute">Keep every order in one place, and send the next one without typing your address again.</p>
        <form class="mt-9 grid gap-5" [formGroup]="form" (ngSubmit)="submit()" novalidate>
          @if (error()) { <p role="alert" class="notice">{{ error() }}</p> }
          <app-text-field label="Name" autocomplete="name" [control]="form.controls.name" />
          <app-text-field label="Email" type="email" autocomplete="email" [control]="form.controls.email" />
          <app-text-field label="Phone" type="tel" autocomplete="tel" [control]="form.controls.phone" />
          <app-text-field label="Password" type="password" autocomplete="new-password" hint="At least 8 characters with a letter and a number." [control]="form.controls.password" />
          <button class="btn btn-primary" [disabled]="pending()">{{ pending() ? 'Creating…' : 'Create account' }}</button>
        </form>
        <p class="mt-6">Already have one? <a routerLink="/login" [queryParams]="{ returnUrl: returnUrl() }" class="link">Log in</a></p>
      </div>
      <div class="relative mx-auto hidden w-full max-w-md lg:block" aria-hidden="true">
        <img src="/cloth/harbour-linen-cobalt.webp" alt="" width="640" height="800" class="w-full" />
        <p class="label absolute top-[46%] left-1/2 w-72 -translate-x-1/2 -rotate-2 px-8 py-9 text-center"><span class="block text-mute">Made with cloth from Selvage by</span><span class="title mt-1 block break-words">{{ form.controls.name.value || 'Your name' }}</span></p>
      </div>
    </section>
  `,
})
export class Register {
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly returnUrl = input<string>();
  protected readonly pending = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly form = new FormGroup({
    name: textControl('', Validators.minLength(2), Validators.maxLength(80)),
    email: textControl('', emailRule),
    phone: textControl('', phoneRule),
    password: textControl('', Validators.minLength(8), matches(/^(?=.*\p{L})(?=.*\d)/u, 'Include at least one letter and one number.')),
  });

  protected async submit() {
    this.error.set(null);
    if (!readyToSubmit(this.form, this.host.nativeElement)) return;
    this.pending.set(true);
    try {
      await this.auth.register(this.form.getRawValue());
      await this.router.navigateByUrl(safeReturnUrl(this.returnUrl()) ?? '/account');
    } catch (err) {
      const error = toApiError(err);
      if (!applyServerErrors(this.form, error)) this.error.set(error.message);
    } finally {
      this.pending.set(false);
    }
  }
}
