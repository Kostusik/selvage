import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
import { Icon } from './icon';

/** Native <dialog>: focus trap, Escape and inert background come from the browser. Render it with @if. */
@Component({
  selector: 'app-modal',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #dialog
      aria-labelledby="modal-title"
      class="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg animate-rise overflow-y-auto rounded-md bg-white p-6 text-ink sm:p-8"
      (close)="closed.emit()"
      (click)="closeOnBackdrop($event)"
    >
      <div class="mb-4 flex items-start justify-between gap-4">
        <h2 id="modal-title" class="title pt-1">{{ heading() }}</h2>
        <button type="button" class="-mr-2 grid size-11 shrink-0 place-items-center" aria-label="Close" (click)="dialog.close()">
          <app-icon name="x" />
        </button>
      </div>
      <ng-content />
    </dialog>
  `,
})
export class Modal {
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  readonly heading = input.required<string>();
  readonly closed = output();

  constructor() {
    afterNextRender(() => this.dialog().nativeElement.showModal());
  }

  // A block body on purpose: a template expression that evaluates to false makes Angular call
  // preventDefault(), which would stop every form inside the dialog from submitting.
  protected closeOnBackdrop(event: MouseEvent) {
    if (event.target === this.dialog().nativeElement) this.dialog().nativeElement.close();
  }
}
