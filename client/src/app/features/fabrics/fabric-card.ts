import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Fabric } from '../../core/models';
import { picture } from '../../core/text';
import { EuroPipe } from '../../ui/euro-pipe';

/** A swatch on its hooks. The dots change its colour. */
@Component({
  selector: 'app-fabric-card',
  imports: [EuroPipe, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="group relative">
      <div class="aspect-[4/4.9] overflow-hidden"><img class="hung w-full" [src]="picture(fabric().slug, colour().slug)" [alt]="fabric().name + ' in ' + colour().name.toLowerCase()" width="640" height="800" [attr.loading]="eager() ? null : 'lazy'" /></div>
      <div class="mt-4 flex items-start justify-between gap-3">
        <h3 class="title"><a [routerLink]="['/fabrics', fabric().slug]" [queryParams]="{ colour: colour().slug }" class="underline-offset-4 decoration-2 decoration-cobalt group-hover:underline after:absolute after:inset-0">{{ fabric().name }}</a></h3>
        <p class="num title">{{ fabric().metreCents | euro }}</p>
      </div>
      <p class="text-mute">{{ fabric().content }}</p>
      <div class="relative z-10 mt-1 -ml-2 flex" role="group" [attr.aria-label]="'Colours of ' + fabric().name">
        @for (c of fabric().colours; track c.id) { <button type="button" class="grid size-11 place-items-center" [attr.aria-label]="c.name" [attr.aria-pressed]="c.id === colour().id" (click)="colour.set(c)"><span class="swatch size-7 outline-offset-3 outline-cobalt" [class.outline-2]="c.id === colour().id" [style.--a]="c.warp" [style.--b]="c.weft"></span></button> }
      </div>
    </article>
  `,
  host: { class: 'block' },
})
export class FabricCard {
  readonly fabric = input.required<Fabric>();
  /** Colour family that is chosen in the filter. */
  readonly family = input('');
  readonly eager = input(false);
  protected readonly picture = picture;
  private readonly first = computed(() => this.fabric().colours.find((c) => c.family === this.family()) ?? this.fabric().colours[0]);
  protected readonly colour = linkedSignal(() => this.first());
}
