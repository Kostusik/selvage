import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { Icon } from './icon';

@Component({
  selector: 'app-stepper',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="inline-flex items-center rounded-md bg-mist" role="group" [attr.aria-label]="label()">
      <button type="button" class="step" [disabled]="value() <= min()" [attr.aria-label]="'One less: ' + label()" (click)="value.set(value() - step())"><app-icon name="minus" /></button>
      <output class="num min-w-10 px-1 text-center text-lg font-bold" aria-live="polite">{{ text() || value() }}</output>
      <button type="button" class="step" [disabled]="value() >= max()" [attr.aria-label]="'One more: ' + label()" (click)="value.set(value() + step())"><app-icon name="plus" /></button>
    </div>
  `,
  styles: `.step { display: grid; place-items: center; width: 2.75rem; height: 2.75rem; } .step { border-radius: 0.35rem; } .step:hover:not(:disabled) { background: #c0caf5; } .step:disabled { opacity: 0.3; }`,
})
export class Stepper {
  readonly label = input.required<string>();
  readonly min = input(0);
  readonly max = input(8);
  readonly step = input(1);
  /** Shown instead of the bare number. */
  readonly text = input('');
  readonly value = model.required<number>();
}
