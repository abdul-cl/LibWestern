/** How hard the map renders: its pixel-ratio range and the sun's shadow map size. */
export interface RenderBudget {
  dpr: [number, number];
  shadowMapSize: number;
}

/** Phones render fewer pixels and a smaller shadow map (less heat and battery); everything else keeps full quality. */
export function renderBudget(phone: boolean): RenderBudget {
  return phone ? { dpr: [1, 1.5], shadowMapSize: 2048 } : { dpr: [1, 2], shadowMapSize: 4096 };
}
