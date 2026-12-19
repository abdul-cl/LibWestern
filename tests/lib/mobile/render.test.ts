import { describe, expect, it } from 'vitest';
import { renderBudget } from '@/lib/mobile/render';

describe('renderBudget', () => {
  it('lightens rendering on phones', () => {
    expect(renderBudget(true)).toEqual({ dpr: [1, 1.5], shadowMapSize: 2048 });
  });
  it('keeps the full budget elsewhere', () => {
    expect(renderBudget(false)).toEqual({ dpr: [1, 2], shadowMapSize: 4096 });
  });
});
