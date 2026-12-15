import { ValueTransformer } from 'typeorm';

/** pg returns numeric as string; this keeps decimals as JS numbers in entities. */
export const decimal: ValueTransformer = {
  to: (v: number | null | undefined) => v,
  from: (v: string | null) => (v === null || v === undefined ? v : Number(v)),
};
