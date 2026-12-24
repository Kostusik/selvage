/** Kept apart from the 3D code, so that pages without cloth do not load it. */
export type Weave = 'plain' | 'twill' | 'chambray' | 'herringbone' | 'gingham' | 'stripe' | 'cord' | 'tartan' | 'dots' | 'velvet' | 'satin' | 'waffle';
export interface Look {
  weave: Weave;
  warp: string;
  weft: string;
  gsm: number;
}
