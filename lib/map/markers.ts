import { BUILDINGS } from '@/data/buildings';
import type { BuildingSummary } from '@/lib/map/buildings';
import { statusColor } from '@/lib/map/theme';

export interface MarkerLabel {
  name: string;
  percent: string;
  color: string;
}

/** What a building's pill shows: live data when there is a summary, else its catalogue name and a dash. */
export function markerLabel(buildingId: string, summary: BuildingSummary | undefined): MarkerLabel {
  if (summary) {
    const { percent, label } = summary.best;
    return { name: summary.name, percent: percent === null ? '—' : `${percent}%`, color: statusColor(label) };
  }
  return { name: BUILDINGS.find(b => b.id === buildingId)?.name ?? buildingId, percent: '—', color: statusColor('Unknown') };
}
