import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { layOut, PROJECTS } from '../../core/plan';
import { Shop } from '../../core/shop';
import { metres } from '../../core/text';
import { EuroPipe } from '../../ui/euro-pipe';

/** Choose what to sew, and see the parts laid out on the cloth. */
@Component({
  selector: 'app-cutting-plan',
  imports: [EuroPipe, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <div>
        <fieldset><legend class="font-bold">What do you want to sew?</legend><div class="mt-3 flex flex-wrap gap-2">
          @for (p of projects; track p.slug) { <label class="chip"><input type="radio" class="sr-only" [name]="id + 'project'" [checked]="p === project()" (change)="project.set(p)" />{{ p.name }}</label> }
        </div></fieldset>
        <div class="mt-8 grid gap-6">
          @for (f of project().fields; track project().slug + f.key) {
            <div><div class="flex items-baseline justify-between"><label [for]="id + f.key" class="font-bold">{{ f.label }}</label><output class="num text-xl font-bold">{{ values()[f.key] }} {{ f.unit }}</output></div>
            <input [id]="id + f.key" type="range" class="range" [min]="f.min" [max]="f.max" [step]="f.step" [value]="values()[f.key]" [style.--p]="((values()[f.key] - f.min) / (f.max - f.min)) * 100 + '%'" (input)="set(f.key, $event)" /></div>
          }
        </div>
        <fieldset class="mt-8"><legend class="font-bold">From which fabric?</legend><div class="mt-3 flex flex-wrap gap-2">
          @for (f of fitting(); track f.id) { <label class="chip"><input type="radio" class="sr-only" [name]="id + 'fabric'" [checked]="f.id === fabric().id" (change)="slug.set(f.slug)" />{{ f.name }}</label> }
        </div></fieldset>
      </div>
      <div class="flex min-w-0 flex-col">
        <svg [attr.viewBox]="'-3 -3 ' + (box().h + 6) + ' ' + (box().w + 6)" class="max-h-[26rem] w-full" role="img" [attr.aria-label]="plan() ? plan()!.parts.length + ' parts laid out on ' + metres(plan()!.cm) + ' of cloth' : 'The parts do not fit'">
          <defs><pattern [attr.id]="id + 'weave'" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 0h6v6H0z" fill="#1f3bff" /><path d="M0 0h3v3H0zM3 3h3v3H3z" fill="#2c47ff" /></pattern></defs>
          <rect [attr.width]="box().h" [attr.height]="box().w" [attr.fill]="'url(#' + id + 'weave)'" />
          <!-- The plan is turned on its side: the length of the cloth runs to the right. -->
          @for (p of plan()?.parts ?? []; track $index) {
            <g class="part" [style.transform]="'translate(' + p.y + 'px, ' + p.x + 'px)'">
              <rect x="1" y="1" [attr.width]="p.h - 2" [attr.height]="p.w - 2" fill="#fff" fill-opacity="0.93" /><rect x="3.4" y="3.4" [attr.width]="p.h - 6.8" [attr.height]="p.w - 6.8" fill="none" stroke="#1f3bff" stroke-width="0.9" stroke-dasharray="4 3" />
              @if (p.h > 24 && p.w > 11) { <text [attr.x]="p.h / 2" [attr.y]="p.w / 2" text-anchor="middle" dominant-baseline="central" [attr.font-size]="text(p.w, p.h)" font-weight="700" fill="#0b1440">{{ p.name }}</text> }
            </g>
          }
        </svg>
        @if (fabric(); as f) {
          @if (plan(); as p) {
            <div class="mt-6 flex flex-wrap items-end justify-between gap-5" aria-live="polite">
              <p><span class="num headline block">{{ metres(p.cm) }}</span><span class="num mt-2 block text-lg">of {{ f.name }}, {{ f.widthCm }} cm wide. {{ (f.metreCents * p.cm) / 100 | euro }}</span></p>
              <a class="btn btn-primary" [routerLink]="['/fabrics', f.slug]" [queryParams]="{ cm: p.cm }">Take {{ metres(p.cm) }}</a>
            </div>
          } @else { <p class="notice mt-6 text-lg" aria-live="polite">{{ f.name }} is {{ f.widthCm }} cm wide, and one part needs more. Choose a wider fabric or a smaller size.</p> }
        }
      </div>
    </div>
  `,
  styles: `
    .part { transition: transform 0.5s cubic-bezier(0.16, 1, 0.3, 1); }
    .range { appearance: none; width: 100%; height: 2.75rem; background: linear-gradient(90deg, #1f3bff var(--p), #c0caf5 0) center / 100% 4px no-repeat; cursor: grab; }
    .range::-webkit-slider-thumb { appearance: none; width: 1.6rem; height: 1.6rem; border-radius: 50%; background: #fff; border: 5px solid #1f3bff; }
    .range::-moz-range-thumb { width: 1rem; height: 1rem; border-radius: 50%; background: #fff; border: 5px solid #1f3bff; }
  `,
})
export class CuttingPlan {
  private static next = 0;
  protected readonly id = `plan-${CuttingPlan.next++}-`;
  private readonly shop = inject(Shop);
  /** Slug of the fabric to start with. */
  readonly start = input<string>();
  protected readonly projects = PROJECTS;
  protected readonly metres = metres;
  protected readonly project = signal(PROJECTS[0]);
  protected readonly values = linkedSignal<Record<string, number>>(() => Object.fromEntries(this.project().fields.map((f) => [f.key, f.start])));
  protected readonly fitting = computed(() => (this.shop.fabrics.hasValue() ? this.shop.fabrics.value().filter((f) => f.uses.includes(this.project().use)) : []));
  protected readonly slug = linkedSignal(() => this.start() ?? '');
  protected readonly fabric = computed(() => this.fitting().find((f) => f.slug === this.slug()) ?? this.fitting()[0]);
  protected readonly plan = computed(() => layOut(this.project().parts(this.values()), this.fabric()?.widthCm ?? 150));
  protected readonly box = computed(() => ({ w: this.fabric()?.widthCm ?? 150, h: this.plan()?.cm ?? 200 }));
  protected set(key: string, e: Event) {
    const value = (e.target as HTMLInputElement).valueAsNumber;
    this.values.update((v) => ({ ...v, [key]: value }));
  }
  protected text = (w: number, h: number) => Math.min(w * 0.42, h * 0.2, Math.max(9, this.box().h / 26));
}
