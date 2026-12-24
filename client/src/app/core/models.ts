import type { Look, Weave } from '../cloth/look';

export type Role = 'client' | 'admin';
export interface User {
  id: number;
  name: string;
  email: string;
  phone: string;
  role: Role;
}
export type Fibre = 'linen' | 'cotton' | 'wool' | 'silk';
export interface Remnant {
  rollId: number;
  cm: number;
  cents: number;
}
export interface Colour {
  id: number;
  slug: string;
  name: string;
  family: string;
  warp: string;
  weft: string;
  /** The longest piece that can be cut in one go. */
  longestCm: number;
  remnants: Remnant[];
}
export interface Fabric {
  id: number;
  slug: string;
  name: string;
  weave: Weave;
  fibre: Fibre;
  content: string;
  gsm: number;
  widthCm: number;
  about: string;
  care: string;
  uses: string[];
  metreCents: number;
  colours: Colour[];
}
export const lookOf = (f: Fabric, c: Colour): Look => ({ weave: f.weave, gsm: f.gsm, warp: c.warp, weft: c.weft });

export interface Basket {
  lengths: { colourId: number; cm: number }[];
  remnants: number[];
  samples: number[];
}
export type CutKind = 'length' | 'remnant' | 'sample';
export interface Quote {
  lines: { colourId: number; rollId: number | null; cm: number; kind: CutKind; cents: number }[];
  problems: { colourId?: number; rollId?: number; message: string }[];
  goodsCents: number;
  shippingCents: number;
}
export interface Customer {
  name: string;
  email: string;
  phone: string;
  address: string;
}
export interface Cut {
  id: number;
  orderId: number;
  colourId: number;
  cm: number;
  kind: CutKind;
  cents: number;
  cutAt: string | null;
  rollLabel: string | null;
  colour: string;
  colourSlug: string;
  fabric: string;
  fabricSlug: string;
}
export type OrderStatus = 'new' | 'cut' | 'sent' | 'cancelled';
export interface Order extends Customer {
  id: number;
  publicId: string;
  status: OrderStatus;
  goodsCents: number;
  shippingCents: number;
  createdAt: string;
  sentAt: string | null;
  cuts: Cut[];
  canCancel: boolean;
}
export interface Roll {
  id: number;
  colourId: number;
  label: string;
  fullCm: number;
  leftCm: number;
}
