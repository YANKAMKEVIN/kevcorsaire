/** Marchandises transportées par les marchands et revendues au port. */

export type GoodId = 'sel' | 'rhum' | 'epices' | 'soie';

export interface Good {
  id: GoodId;
  name: string;
  /** Prix de base à l'unité, en couronnes. */
  base: number;
}

export const GOODS: Record<GoodId, Good> = {
  sel: { id: 'sel', name: 'Sel', base: 18 },
  rhum: { id: 'rhum', name: 'Rhum', base: 30 },
  epices: { id: 'epices', name: 'Épices', base: 46 },
  soie: { id: 'soie', name: 'Soie', base: 72 },
};

export const GOOD_ORDER: readonly GoodId[] = ['sel', 'rhum', 'epices', 'soie'];

export type Cargo = Record<GoodId, number>;

export const emptyCargo = (): Cargo => ({ sel: 0, rhum: 0, epices: 0, soie: 0 });

export const cargoCount = (c: Cargo): number => GOOD_ORDER.reduce((s, g) => s + c[g], 0);
