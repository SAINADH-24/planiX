'use client';

import React, { useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrthographicCamera, MapControls, Text, Edges } from '@react-three/drei';
import * as THREE from 'three';
import { Placement } from '@/lib/scoringEngine';
import { Dimensions, HouseLayout } from '@/lib/layoutEngine';
import { MeasurementUnit, formatLength, formatArea } from '@/lib/measurements';
import { formatArchitectural, formatArchitecturalSingle } from '@/lib/floorPlanReferences';
import { calculateStructure, StructuralData } from '@/lib/structuralEngine';
import { CompassIcon } from 'lucide-react';
import { Door } from '@/lib/scoringEngine';

interface TwoDPlanProps {
    houseLayout: HouseLayout;
    dimensions: Dimensions;
    unit: MeasurementUnit;
    floorIndex: number;
    /** Use architectural drawing style (B&W, dimension labels like 11'-0" x 11'-0") */
    referenceStyle?: boolean;
}

function getCompassRotation(entrance: string): number {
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

function ZoneIndicator({ zone, cx, cz }: { zone: string; cx: number; cz: number }) {
    return (
        <Text
            position={[cx, 0.5, cz]}
            rotation={[-Math.PI / 2, 0, 0]}
            fontSize={2}
            color="#94a3b8"
            anchorX="center"
            anchorY="middle"
            fillOpacity={0.4}
        >
            {zone}
        </Text>
    );
}

// Helper to draw a dashed curve for door swings
function DashedArc({ radius, startAngle, endAngle }: { radius: number; startAngle: number; endAngle: number }) {
    const line = useMemo(() => {
        const pts: THREE.Vector3[] = [];
        const segments = 16;
        for (let i = 0; i <= segments; i++) {
            const theta = startAngle + (endAngle - startAngle) * (i / segments);
            pts.push(new THREE.Vector3(Math.cos(theta) * radius, 0, Math.sin(theta) * radius));
        }
        const geom = new THREE.BufferGeometry().setFromPoints(pts);
        const mat = new THREE.LineDashedMaterial({ color: 0x64748b, dashSize: 0.2, gapSize: 0.15 });
        const l = new THREE.Line(geom, mat);
        l.computeLineDistances();
        return l;
    }, [radius, startAngle, endAngle]);

    return <primitive object={line} />;
}


function DoorSymbol2D({ door, roomWidth, roomDepth }: { door: Door, roomWidth: number, roomDepth: number }) {
    const wallThick = 0.5; // matching interior wall thickness
    const w = door.width;
    const hOff = door.positionOffset;

    // Calculate absolute position relative to room center
    let pos: [number, number, number] = [0, 0, 0];
    let rot: [number, number, number] = [0, 0, 0];

    // Standard draft mapping: Top is -Z, Bottom is +Z, Left is -X, Right is +X
    if (door.wall === 'top') {
        pos = [hOff, 0.6, -roomDepth / 2];
        rot = [0, 0, 0];
    } else if (door.wall === 'bottom') {
        pos = [hOff, 0.6, roomDepth / 2];
        rot = [0, Math.PI, 0];
    } else if (door.wall === 'left') {
        pos = [-roomWidth / 2, 0.6, hOff];
        rot = [0, Math.PI / 2, 0];
    } else if (door.wall === 'right') {
        pos = [roomWidth / 2, 0.6, hOff];
        rot = [0, -Math.PI / 2, 0];
    }

    const swingDir = door.swingDirection === 'out' ? -1 : 1;
    const hingeMult = door.hingeLeft ? -1 : 1;

    return (
        <group position={pos} rotation={rot}>
            {/* Small white block to "cut" the wall visually under the door */}
            <mesh position={[0, -0.1, 0]}>
                <boxGeometry args={[w, 1.2, wallThick + 0.1]} />
                <meshBasicMaterial color="#ffffff" />
            </mesh>

            {/* Base Door Types based on Reference Image */}
            {door.type === 'Single' && (
                <group position={[swingDir > 0 ? 0 : 0, 0, 0]}>
                    {/* Door Panel */}
                    <mesh position={[(w / 2) * hingeMult, 0, (w / 2) * swingDir]} rotation={[0, hingeMult * swingDir * Math.PI / 4, 0]}>
                        <boxGeometry args={[w, 0.1, 0.1]} />
                        <meshBasicMaterial color="#1e293b" />
                    </mesh>
                    {/* Swing Arc */}
                    <group position={[-w / 2 * hingeMult, 0, 0]}>
                        <DashedArc
                            radius={w}
                            startAngle={swingDir > 0 ? (door.hingeLeft ? 0 : Math.PI) : (door.hingeLeft ? Math.PI : 0)}
                            endAngle={swingDir > 0 ? (door.hingeLeft ? Math.PI / 2 : Math.PI / 2) : (door.hingeLeft ? -Math.PI / 2 : -Math.PI / 2)}
                        />
                    </group>
                </group>
            )}

            {door.type === 'Double' && (
                <group>
                    {/* Left Panel */}
                    <mesh position={[-w / 4, 0, (w / 4) * swingDir]} rotation={[0, -swingDir * Math.PI / 4, 0]}>
                        <boxGeometry args={[w / 2, 0.1, 0.1]} />
                        <meshBasicMaterial color="#1e293b" />
                    </mesh>
                    {/* Right Panel */}
                    <mesh position={[w / 4, 0, (w / 4) * swingDir]} rotation={[0, swingDir * Math.PI / 4, 0]}>
                        <boxGeometry args={[w / 2, 0.1, 0.1]} />
                        <meshBasicMaterial color="#1e293b" />
                    </mesh>
                </group>
            )}

            {door.type === 'Sliding' && (
                <group>
                    {/* Two overlapping tracks */}
                    <mesh position={[-w / 4, 0, 0.1]}>
                        <boxGeometry args={[w / 2 + 0.2, 0.1, 0.15]} />
                        <meshBasicMaterial color="#1e293b" />
                    </mesh>
                    <mesh position={[w / 4, 0, -0.1]}>
                        <boxGeometry args={[w / 2 + 0.2, 0.1, 0.15]} />
                        <meshBasicMaterial color="#1e293b" />
                    </mesh>
                    {/* Arrow (simplified as text or basic lines segment) */}
                    <Text position={[0, 0, 0.5]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.6} color="#0f172a">→</Text>
                </group>
            )}

            {door.type === 'Bifold' && (
                <group>
                    {/* ^ shape */}
                    <mesh position={[-w / 4, 0, swingDir * 0.4]} rotation={[0, Math.PI / 6, 0]}>
                        <boxGeometry args={[w / 2, 0.1, 0.1]} />
                        <meshBasicMaterial color="#1e293b" />
                    </mesh>
                    <mesh position={[w / 4, 0, swingDir * 0.4]} rotation={[0, -Math.PI / 6, 0]}>
                        <boxGeometry args={[w / 2, 0.1, 0.1]} />
                        <meshBasicMaterial color="#1e293b" />
                    </mesh>
                </group>
            )}

            {(door.type === 'Open') && (
                <group>
                    {/* Just dashed line showing boundary */}
                    <mesh position={[0, 0, 0]}>
                        <boxGeometry args={[w, 0.1, 0.1]} />
                        <meshBasicMaterial color="#cbd5e1" />
                    </mesh>
                </group>
            )}

            {/* Label (D1, SD1 etc) */}
            <Text position={[0, 0, swingDir > 0 ? 1 : -1]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.6} color="#ef4444" anchorX="center">
                {door.type === 'Sliding' ? 'SD' : door.type === 'Double' ? 'DD' : 'D'}
            </Text>
        </group>
    );
}

export function TwoDPlan({ houseLayout, dimensions, unit, floorIndex, referenceStyle = true }: TwoDPlanProps) {
    const floor = houseLayout.floors[floorIndex];
    const structure: StructuralData = useMemo(() => calculateStructure(dimensions, houseLayout), [dimensions, houseLayout]);

    if (!floor) return null;

    const { width, length } = dimensions;

    // Cell size calculation
    const cellW = width / 3;
    const cellL = length / 3;
    const totalArea = width * length;

    return (
        <div className={`w-full h-full relative rounded-xl overflow-hidden flex flex-col p-2 ${referenceStyle ? 'border-2 border-slate-900 bg-white' : 'border bg-white'}`}>

            {/* Title - Reference style matches architectural drawings */}
            {referenceStyle && (
                <div className="absolute top-2 left-1/2 -translate-x-1/2 z-20 text-sm font-bold text-slate-900 uppercase tracking-widest">
                    Floor Plan
                </div>
            )}

            {/* Top Bar with structural data */}
            <div className="absolute top-4 left-4 right-4 flex justify-between items-center text-xs font-semibold text-slate-500 z-10 bg-white/80 p-2 rounded shadow-sm backdrop-blur border border-slate-100">
                <div className="flex gap-4">
                    <span>Floor: {floorIndex === 0 ? 'Ground' : floorIndex}</span>
                    <span>Structure: {structure.pillarCount} Pillars</span>
                </div>
                <div>
                    Total Area: <span className="text-amber-600 font-bold">{formatArea(totalArea, unit === 'Feet' ? 'Sqft' : unit === 'Meter' ? 'Sqm' : 'SqYard')}</span>
                </div>
            </div>

            {/* Scale Info */}
            <div className="absolute top-16 left-4 z-10 text-[10px] text-slate-400 bg-white/70 px-2 py-1 flex flex-col rounded backdrop-blur border border-slate-100/50">
                <span>Left Click: Pan</span>
                <span>Scroll: Zoom</span>
            </div>

            {/* WebGL Canvas View */}
            <div className="w-full flex-1 min-h-[400px]">
                <Canvas>
                    <OrthographicCamera makeDefault position={[0, 100, 0]} zoom={20} near={0.1} far={1000} />

                    {/* MapControls enforces top-down 2D pan/zoom naturally */}
                    <MapControls enableRotate={false} enableDamping dampingFactor={0.05} />

                    <ambientLight intensity={1} />

                    {/* Base Plot Background - white for reference style */}
                    <mesh position={[0, -0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                        <planeGeometry args={[width, length]} />
                        <meshBasicMaterial color={referenceStyle ? "#ffffff" : "#f8fafc"} />
                        <Edges scale={1} threshold={15} color={referenceStyle ? "#0f172a" : "#94a3b8"} />
                    </mesh>

                    {/* Vastu Zone Markers - hidden in reference style for cleaner architectural look */}
                    {!referenceStyle && (
                    <group position={[0, -0.05, 0]}>
                        <ZoneIndicator zone="North-West\n(Vayu)" cx={-cellW} cz={-cellL} />
                        <ZoneIndicator zone="North\n(Kubera)" cx={0} cz={-cellL} />
                        <ZoneIndicator zone="North-East\n(Ishanya)" cx={cellW} cz={-cellL} />

                        <ZoneIndicator zone="West\n(Varuna)" cx={-cellW} cz={0} />
                        <ZoneIndicator zone="Center\n(Brahmasthan)" cx={0} cz={0} />
                        <ZoneIndicator zone="East\n(Indra)" cx={cellW} cz={0} />

                        <ZoneIndicator zone="South-West\n(Nairutya)" cx={-cellW} cz={cellL} />
                        <ZoneIndicator zone="South\n(Yama)" cx={0} cz={cellL} />
                        <ZoneIndicator zone="South-East\n(Agni)" cx={cellW} cz={cellL} />
                    </group>
                    )}

                    {/* Outer Boundary Wall (Thick) - black outline for reference style */}
                    <mesh position={[0, 0.2, 0]}>
                        <boxGeometry args={[width, 0.4, length]} />
                        <meshBasicMaterial color={referenceStyle ? "#ffffff" : "#ffffff"} />
                        <Edges scale={1} color="#0f172a" threshold={15} />
                    </mesh>

                    {/* Rooms representation */}
                    {floor.placements.map((p: Placement, i: number) => {
                        if (p.room === 'Empty' || !p.bounds) return null;

                        const { x: cx, z: cz, w: rw, d: rd } = p.bounds;

                        // Architectural wall thickness (e.g. 0.5 units) for internal partitions
                        const wallThickness = 0.5;

                        // Reference style: B&W like architectural drawings; otherwise colored
                        const fill = referenceStyle
                            ? '#ffffff'
                            : p.room === 'Stairs' ? '#e2e8f0' : ['Passage', 'Corridor', 'Storage'].includes(p.room as string) ? '#f1f5f9' : '#e0f2fe';
                        const stroke = referenceStyle ? '#0f172a' : '#0284c7';

                        return (
                            <group key={i} position={[cx, 0, cz]}>
                                {/* Inner Partition "Wall" shape forming the room */}
                                <mesh position={[0, 0.5, 0]}>
                                    <boxGeometry args={[rw, 1, rd]} />
                                    <meshBasicMaterial color={fill} transparent opacity={0.6} />
                                    {/* Thin border line resembling architectural interior walls */}
                                    <Edges scale={1} color={stroke} threshold={20} />
                                </mesh>

                                {/* Background block underneath for actual wall thickness look without overlapping issues */}
                                <mesh position={[0, 0.4, 0]}>
                                    <boxGeometry args={[rw - wallThickness, 1.1, rd - wallThickness]} />
                                    <meshBasicMaterial color={fill} />
                                </mesh>

                                {/* Room Label */}
                                <Text
                                    position={[0, 1.2, -1]}
                                    rotation={[-Math.PI / 2, 0, 0]}
                                    fontSize={1.5}
                                    fontWeight="bold"
                                    color="#0f172a"
                                    anchorX="center"
                                    anchorY="middle"
                                >
                                    {p.room}
                                </Text>

                                {/* Room Dimensions - architectural format (11'-0" x 11'-0") in reference style */}
                                <Text
                                    position={[0, 1.2, 1]}
                                    rotation={[-Math.PI / 2, 0, 0]}
                                    fontSize={1}
                                    color={referenceStyle ? "#1e293b" : "#475569"}
                                    anchorX="center"
                                    anchorY="middle"
                                >
                                    {referenceStyle && unit === 'Feet'
                                        ? formatArchitectural(rw, rd, 'Feet')
                                        : `${formatLength(rw, unit)} x ${formatLength(rd, unit)}`}
                                </Text>

                                {/* Render precise Door Symbols */}
                                {p.doors?.map((d, dIdx) => (
                                    <DoorSymbol2D key={`door-${i}-${dIdx}`} door={d} roomWidth={rw} roomDepth={rd} />
                                ))}
                            </group>
                        );
                    })}

                    {/* External boundaries dimensions - architectural format (30'-0") in reference style */}
                    <Text position={[0, 0.5, -length / 2 - 2]} rotation={[-Math.PI / 2, 0, 0]} fontSize={2} color="#1e293b" anchorX="center" anchorY="middle">
                        {referenceStyle && unit === 'Feet' ? formatArchitecturalSingle(width) : formatLength(width, unit)}
                    </Text>
                    <Text position={[-width / 2 - 2, 0.5, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 2]} fontSize={2} color="#1e293b" anchorX="center" anchorY="middle">
                        {referenceStyle && unit === 'Feet' ? formatArchitecturalSingle(length) : formatLength(length, unit)}
                    </Text>

                </Canvas>
            </div>

            {/* Architectural Symbol Legend Panel */}
            <div className="absolute bottom-4 right-4 z-20 bg-white/90 backdrop-blur-md p-3 rounded-lg border border-slate-200 shadow-xl pointer-events-none w-48">
                <h4 className="font-bold text-xs text-slate-800 border-b border-slate-200 pb-1 mb-2">Architectural Legend</h4>
                <div className="flex flex-col gap-2 text-[10px] text-slate-600">
                    <div className="flex items-center gap-2">
                        <div className="w-6 h-6 border flex items-center justify-center bg-slate-50"><span className="text-rose-500 font-bold">D</span></div>
                        <span>Single Door (Swing)</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="w-6 h-6 border flex items-center justify-center bg-slate-50"><span className="text-rose-500 font-bold">DD</span></div>
                        <span>Double Door</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="w-6 h-6 border flex items-center justify-center bg-slate-50"><span className="text-rose-500 font-bold">SD</span></div>
                        <span>Sliding Door</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="w-6 h-6 border flex items-center justify-center bg-slate-50"><span className="text-rose-500 font-bold">^</span></div>
                        <span>Bifold / Closet</span>
                    </div>
                </div>
            </div>

            {/* Dynamic Compass Indicator overlay */}
            <div className="absolute top-16 right-4 z-20 flex flex-col items-center pointer-events-none drop-shadow-md bg-white/60 p-2 rounded-xl backdrop-blur-md">
                <div
                    className="w-14 h-14 bg-white rounded-full shadow-inner border-[3px] border-slate-200 flex items-center justify-center transition-transform duration-700 relative mb-1"
                    style={{ transform: `rotate(${getCompassRotation(floor.entranceZone)}deg)` }}
                >
                    <div className="absolute -top-1 font-black text-rose-600 text-[11px] drop-shadow-sm">N</div>
                    <div className="absolute -bottom-1 font-bold text-slate-400 text-[8px]">S</div>
                    <div className="absolute -right-1 font-bold text-slate-400 text-[8px]">E</div>
                    <div className="absolute -left-1 font-bold text-slate-400 text-[8px]">W</div>
                    <CompassIcon size={24} strokeWidth={1.5} className="text-slate-600" />
                </div>
                <span className="text-[10px] font-black mt-1 text-slate-600 uppercase tracking-widest bg-white/80 px-2 py-0.5 rounded border border-slate-200 shadow-sm">{floor.entranceZone} Entry</span>
            </div>

        </div>
    );
}

