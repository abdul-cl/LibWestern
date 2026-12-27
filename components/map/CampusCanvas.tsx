'use client';

import { useCursor } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { type CSSProperties, type Ref, type RefObject, useCallback, useMemo, useRef, useState } from 'react';
import type { FloorFocus } from '@/components/floor/focus';
import { partToShow, toWorld } from '@/lib/floors/plan';
import type { XY } from '@/lib/floors/types';
import type { AnchorStore } from '@/lib/map/anchors';
import type { BuildingSummary } from '@/lib/map/buildings';
import { THEME } from '@/lib/map/theme';
import type { CampusData } from '@/lib/map/types';
import { useCoarsePointer } from '@/lib/map/useCoarsePointer';
import { HALF_MAP_Y } from '@/lib/mobile/layout';
import { renderBudget } from '@/lib/mobile/render';
import { useSheetBeside } from '@/lib/mobile/usePhoneLayout';
import AnchorTracker, { pillCover } from './AnchorTracker';
import CameraRig, { CameraControls, type CampusHandle, type FloorShot, useOpeningView } from './CameraRig';
import EdgePointers from './EdgePointers';
import FloorLayer from './floor/FloorLayer';
import FloorTags from './floor/FloorTags';
import { FLOOR_Y, HEIGHT } from './floor/look';
import type { FloorScene } from './floor/scene';
import type { TagBoard } from './floor/tagBoard';
import Fog from './Fog';
import Ground from './Ground';
import type { SpotMotion } from './motion';
import SceneryBuildings from './SceneryBuildings';
import { stageEvents, useSceneRouter } from './sceneEvents';
import { slabsOf } from './slabs';
import SpotMarker from './SpotMarker';
import StudyBuildings from './StudyBuildings';
import Sun from './Sun';
import { useStudyBuildings } from './useStudyBuildings';

export type { CampusHandle };

export interface CampusCanvasProps {
  campus: CampusData;
  summaries: Map<string, BuildingSummary>;
  /** Filled every frame with each study building's screen anchor; the pills, the popup and edge pointers follow it. */
  anchors: AnchorStore;
  /** The building under the pointer: it lightens. */
  hoveredId: string | null;
  /** The building whose popup is open: its floors come apart and its pill steps aside for the popup. */
  selectedId: string | null;
  /**
   * That popup is pinned (a click or tap), not a hover preview: the building gets the chosen one's outline. A preview's
   * pill stays where it was, still taking the pointer, so a pointer resting on it keeps the preview open; a pinned
   * popup's pill follows its building out of sight and lets the pointer through to the map.
   */
  pinned: boolean;
  /** The phone layout: a lighter render budget, and no popup, so no pill is covered and none is held. */
  phone: boolean;
  onHover(id: string | null): void;
  /** A click or tap on a building or its pill (`touch`: by a finger), or on empty map (null). */
  onSelect(id: string | null, touch: boolean): void;
  /** A pointer at the map's edge was tapped or clicked (`touch`: by a finger): go to that building and open it. */
  onGoTo(id: string, touch: boolean): void;
  /** The open floor, which lies over the campus, and what is pointed at and picked on it. */
  floor: FloorScene | null;
  focus: FloorFocus;
  /** Which floor of the open building is pointed at. Null: its floors cannot be opened. */
  floors: FloorFocus | null;
  /** A floor of the chosen building was clicked or tapped: open it. */
  onFloor(id: string, floor: string): void;
  /** A tap beside the open floor: close it. */
  onLeaveFloor(): void;
  /** Filled with the camera handle once the scene is up. */
  ref?: Ref<CampusHandle>;
}

const CANVAS_STYLE: CSSProperties = { position: 'absolute', inset: 0 };

