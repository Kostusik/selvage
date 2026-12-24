import { ChangeDetectionStrategy, Component, ElementRef, inject, resource, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { toApiError } from '../../core/api-error';
import type { Colour, Fabric, Roll } from '../../core/models';
import { Shop } from '../../core/shop';
import { metres } from '../../core/text';
import { Toast } from '../../core/toast';
import { EuroPipe } from '../../ui/euro-pipe';
import { applyServerErrors, readyToSubmit } from '../../ui/form-errors';
import { Icon } from '../../ui/icon';
import { Modal } from '../../ui/modal';
import { TextField } from '../../ui/text-field';
import { matches, textControl } from '../../ui/validators';

type Task = { kind: 'add'; fabric: Fabric; colour: Colour } | { kind: 'trim'; fabric: Fabric; colour: Colour; roll: Roll } | { kind: 'price'; fabric: Fabric };

@Component({
  selector: 'app-rolls',
  imports: [EuroPipe, Icon, Modal, ReactiveFormsModule, TextField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="headline">Rolls</h1>
    <p class="mt-4 max-w-2xl text-lg">What is still free on every roll. A roll under one metre is sold as a remnant for 30% less.</p>
    @if (rolls.error() || shop.fabrics.error()) { <p class="notice mt-8">The rolls did not load. <button class="link font-bold" (click)="reload()">Try again</button></p> }
    @if (rolls.hasValue() && shop.fabrics.hasValue()) {
      <div class="mt-10 grid gap-12">
        @for (f of shop.fabrics.value(); track f.id) {
          <section class="grid gap-x-12 gap-y-4 lg:grid-cols-[17rem_minmax(0,1fr)]">
            <div><h2 class="title">{{ f.name }}</h2><p class="num text-mute">{{ f.content }}</p><button type="button" class="link num min-h-11 font-bold" [attr.aria-label]="(f.metreCents | euro) + ' a metre, change the price of ' + f.name" (click)="start({ kind: 'price', fabric: f })">{{ f.metreCents | euro }} a metre</button></div>
            <ul>
              @for (c of f.colours; track c.id) {
                <li class="stitch grid items-center gap-x-6 gap-y-2 py-3 sm:grid-cols-[8.5rem_minmax(0,1fr)_auto]">
                  <p class="flex items-center gap-3 font-semibold"><span class="swatch size-7 shrink-0" [style.--a]="c.warp" [style.--b]="c.weft"></span>{{ c.name }}</p>
                  <div class="flex flex-wrap gap-2">
                    @for (r of of(c); track r.id) { <button type="button" class="roll num" [class.short]="r.leftCm < 100" [style.--full]="r.leftCm / 5500" [style.--c]="c.warp" [disabled]="!r.leftCm" [attr.aria-label]="r.label + ' ' + (r.leftCm ? metres(r.leftCm) : 'empty') + ', cut a flaw out of this roll'" (click)="start({ kind: 'trim', fabric: f, colour: c, roll: r })"><span>{{ r.label }}</span><b>{{ r.leftCm ? metres(r.leftCm) : 'empty' }}</b></button> } @empty { <span class="text-hot">No roll on the shelf</span> }
                  </div>
                  <button type="button" class="btn btn-sm btn-line justify-self-start" [attr.aria-label]="'Add a roll of ' + f.name + ', ' + c.name" (click)="start({ kind: 'add', fabric: f, colour: c })"><app-icon name="plus" />Roll</button>
                </li>
              }
            </ul>
          </section>
        }
      </div>
    } @else if (!rolls.error()) { <div class="mt-10 h-96 animate-pulse bg-mist"></div> }
    @if (task(); as t) {
      <app-modal [heading]="t.kind === 'add' ? 'New roll of ' + t.fabric.name + ', ' + t.colour.name.toLowerCase() : t.kind === 'trim' ? 'Cut a flaw out of ' + t.roll.label : 'Price of ' + t.fabric.name" (closed)="task.set(null)">
        <form class="grid gap-5" [formGroup]="form" (ngSubmit)="submit(t)" novalidate>
          @if (error()) { <p role="alert" class="notice">{{ error() }}</p> }
          @if (t.kind === 'add') { <app-text-field label="Label" hint="3 to 12 letters, digits or dashes." [control]="form.controls.label" /> }
          <app-text-field type="number" inputmode="numeric" [label]="t.kind === 'price' ? 'Euros a metre' : 'Centimetres'" [hint]="t.kind === 'trim' ? metres(t.roll.leftCm) + ' are free. We take the strip off the free end.' : t.kind === 'add' ? 'Between 100 and 10,000, in steps of 10.' : 'Orders that exist keep their price.'" [control]="form.controls.amount" />
          <button class="btn btn-primary" [disabled]="pending()">{{ t.kind === 'add' ? 'Put it on the shelf' : t.kind === 'trim' ? 'Cut it off' : 'Save the price' }}</button>
        </form>
      </app-modal>
    }
  `,
  styles: `
    /* The coloured line is as long as what is left on the roll. */
    .roll { position: relative; display: flex; gap: 0.9rem; align-items: center; min-height: 2.75rem; padding: 0.2rem 0.9rem 0.4rem; background: #f5f7ff; border-radius: 0.35rem; overflow: hidden; }
    .roll::after { content: ''; position: absolute; left: 0; bottom: 0; height: 5px; width: calc(var(--full) * 100%); min-width: 4px; background: var(--c); }
    .roll span { color: #4a5480; }
    .roll:hover:not(:disabled) { background: #c0caf5; }
    .roll.short { background: #ff9db4; } .roll.short span { color: #0b1440; }
    .roll:disabled { opacity: 0.45; background: #f5f7ff; }
  `,
})
export class RollsPage {
  protected readonly shop = inject(Shop);
  private readonly toast = inject(Toast);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly metres = metres;
  protected readonly rolls = resource({ loader: () => this.shop.rolls() });
  protected of = (c: Colour) => (this.rolls.hasValue() ? this.rolls.value().filter((r) => r.colourId === c.id) : []);
  protected readonly task = signal<Task | null>(null);
  protected readonly pending = signal(false);
  protected readonly error = signal<string | null>(null);
  protected form = this.fresh(null);

  private fresh(t: Task | null) {
    const label = textControl('', matches(/^[A-Za-z0-9-]{3,12}$/, 'Use 3 to 12 letters, digits or dashes.'));
    if (t?.kind !== 'add') label.disable();
    const [min, max] = t?.kind === 'price' ? [1, 500] : t?.kind === 'add' ? [100, 10_000] : [10, 10_000];
    const tens = matches(/0$/, 'We cut in steps of 10 cm.', String);
    return new FormGroup({ label, amount: new FormControl<number | null>(t?.kind === 'price' ? t.fabric.metreCents / 100 : null, [Validators.required, Validators.min(min), Validators.max(max), ...(t?.kind === 'price' ? [] : [tens])]) });
  }
  protected start(t: Task) {
    this.form = this.fresh(t);
    this.error.set(null);
    this.task.set(t);
  }
  protected reload() {
    this.rolls.reload();
    this.shop.fabrics.reload();
  }
  protected async submit(t: Task) {
    this.error.set(null);
    if (!readyToSubmit(this.form, this.host.nativeElement)) return;
    this.pending.set(true);
    const amount = this.form.controls.amount.value!;
    try {
      if (t.kind === 'add') {
        const roll = await this.shop.addRoll({ colourId: t.colour.id, label: this.form.controls.label.value, cm: amount });
        this.toast.show(`Roll ${roll.label} is on the shelf`);
      } else if (t.kind === 'trim') {
        await this.shop.trim(t.roll.id, amount);
        this.toast.show(`${metres(amount)} cut off ${t.roll.label}`);
      } else {
        await this.shop.setPrice(t.fabric.id, Math.round(amount * 100));
        this.toast.show(`${t.fabric.name} now costs ${new EuroPipe().transform(Math.round(amount * 100))} a metre`);
      }
      this.reload();
      this.task.set(null);
    } catch (err) {
      const error = toApiError(err);
      const fields = Object.fromEntries(Object.entries(error.fields).map(([k, v]) => [k === 'label' ? k : 'amount', v]));
      if (!applyServerErrors(this.form, { ...error, fields })) this.error.set(error.message);
    } finally {
      this.pending.set(false);
    }
  }
}
