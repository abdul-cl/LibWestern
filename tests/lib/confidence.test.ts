import { describe, expect, it } from 'vitest';
import { confidenceText } from '@/lib/confidence';

describe('confidenceText', () => {
  it('says how sure an estimate is in plain words', () => {
    expect(confidenceText('low')).toBe('Rough estimate');
    expect(confidenceText('medium')).toBe('Fair estimate');
    expect(confidenceText('high')).toBe('Good estimate');
  });
});
