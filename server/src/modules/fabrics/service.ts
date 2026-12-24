import { type Db, pool, rows } from '../../db/pool.js';
import { notFound } from '../../lib/errors.js';
import { isRemnant, longestCut, remnantCents } from '../../lib/shop.js';

export interface FabricRow {
  id: number;
  slug: string;
  name: string;
  weave: string;
  fibre: string;
  content: string;
  gsm: number;
  widthCm: number;
  about: string;
  care: string;
  uses: string;
  metreCents: number;
}
interface ColourRow {
  id: number;
  fabricId: number;
  slug: string;
  name: string;
  family: string;
  warp: string;
  weft: string;
}
export interface RollRow {
  id: number;
  colourId: number;
  label: string;
  fullCm: number;
  leftCm: number;
}
const FABRIC = 'SELECT id, slug, name, weave, fibre, content, gsm, width_cm AS widthCm, about, care, uses, metre_cents AS metreCents FROM fabrics';
export const ROLL = 'SELECT id, colour_id AS colourId, label, full_cm AS fullCm, left_cm AS leftCm FROM rolls';

export async function listFabrics(db: Db = pool, slug?: string) {
  const [fabrics, colours, rolls] = await Promise.all([
    rows<FabricRow>(db, `${FABRIC} ${slug === undefined ? '' : 'WHERE slug = ?'} ORDER BY id`, slug === undefined ? [] : [slug]),
    rows<ColourRow>(db, 'SELECT id, fabric_id AS fabricId, slug, name, family, warp, weft FROM colours ORDER BY id'),
    rows<RollRow>(db, `${ROLL} WHERE left_cm > 0 ORDER BY left_cm`),
  ]);
  return fabrics.map((f) => ({
    ...f,
    uses: f.uses.split(','),
    colours: colours
      .filter((c) => c.fabricId === f.id)
      .map(({ fabricId: _, ...c }) => {
        const own = rolls.filter((r) => r.colourId === c.id);
        return { ...c, longestCm: longestCut(own), remnants: own.filter(isRemnant).map((r) => ({ rollId: r.id, cm: r.leftCm, cents: remnantCents(f.metreCents, r.leftCm) })) };
      }),
  }));
}
export async function getFabric(slug: string) {
  const [fabric] = await listFabrics(pool, slug);
  if (!fabric) throw notFound('This fabric');
  return fabric;
}
