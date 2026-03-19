import type { HouseLayout, Dimensions } from '@/lib/layoutEngine';
import type { Door, Placement } from '@/lib/scoringEngine';
import type { MeasurementUnit } from '@/lib/measurements';
import type { GeneratedToProjectResult, Opening, Project, RoomRect, WallSegment } from './types';

function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Convert the current generated (zone-based) layout into a freeform editable Project.
 *
 * Coordinate system for editor:
 * - origin (0,0) is plot top-left
 * - +x to the right, +y down
 * - units are feet internally
 */
export function generatedHouseLayoutToProject(args: {
  layout: HouseLayout;
  dimensions: Dimensions;
  unit: MeasurementUnit;
  projectId?: string;
}): GeneratedToProjectResult {
  const { layout, dimensions, unit, projectId } = args;
  const plotW = dimensions.width;
  const plotH = dimensions.length;

  const rooms: RoomRect[] = [];
  const walls: WallSegment[] = [];
  const openings: Opening[] = [];
  const roomIdByPlacementKey: Record<string, string> = {};

  const wallThickness = 0.5; // feet (matches existing 2D interior wall feel)

  layout.floors.forEach((floor, floorIndex) => {
    floor.placements.forEach((p: Placement) => {
      if (p.room === 'Empty' || !p.bounds) return;

      const { x: cx, z: cz, w, d } = p.bounds;

      // Convert from center-origin coords (x,z around 0) to top-left plot coords (x,y)
      const left = cx - w / 2 + plotW / 2;
      const top = cz - d / 2 + plotH / 2;

      const room: RoomRect = {
        id: generateId('room'),
        type: p.room,
        x: clamp(left, 0, plotW),
        y: clamp(top, 0, plotH),
        w: clamp(w, 0.5, plotW),
        h: clamp(d, 0.5, plotH),
        rotation: 0,
        floorIndex,
      };
      rooms.push(room);
      roomIdByPlacementKey[`${floorIndex}:${p.zone}:${String(p.room)}`] = room.id;

      // Derive 4 wall segments per room (MVP). Shared walls are duplicated for now.
      const topWall: WallSegment = {
        id: generateId('wall'),
        x1: room.x,
        y1: room.y,
        x2: room.x + room.w,
        y2: room.y,
        thickness: wallThickness,
        floorIndex,
        roomId: room.id,
      };
      const bottomWall: WallSegment = {
        id: generateId('wall'),
        x1: room.x,
        y1: room.y + room.h,
        x2: room.x + room.w,
        y2: room.y + room.h,
        thickness: wallThickness,
        floorIndex,
        roomId: room.id,
      };
      const leftWall: WallSegment = {
        id: generateId('wall'),
        x1: room.x,
        y1: room.y,
        x2: room.x,
        y2: room.y + room.h,
        thickness: wallThickness,
        floorIndex,
        roomId: room.id,
      };
      const rightWall: WallSegment = {
        id: generateId('wall'),
        x1: room.x + room.w,
        y1: room.y,
        x2: room.x + room.w,
        y2: room.y + room.h,
        thickness: wallThickness,
        floorIndex,
        roomId: room.id,
      };
      walls.push(topWall, bottomWall, leftWall, rightWall);

      // Map existing "Door" annotations into openings on the derived walls.
      (p.doors ?? []).forEach((door: Door) => {
        const kind: Opening['kind'] = 'door';
        const targetWall =
          door.wall === 'top'
            ? topWall
            : door.wall === 'bottom'
              ? bottomWall
              : door.wall === 'left'
                ? leftWall
                : rightWall;

        const wallLen = door.wall === 'left' || door.wall === 'right' ? room.h : room.w;
        // Existing positionOffset is offset from wall center. Convert to distance from start to opening center.
        const centerFromStart = wallLen / 2 + door.positionOffset;
        const offset = clamp(centerFromStart, 0, wallLen);

        openings.push({
          id: generateId('opening'),
          kind,
          wallId: targetWall.id,
          offset,
          width: clamp(door.width, 0.5, wallLen),
          swing: door.swingDirection,
          floorIndex,
        });
      });
    });
  });

  const project: Project = {
    id: projectId ?? generateId('project'),
    unit,
    plot: { widthFeet: plotW, lengthFeet: plotH },
    floors: layout.floors.length,
    rooms,
    walls,
    openings,
    meta: {
      source: 'generatedHouseLayout',
      generatedLayoutId: layout.id,
      entranceZone: layout.floors[0]?.entranceZone,
    },
  };

  return { project, roomIdByPlacementKey };
}
