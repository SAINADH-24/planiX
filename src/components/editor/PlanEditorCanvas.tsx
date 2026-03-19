'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Layer, Line, Rect, Stage, Text, Transformer, Group } from 'react-konva';
import type Konva from 'konva';
import { CompassIcon } from 'lucide-react';
import type { Project, RoomRect, Opening } from '@/lib/editor/types';
import { useEditorStore } from '@/lib/editor/store';
import { evaluateProjectVastu } from '@/lib/editor/vastuEvaluation';

function useElementSize<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [size, setSize] = useState({ w: 800, h: 600 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const ro = new ResizeObserver((entries) => {
      const box = entries[0]?.contentRect;
      if (!box) return;
      setSize({ w: Math.max(1, box.width), h: Math.max(1, box.height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return { ref, size };
}

function getCompassRotation(entrance: string | undefined): number {
  switch (entrance) {
      case 'North': return 0;
      case 'East': return 90;
      case 'South': return 180;
      case 'West': return -90;
      case 'North-East': return 45;
      case 'North-West': return -45;
      case 'South-East': return 135;
      case 'South-West': return -135;
      default: return 0;
  }
}

function snap(v: number, grid: number): number {
  if (grid <= 0) return v;
  return Math.round(v / grid) * grid;
}

export interface PlanEditorCanvasProps {
  project: Project;
  floorIndex?: number;
  className?: string;
}

export function PlanEditorCanvas({ project, floorIndex = 0, className }: PlanEditorCanvasProps) {
  const { ref, size } = useElementSize<HTMLDivElement>();

  const storeProject = useEditorStore((s) => s.project);
  const setProject = useEditorStore((s) => s.setProject);
  const selectedRoomId = useEditorStore((s) => s.selectedRoomId);
  const selectRoom = useEditorStore((s) => s.selectRoom);
  const selectedOpeningId = useEditorStore((s) => s.selectedOpeningId);
  const selectOpening = useEditorStore((s) => s.selectOpening);
  const moveRoom = useEditorStore((s) => s.moveRoom);
  const resizeRoom = useEditorStore((s) => s.resizeRoom);
  const beginGesture = useEditorStore((s) => s.beginGesture);
  const endGesture = useEditorStore((s) => s.endGesture);
  const gridFeet = useEditorStore((s) => s.gridFeet);
  const tool = useEditorStore((s) => s.tool);
  const zoom = useEditorStore((s) => s.zoom);
  const setZoom = useEditorStore((s) => s.setZoom);
  const addOpening = useEditorStore((s) => s.addOpening);
  const updateOpening = useEditorStore((s) => s.updateOpening);

  useEffect(() => {
    if (!storeProject || storeProject.id !== project.id) setProject(project);
  }, [project, setProject, storeProject]);

  const effectiveProject = storeProject?.id === project.id ? storeProject : project;

  const paddingPx = 24;

  // Pan state in pixels, relative to initial centered position.
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const isPanningRef = useRef(false);
  const panStartRef = useRef<{ x: number; y: number } | null>(null);

  // Base scale to fit plot; actual scale also multiplies zoom from store.
  const baseScale = useMemo(() => {
    const maxW = Math.max(1, size.w - paddingPx * 2);
    const maxH = Math.max(1, size.h - paddingPx * 2);
    return Math.min(maxW / effectiveProject.plot.widthFeet, maxH / effectiveProject.plot.lengthFeet);
  }, [effectiveProject.plot.lengthFeet, effectiveProject.plot.widthFeet, size.h, size.w]);

  const scale = baseScale * zoom;

  const plotPx = useMemo(() => {
    const rawW = effectiveProject.plot.widthFeet * scale;
    const rawH = effectiveProject.plot.lengthFeet * scale;
    const cx = size.w / 2;
    const cy = size.h / 2;
    return {
      w: rawW,
      h: rawH,
      x: cx - rawW / 2 + pan.x,
      y: cy - rawH / 2 + pan.y,
    };
  }, [effectiveProject.plot.lengthFeet, effectiveProject.plot.widthFeet, pan.x, pan.y, scale, size.w, size.h]);

  const transformerRef = useRef<Konva.Transformer | null>(null);
  const roomNodeRefs = useRef<Record<string, Konva.Rect | null>>({});

  useEffect(() => {
    const tr = transformerRef.current;
    if (!tr) return;
    const node = selectedRoomId ? roomNodeRefs.current[selectedRoomId] : null;
    tr.nodes(node ? [node] : []);
    tr.getLayer()?.batchDraw();
  }, [selectedRoomId, effectiveProject.rooms.length]);

  const gridLines = useMemo(() => {
    const lines: Array<{ points: number[] }> = [];
    const g = Math.max(0.5, gridFeet);
    const step = g * scale;
    if (!Number.isFinite(step) || step <= 0) return lines;

    for (let x = 0; x <= plotPx.w + 0.01; x += step) {
      lines.push({ points: [plotPx.x + x, plotPx.y, plotPx.x + x, plotPx.y + plotPx.h] });
    }
    for (let y = 0; y <= plotPx.h + 0.01; y += step) {
      lines.push({ points: [plotPx.x, plotPx.y + y, plotPx.x + plotPx.w, plotPx.y + y] });
    }
    return lines;
  }, [gridFeet, plotPx.h, plotPx.w, plotPx.x, plotPx.y, scale]);

  const roomsForFloor = useMemo(
    () => effectiveProject.rooms.filter((r) => r.floorIndex === floorIndex),
    [effectiveProject.rooms, floorIndex]
  );

  const vastuByRoomId = useMemo(() => {
    const evals = evaluateProjectVastu(effectiveProject, floorIndex);
    return Object.fromEntries(evals.map((e) => [e.roomId, e]));
  }, [effectiveProject, floorIndex]);

  const handleStagePointerDown = (e: Konva.KonvaEventObject<PointerEvent>) => {
    const stage = e.target.getStage();
    if (!stage) return;

    // Background drag pans the canvas; clicking on empty space also clears selection.
    if (e.target === stage) {
      isPanningRef.current = true;
      const pos = stage.getPointerPosition();
      if (pos) {
        panStartRef.current = { x: pos.x - pan.x, y: pos.y - pan.y };
      }
      selectRoom(null);
      selectOpening(null);
    }
  };

  const handleStagePointerMove = (e: Konva.KonvaEventObject<PointerEvent>) => {
    const stage = e.target.getStage();
    if (!stage || !isPanningRef.current) return;
    const pos = stage.getPointerPosition();
    if (!pos || !panStartRef.current) return;
    const nextX = pos.x - panStartRef.current.x;
    const nextY = pos.y - panStartRef.current.y;
    setPan({ x: nextX, y: nextY });
  };

  const handleStagePointerUp = () => {
    isPanningRef.current = false;
    panStartRef.current = null;
  };

  const clampZoom = (z: number) => Math.max(0.1, Math.min(10, z));

  const applyZoom = (nextZoom: number, anchor: { x: number; y: number }) => {
    const currentZoom = zoom;
    const oldScale = baseScale * currentZoom;
    const newZoom = clampZoom(nextZoom);
    const newScale = baseScale * newZoom;

    if (!Number.isFinite(oldScale) || oldScale <= 0) {
      setZoom(newZoom);
      return;
    }

    const ax = anchor.x;
    const ay = anchor.y;

    // World coordinates of the anchor before zoom.
    const oldPlotPxX = size.w / 2 - (effectiveProject.plot.widthFeet * oldScale) / 2 + pan.x;
    const oldPlotPxY = size.h / 2 - (effectiveProject.plot.lengthFeet * oldScale) / 2 + pan.y;

    const worldX = (ax - oldPlotPxX) / oldScale;
    const worldY = (ay - oldPlotPxY) / oldScale;

    // Adjust pan so that the same world point stays under the cursor.
    const nextPanX = ax - worldX * newScale - size.w / 2 + (effectiveProject.plot.widthFeet * newScale) / 2;
    const nextPanY = ay - worldY * newScale - size.h / 2 + (effectiveProject.plot.lengthFeet * newScale) / 2;

    setPan({ x: nextPanX, y: nextPanY });
    setZoom(newZoom);
  };

  const handleWheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const stage = e.target.getStage();
    const pointer = stage?.getPointerPosition();
    const anchor = pointer ?? { x: size.w / 2, y: size.h / 2 };
    
    // Smooth scroll based zoom
    const scaleBy = 1.05;
    const scrollDelta = Math.abs(e.evt.deltaY);
    const multi = scrollDelta > 10 ? 1.1 : scaleBy;
    const factor = e.evt.deltaY > 0 ? 1 / multi : multi;
    
    applyZoom(zoom * factor, anchor);
  };

  const roomFill = (room: RoomRect) => {
    const v = vastuByRoomId[room.id];
    const base =
      v?.status === 'good'
        ? '#dcfce7'
        : v?.status === 'conflict'
          ? '#fee2e2'
          : ['Stairs', 'Corridor', 'Passage', 'Storage'].includes(String(room.type))
            ? '#f1f5f9'
            : '#e0f2fe';
    return selectedRoomId === room.id ? '#bfdbfe' : base;
  };

  const openingsForFloor: Opening[] = useMemo(
    () => effectiveProject.openings.filter((o) => o.floorIndex === floorIndex),
    [effectiveProject.openings, floorIndex]
  );

  const wallCenterPoint = (room: RoomRect, wall: 'top' | 'bottom' | 'left' | 'right', offset: number) => {
    if (wall === 'top') {
      const y = room.y;
      const x = room.x + offset;
      return { x, y };
    }
    if (wall === 'bottom') {
      const y = room.y + room.h;
      const x = room.x + offset;
      return { x, y };
    }
    if (wall === 'left') {
      const x = room.x;
      const y = room.y + offset;
      return { x, y };
    }
    // right
    const x = room.x + room.w;
    const y = room.y + offset;
    return { x, y };
  };

  const renderOpening = (opening: Opening) => {
    const wall = effectiveProject.walls.find((w) => w.id === opening.wallId);
    if (!wall) return null;

    const room = wall.roomId ? effectiveProject.rooms.find((r) => r.id === wall.roomId) : undefined;
    if (!room) return null;

    const isVertical = wall.x1 === wall.x2;
    const wallLengthFeet = isVertical ? Math.abs(wall.y2 - wall.y1) : Math.abs(wall.x2 - wall.x1);
    const clampedOffset = Math.min(Math.max(0, opening.offset), wallLengthFeet);
    const t = wallLengthFeet === 0 ? 0 : clampedOffset / wallLengthFeet;

    const worldStartX = wall.x1;
    const worldStartY = wall.y1;
    const worldEndX = wall.x2;
    const worldEndY = wall.y2;

    const worldCenterX = worldStartX + (worldEndX - worldStartX) * t;
    const worldCenterY = worldStartY + (worldEndY - worldStartY) * t;

    const pxX = plotPx.x + worldCenterX * scale;
    const pxY = plotPx.y + worldCenterY * scale;

    const lengthPx = Math.max(6, opening.width * scale);
    const isSelected = selectedOpeningId === opening.id;
    const isMainEntrance = opening.kind === 'door' && (effectiveProject.meta?.entranceZone as string | undefined);

    const color = isMainEntrance ? '#f97316' : '#0f172a';

    return (
      <React.Fragment key={opening.id}>
        <Line
          x={pxX}
          y={pxY}
          points={
            isVertical
              ? [-lengthPx / 2, 0, lengthPx / 2, 0]
              : [0, -lengthPx / 2, 0, lengthPx / 2]
          }
          stroke={color}
          strokeWidth={isSelected ? 4 : 2}
          hitStrokeWidth={20}
          lineCap="round"
          listening
          onMouseEnter={(e) => {
            const stage = e.target.getStage();
            if (stage) stage.container().style.cursor = 'pointer';
          }}
          onMouseLeave={(e) => {
            const stage = e.target.getStage();
            if (stage) stage.container().style.cursor = 'default';
          }}
          onClick={(evt) => {
            evt.cancelBubble = true;
            selectOpening(opening.id);
          }}
          onTap={(evt) => {
            evt.cancelBubble = true;
            selectOpening(opening.id);
          }}
        />
      </React.Fragment>
    );
  };

  return (
    <div ref={ref} className={className ?? 'w-full h-full'}>
      <Stage
        width={size.w}
        height={size.h}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        onPointerLeave={handleStagePointerUp}
        onWheel={handleWheel}
      >
        <Layer>
          <Rect x={plotPx.x} y={plotPx.y} width={plotPx.w} height={plotPx.h} fill="#ffffff" stroke="#0f172a" strokeWidth={2} />

          {/* Axes */}
          <Line points={[plotPx.x, plotPx.y, plotPx.x + plotPx.w, plotPx.y]} stroke="#0f172a" strokeWidth={3} />
          <Line points={[plotPx.x, plotPx.y, plotPx.x, plotPx.y + plotPx.h]} stroke="#0f172a" strokeWidth={3} />
          {/* Axis Ticks X */}
          {Array.from({ length: Math.floor(effectiveProject.plot.widthFeet / 10) + 1 }).map((_, i) => (
             <Text key={`tx-${i}`} x={plotPx.x + i * 10 * scale - 10} y={plotPx.y - 20} text={`${i * 10}'`} fontSize={10} fill="#475569" />
          ))}
          {/* Axis Ticks Y */}
          {Array.from({ length: Math.floor(effectiveProject.plot.lengthFeet / 10) + 1 }).map((_, i) => (
             <Text key={`ty-${i}`} x={plotPx.x - 24} y={plotPx.y + i * 10 * scale - 5} text={`${i * 10}'`} fontSize={10} fill="#475569" />
          ))}

          {roomsForFloor.map((room) => {
            const x = plotPx.x + room.x * scale;
            const y = plotPx.y + room.y * scale;
            const w = room.w * scale;
            const h = room.h * scale;
            const isSelected = selectedRoomId === room.id;
            const v = vastuByRoomId[room.id];
            
            // Dynamic text scaling based on zoom
            // Clamp font scale between 0.6x and 2x base size
            const labelScale = Math.max(0.6, Math.min(2, scale / 25));
            const primaryFontSize = 14 * labelScale;
            const secondaryFontSize = 11 * labelScale;
            
            // Check if room is large enough to show details
            const showDetails = h > secondaryFontSize * 4 && w > 40;

            return (
              <React.Fragment key={room.id}>
                <Rect
                  ref={(n) => {
                    roomNodeRefs.current[room.id] = n;
                  }}
                  x={x}
                  y={y}
                  width={w}
                  height={h}
                  fill={roomFill(room)}
                  opacity={0.85}
                  stroke={isSelected ? '#2563eb' : '#0f172a'}
                  strokeWidth={isSelected ? 2 : 1}
                  cornerRadius={0}
                  draggable={tool === 'select'}
                  onClick={(evt) => {
                    evt.cancelBubble = true;
                    selectRoom(room.id);
                  }}
                  onTap={(evt) => {
                    evt.cancelBubble = true;
                    selectRoom(room.id);
                  }}
                  onMouseEnter={(e) => {
                    if (tool === 'select') {
                      const stage = e.target.getStage();
                      if (stage) stage.container().style.cursor = 'move';
                    }
                  }}
                  onMouseLeave={(e) => {
                    const stage = e.target.getStage();
                    if (stage) stage.container().style.cursor = 'default';
                  }}
                  onDragStart={() => {
                    if (tool !== 'select') return;
                    beginGesture();
                  }}
                  onDragMove={(evt) => {
                    if (tool !== 'select') return;
                    const nx = (evt.target.x() - plotPx.x) / scale;
                    const ny = (evt.target.y() - plotPx.y) / scale;
                    moveRoom(room.id, { x: snap(nx, gridFeet), y: snap(ny, gridFeet) });
                  }}
                  onDragEnd={(evt) => {
                    if (tool !== 'select') return;
                    const nx = (evt.target.x() - plotPx.x) / scale;
                    const ny = (evt.target.y() - plotPx.y) / scale;
                    moveRoom(room.id, { x: snap(nx, gridFeet), y: snap(ny, gridFeet) });
                    endGesture();
                  }}
                  onTransformStart={() => {
                    if (tool !== 'select') return;
                    beginGesture();
                  }}
                  onTransformEnd={(evt) => {
                    if (tool !== 'select') return;
                    const node = evt.target as Konva.Rect;
                    const scaleX = node.scaleX();
                    const scaleY = node.scaleY();
                    node.scaleX(1);
                    node.scaleY(1);

                    const nx = (node.x() - plotPx.x) / scale;
                    const ny = (node.y() - plotPx.y) / scale;
                    const nw = (node.width() * scaleX) / scale;
                    const nh = (node.height() * scaleY) / scale;

                    resizeRoom(room.id, {
                      x: snap(nx, gridFeet),
                      y: snap(ny, gridFeet),
                      w: snap(nw, gridFeet),
                      h: snap(nh, gridFeet),
                    });
                    endGesture();
                  }}
                />

                <Group x={x} y={y} width={w} height={h} clipX={0} clipY={0} clipWidth={w} clipHeight={h} listening={false}>
                  <Text x={0} y={h/2 - (showDetails ? primaryFontSize : primaryFontSize/2)} width={w} align="center" text={String(room.type)} fontSize={primaryFontSize} fontStyle="bold" fill="#0f172a" stroke="#ffffff" strokeWidth={2} fillAfterStrokeEnabled />
                  {showDetails && (
                    <>
                      <Text x={0} y={h/2 + primaryFontSize * 0.2} width={w} align="center" text={`${room.w.toFixed(1)}' x ${room.h.toFixed(1)}'`} fontSize={secondaryFontSize} fill="#334155" stroke="#ffffff" strokeWidth={1.5} fillAfterStrokeEnabled />
                      {v && (
                        <Text
                          x={0}
                          y={h/2 + primaryFontSize * 0.2 + secondaryFontSize * 1.5}
                          width={w}
                          align="center"
                          text={`${v.zone} · ${v.status}`}
                          fontSize={secondaryFontSize * 0.9}
                          fill={v.status === 'good' ? '#166534' : v.status === 'conflict' ? '#991b1b' : '#475569'}
                          stroke="#ffffff" strokeWidth={1.5} fillAfterStrokeEnabled
                        />
                      )}
                    </>
                  )}
                </Group>

                {/* Draw 2D Windows aligned with walls */}
                {room.windows?.map((wData, index) => {
                    const ww = wData.width * scale;
                    // Standard window depicted as small rectangle straddling the wall
                    const winThick = 6;
                    let wx = x;
                    let wy = y;
                    let rot = 0;
                    
                    if (wData.wall === 'top') {
                        wx = x + wData.positionOffset * scale + w / 2 - ww / 2;
                        wy = y - winThick / 2;
                    } else if (wData.wall === 'bottom') {
                        wx = x + wData.positionOffset * scale + w / 2 - ww / 2;
                        wy = y + h - winThick / 2;
                    } else if (wData.wall === 'left') {
                        wx = x - winThick / 2;
                        wy = y + wData.positionOffset * scale + h / 2 - ww / 2;
                        rot = 90;
                        wy += ww; // adjust for rotation anchor 0,0
                    } else if (wData.wall === 'right') {
                         wx = x + w - winThick / 2;
                         wy = y + wData.positionOffset * scale + h / 2 - ww / 2;
                         rot = 90;
                         wy += ww;
                    }
                    
                    return (
                        <Rect
                             key={`win-${room.id}-${index}`}
                             x={wx} y={wy} width={ww} height={winThick} rotation={rot}
                             fill="#bae6fd" stroke="#0284c7" strokeWidth={1}
                        />
                    );
                })}

                {/* Draw 2D Furniture basic shapes */}
                {room.furniture?.map((f, index) => {
                    const fw = f.w * scale;
                    const fd = f.d * scale;
                    // Center them roughly in the room based on offset
                    const fx = x + w / 2 + (f.xOffset * scale) - fw / 2;
                    const fz = y + h / 2 + (f.zOffset * scale) - fd / 2;
                    
                    let fill = '#e2e8f0';
                    let label = '';
                    if (f.type === 'Bed') { fill = '#94a3b8'; label = 'Bed'; }
                    else if (f.type === 'Sofa') { fill = '#cbd5e1'; label = 'Sofa'; }
                    else if (f.type === 'DiningTable') { fill = '#d6d3d1'; label = 'Table'; }
                    else if (f.type === 'KitchenCounter') { fill = '#ffedd5'; label = 'Counter'; }

                    return (
                        <Group key={`furn-${room.id}-${index}`} x={fx} y={fz} rotation={f.rotation * (180/Math.PI)}>
                            <Rect width={fw} height={fd} fill={fill} cornerRadius={2} stroke="#64748b" strokeWidth={0.5} opacity={0.6} />
                             {showDetails && (
                                 <Text text={label} width={fw} height={fd} align="center" verticalAlign="middle" fontSize={8} fill="#475569" />
                             )}
                        </Group>
                    );
                })}

              </React.Fragment>
            );
          })}

          {/* Openings / entrances on this floor */}
          {openingsForFloor.map((opening) => renderOpening(opening))}

          <Transformer
            ref={(n) => {
              transformerRef.current = n;
            }}
            rotateEnabled={false}
            keepRatio={false}
            enabledAnchors={['top-left', 'top-right', 'bottom-left', 'bottom-right', 'middle-left', 'middle-right', 'top-center', 'bottom-center']}
            boundBoxFunc={(oldBox, newBox) => {
              // Minimum on-screen size for resize handles (~20px).
              if (newBox.width < 20 || newBox.height < 20) return oldBox;
              return newBox;
            }}
          />
        </Layer>
      </Stage>

      {/* Dynamic Compass Indicator overlay */}
      <div className="absolute top-4 right-4 z-20 flex flex-col items-center pointer-events-none drop-shadow-md bg-white/60 p-2 rounded-xl backdrop-blur-md">
        <div
            className="w-12 h-12 bg-white rounded-full shadow-inner border-[3px] border-slate-200 flex items-center justify-center transition-transform duration-700 relative mb-1"
            style={{ transform: `rotate(${getCompassRotation(effectiveProject.meta?.entranceZone as string | undefined)}deg)` }}
        >
            <div className="absolute -top-1 font-black text-rose-600 text-[10px] drop-shadow-sm">N</div>
            <div className="absolute -bottom-1 font-bold text-slate-400 text-[7px]">S</div>
            <div className="absolute -right-1 font-bold text-slate-400 text-[7px]">E</div>
            <div className="absolute -left-1 font-bold text-slate-400 text-[7px]">W</div>
            <CompassIcon size={20} className="text-slate-600" />
        </div>
        <span className="text-[9px] font-black mt-1 text-slate-600 uppercase tracking-widest bg-white/80 px-1.5 py-0.5 rounded border border-slate-200 shadow-sm">{(effectiveProject.meta?.entranceZone as string) || 'North'} Entry</span>
      </div>

      {/* Scale/Reference overlay */}
      <div className="absolute bottom-4 left-4 z-20 pointer-events-none drop-shadow-sm bg-white/80 backdrop-blur-md px-3 py-2 rounded-lg border border-slate-200">
        <div className="text-[10px] font-bold text-slate-600 mb-1">Scale: 5 ft</div>
        <div className="flex items-center">
          <div className="h-[4px] bg-slate-800 rounded-full" style={{ width: `${5 * scale}px` }} />
        </div>
      </div>

      {/* Zoom controls overlay – bottom-right, CAD-style */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute bottom-4 right-4 pointer-events-auto">
          <div className="flex items-center gap-1 px-2 py-1 rounded-xl border border-slate-200 bg-white/95 shadow-sm">
            <button
              type="button"
              title="Zoom out"
              onClick={() => applyZoom(zoom / 1.2, { x: size.w / 2, y: size.h / 2 })}
              className="px-2 py-1 rounded-lg hover:bg-slate-100 text-slate-700 text-xs font-semibold"
            >
              −
            </button>
            <span className="text-xs font-mono text-slate-600 min-w-[52px] text-center">
              {(zoom * 100).toFixed(0)}%
            </span>
            <button
              type="button"
              title="Zoom in"
              onClick={() => applyZoom(zoom * 1.2, { x: size.w / 2, y: size.h / 2 })}
              className="px-2 py-1 rounded-lg hover:bg-slate-100 text-slate-700 text-xs font-semibold"
            >
              +
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

