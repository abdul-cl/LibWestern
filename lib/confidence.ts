import type { Confidence } from '@/lib/types';

const TEXT: Record<Confidence, string> = {
  low: 'Rough estimate',
  medium: 'Fair estimate',
  high: 'Good estimate',
};

/** How sure an estimate is, in plain words. */
export function confidenceText(confidence: Confidence): string {
  return TEXT[confidence];
}
