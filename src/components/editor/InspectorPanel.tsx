'use client';

import React, { useMemo } from 'react';
import { useEditorStore } from '@/lib/editor/store';
import { validateStructure } from '@/lib/editor/structuralValidation';
import { evaluateProjectVastu } from '@/lib/editor/vastuEvaluation';

export function InspectorPanel() {
  const project = useEditorStore((s) => s.project);
  const selectedRoomId = useEditorStore((s) => s.selectedRoomId);
  const updateRoom = useEditorStore((s) => s.updateRoom);
  const selectedOpeningId = useEditorStore((s) => s.selectedOpeningId);
  const updateOpening = useEditorStore((s) => s.updateOpening);
  const deleteOpening = useEditorStore((s) => s.deleteOpening);
  const deleteRoom = useEditorStore((s) => s.deleteRoom);

  const structuralDiagnostics = useMemo(() => {
    if (!project) return [];
    return validateStructure(project, 0);
  }, [project]);

  const vastuEvals = useMemo(() => {
    if (!project) return [];
    return evaluateProjectVastu(project, 0);
  }, [project]);

  const vastuForSelected = useMemo(() => {
    if (!selectedRoomId) return null;
    return vastuEvals.find((v) => v.roomId === selectedRoomId) ?? null;
  }, [selectedRoomId, vastuEvals]);

  const vastuConflicts = useMemo(() => vastuEvals.filter((v) => v.status === 'conflict'), [vastuEvals]);

  const room = useMemo(() => {
    if (!project || !selectedRoomId) return null;
    return project.rooms.find((r) => r.id === selectedRoomId) ?? null;
  }, [project, selectedRoomId]);

  const opening = useMemo(() => {
      if (!project || !selectedOpeningId) return null;
      return project.openings.find((o) => o.id === selectedOpeningId) ?? null;
  }, [project, selectedOpeningId]);

  if (!project) {
    return (
      <div className="h-full bg-white/80 backdrop-blur-md border border-slate-200 rounded-2xl p-4 text-sm text-slate-500">
        No project loaded.
      </div>
    );
  }

  if (!room && !opening) {
    return (
      <div className="h-full bg-white/80 backdrop-blur-md border border-slate-200 rounded-2xl p-4 flex flex-col gap-3 overflow-y-auto">
        <div className="text-sm font-bold text-slate-800">Inspector</div>
        
        <div className="rounded-xl border border-slate-200 bg-white p-3">
            <div className="text-xs font-bold text-slate-700 mb-2">Project Stats</div>
            <div className="text-xs text-slate-500 mb-1">
                Plot: {project.plot.widthFeet.toFixed(0)}′ × {project.plot.lengthFeet.toFixed(0)}′
            </div>
            <div className="text-xs text-slate-500">
                Rooms: {project.rooms.length} | Openings: {project.openings.length}
            </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3">
            <div className="text-xs font-bold text-slate-700 mb-2">Structural checks</div>
            {structuralDiagnostics.length > 0 ? (
                <ul className="space-y-1">
                {structuralDiagnostics.slice(0, 4).map((d) => (
                    <li key={d.id} className="text-xs text-slate-600 flex gap-2">
                    <span
                        className={`mt-[3px] inline-block w-2 h-2 shrink-0 rounded-full ${
                        d.severity === 'error' ? 'bg-rose-500' : d.severity === 'warning' ? 'bg-amber-500' : 'bg-emerald-500'
                        }`}
                    />
                    <span>{d.message}</span>
                    </li>
                ))}
                </ul>
            ) : <div className="text-xs text-slate-500">No issues found.</div>}
        </div>

        {vastuConflicts.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-3">
                <div className="text-xs font-bold text-slate-700 mb-2 text-rose-700">Vastu Conflicts</div>
                <ul className="list-disc ml-4 space-y-1 text-xs text-rose-700">
                    {vastuConflicts.slice(0, 5).map((v) => (
                    <li key={v.roomId}>
                        {v.roomType} in {v.zone}
                    </li>
                    ))}
                    {vastuConflicts.length > 5 && <li>…and {vastuConflicts.length - 5} more</li>}
                </ul>
            </div>
        )}
        
        <div className="mt-4 text-xs text-slate-400 text-center">Select a room or opening to edit properties.</div>
      </div>
    );
  }

  return (
    <div className="h-full bg-white/80 backdrop-blur-md border border-slate-200 rounded-2xl p-4 flex flex-col gap-3 overflow-y-auto">
      <div className="text-sm font-bold text-slate-800">Inspector</div>

      {room && (
          <div className="flex flex-col gap-3">
            {vastuForSelected && (
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                <div className="text-xs font-bold text-slate-700 mb-2">Vastu (Room)</div>
                <div className="text-sm font-semibold text-slate-800">
                    {vastuForSelected.zone}{' '}
                    <span
                    className={
                        vastuForSelected.status === 'good'
                        ? 'text-emerald-700'
                        : vastuForSelected.status === 'conflict'
                            ? 'text-rose-700'
                            : 'text-amber-700'
                    }
                    >
                    ({vastuForSelected.status})
                    </span>
                </div>
                <div className="mt-1 text-xs text-slate-600">{vastuForSelected.explanation}</div>
                </div>
            )}

            <div className="rounded-xl border border-slate-200/60 shadow-sm bg-white p-4 space-y-4">
                <div className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-2">Room Properties</div>
                <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-bold tracking-wide uppercase text-slate-500">Room Type</label>
                    <input
                    value={String(room.type)}
                    onChange={(e) => updateRoom(room.id, { type: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-lg shadow-inner outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-all placeholder:text-slate-400"
                    />
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-bold tracking-wide uppercase text-slate-500">Width (ft)</label>
                        <input
                            type="number"
                            value={room.w}
                            step={0.5}
                            onChange={(e) => updateRoom(room.id, { w: Number(e.target.value) })}
                            className="w-full px-3 py-2 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-lg shadow-inner outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-all"
                        />
                    </div>
                    <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-bold tracking-wide uppercase text-slate-500">Depth (ft)</label>
                        <input
                            type="number"
                            value={room.h}
                            step={0.5}
                            onChange={(e) => updateRoom(room.id, { h: Number(e.target.value) })}
                            className="w-full px-3 py-2 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-lg shadow-inner outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-all"
                        />
                    </div>
                    <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-bold tracking-wide uppercase text-slate-500">Pos X (ft)</label>
                        <input
                            type="number"
                            value={room.x}
                            step={0.5}
                            onChange={(e) => updateRoom(room.id, { x: Number(e.target.value) })}
                            className="w-full px-3 py-2 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-lg shadow-inner outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-all"
                        />
                    </div>
                    <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-bold tracking-wide uppercase text-slate-500">Pos Y (ft)</label>
                        <input
                            type="number"
                            value={room.y}
                            step={0.5}
                            onChange={(e) => updateRoom(room.id, { y: Number(e.target.value) })}
                            className="w-full px-3 py-2 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-lg shadow-inner outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-all"
                        />
                    </div>
                </div>
                
                <button
                    onClick={() => deleteRoom(room.id)}
                    className="w-full mt-2 py-2 px-3 text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-xl transition-colors"
                >
                    Delete Room
                </button>
            </div>
          </div>
      )}

      {opening && (
          <div className="flex flex-col gap-3">
              <div className="rounded-xl border border-slate-200/60 shadow-sm bg-white p-4 space-y-4">
                <div className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-2">Opening Properties</div>
                
                <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-bold tracking-wide uppercase text-slate-500">Kind</label>
                    <select
                        value={opening.kind}
                        onChange={(e) => updateOpening(opening.id, { kind: e.target.value as 'door' | 'window' })}
                        className="w-full px-3 py-2 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-lg shadow-inner outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-all cursor-pointer"
                    >
                        <option value="door">Door</option>
                        <option value="window">Window</option>
                    </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-bold tracking-wide uppercase text-slate-500">Width (ft)</label>
                        <input
                            type="number"
                            value={opening.width}
                            step={0.5}
                            onChange={(e) => updateOpening(opening.id, { width: Number(e.target.value) })}
                            className="w-full px-3 py-2 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-lg shadow-inner outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-all"
                        />
                    </div>
                    <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-bold tracking-wide uppercase text-slate-500">Offset (ft)</label>
                        <input
                            type="number"
                            value={opening.offset}
                            step={0.1}
                            onChange={(e) => updateOpening(opening.id, { offset: Number(e.target.value) })}
                            className="w-full px-3 py-2 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-lg shadow-inner outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-all"
                        />
                    </div>
                </div>

                {opening.kind === 'door' && (
                    <div className="flex flex-col gap-1.5 mt-2">
                        <label className="text-xs font-bold tracking-wide uppercase text-slate-500">Swing Direction</label>
                        <select
                            value={opening.swing || 'in'}
                            onChange={(e) => updateOpening(opening.id, { swing: e.target.value as 'in' | 'out' })}
                            className="w-full px-3 py-2 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-lg shadow-inner outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-all cursor-pointer"
                        >
                            <option value="in">Inward</option>
                            <option value="out">Outward</option>
                        </select>
                    </div>
                )}

                <button
                    onClick={() => deleteOpening(opening.id)}
                    className="w-full mt-2 py-2 px-3 text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-xl transition-colors"
                >
                    Delete {opening.kind === 'door' ? 'Door' : 'Window'}
                </button>
              </div>
          </div>
      )}

    </div>
  );
}

