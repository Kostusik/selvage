import { Pipe, type PipeTransform } from '@angular/core';

const whole = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const exact = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' });

export const euro = (cents: number) => (cents % 100 ? exact : whole).format(cents / 100);

@Pipe({ name: 'euro' })
export class EuroPipe implements PipeTransform {
  transform = euro;
}
