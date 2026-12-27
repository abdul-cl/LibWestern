'use client';

import type { FloorDoors } from '@/components/floor/useFloor';
import BestTimeSection from '@/components/panel/BestTimeSection';
import FloorsSection from '@/components/panel/FloorsSection';
import PlanLink from '@/components/panel/PlanLink';
import RoomsSection from '@/components/panel/RoomsSection';
import SpotInfoSection from '@/components/panel/SpotInfoSection';
import TryInsteadSection from '@/components/panel/TryInsteadSection';
import WhySection from '@/components/panel/WhySection';
import type { BuildingSummary } from '@/lib/map/buildings';

interface Props {
  summary: BuildingSummary;
  at: string | null;
  /** The Floors section starts open. */
  floorsOpen: boolean;
  /** Opens the plans of its floors. Null or absent: there are none to show. */
  doors?: FloorDoors | null;
  /** Makes Try instead rows open that building. */
  onPick?: (buildingId: string) => void;
  /** Which buildings Try instead may open (the ones on the map). */
  canPick?: (buildingId: string) => boolean;
}

/** Everything about an open place below its header, as dropdown sections shared by the desktop popup and the phone sheet. */
export default function PlaceSections({ summary, at, floorsOpen, doors, onPick, canPick }: Props) {
  return (
    <>
      {summary.multiFloor ? <FloorsSection summary={summary} defaultOpen={floorsOpen} doors={doors} /> : doors ? <PlanLink summary={summary} doors={doors} /> : null}
      <RoomsSection summary={summary} at={at} />
      {/* Of no use to someone for whom there is nothing here. */}
      {summary.keptFor ? null : (
        <>
          <BestTimeSection summary={summary} at={at} />
          <WhySection summary={summary} />
        </>
      )}
      <TryInsteadSection summary={summary} at={at} onPick={onPick} canPick={canPick} />
      <SpotInfoSection summary={summary} />
    </>
  );
}
