import { produce } from 'immer';
import { create } from 'zustand';
import type { Project, EditorId, Opening } from './types';

export type EditorTool = 'select' | 'add-room' | 'delete-room' | 'add-entrance';

export interface EditorState {
  project: Project | null;
  selectedRoomId: EditorId | null;
  /** Currently selected opening/door id (for entrance editing). */
  selectedOpeningId: EditorId | null;
  gridFeet: number;
  /** Active editor tool (selection, add room, pan, add entrance, etc.). */
  tool: EditorTool;
  /** Zoom factor for the 2D editor canvas (1 = fit). */
  zoom: number;

  past: Project[];
  future: Project[];
  isGestureActive: boolean;

  setProject: (project: Project) => void;
  setProjectMeta: (meta: Record<string, unknown>) => void;
  setTool: (tool: EditorTool) => void;
  selectRoom: (roomId: EditorId | null) => void;
  selectOpening: (openingId: EditorId | null) => void;
  setGridFeet: (gridFeet: number) => void;
  setZoom: (zoom: number) => void;
  zoomIn: () => void;
  zoomOut: () => void;

  beginGesture: () => void;
  endGesture: () => void;

  canUndo: () => boolean;
  canRedo: () => boolean;
  undo: () => void;
  redo: () => void;

  addRoom: (args?: { type?: string; floorIndex?: number }) => void;
  deleteRoom: (roomId: EditorId) => void;
  updateRoom: (roomId: EditorId, patch: Partial<{ type: string; x: number; y: number; w: number; h: number }>) => void;

  moveRoom: (roomId: EditorId, next: { x: number; y: number }) => void;
  resizeRoom: (roomId: EditorId, next: { x: number; y: number; w: number; h: number }) => void;

  /** Create a new opening on a given wall with initial offset/width. */
  addOpening: (opening: Omit<Opening, 'id'>) => void;
  /** Update an opening's basic properties (offset, width, swing, kind). */
  updateOpening: (openingId: EditorId, patch: Partial<Pick<Opening, 'offset' | 'width' | 'swing' | 'kind'>>) => void;
  deleteOpening: (openingId: EditorId) => void;
}

