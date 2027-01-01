import { describe, expect, it } from 'vitest';
import { fetchAll, PAGE_SIZE } from './client';

describe('fetchAll', () => {
  it('keeps asking until a page is not full', async () => {
    const all = Array.from({ length: PAGE_SIZE * 2 + 1 }, (_, i) => i);
    const rows = await fetchAll(async (offset) => all.slice(offset, offset + PAGE_SIZE));
    expect(rows).toEqual(all);
  });
});
