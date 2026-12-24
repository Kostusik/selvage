import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { swatch } from '../../core/text';

/** A piece of cloth, folded. The more metres, the thicker the pile. */
@Component({
  selector: 'app-piece',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="pile" [style.height.px]="layers().length * 7 + 62"><img [src]="src()" alt="" width="240" height="240" loading="lazy" />@for (l of layers(); track l) { <i [style.top.px]="62 + l * 7" [style.background-image]="'url(' + src() + ')'"></i> }</div>`,
  styles: `
    .pile { position: relative; width: 7rem; }
    img { position: absolute; top: 0; left: 4%; width: 92%; height: 66px; object-fit: cover; object-position: 50% 62%; clip-path: polygon(9% 0, 91% 0, 100% 100%, 0 100%); }
    i { position: absolute; left: 4%; width: 92%; height: 7.5px; background-size: 100% auto; background-position: 50% 74%; border-radius: 0 0 5px 5px; box-shadow: inset 0 -3px 3px rgb(11 20 64 / 0.38), inset 0 1px 1px rgb(255 255 255 / 0.35); }
  `,
  host: { class: 'block shrink-0', 'aria-hidden': 'true' },
})
export class Piece {
  readonly fabric = input.required<string>();
  readonly colour = input.required<string>();
  readonly cm = input.required<number>();
  protected readonly src = computed(() => swatch(this.fabric(), this.colour()));
  protected readonly layers = computed(() => Array.from({ length: Math.min(8, Math.ceil(this.cm() / 80)) }, (_, i) => i));
}
