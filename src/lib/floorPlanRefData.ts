/**
 * Floor plan reference dataset - extracted from architectural drawings.
 * Based on reference floor plan images - 2BHK, 3BHK, 4BHK layouts.
 */

import type { VastuZone } from './vastuKnowledge';

export const floorPlanReferences = {
  overall_dimensions: [
    { width: 22, depth: 34, bhk: 2, style: "compact_vertical" },
    { width: 25, depth: 30, bhk: 2, style: "compact" },
    { width: 28, depth: 30, bhk: 2, style: "compact" },
    { width: 30, depth: 26, bhk: 3, style: "compact" },
    { width: 30, depth: 30, bhk: 2, style: "square_compact" },
    { width: 30, depth: 35, bhk: 2, style: "standard" },
    { width: 35, depth: 30, bhk: 2, style: "standard" },
    { width: 36, depth: 30, bhk: 3, style: "open" },
    { width: 38, depth: 32, bhk: 4, style: "family" },
    { width: 38, depth: 38, bhk: 3, style: "square" },
    { width: 40, depth: 52, bhk: 3, style: "spacious" },
    { width: 42, depth: 30, bhk: 3, style: "open_concept" },
    { width: 45, depth: 33, bhk: 3, style: "family_office" },
    { width: 46, depth: 30, bhk: 4, style: "primary_suite" },
    { width: 48, depth: 30, bhk: 3, style: "great_room" },
    { width: 50, depth: 30, bhk: 3, style: "living_dining" },
    { width: 55, depth: 30, bhk: 4, style: "multi_zone" },
    { width: 55, depth: 55, bhk: 4, style: "large_square" },
    { width: 56, depth: 55, bhk: 4, style: "estate" },
    { width: 58, depth: 26, bhk: 2, style: "linear" },
    { width: 58, depth: 30, bhk: 3, style: "linear" },
    { width: 60, depth: 30, bhk: 3, style: "extended" },
  ] as const,

  room_dimensions: {
    "Master Bedroom": [
      { w: 18, d: 15 }, { w: 16, d: 18 }, { w: 15, d: 14 }, { w: 14, d: 13 },
      { w: 13, d: 13 }, { w: 12, d: 12 }, { w: 12, d: 11 }, { w: 11, d: 11 },
    ],
    "Bedroom 2": [
      { w: 18, d: 15 }, { w: 11, d: 12 }, { w: 11, d: 11 }, { w: 10, d: 12 },
      { w: 10, d: 11 }, { w: 10, d: 10 }, { w: 9, d: 11 }, { w: 9, d: 9 },
    ],
    "Bedroom 3": [
      { w: 16, d: 11 }, { w: 11, d: 12 }, { w: 11, d: 11 }, { w: 10, d: 12 },
      { w: 10, d: 11 }, { w: 10, d: 6 }, { w: 9, d: 10 }, { w: 9, d: 9 },
    ],
    "Living Room": [
      { w: 18, d: 18 }, { w: 18, d: 16 }, { w: 17, d: 16 }, { w: 16, d: 16 },
      { w: 16, d: 15 }, { w: 16, d: 14 }, { w: 15, d: 15 }, { w: 15, d: 14 },
      { w: 14, d: 12 }, { w: 12, d: 13 }, { w: 12, d: 12 },
    ],
    "Great Room": [
      { w: 18, d: 16 }, { w: 16, d: 18 }, { w: 16, d: 17 }, { w: 16, d: 16 },
      { w: 16, d: 15 }, { w: 15, d: 15 }, { w: 14, d: 14 },
    ],
    "Kitchen": [
      { w: 12, d: 10 }, { w: 11, d: 10 }, { w: 10, d: 12 }, { w: 10, d: 11 },
      { w: 9, d: 18 }, { w: 9, d: 8 }, { w: 8, d: 9 }, { w: 8, d: 16 },
      { w: 7, d: 15 }, { w: 6, d: 18 }, { w: 6, d: 15 }, { w: 5, d: 15 },
    ],
    "Dining": [
      { w: 13, d: 12 }, { w: 12, d: 11 }, { w: 10, d: 10 }, { w: 10, d: 8 },
      { w: 9, d: 17 }, { w: 9, d: 12 }, { w: 8, d: 12 }, { w: 8, d: 8 },
      { w: 6, d: 12 },
    ],
    "Toilet 1": [
      { w: 8, d: 7 }, { w: 8, d: 6 }, { w: 7, d: 5 }, { w: 6, d: 8 },
      { w: 6, d: 7 }, { w: 6, d: 6 }, { w: 6, d: 5 }, { w: 5, d: 8 },
    ],
    "Toilet 2": [
      { w: 8, d: 6 }, { w: 7, d: 5 }, { w: 6, d: 8 }, { w: 6, d: 6 },
      { w: 6, d: 5 }, { w: 5, d: 5 },
    ],
    "Pooja": [{ w: 6, d: 6 }, { w: 5, d: 5 }, { w: 4, d: 4 }],
    "Stairs": [{ w: 4, d: 8 }, { w: 4, d: 6 }, { w: 6, d: 6 }],
    "Laundry": [{ w: 6, d: 6 }, { w: 6, d: 5 }, { w: 5, d: 6 }],
    "Utility": [{ w: 6, d: 6 }, { w: 5, d: 5 }],
    "Home Office": [
      { w: 9, d: 8 }, { w: 8, d: 12 }, { w: 8, d: 7 }, { w: 6, d: 5 },
    ],
    "Guest Room": [{ w: 11, d: 11 }, { w: 10, d: 10 }, { w: 9, d: 10 }],
    "Passage": [{ w: 4, d: 6 }, { w: 4, d: 4 }],
    "Corridor": [{ w: 4, d: 10 }, { w: 4, d: 8 }],
    "Storage": [{ w: 4, d: 4 }, { w: 3, d: 3 }],
    "Parking": [{ w: 10, d: 12 }, { w: 8, d: 10 }],
  } as Record<string, { w: number; d: number }[]>,

  /**
   * Vastu-compliant layout templates extracted from reference floor plans.
   * Each template maps zones to rooms. Center is always Empty (Brahmasthan).
   * Templates ensure Kitchen->SE, Master->SW, Pooja->NE, Toilets->NW/W.
   */
  layout_templates: [
    // 2BHK compact - bedrooms left, living/kitchen right
    { bhk: 2, zones: { "North-West": "Master Bedroom", "West": "Bedroom 2", "South-West": "Toilet 1", "North": "Living Room", "North-East": "Pooja", "East": "Dining", "South-East": "Kitchen", "South": "Passage" } as Record<VastuZone, string> },
    // 2BHK - Living central
    { bhk: 2, zones: { "North-West": "Master Bedroom", "North": "Bedroom 2", "North-East": "Toilet 1", "West": "Passage", "East": "Kitchen", "South-West": "Living Room", "South": "Dining", "South-East": "Storage" } as Record<VastuZone, string> },
    // 2BHK open plan
    { bhk: 2, zones: { "North-West": "Master Bedroom", "North": "Bedroom 2", "North-East": "Toilet 1", "West": "Passage", "East": "Living Room", "South-West": "Storage", "South": "Dining", "South-East": "Kitchen" } as Record<VastuZone, string> },
    // 3BHK - bedrooms left column, living/dining/kitchen right (38x38 style)
    { bhk: 3, zones: { "North-West": "Master Bedroom", "North": "Toilet 1", "North-East": "Living Room", "West": "Bedroom 2", "East": "Dining", "South-West": "Bedroom 3", "South": "Stairs", "South-East": "Kitchen" } as Record<VastuZone, string> },
    // 3BHK - Great Room central
    { bhk: 3, zones: { "North-West": "Master Bedroom", "North": "Great Room", "North-East": "Pooja", "West": "Bedroom 2", "East": "Kitchen", "South-West": "Bedroom 3", "South": "Dining", "South-East": "Toilet 1" } as Record<VastuZone, string> },
    // 3BHK - with Laundry
    { bhk: 3, zones: { "North-West": "Master Bedroom", "North": "Toilet 2", "North-East": "Living Room", "West": "Bedroom 2", "East": "Dining", "South-West": "Bedroom 3", "South": "Toilet 1", "South-East": "Kitchen" } as Record<VastuZone, string> },
    // 3BHK - with Home Office
    { bhk: 3, zones: { "North-West": "Master Bedroom", "North": "Home Office", "North-East": "Living Room", "West": "Bedroom 2", "East": "Dining", "South-West": "Bedroom 3", "South": "Toilet 1", "South-East": "Kitchen" } as Record<VastuZone, string> },
    // 3BHK - open concept 45x33 style
    { bhk: 3, zones: { "North-West": "Master Bedroom", "North": "Dining", "North-East": "Kitchen", "West": "Bedroom 2", "East": "Living Room", "South-West": "Bedroom 3", "South": "Toilet 1", "South-East": "Laundry" } as Record<VastuZone, string> },
    // 3BHK - combined living/dining
    { bhk: 3, zones: { "North-West": "Master Bedroom", "North": "Toilet 1", "North-East": "Living Room", "West": "Bedroom 2", "East": "Kitchen", "South-West": "Bedroom 3", "South": "Dining", "South-East": "Storage" } as Record<VastuZone, string> },
    // 2BHK - Pooja
    { bhk: 2, zones: { "North-West": "Master Bedroom", "North": "Living Room", "North-East": "Pooja", "West": "Bedroom 2", "East": "Dining", "South-West": "Storage", "South": "Toilet 1", "South-East": "Kitchen" } as Record<VastuZone, string> },
    // 3BHK - Pooja
    { bhk: 3, zones: { "North-West": "Master Bedroom", "North": "Living Room", "North-East": "Pooja", "West": "Bedroom 2", "East": "Dining", "South-West": "Bedroom 3", "South": "Toilet 1", "South-East": "Kitchen" } as Record<VastuZone, string> },
    // 2BHK - minimal
    { bhk: 2, zones: { "North-West": "Master Bedroom", "North": "Toilet 1", "North-East": "Living Room", "West": "Bedroom 2", "East": "Kitchen", "South-West": "Passage", "South": "Dining", "South-East": "Storage" } as Record<VastuZone, string> },
    // 3BHK - Guest Room
    { bhk: 3, zones: { "North-West": "Guest Room", "North": "Living Room", "North-East": "Pooja", "West": "Master Bedroom", "East": "Kitchen", "South-West": "Bedroom 2", "South": "Dining", "South-East": "Toilet 1" } as Record<VastuZone, string> },
    // 3BHK - Dining prominent
    { bhk: 3, zones: { "North-West": "Master Bedroom", "North": "Living Room", "North-East": "Dining", "West": "Bedroom 2", "East": "Kitchen", "South-West": "Bedroom 3", "South": "Toilet 1", "South-East": "Laundry" } as Record<VastuZone, string> },
    // 2BHK with Stairs (duplex)
    { bhk: 2, zones: { "North-West": "Master Bedroom", "North": "Living Room", "North-East": "Pooja", "West": "Bedroom 2", "East": "Dining", "South-West": "Stairs", "South": "Toilet 1", "South-East": "Kitchen" } as Record<VastuZone, string> },
    // 3BHK with Stairs (duplex)
    { bhk: 3, zones: { "North-West": "Master Bedroom", "North": "Living Room", "North-East": "Pooja", "West": "Bedroom 2", "East": "Dining", "South-West": "Bedroom 3", "South": "Stairs", "South-East": "Kitchen" } as Record<VastuZone, string> },
  ],
};
