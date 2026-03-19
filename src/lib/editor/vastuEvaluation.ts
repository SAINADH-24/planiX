import type { Project, RoomRect } from './types';
import type { VastuZone } from '@/lib/vastuKnowledge';
import { vastuKnowledgeGraph } from '@/lib/vastuKnowledge';

export type VastuRoomStatus = 'good' | 'neutral' | 'conflict';

export interface VastuRoomEvaluation {
  roomId: string;
  roomType: string;
  zone: VastuZone;
  status: VastuRoomStatus;
  explanation: string;
}

const ZONES_3X3: VastuZone[][] = [
  ['North-West', 'North', 'North-East'],
  ['West', 'Center', 'East'],
  ['South-West', 'South', 'South-East'],
];

export function pointToVastuZone(plot: { widthFeet: number; lengthFeet: number }, p: { x: number; y: number }): VastuZone {
  const { widthFeet: w, lengthFeet: h } = plot;
  const x = Math.max(0, Math.min(w, p.x));
  const y = Math.max(0, Math.min(h, p.y));

  const col = Math.min(2, Math.max(0, Math.floor((x / w) * 3)));
  const row = Math.min(2, Math.max(0, Math.floor((y / h) * 3)));
  return ZONES_3X3[row][col];
}

export function roomCentroid(room: RoomRect): { x: number; y: number } {
  return { x: room.x + room.w / 2, y: room.y + room.h / 2 };
}

export function evaluateProjectVastu(project: Project, floorIndex = 0): VastuRoomEvaluation[] {
  const rooms = project.rooms.filter((r) => r.floorIndex === floorIndex);
  return rooms.map((room) => {
    const zone = pointToVastuZone(project.plot, roomCentroid(room));
    const rules = vastuKnowledgeGraph[zone];
    const type = String(room.type);

    let status: VastuRoomStatus = 'neutral';
    let explanation = `${type} in ${zone}: neutral.`;

    if (rules.best_for.includes(type as never)) {
      status = 'good';
      explanation = `${type} is well placed in ${zone}.`;
    } else if (rules.avoid.includes(type as never)) {
      status = 'conflict';
      explanation = `${type} conflicts with ${zone} per Vastu guidance.`;
    } else if (rules.neutral.includes(type as never)) {
      status = 'neutral';
      explanation = `${type} is acceptable in ${zone}.`;
    }

    return { roomId: room.id, roomType: type, zone, status, explanation };
  });
}

