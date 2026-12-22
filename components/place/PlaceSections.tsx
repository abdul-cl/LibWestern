'use client';

import BestTimeSection from '@/components/panel/BestTimeSection';
import FloorsSection from '@/components/panel/FloorsSection';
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
  /** Makes Try instead rows open that building. */
  onPick?: (buildingId: string) => void;
  /** Which buildings Try instead may open (the ones on the map). */
  canPick?: (buildingId: string) => boolean;
}

/** A place's dropdown sections, shared by the desktop popup and the phone sheet: Floors, Rooms, Best time, Why, Try instead, Spot info. */
export default function PlaceSections({ summary, at, floorsOpen, onPick, canPick }: Props) {
  return (
    <>
      {summary.multiFloor ? <FloorsSection summary={summary} defaultOpen={floorsOpen} /> : null}
      <RoomsSection summary={summary} at={at} />
      <BestTimeSection summary={summary} at={at} />
      <WhySection summary={summary} />
      <TryInsteadSection summary={summary} at={at} onPick={onPick} canPick={canPick} />
      <SpotInfoSection summary={summary} />
    </>
  );
}
