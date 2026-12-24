import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Toast } from './core/toast';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <router-outlet />
    <div role="status" class="pointer-events-none fixed inset-x-0 bottom-8 z-50 flex justify-center px-4">
      @if (toast.message(); as message) {
        <p class="animate-rise rounded-md bg-ink px-6 py-3 font-semibold text-white">{{ message }}</p>
      }
    </div>
  `,
})
export class App {
  protected readonly toast = inject(Toast);
}
