import type { BuildingPlans } from '@/lib/floors/types';

/** The floor plans of each study building, fetched when somebody opens it. */
export const FLOOR_PLANS: Readonly<Record<string, () => Promise<BuildingPlans>>> = {
  weldon: () => import('./weldon').then(m => m.WELDON),
  taylor: () => import('./taylor').then(m => m.TAYLOR),
  business: () => import('./business').then(m => m.BUSINESS),
  law: () => import('./law').then(m => m.LAW),
  music: () => import('./music').then(m => m.MUSIC),
  education: () => import('./education').then(m => m.EDUCATION),
  huron: () => import('./huron').then(m => m.HURON),
  kings: () => import('./kings').then(m => m.KINGS),
  brescia: () => import('./brescia').then(m => m.BRESCIA),
  ucc: () => import('./ucc').then(m => m.UCC),
  ssc: () => import('./ssc').then(m => m.SSC),
  nsc: () => import('./nsc').then(m => m.NSC),
  middlesex: () => import('./middlesex').then(m => m.MIDDLESEX),
  somerville: () => import('./somerville').then(m => m.SOMERVILLE),
  thompson: () => import('./thompson').then(m => m.THOMPSON),
  spencer: () => import('./spencer').then(m => m.SPENCER),
  wirb: () => import('./wirb').then(m => m.WIRB),
  'fims-nursing': () => import('./fims-nursing').then(m => m.FIMS_NURSING),
  sei: () => import('./sei').then(m => m.SEI),
  pab: () => import('./pab').then(m => m.PAB),
  'rec-centre': () => import('./rec-centre').then(m => m.REC_CENTRE),
};
