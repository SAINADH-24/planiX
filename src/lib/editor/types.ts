import type { MeasurementUnit } from '@/lib/measurements';
import type { RoomType } from '@/lib/vastuKnowledge';

export type EditorId = string;

export interface Plot {
  /** Plot width in editor coordinates (feet). */
  widthFeet: number;
  /** Plot length/depth in editor coordinates (feet). */
  lengthFeet: number;
}

export interface RoomRect {
  id: EditorId;
  type: RoomType | string;
  /** Top-left X in feet (0..plot.widthFeet). */
  x: number;
  /** Top-left Y in feet (0..plot.lengthFeet). */
  y: number;
  /** Width in feet. */
  w: number;
  /** Height in feet. */
  h: number;
  rotation: number;
  floorIndex: number;
}

export interface WallSegment {
  id: EditorId;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  thickness: number;
  floorIndex: number;
  /** Optional association to a room edge (initially derived). */
  roomId?: EditorId;
}

export type OpeningKind = 'door' | 'window';

export interface Opening {
  id: EditorId;
  kind: OpeningKind;
  wallId: EditorId;
  /** Distance (feet) from the wall start point to opening center. */
  offset: number;
  /** Opening width (feet). */
  width: number;
  /** For doors only. */
  swing?: 'in' | 'out';
  floorIndex: number;
}

export interface Project {
  id: EditorId;
  name?: string;
  unit: MeasurementUnit;
  plot: Plot;
  floors: number;
  rooms: RoomRect[];
  walls: WallSegment[];
  openings: Opening[];
  meta?: Record<string, unknown>;
  createdAt?: string;
  updatedAt?: string;
}

export interface GeneratedToProjectResult {
  project: Project;
  /** Mapping from (floorIndex + zone/room) to roomId for debugging/tooling. */
  roomIdByPlacementKey: Record<string, EditorId>;
}
