'use client';

import React from 'react';
import {
  Undo2Icon,
  Redo2Icon,
  Grid3X3Icon,
  Trash2Icon,
  PlusIcon,
  SaveIcon,
  FolderOpenIcon,
  MousePointer2Icon,
  DoorOpenIcon,
  Maximize2Icon,
  Minimize2Icon,
} from 'lucide-react';
import { useEditorStore, type EditorTool } from '@/lib/editor/store';
import { createProject, loadProject, saveProject } from '@/lib/api/projects';

interface TopBarProps {
  floorIndex?: number;
  onToggleFullscreen?: () => void;
  isFullscreen?: boolean;
}

export function TopBar({ floorIndex = 0, onToggleFullscreen, isFullscreen }: TopBarProps) {
  const addRoom = useEditorStore((s) => s.addRoom);
  const selectedRoomId = useEditorStore((s) => s.selectedRoomId);
  const deleteRoom = useEditorStore((s) => s.deleteRoom);
  const project = useEditorStore((s) => s.project);
  const setProject = useEditorStore((s) => s.setProject);
  const setProjectMeta = useEditorStore((s) => s.setProjectMeta);

  const gridFeet = useEditorStore((s) => s.gridFeet);
  const setGridFeet = useEditorStore((s) => s.setGridFeet);

  const canUndo = useEditorStore((s) => s.canUndo());
  const canRedo = useEditorStore((s) => s.canRedo());
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);

  const tool = useEditorStore((s) => s.tool);
  const setTool = useEditorStore((s) => s.setTool);

  const handleSave = async () => {
    if (!project) return;
    try {
      const backendId = (project.meta?.backendId as string | undefined) ?? undefined;
      if (backendId) {
        const saved = await saveProject({ id: backendId, name: project.name, project });
        setProjectMeta({ backendId: saved.id, savedAt: saved.updatedAt });
        window.localStorage.setItem('planix:lastProjectId', saved.id);
      } else {
        const created = await createProject({ name: project.name, project });
        setProjectMeta({ backendId: created.id, savedAt: created.updatedAt });
        window.localStorage.setItem('planix:lastProjectId', created.id);
      }
      alert('Saved successfully to server!');
    } catch (e) {
      console.warn('Backend save failed, backing up to localStorage:', e);
      window.localStorage.setItem('planix:local_save', JSON.stringify({ project }));
      alert('Saved correctly to local browser storage.');
    }
  };

  const handleLoad = async () => {
    try {
      const last = window.localStorage.getItem('planix:lastProjectId') ?? '';
      const id = window.prompt('Enter project id to load from server (or cancel to load local save)', last);
      if (id) {
        const loaded = await loadProject(id);
        setProject(loaded.project);
        setProjectMeta({ backendId: loaded.id, loadedAt: loaded.updatedAt });
        window.localStorage.setItem('planix:lastProjectId', loaded.id);
        alert('Loaded from server successfully.');
      } else if (id === null) {
        // user clicked cancel or hit ok with empty string? prompt returns null on cancel
        throw new Error('Fallback to local storage');
      }
    } catch (e) {
      console.warn('Load from server failed or was skipped, trying local save...', e);
      const localData = window.localStorage.getItem('planix:local_save');
      if (localData) {
        try {
          const parsed = JSON.parse(localData);
          if (parsed.project) {
            setProject(parsed.project);
            alert('Loaded from local browser storage.');
          }
        } catch (err) {
          alert('Local save data is corrupted.');
        }
      } else {
        alert('No local save found.');
      }
    }
  };

  const toolButtonClass = (value: EditorTool) =>
    `inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-bold border transition-all ${
      tool === value
        ? 'bg-amber-500 text-white border-amber-600 shadow-md transform scale-105'
        : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100 hover:text-slate-900 shadow-sm'
    }`;

  const defaultButtonClass = "px-3 py-2 rounded-xl text-xs sm:text-sm font-bold border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 disabled:opacity-50 disabled:bg-slate-50 disabled:text-slate-400 disabled:border-slate-200 disabled:hover:bg-slate-50 flex items-center gap-1.5 transition-all shadow-sm";

  return (
    <div className="w-full flex flex-wrap items-center justify-between gap-4 bg-white/95 backdrop-blur-xl border border-slate-200 rounded-2xl px-4 py-3 shadow-md">
      {/* Left cluster: undo/redo + tools */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={() => undo()}
          disabled={!canUndo}
          title="Undo (Cmd/Ctrl+Z)"
          className={defaultButtonClass}
        >
          <Undo2Icon size={16} />
          Undo
        </button>
        <button
          onClick={() => redo()}
          disabled={!canRedo}
          title="Redo (Cmd/Ctrl+Shift+Z)"
          className={defaultButtonClass}
        >
          <Redo2Icon size={16} />
          Redo
        </button>

        <div className="h-8 w-px bg-slate-300 mx-1 hidden sm:block" />

        {/* Tool group */}
        <div className="flex items-center gap-1.5 rounded-2xl bg-slate-100 px-1.5 py-1.5 border border-slate-200 shadow-inner">
          <button
            type="button"
            title="Select / Edit rooms"
            onClick={() => setTool('select')}
            className={toolButtonClass('select')}
          >
            <MousePointer2Icon size={16} />
            <span>Select</span>
          </button>
          <button
            type="button"
            title="Add a new room"
            onClick={() => {
              setTool('add-room');
              addRoom({ type: 'Room', floorIndex });
            }}
            className={toolButtonClass('add-room')}
          >
            <PlusIcon size={16} />
            <span>Room</span>
          </button>
        </div>

        <button
          onClick={() => selectedRoomId && deleteRoom(selectedRoomId)}
          disabled={!selectedRoomId}
          title="Delete selected room"
          className="px-3 py-2 rounded-xl text-xs sm:text-sm font-bold border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 hover:border-rose-300 disabled:opacity-50 disabled:bg-slate-50 disabled:text-slate-400 disabled:border-slate-200 flex items-center gap-1.5 shadow-sm transition-all"
        >
          <Trash2Icon size={16} />
          Delete
        </button>
      </div>

      {/* Right cluster: fullscreen, snap, save/load */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Fullscreen toggle */}
        {onToggleFullscreen && (
          <button
            type="button"
            onClick={onToggleFullscreen}
            title={isFullscreen ? 'Exit full screen (Esc)' : 'Full Screen Edit'}
            className={defaultButtonClass}
          >
            {isFullscreen ? <Minimize2Icon size={16} /> : <Maximize2Icon size={16} />}
            <span className="hidden sm:inline">
              {isFullscreen ? 'Exit Full Screen' : 'Full Screen'}
            </span>
          </button>
        )}

        <div className="h-8 w-px bg-slate-300 mx-1 hidden sm:block" />

        {/* Save & Load controls */}
        <button
          onClick={handleLoad}
          title="Load a saved project"
          className={defaultButtonClass}
        >
          <FolderOpenIcon size={16} className="text-blue-600" />
          Load
        </button>
        <button
          onClick={handleSave}
          title="Save current project"
          className="px-3 py-2 rounded-xl text-xs sm:text-sm font-bold border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 hover:border-emerald-400 flex items-center gap-1.5 shadow-sm transition-all"
        >
          <SaveIcon size={16} className="text-emerald-600" />
          Save
        </button>

        <div className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-300 bg-white shadow-sm">
          <Grid3X3Icon size={16} className="text-slate-500" />
          <span className="text-xs font-bold text-slate-700 tracking-wide uppercase">Snap</span>
          <select
            value={gridFeet}
            onChange={(e) => setGridFeet(Number(e.target.value))}
            className="text-sm font-black text-amber-600 outline-none bg-transparent cursor-pointer"
          >
            <option value={0.25}>0.25 ft</option>
            <option value={0.5}>0.5 ft</option>
            <option value={1}>1 ft</option>
          </select>
        </div>
      </div>
    </div>
  );
}

