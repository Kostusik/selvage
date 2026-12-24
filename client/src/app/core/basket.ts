import { computed, effect, inject, Injectable, resource, signal } from '@angular/core';
import type { Basket } from './models';
import { MAX_SAMPLES, Shop } from './shop';

const KEY = 'selvage.basket';
const EMPTY: Basket = { lengths: [], remnants: [], samples: [] };
const whole = (n: unknown): n is number => Number.isInteger(n) && (n as number) > 0;

/** Storage can hold anything: an old version of this page, or a curious visitor. */
export function readBasket(text: string | null): Basket {
  try {
    const b = JSON.parse(text ?? '') as Partial<Basket> | null;
    return {
      lengths: (b?.lengths ?? []).filter((l) => whole(l?.colourId) && whole(l?.cm)).map(({ colourId, cm }) => ({ colourId, cm })),
      remnants: (b?.remnants ?? []).filter(whole),
      samples: (b?.samples ?? []).filter(whole).slice(0, MAX_SAMPLES),
    };
  } catch {
    return EMPTY;
  }
}

/** The basket lives in this browser until the order is placed. It holds no prices: those come from the server. */
@Injectable({ providedIn: 'root' })
export class BasketStore {
  private readonly shop = inject(Shop);
  readonly value = signal<Basket>(readBasket(localStorage.getItem(KEY)));
  readonly count = computed(() => this.value().lengths.length + this.value().remnants.length + this.value().samples.length);
  readonly quote = resource({ params: () => (this.count() ? this.value() : undefined), loader: ({ params }) => this.shop.quote(params) });

  constructor() {
    effect(() => localStorage.setItem(KEY, JSON.stringify(this.value())));
  }
  cmOf = (colourId: number) => this.value().lengths.find((l) => l.colourId === colourId)?.cm ?? 0;
  /** One colour is one piece, so choosing it again changes the length. */
  setLength(colourId: number, cm: number) {
    this.value.update((b) => ({ ...b, lengths: b.lengths.some((l) => l.colourId === colourId) ? b.lengths.map((l) => (l.colourId === colourId ? { colourId, cm } : l)) : [...b.lengths, { colourId, cm }] }));
  }
  removeLength(colourId: number) {
    this.value.update((b) => ({ ...b, lengths: b.lengths.filter((l) => l.colourId !== colourId) }));
  }
  toggleRemnant(rollId: number) {
    this.value.update((b) => ({ ...b, remnants: b.remnants.includes(rollId) ? b.remnants.filter((r) => r !== rollId) : [...b.remnants, rollId] }));
  }
  /** Returns false when the envelope is full. */
  toggleSample(colourId: number) {
    const { samples } = this.value();
    if (!samples.includes(colourId) && samples.length >= MAX_SAMPLES) return false;
    this.value.update((b) => ({ ...b, samples: samples.includes(colourId) ? samples.filter((s) => s !== colourId) : [...samples, colourId] }));
    return true;
  }
  clear() {
    this.value.set(EMPTY);
  }
}
