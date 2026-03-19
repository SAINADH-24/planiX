/**
 * Floor plan reference data - trained from architectural drawings.
 * Used to inform room dimensions and layout patterns for 2D plan generation.
 */

import { floorPlanReferences } from './floorPlanRefData';

export type RoomType = string;

/** Get layout templates matching BHK and optional rooms */
export function getMatchingTemplates(bhk: 2 | 3): typeof floorPlanReferences.layout_templates {
  const targetBhk = bhk;
  return floorPlanReferences.layout_templates.filter(t => t.bhk === targetBhk);
}

export interface RoomDim {
  w: number;
  d: number;
}

const roomDims = floorPlanReferences.room_dimensions;
const overallDims = floorPlanReferences.overall_dimensions;

/** Get reference dimensions for a room type. Returns typical w,d from training data. */
export function getReferenceDimensions(room: RoomType): RoomDim | null {
  const key = room as keyof typeof roomDims;
  const dims = roomDims[key];
  if (!dims || dims.length === 0) return null;
  // Return most common / first (typically largest) reference
  return dims[0];
}

/** Get a dimension that fits within maxW x maxD, preferring reference proportions */
export function getFittingDimensions(
  room: RoomType,
  maxW: number,
  maxD: number
): { w: number; d: number } {
  const ref = getReferenceDimensions(room);
  if (!ref) {
    return { w: maxW, d: maxD };
  }
  // Scale reference to fit, preserving aspect ratio
  const scaleW = maxW / ref.w;
  const scaleD = maxD / ref.d;
  const scale = Math.min(scaleW, scaleD, 1);
  const w = Math.round((ref.w * scale) * 2) / 2;
  const d = Math.round((ref.d * scale) * 2) / 2;
  return {
    w: Math.min(w, maxW),
    d: Math.min(d, maxD),
  };
}

const fmtFeet = (v: number): string => {
  const feet = Math.floor(v);
  const inches = Math.round((v - feet) * 12);
  return inches === 0 ? `${feet}'-0"` : `${feet}'-${inches}"`;
};

/** Format dimension in architectural style: 11'-0" x 11'-0" */
export function formatArchitectural(w: number, d: number, unit: 'Feet' | 'Meter' | 'Yard' = 'Feet'): string {
  if (unit === 'Feet') {
    return `${fmtFeet(w)} x ${fmtFeet(d)}`;
  }
  return `${w.toFixed(1)} x ${d.toFixed(1)} ${unit}`;
}

/** Format single dimension: 30'-0" */
export function formatArchitecturalSingle(v: number, unit: 'Feet' | 'Meter' | 'Yard' = 'Feet'): string {
  if (unit === 'Feet') return fmtFeet(v);
  return `${v.toFixed(1)} ${unit}`;
}

/** Get suggested overall dimensions for BHK (from reference dataset) */
export function getSuggestedPlotDimensions(bhk: 2 | 3): { width: number; depth: number }[] {
  const dims = overallDims as unknown as { width: number; depth: number; bhk: number }[];
  return dims.filter((o) => o.bhk === bhk).slice(0, 5).map((o) => ({ width: o.width, depth: o.depth }));
}
