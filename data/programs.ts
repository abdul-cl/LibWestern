import type { ProgramId } from '@/lib/types';

export interface Program {
  id: ProgramId;
  /** As a student says it: "I'm in ...". */
  name: string;
  /** What else they type for it in the search. */
  also?: string;
}

/** What students can say they study. Only what opens a place somewhere (see `access` in data/spots.ts) is worth asking for. */
export const PROGRAMS: readonly Program[] = [
  { id: 'anthropology', name: 'Anthropology' },
  { id: 'business', name: 'Business (Ivey)', also: 'hba mba' },
  { id: 'computer-science', name: 'Computer Science', also: 'cs compsci' },
  { id: 'engineering', name: 'Engineering' },
  { id: 'fims', name: 'FIMS', also: 'media information mit' },
  { id: 'health-studies', name: 'Health Studies' },
  { id: 'law', name: 'Law' },
  { id: 'science', name: 'Science', also: 'bmsc' },
  { id: 'social-science', name: 'Social Science' },
];