function snap(v: number, grid: number): number {
  if (grid <= 0) return v;
  return Math.round(v / grid) * grid;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function cloneProject(p: Project): Project {
  // Use structuredClone when safe, but fall back if it throws (e.g. non‑cloneable values in meta).
  if (typeof structuredClone === 'function') {
    try {
      return structuredClone(p) as Project;
    } catch {
      // no-op, fall through to JSON clone
    }
  }
  return JSON.parse(JSON.stringify(p)) as Project;
}

function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export const useEditorStore = create<EditorState>((set, get) => ({
  project: null,
  selectedRoomId: null,
  selectedOpeningId: null,
  gridFeet: 0.5,
  tool: 'select',
  zoom: 1,
  past: [],
  future: [],
  isGestureActive: false,

  setProject: (project) =>
    set({
      project,
      past: [],
      future: [],
      selectedRoomId: null,
      selectedOpeningId: null,
      isGestureActive: false,
      zoom: 1,
    }),
  setProjectMeta: (meta) =>
    set(
      produce<EditorState>((draft) => {
        if (!draft.project) return;
        draft.project.meta = { ...(draft.project.meta ?? {}), ...meta };
      })
    ),
  setTool: (tool) => set({ tool }),
  selectRoom: (roomId) =>
    set({
      selectedRoomId: roomId,
      // Deselect opening when a room is explicitly selected.
      selectedOpeningId: roomId ? null : get().selectedOpeningId,
    }),
  selectOpening: (openingId) =>
    set({
      selectedOpeningId: openingId,
      // Deselect room when an opening is explicitly selected.
      selectedRoomId: openingId ? null : get().selectedRoomId,
    }),
  setGridFeet: (gridFeet) => set({ gridFeet: Math.max(0.25, gridFeet) }),
  setZoom: (zoom) => set({ zoom: clamp(zoom, 0.3, 3) }),
  zoomIn: () => {
    const current = get().zoom;
    set({ zoom: clamp(current * 1.2, 0.3, 3) });
  },
  zoomOut: () => {
    const current = get().zoom;
    set({ zoom: clamp(current / 1.2, 0.3, 3) });
  },

  beginGesture: () => {
    const { project, isGestureActive } = get();
    if (!project || isGestureActive) return;
    set(
      produce<EditorState>((draft) => {
        if (!draft.project) return;
        draft.past.push(cloneProject(draft.project));
        draft.future = [];
        draft.isGestureActive = true;
      })
    );
  },
  endGesture: () => set({ isGestureActive: false }),

  canUndo: () => get().past.length > 0,
  canRedo: () => get().future.length > 0,
  undo: () => {
    const { past, project, future } = get();
    if (!project || past.length === 0) return;
    const prev = past[past.length - 1];
    set({
      project: cloneProject(prev),
      past: past.slice(0, -1),
      future: [cloneProject(project), ...future],
      isGestureActive: false,
      selectedRoomId: null,
      selectedOpeningId: null,
    });
  },
  redo: () => {
    const { future, project, past } = get();
    if (!project || future.length === 0) return;
    const next = future[0];
    set({
      project: cloneProject(next),
      future: future.slice(1),
      past: [...past, cloneProject(project)],
      isGestureActive: false,
      selectedRoomId: null,
      selectedOpeningId: null,
    });
  },

  addRoom: (args) => {
    const { gridFeet } = get();
    set(
      produce<EditorState>((draft) => {
        if (!draft.project) return;
        draft.past.push(cloneProject(draft.project));
        draft.future = [];

        const floorIndex = args?.floorIndex ?? 0;
        const w = snap(10, gridFeet);
        const h = snap(10, gridFeet);
        const x = snap((draft.project.plot.widthFeet - w) / 2, gridFeet);
        const y = snap((draft.project.plot.lengthFeet - h) / 2, gridFeet);
        const id = generateId('room');

        draft.project.rooms.push({
          id,
          type: args?.type ?? 'Room',
          x: clamp(x, 0, draft.project.plot.widthFeet - w),
          y: clamp(y, 0, draft.project.plot.lengthFeet - h),
          w,
          h,
          rotation: 0,
          floorIndex,
        });

        draft.selectedRoomId = id;
      })
    );
  },

  deleteRoom: (roomId) => {
    set(
      produce<EditorState>((draft) => {
        if (!draft.project) return;
        const idx = draft.project.rooms.findIndex((r) => r.id === roomId);
        if (idx < 0) return;
        draft.past.push(cloneProject(draft.project));
        draft.future = [];
        draft.project.rooms.splice(idx, 1);
        if (draft.selectedRoomId === roomId) draft.selectedRoomId = null;
      })
    );
  },

  updateRoom: (roomId, patch) => {
    const { gridFeet } = get();
    set(
      produce<EditorState>((draft) => {
        if (!draft.project) return;
        const room = draft.project.rooms.find((r) => r.id === roomId);
        if (!room) return;

        draft.past.push(cloneProject(draft.project));
        draft.future = [];

        if (patch.type !== undefined) room.type = patch.type;

        const minSize = 2;
        const nextW = patch.w !== undefined ? Math.max(minSize, snap(patch.w, gridFeet)) : room.w;
        const nextH = patch.h !== undefined ? Math.max(minSize, snap(patch.h, gridFeet)) : room.h;
        const nextX = patch.x !== undefined ? snap(patch.x, gridFeet) : room.x;
        const nextY = patch.y !== undefined ? snap(patch.y, gridFeet) : room.y;

        room.w = clamp(nextW, minSize, draft.project.plot.widthFeet);
        room.h = clamp(nextH, minSize, draft.project.plot.lengthFeet);
        room.x = clamp(nextX, 0, draft.project.plot.widthFeet - room.w);
        room.y = clamp(nextY, 0, draft.project.plot.lengthFeet - room.h);
      })
    );
  },

  moveRoom: (roomId, next) => {
    const { project, gridFeet } = get();
    if (!project) return;
    set(
      produce<EditorState>((draft) => {
        if (!draft.project) return;
        const room = draft.project.rooms.find((r) => r.id === roomId);
        if (!room) return;
        const x = snap(next.x, gridFeet);
        const y = snap(next.y, gridFeet);
        room.x = clamp(x, 0, draft.project.plot.widthFeet - room.w);
        room.y = clamp(y, 0, draft.project.plot.lengthFeet - room.h);
      })
    );
  },

  resizeRoom: (roomId, next) => {
    const { gridFeet } = get();
    set(
      produce<EditorState>((draft) => {
        if (!draft.project) return;
        const room = draft.project.rooms.find((r) => r.id === roomId);
        if (!room) return;

        const minSize = 2;
        const x = snap(next.x, gridFeet);
        const y = snap(next.y, gridFeet);
        const w = Math.max(minSize, snap(next.w, gridFeet));
        const h = Math.max(minSize, snap(next.h, gridFeet));

        room.x = clamp(x, 0, draft.project.plot.widthFeet - w);
        room.y = clamp(y, 0, draft.project.plot.lengthFeet - h);
        room.w = clamp(w, minSize, draft.project.plot.widthFeet);
        room.h = clamp(h, minSize, draft.project.plot.lengthFeet);
      })
    );
  },

  addOpening: (openingWithoutId) => {
    set(
      produce<EditorState>((draft) => {
        if (!draft.project) return;
        draft.past.push(cloneProject(draft.project));
        draft.future = [];

        const id = generateId('opening');
        const opening: Opening = { ...openingWithoutId, id };
        draft.project.openings.push(opening);
        draft.selectedOpeningId = id;
        draft.selectedRoomId = null;
      })
    );
  },

  updateOpening: (openingId, patch) => {
    set(
      produce<EditorState>((draft) => {
        if (!draft.project) return;
        const opening = draft.project.openings.find((o) => o.id === openingId);
        if (!opening) return;
        draft.past.push(cloneProject(draft.project));
        draft.future = [];

        if (patch.offset !== undefined) {
          opening.offset = Math.max(0, patch.offset);
        }
        if (patch.width !== undefined) {
          opening.width = Math.max(0.5, patch.width);
        }
        if (patch.swing !== undefined) {
          opening.swing = patch.swing;
        }
        if (patch.kind !== undefined) {
          opening.kind = patch.kind;
        }
      })
    );
  },
  
  deleteOpening: (openingId) => {
      set(
        produce<EditorState>((draft) => {
            if (!draft.project) return;
            const idx = draft.project.openings.findIndex(o => o.id === openingId);
            if (idx < 0) return;
            draft.past.push(cloneProject(draft.project));
            draft.future = [];
            draft.project.openings.splice(idx, 1);
            if (draft.selectedOpeningId === openingId) draft.selectedOpeningId = null;
        })
      );
  }
}));

