import type { Project } from './types';
import { calculateStructureForPlot } from '@/lib/structuralEngine';

export type DiagnosticSeverity = 'info' | 'warning' | 'error';

export interface StructuralDiagnostic {
  id: string;
  severity: DiagnosticSeverity;
  message: string;
}

function dist(a: { x: number; y: number }, b: { x: number; y: number }): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

function generateId(prefix = 'diag'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function validateStructure(project: Project, floorIndex = 0): StructuralDiagnostic[] {
  const diagnostics: StructuralDiagnostic[] = [];
  const dims = { width: project.plot.widthFeet, length: project.plot.lengthFeet };
  const structure = calculateStructureForPlot(dims);

  if (structure.pillars.length >= 2) {
    const sortedByX = [...structure.pillars].sort((a, b) => a.x - b.x);
    const dx = Math.abs(sortedByX[1].x - sortedByX[0].x);
    if (dx > 12.01) {
      diagnostics.push({
        id: generateId(),
        severity: 'error',
        message: `Pillar spacing along width exceeds 12ft (${dx.toFixed(1)}ft).`,
      });
    }
    const sortedByY = [...structure.pillars].sort((a, b) => a.y - b.y);
    const dy = Math.abs(sortedByY[1].y - sortedByY[0].y);
    if (dy > 12.01) {
      diagnostics.push({
        id: generateId(),
        severity: 'error',
        message: `Pillar spacing along length exceeds 12ft (${dy.toFixed(1)}ft).`,
      });
    }
  }

  const wallById = new Map(project.walls.filter((w) => w.floorIndex === floorIndex).map((w) => [w.id, w]));
  const openings = project.openings.filter((o) => o.floorIndex === floorIndex);
  if (openings.length > 0) {
    const nearRadius = 0.75; // ft
    openings.forEach((o) => {
      const wall = wallById.get(o.wallId);
      if (!wall) return;
      const len = Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1);
      if (len <= 0.001) return;
      const t = Math.max(0, Math.min(1, o.offset / len));
      const center = { x: wall.x1 + (wall.x2 - wall.x1) * t, y: wall.y1 + (wall.y2 - wall.y1) * t };

      const close = structure.pillars.find((p) => dist(p, center) <= nearRadius);
      if (close) {
        diagnostics.push({
          id: generateId(),
          severity: 'warning',
          message: `A pillar is very close to an opening (within ${nearRadius}ft). Consider shifting the opening or adjusting the structural grid.`,
        });
      }
    });
  }

  if (diagnostics.length === 0) {
    diagnostics.push({
      id: generateId(),
      severity: 'info',
      message: 'No structural issues detected (MVP checks).',
    });
  }

  return diagnostics;
}

