import { type AbstractControl, FormControl, type ValidatorFn, Validators } from '@angular/forms';

/** Builds a validator that shows `message` when the trimmed value does not match. Empty values are left to `required`. */
export const matches =
  (pattern: RegExp, message: string, clean: (v: string) => string = (v) => v.trim()): ValidatorFn =>
  (control: AbstractControl) =>
    !control.value || pattern.test(clean(control.value)) ? null : { message };

/** Stricter than Validators.email, which accepts an address without a domain ending. */
export const emailRule = matches(/^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/, 'Enter a valid email, like name@example.com.');

export const phoneRule = matches(/^\+?\d{10,15}$/, 'Enter a phone number with 10 to 15 digits.', (v) => v.replace(/[\s()-]/g, ''));

export const textControl = (value = '', ...rules: ValidatorFn[]) =>
  new FormControl(value, { nonNullable: true, validators: [Validators.required, ...rules] });
