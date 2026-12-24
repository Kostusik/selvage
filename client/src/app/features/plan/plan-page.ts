import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CuttingPlan } from './cutting-plan';

@Component({
  selector: 'app-plan-page',
  imports: [CuttingPlan],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="shell pt-12 sm:pt-16">
      <h1 class="display max-w-[11ch]">How much do I need?</h1>
      <p class="mt-6 max-w-xl text-lg">Set your sizes and we lay the parts on the cloth. Seams, hems and 3% to spare are included.</p>
      <app-cutting-plan class="mt-12 block" [start]="fabric()" />
    </section>
  `,
})
export class PlanPage {
  readonly fabric = input<string>();
}
