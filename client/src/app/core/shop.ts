import { HttpClient } from '@angular/common/http';
import { inject, Injectable, resource } from '@angular/core';
import { firstValueFrom, type Observable } from 'rxjs';
import type { Basket, Customer, Fabric, Order, Quote, Roll } from './models';

export const DEMO_ACCOUNTS = [
  { role: 'Client', email: 'client@selvage.example', password: 'Seven-pins-ready-7' },
  { role: 'Admin', email: 'admin@selvage.example', password: 'Tape-measure-150' },
];
export const MIN_CM = 50;
export const STEP_CM = 10;
export const MAX_SAMPLES = 5;
export const LONG_CM = 1000;
export const LONG_OFF = 10;
export const FREE_SHIPPING_CENTS = 80_00;

const send = <T>(request: Observable<T>) => firstValueFrom(request);

@Injectable({ providedIn: 'root' })
export class Shop {
  private readonly http = inject(HttpClient);
  private get = <T>(url: string) => send(this.http.get<T>(`/api${url}`));
  private post = <T>(url: string, body: object = {}) => send(this.http.post<T>(`/api${url}`, body));

  /** The whole shelf is small, so every page shares one copy. Orders change it, so they reload it. */
  readonly fabrics = resource({ loader: () => this.get<Fabric[]>('/fabrics') });

  quote = (basket: Basket) => this.post<Quote>('/orders/quote', basket);
  order = (basket: Basket & Customer) => this.post<Order>('/orders', basket);
  find = (id: string) => this.get<Order>(`/orders/${encodeURIComponent(id)}`);
  mine = () => this.get<Order[]>('/orders/mine');
  cancel = (id: string) => this.post<Order>(`/orders/${id}/cancel`);

  table = () => this.get<{ open: Order[]; sent: Order[] }>('/admin/table');
  cut = (id: number) => this.post<{ orderReady: boolean }>(`/admin/cuts/${id}/done`);
  sendParcel = (id: number) => this.post<Order>(`/admin/orders/${id}/send`);
  rolls = () => this.get<Roll[]>('/admin/rolls');
  addRoll = (roll: { colourId: number; label: string; cm: number }) => this.post<Roll>('/admin/rolls', roll);
  trim = (id: number, cm: number) => this.post<void>(`/admin/rolls/${id}/trim`, { cm });
  setPrice = (id: number, metreCents: number) => send(this.http.patch<void>(`/api/admin/fabrics/${id}`, { metreCents }));
}