/** The 3D campus: ground, scenery, spot buildings with floor stacks and markers, lights and the map camera. */
export default function CampusCanvas(props: CampusCanvasProps) {
  const { campus, summaries, anchors, hoveredId, selectedId, pinned, phone, onHover, onSelect, onGoTo, floor, focus, floors, onFloor, onLeaveFloor, ref } = props;
  // On a phone held upright the half-open sheet hides the middle of the map, so the campus opens in the part above it.
  const beside = useSheetBeside();
  const { start, camera, target } = useOpeningView(campus.bounds, phone && !beside ? HALF_MAP_Y : 0.5);
  const { spots, markers, labels, places, placeById } = useStudyBuildings(campus, summaries);
  const pins = useRef(new Map<string, HTMLElement>());
  const motions = useRef(new Map<string, SpotMotion>());
  const router = useSceneRouter({ onHover, onSelect, onFloor });
  const shot = useShot(floor);
  const [board] = useState<TagBoard>(() => new Map());
  /** The top of the floor's slab in its open building. */
  const heightOf = useCallback(
    ({ buildingId, now }: FloorScene) => {
      const building = spots.find(s => s.id === buildingId)?.building;
      if (!building) return 0;
      const slabs = slabsOf(building.height, summaries.get(buildingId));
      const { y, rise, height } = slabs.find(s => s.key === now.plan.floor) ?? slabs[0];
      return y + rise + height;
    },
    [spots, summaries],
  );
  const coarse = useCoarsePointer();
  const stage = useRef<HTMLDivElement>(null);
  const budget = renderBudget(phone);
  const cover = pillCover(pinned, phone);
  useCursor(hoveredId !== null);

  return (
    // The stage is the one gesture surface: it is the Canvas's event source, so the 3D scene and the camera controls
    // listen here, and the marker overlay inside it is part of it (a pan or pinch can start on a pill).
    <>
    <div ref={stage} className={floor ? 'map-stage is-floor' : 'map-stage'} onPointerDownCapture={router.pressed}>
      <Canvas
        style={CANVAS_STYLE}
        eventSource={stage as RefObject<HTMLElement>}
        events={stageEvents}
        dpr={budget.dpr}
        flat
        shadows="percentage"
        frameloop="demand"
        camera={camera}
        onPointerMissed={router.missed}
      >
        <color attach="background" args={[THEME.bg]} />
        <Fog />
        <Sun shadowMapSize={budget.shadowMapSize} />
        <CameraRig handle={ref} start={start} bounds={campus.bounds} places={placeById} floor={shot} />
        <CameraControls target={target} bounds={campus.bounds} coarse={coarse} onStart={router.dragStart} onEnd={router.dragEnd} />
        <Ground campus={campus} onClick={router.groundClick} />
        <SceneryBuildings buildings={campus.buildings} bounds={campus.bounds} onClick={router.groundClick} />
        <StudyBuildings
          spots={spots}
          summaries={summaries}
          hoveredId={hoveredId}
          openId={selectedId}
          chosenId={pinned ? selectedId : null}
          handlers={router.handlers}
          motions={motions}
          floors={floors}
        />
        <FloorLayer scene={floor} ready={floors !== null} focus={focus} board={board} heightOf={heightOf} tap={router.tap} onLeave={onLeaveFloor} />
        <AnchorTracker places={places} motions={motions} pins={pins} anchors={anchors} openId={selectedId} cover={cover} />
      </Canvas>
      {/* Above the canvas and the edge pointers. Pills take pointer events but let gestures through (see useTap). */}
      <div className="spot-markers">
        {markers.map(({ key, id, label }) => (
          <SpotMarker
            key={key}
            id={id}
            label={label}
            active={hoveredId === id || selectedId === id}
            open={selectedId === id}
            covered={selectedId === id ? cover : null}
            handlers={router.handlers}
            pins={pins}
          />
        ))}
      </div>
      {/* Chips pointing to study buildings that are out of view, under the pills; also part of the gesture surface. */}
      <EdgePointers phone={phone} anchors={anchors} labels={labels} onGo={onGoTo} onOver={router.chipOver} />
    </div>
    {floor ? <FloorTags key={floor.key} scene={floor} focus={focus} board={board} /> : null}
    </>
  );
}

/** What the camera is to look at. The same for as long as the same floor is open, whatever its numbers do. */
function useShot(floor: FloorScene | null): FloorShot | null {
  const { frame, free } = floor ?? {};
  const plan = floor?.now.plan;
  return useMemo(() => {
    if (!frame || !free || !plan) return null;
    const onMap = (ring: readonly XY[]) => ring.map(p => toWorld(frame, p));
    return { outline: onMap(partToShow(plan)), whole: onMap(plan.outline), y: FLOOR_Y, tall: HEIGHT.wall, turn: frame.turn, free };
  }, [frame, free, plan]);
}
