import type { Project } from './types';
import type { HouseLayout, Dimensions } from '@/lib/layoutEngine';
import type { Layout, Placement, ScoreResult } from '@/lib/scoringEngine';
import { scoreLayout } from '@/lib/scoringEngine';
import { pointToVastuZone } from '@/lib/editor/vastuEvaluation';

function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function getEntranceZone(project: Project): string {
  const z = project.meta?.entranceZone;
  return typeof z === 'string' ? z : 'East';
}

export function projectToHouseLayout(project: Project): { layout: HouseLayout; dimensions: Dimensions } {
  const dimensions: Dimensions = { width: project.plot.widthFeet, length: project.plot.lengthFeet };

  const floors: Layout[] = [];
  for (let f = 0; f < project.floors; f++) {
    const placements: Placement[] = [];

    // Keep Center empty placeholder for compatibility with scoring/visuals.
    placements.push({ zone: 'Center', room: 'Empty' });

    project.rooms
      .filter((r) => r.floorIndex === f)
      .forEach((r) => {
        const centroid = { x: r.x + r.w / 2, y: r.y + r.h / 2 };
        const zone = pointToVastuZone(project.plot, centroid);

        // Convert to current 3D/2D engine coordinate system: origin centered, z positive downward.
        const cx = r.x + r.w / 2 - project.plot.widthFeet / 2;
        const cz = r.y + r.h / 2 - project.plot.lengthFeet / 2;

        // Note: Project currently does not store windows and furniture inside RoomRect directly
        // Instead, the layout generation creates them dynamically per zone. 
        // We will mock basic windows/furniture here if needed, but primarily 
        // to3D is taking the 2D user project and making it 3D.
        // We inject mock furniture based on the room type so they show up in 3D.
        const mockFurniture: Placement['furniture'] = [];
        const mockWindows: Placement['windows'] = [];

        if (r.type.includes('Bedroom')) {
            mockFurniture.push({ type: 'Bed', xOffset: 0, zOffset: 0, rotation: 0, w: 1.6, d: 2.0 });
        } else if (r.type.includes('Living') || r.type === 'Great Room' || r.type === 'Hall') {
            mockFurniture.push({ type: 'Sofa', xOffset: 0, zOffset: 0, rotation: 0, w: 2.4, d: 0.9 });
        } else if (r.type === 'Kitchen') {
            mockFurniture.push({ type: 'KitchenCounter', xOffset: 0, zOffset: 0, rotation: 0, w: 2.5, d: 0.6 });
        } else if (r.type === 'Dining Room') {
            mockFurniture.push({ type: 'DiningTable', xOffset: 0, zOffset: 0, rotation: 0, w: 1.8, d: 0.9 });
        }

        // Add a mock window on the top wall for exterior rooms
        if (r.y <= project.plot.lengthFeet * 0.2 && r.type !== 'Center' && r.type !== 'Passage') {
            mockWindows.push({ type: 'Standard', width: 1.5, wall: 'top', positionOffset: 0 });
        }

        placements.push({
          room: r.type,
          zone,
          bounds: { x: cx, z: cz, w: r.w, d: r.h },
          doors: [],
          windows: mockWindows,
          furniture: mockFurniture
        });
      });

    floors.push({
      id: generateId('floor'),
      placements,
      entranceZone: getEntranceZone(project) as never,
    });
  }

  let scoreResult: ScoreResult = { score: 0, rating: 'Average', explanation: ['Score unavailable'] };
  try {
    scoreResult = scoreLayout(floors[0]);
  } catch {
    // ignore
  }

  const layout: HouseLayout = {
    id: project.id,
    floors,
    isDuplex: project.floors > 1,
    scoreResult,
  };

  return { layout, dimensions };
}

