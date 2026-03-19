'use client';

import React, { useRef, useMemo, useState, useEffect } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Text, Grid, Ring } from '@react-three/drei';
import * as THREE from 'three';
import type { Dimensions, HouseLayout } from '@/lib/layoutEngine';
import { calculateStructure } from '@/lib/structuralEngine';
import { VastuZone, vastuKnowledgeGraph, RoomType } from '@/lib/vastuKnowledge';
import { Door, Placement } from '@/lib/scoringEngine';
import { RulerIcon, ViewIcon, Settings2Icon, RotateCcwIcon, RefreshCwIcon, ChevronDownIcon, GripHorizontalIcon, EyeOffIcon } from 'lucide-react';
import type { Project } from '@/lib/editor/types';
import { projectToHouseLayout } from '@/lib/editor/to3D';

interface ThreeDHouseProps {
    layout?: HouseLayout;
    project?: Project;
    dimensions?: Dimensions;
}

function getRoomColor(room: RoomType, zone: VastuZone): string {
    if (room === 'Empty') return '#ffffff'; // Transparent or white
    const rules = vastuKnowledgeGraph[zone];
    if (rules.best_for.includes(room)) return '#4ade80'; // Green-400
    if (rules.neutral.includes(room)) return '#facc15'; // Yellow-400
    if (rules.avoid.includes(room)) return '#f87171'; // Red-400
    return '#94a3b8'; // Slate-400
}

function GroundCompass() {
    return (
        <group position={[0, -0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <Ring args={[22, 22.5, 64]}>
                <meshBasicMaterial color="#94a3b8" transparent opacity={0.4} />
            </Ring>
            <Ring args={[24, 24.2, 64]}>
                <meshBasicMaterial color="#cbd5e1" transparent opacity={0.2} />
            </Ring>
            <Text position={[0, -23, 0]} fontSize={2} color="#ef4444" anchorX="center" anchorY="middle" rotation={[0, 0, 0]}>N</Text>
            <Text position={[0, 23, 0]} fontSize={2} color="#64748b" anchorX="center" anchorY="middle" rotation={[0, 0, 0]}>S</Text>
            <Text position={[23, 0, 0]} fontSize={2} color="#64748b" anchorX="center" anchorY="middle" rotation={[0, 0, 0]}>E</Text>
            <Text position={[-23, 0, 0]} fontSize={2} color="#64748b" anchorX="center" anchorY="middle" rotation={[0, 0, 0]}>W</Text>
        </group>
    );
}

function FloatingDirectionMarkers() {
    // Standard floating markers around the model
    const markers = [
        { label: 'North-West\n(Vayu)', pos: [-18, 5, -18] as [number, number, number] },
        { label: 'North\n(Kubera)', pos: [0, 5, -18] as [number, number, number] },
        { label: 'North-East\n(Ishanya)', pos: [18, 5, -18] as [number, number, number] },
        { label: 'West\n(Varuna)', pos: [-18, 5, 0] as [number, number, number] },
        { label: 'East\n(Indra)', pos: [18, 5, 0] as [number, number, number] },
        { label: 'South-West\n(Nairutya)', pos: [-18, 5, 18] as [number, number, number] },
        { label: 'South\n(Yama)', pos: [0, 5, 18] as [number, number, number] },
        { label: 'South-East\n(Agni)', pos: [18, 5, 18] as [number, number, number] },
    ];

    const { camera } = useThree();
    const refGroup = useRef<THREE.Group>(null);

    useFrame(() => {
        // Billboard effect: Make text always face the camera
        if (refGroup.current) {
            refGroup.current.children.forEach(child => {
                child.quaternion.copy(camera.quaternion);
            });
        }
    });

    return (
        <group ref={refGroup}>
            {markers.map((m, i) => (
                <Text key={i} position={m.pos} fontSize={1.2} color="#475569" outlineWidth={0.05} outlineColor="#ffffff" anchorX="center" anchorY="middle" textAlign="center">
                    {m.label}
                </Text>
            ))}
        </group>
    );
}

// Animated 3D Door Component
function Door3D({ door, roomWidth, roomDepth, wallHeight }: { door: Door, roomWidth: number, roomDepth: number, wallHeight: number }) {
    const w = door.width;
    const hOff = door.positionOffset;
    const wallThick = 0.2;
    const doorHeight = 2.0; // standard 3D door height
    const [isOpen, setIsOpen] = useState(false);

    // Calculate wall position mapping
    let pos: [number, number, number] = [0, 0, 0];
    let rot: [number, number, number] = [0, 0, 0];

    // Top is -Z, Bottom is +Z, Left is -X, Right is +X
    if (door.wall === 'top') {
        pos = [hOff, 0, -roomDepth / 2];
        rot = [0, 0, 0];
    } else if (door.wall === 'bottom') {
        pos = [hOff, 0, roomDepth / 2];
        rot = [0, Math.PI, 0];
    } else if (door.wall === 'left') {
        pos = [-roomWidth / 2, 0, hOff];
        rot = [0, Math.PI / 2, 0];
    } else if (door.wall === 'right') {
        pos = [roomWidth / 2, 0, hOff];
        rot = [0, -Math.PI / 2, 0];
    }

    const swingDir = door.swingDirection === 'out' ? -1 : 1;
    const hingeMult = door.hingeLeft ? -1 : 1;

    // References for animations
    const hingeRef = useRef<THREE.Group>(null);
    const leftHingeRef = useRef<THREE.Group>(null);
    const rightHingeRef = useRef<THREE.Group>(null);
    const slideLeftRef = useRef<THREE.Mesh>(null);
    const slideRightRef = useRef<THREE.Mesh>(null);

    useFrame((state, delta) => {
        const speed = 4;
        if (door.type === 'Single' && hingeRef.current) {
            const targetRot = isOpen ? hingeMult * swingDir * Math.PI / 2 : 0;
            hingeRef.current.rotation.y = THREE.MathUtils.damp(hingeRef.current.rotation.y, targetRot, speed, delta);
        } else if (door.type === 'Double' && leftHingeRef.current && rightHingeRef.current) {
            const targetRotL = isOpen ? -swingDir * Math.PI / 2 : 0;
            const targetRotR = isOpen ? swingDir * Math.PI / 2 : 0;
            leftHingeRef.current.rotation.y = THREE.MathUtils.damp(leftHingeRef.current.rotation.y, targetRotL, speed, delta);
            rightHingeRef.current.rotation.y = THREE.MathUtils.damp(rightHingeRef.current.rotation.y, targetRotR, speed, delta);
        } else if (door.type === 'Bifold' && leftHingeRef.current && rightHingeRef.current) {
            const targetFoldL = isOpen ? Math.PI / 2 : 0;
            const targetFoldR = isOpen ? -Math.PI / 2 : 0;
            leftHingeRef.current.rotation.y = THREE.MathUtils.damp(leftHingeRef.current.rotation.y, targetFoldL, speed, delta);
            rightHingeRef.current.rotation.y = THREE.MathUtils.damp(rightHingeRef.current.rotation.y, targetFoldR, speed, delta);
        } else if (door.type === 'Sliding' && slideLeftRef.current && slideRightRef.current) {
            const targetSlideL = isOpen ? -w / 2 : -w / 4;
            const targetSlideR = isOpen ? w / 2 : w / 4;
            slideLeftRef.current.position.x = THREE.MathUtils.damp(slideLeftRef.current.position.x, targetSlideL, speed, delta);
            slideRightRef.current.position.x = THREE.MathUtils.damp(slideRightRef.current.position.x, targetSlideR, speed, delta);
        }
    });

    const toggle = (e: React.PointerEvent | React.MouseEvent) => { e.stopPropagation(); setIsOpen(!isOpen); };

    return (
        <group position={pos} rotation={rot}>
            {/* The Empty Cutout / Header above the door */}
            <mesh position={[0, doorHeight + (wallHeight - doorHeight) / 2, 0]} castShadow receiveShadow>
                <boxGeometry args={[w, wallHeight - doorHeight, wallThick]} />
                <meshStandardMaterial color="#ffffff" transparent opacity={0.6} />
            </mesh>

            {(door.type === 'Single') && (
                <group position={[swingDir > 0 ? 0 : 0, doorHeight / 2, 0]} onClick={toggle}>
                    {/* Hinge point */}
                    <group ref={hingeRef} position={[-w / 2 * hingeMult, 0, 0]}>
                        <mesh position={[(w / 2) * hingeMult, 0, 0]} castShadow receiveShadow>
                            <boxGeometry args={[w, doorHeight, 0.05]} />
                            <meshStandardMaterial color="#78350f" /> {/* Wood color */}
                        </mesh>
                    </group>
                </group>
            )}

            {door.type === 'Double' && (
                <group position={[0, doorHeight / 2, 0]} onClick={toggle}>
                    <group ref={leftHingeRef} position={[-w / 2, 0, 0]}>
                        <mesh position={[w / 4, 0, 0]} castShadow receiveShadow>
                            <boxGeometry args={[w / 2, doorHeight, 0.05]} />
                            <meshStandardMaterial color="#78350f" />
                        </mesh>
                    </group>
                    <group ref={rightHingeRef} position={[w / 2, 0, 0]}>
                        <mesh position={[-w / 4, 0, 0]} castShadow receiveShadow>
                            <boxGeometry args={[w / 2, doorHeight, 0.05]} />
                            <meshStandardMaterial color="#78350f" />
                        </mesh>
                    </group>
                </group>
            )}

            {door.type === 'Sliding' && (
                <group position={[0, doorHeight / 2, 0]} onClick={toggle}>
                    {/* Glass styling for sliding doors */}
                    <mesh ref={slideLeftRef} position={[-w / 4, 0, 0.03]} castShadow receiveShadow>
                        <boxGeometry args={[w / 2 + 0.05, doorHeight, 0.04]} />
                        <meshStandardMaterial color="#e0f2fe" transparent opacity={0.5} roughness={0.1} metalness={0.8} />
                    </mesh>
                    <mesh ref={slideRightRef} position={[w / 4, 0, -0.03]} castShadow receiveShadow>
                        <boxGeometry args={[w / 2 + 0.05, doorHeight, 0.04]} />
                        <meshStandardMaterial color="#e0f2fe" transparent opacity={0.5} roughness={0.1} metalness={0.8} />
                    </mesh>
                </group>
            )}

            {door.type === 'Bifold' && (
                <group position={[0, doorHeight / 2, 0]} onClick={toggle}>
                    <group ref={leftHingeRef} position={[-w / 2, 0, 0]}>
                        <mesh position={[w / 4, 0, 0]} castShadow receiveShadow>
                            <boxGeometry args={[w / 2, doorHeight, 0.05]} />
                            <meshStandardMaterial color="#cbd5e1" /> {/* White/Plastic Closet color */}
                        </mesh>
                    </group>
                    <group ref={rightHingeRef} position={[w / 2, 0, 0]}>
                        <mesh position={[-w / 4, 0, 0]} castShadow receiveShadow>
                            <boxGeometry args={[w / 2, doorHeight, 0.05]} />
                            <meshStandardMaterial color="#cbd5e1" />
                        </mesh>
                    </group>
                </group>
            )}
        </group>
    );
}

// Simple Furniture Components
function Furniture3D({ type, w, d, roomHeight }: { type: string, w: number, d: number, roomHeight: number }) {
    if (type === 'Bed') {
        const bedH = 0.5;
        const headH = 1.0;
        return (
            <group position={[0, bedH / 2, 0]}>
                {/* Mattress/Frame */}
                <mesh castShadow receiveShadow>
                     <boxGeometry args={[w, bedH, d]} />
                     <meshStandardMaterial color="#e2e8f0" />
                </mesh>
                {/* Headboard */}
                <mesh position={[0, headH / 2 - bedH / 2, -d / 2 + 0.1]} castShadow receiveShadow>
                     <boxGeometry args={[w, headH, 0.2]} />
                     <meshStandardMaterial color="#94a3b8" />
                </mesh>
            </group>
        );
    }
    if (type === 'Sofa') {
         const seatH = 0.4;
         const backH = 0.9;
         const seatD = d * 0.7;
         return (
             <group position={[0, seatH / 2, 0]}>
                 {/* Seat */}
                 <mesh position={[0, 0, d / 2 - seatD / 2]} castShadow receiveShadow>
                     <boxGeometry args={[w, seatH, seatD]} />
                     <meshStandardMaterial color="#cbd5e1" />
                 </mesh>
                 {/* Backrest */}
                 <mesh position={[0, backH / 2 - seatH / 2, -d / 2 + (d - seatD) / 2]} castShadow receiveShadow>
                     <boxGeometry args={[w, backH, d - seatD]} />
                     <meshStandardMaterial color="#94a3b8" />
                 </mesh>
             </group>
         );
    }
    if (type === 'DiningTable') {
        const tableH = 0.75;
        return (
            <group position={[0, tableH / 2, 0]}>
                {/* Table Top */}
                <mesh position={[0, tableH / 2 - 0.05, 0]} castShadow receiveShadow>
                    <boxGeometry args={[w, 0.1, d]} />
                    <meshStandardMaterial color="#d6d3d1" /> {/* wood-like grey */}
                </mesh>
                {/* Center Pillar Support (Mock) */}
                <mesh position={[0, 0, 0]} castShadow receiveShadow>
                    <boxGeometry args={[0.3, tableH - 0.1, 0.3]} />
                    <meshStandardMaterial color="#78716c" />
                </mesh>
            </group>
        );
    }
    if (type === 'KitchenCounter') {
        const counterH = 0.9;
        return (
           <group position={[0, counterH / 2, 0]}>
               <mesh castShadow receiveShadow>
                   <boxGeometry args={[w, counterH, d]} />
                   <meshStandardMaterial color="#cbd5e1" />
               </mesh>
           </group>
        );
    }
    return null;
}

function RoomBlock({ placement, floorIndex, showDimensions }: { placement: Placement, floorIndex: number, showDimensions: boolean }) {
    const color = getRoomColor(placement.room as RoomType, placement.zone);

    // Empty center should be flat or just grid
    if (placement.room === 'Empty' || !placement.bounds) return null;

    const floorHeight = 3; // Height multiplier for Y axis
    const baseY = floorIndex * floorHeight;
    const wallHeight = 2.8;
    const wallThick = 0.2;
    const midY = wallHeight / 2;

    const { x: cx, z: cz, w: rw, d: rd } = placement.bounds;

    // Wall generation with door cutouts
    // We break the solid walls into segments if there are doors, or just draw solid if no doors on that side.
    // For simplicity of this visualizer, since doors are currently centered, we can split walls into two halves around the door.
    // Or, because we draw the wall header inside Door3D, we just draw the side segments if there's a door.

    const getWallSegments = (wallSide: 'top' | 'bottom' | 'left' | 'right', length: number) => {
        const door = placement.doors?.find(d => d.wall === wallSide);
        if (!door) {
            return [{ w: length, offset: 0 }];
        }
        if (door.type === 'Open') {
            return []; // Open doorway - no wall segments
        }

        // Split wall around door
        const dw = door.width;
        // left side
        const leftLen = (length / 2) - (dw / 2);
        // right side
        const rightLen = (length / 2) - (dw / 2);

        return [
            { w: leftLen, offset: -length / 2 + leftLen / 2 }, // left block
            { w: rightLen, offset: length / 2 - rightLen / 2 } // right block
        ];
    };

    const topSegments = getWallSegments('top', rw);
    const bottomSegments = getWallSegments('bottom', rw);
    const leftSegments = getWallSegments('left', rd - 2 * wallThick);
    const rightSegments = getWallSegments('right', rd - 2 * wallThick);

    return (
        <group position={[cx, baseY, cz]}>
            {/* Wall Meshes with cutouts */}
            {topSegments.map((seg, i) => (
                <mesh key={`top-${i}`} position={[seg.offset, midY, -rd / 2 + wallThick / 2]} castShadow receiveShadow>
                    <boxGeometry args={[seg.w, wallHeight, wallThick]} />
                    <meshStandardMaterial color={color} transparent opacity={0.85} />
                </mesh>
            ))}
            {bottomSegments.map((seg, i) => (
                <mesh key={`bottom-${i}`} position={[seg.offset, midY, rd / 2 - wallThick / 2]} castShadow receiveShadow>
                    <boxGeometry args={[seg.w, wallHeight, wallThick]} />
                    <meshStandardMaterial color={color} transparent opacity={0.85} />
                </mesh>
            ))}
            {rightSegments.map((seg, i) => (
                <mesh key={`right-${i}`} position={[rw / 2 - wallThick / 2, midY, seg.offset]} castShadow receiveShadow>
                    <boxGeometry args={[wallThick, wallHeight, seg.w]} />
                    <meshStandardMaterial color={color} transparent opacity={0.85} />
                </mesh>
            ))}
            {leftSegments.map((seg, i) => (
                <mesh key={`left-${i}`} position={[-rw / 2 + wallThick / 2, midY, seg.offset]} castShadow receiveShadow>
                    <boxGeometry args={[wallThick, wallHeight, seg.w]} />
                    <meshStandardMaterial color={color} transparent opacity={0.85} />
                </mesh>
            ))}

            {/* Render 3D Doors */}
            {placement.doors?.map((d, i) => (
                <Door3D key={`door-${i}`} door={d} roomWidth={rw} roomDepth={rd} wallHeight={wallHeight} />
            ))}

            {/* Render 3D Windows */}
            {placement.windows?.map((wData, i) => {
                 const ww = wData.width;
                 const wh = 1.2;
                 const wy = midY; // vertical center for windows
                 
                 let wp: [number, number, number] = [0, wy, 0];
                 let wr: [number, number, number] = [0, 0, 0];
                 const hOff = wData.positionOffset;
                 
                 if (wData.wall === 'top') { wp = [hOff, wy, -rd / 2]; }
                 else if (wData.wall === 'bottom') { wp = [hOff, wy, rd / 2]; wr = [0, Math.PI, 0]; }
                 else if (wData.wall === 'left') { wp = [-rw / 2, wy, hOff]; wr = [0, Math.PI / 2, 0]; }
                 else if (wData.wall === 'right') { wp = [rw / 2, wy, hOff]; wr = [0, -Math.PI / 2, 0]; }
                 
                 return (
                     <group key={`window-${i}`} position={wp} rotation={wr}>
                         {/* Simple Window Glass */}
                         <mesh castShadow receiveShadow>
                             <boxGeometry args={[ww, wh, 0.05]} />
                             <meshStandardMaterial color="#bae6fd" transparent opacity={0.6} roughness={0.1} metalness={0.9} />
                         </mesh>
                         {/* Top and bottom frame cutouts already mostly implied by wall rendering gaps, 
                             but here we just place the glass for aesthetic purposes as windows usually sit inside openings */}
                     </group>
                 );
            })}

            {/* Render 3D Mock Furniture */}
            {placement.furniture?.map((f, i) => (
                 <group key={`furn-${i}`} position={[f.xOffset, 0, f.zOffset]} rotation={[0, f.rotation, 0]}>
                     <Furniture3D type={f.type} w={f.w} d={f.d} roomHeight={wallHeight} />
                 </group>
            ))}

            {/* Label */}
            <Text
                position={[0, 0.5, 0]}
                fontSize={1.2}
                color="#1f2937"
                anchorX="center"
                anchorY="middle"
                rotation={[-Math.PI / 2, 0, 0]} // Face up
            >
                {placement.room}
            </Text>

            {/* Floating Dimension Label */}
            {showDimensions && (
                <Text
                    position={[0, wallHeight + 0.5, 0]}
                    fontSize={0.8}
                    color="#0f172a"
                    outlineWidth={0.04}
                    outlineColor="#ffffff"
                    anchorX="center"
                    anchorY="middle"
                >
                    {`${rw.toFixed(1)}' x ${rd.toFixed(1)}'`}
                </Text>
            )}
        </group>
    );
}

function CameraController({ topView, autoRotate, resetFlag, walkthroughPos }: { topView: boolean, autoRotate: boolean, resetFlag: number, walkthroughPos: THREE.Vector3 | null }) {
    const controlsRef = useRef<React.ComponentRef<typeof OrbitControls> | null>(null);
    const { camera } = useThree();

    const focusTarget = useRef<THREE.Vector3>(new THREE.Vector3(0, 0, 0));
    const cameraPosTarget = useRef<THREE.Vector3>(new THREE.Vector3(25, 20, 25));
    const animating = useRef(false);

    useEffect(() => {
        if (walkthroughPos) {
            cameraPosTarget.current.set(walkthroughPos.x + 2, 1.5, walkthroughPos.z + 2);
            focusTarget.current.set(0, 1.5, 0); // look at center
        } else if (topView) {
            cameraPosTarget.current.set(0, 40, 0); // Top Down
            focusTarget.current.set(0, 0, 0);
        } else {
            cameraPosTarget.current.set(25, 20, 25); // Isometric
            focusTarget.current.set(0, 0, 0);
        }
        animating.current = true;
    }, [topView, resetFlag, walkthroughPos]);

    useFrame(() => {
        if (!controlsRef.current) return;

        if (animating.current) {
            camera.position.lerp(cameraPosTarget.current, 0.05);
            controlsRef.current.target.lerp(focusTarget.current, 0.05);

            if (camera.position.distanceTo(cameraPosTarget.current) < 0.5) {
                animating.current = false;
            }
        }

        controlsRef.current.update();
    });

    return (
        <OrbitControls
            ref={controlsRef}
            makeDefault
            minDistance={walkthroughPos ? 0.1 : 5}
            maxDistance={100}
            maxPolarAngle={walkthroughPos ? Math.PI : Math.PI / 2 - 0.05} // allow looking around in walkthrough
            autoRotate={autoRotate && !walkthroughPos}
            autoRotateSpeed={1.5}
            enableDamping={true}
            dampingFactor={0.05}
            enablePan={!walkthroughPos}
            enableZoom={true}
            screenSpacePanning={true}
        />
    );
}

interface ControlDashboardProps {
    topView: boolean;
    setTopView: (v: boolean) => void;
    showDimensions: boolean;
    setShowDimensions: (v: boolean) => void;
    autoRotate: boolean;
    setAutoRotate: (v: boolean) => void;
    showRoof: boolean;
    setShowRoof: (v: boolean) => void;
    onResetCamera: () => void;
}

function ControlDashboard({
    topView, setTopView,
    showDimensions, setShowDimensions,
    autoRotate, setAutoRotate,
    showRoof, setShowRoof,
    onResetCamera
}: ControlDashboardProps) {
    const [isExpanded, setIsExpanded] = useState(true);
    const [position, setPosition] = useState({ x: 20, y: 20 });
    const [isDragging, setIsDragging] = useState(false);
    const dragStartRef = useRef({ x: 0, y: 0, startPosX: 0, startPosY: 0 });

    const handlePointerDown = (e: React.PointerEvent) => {
        if ((e.target as HTMLElement).closest('.drag-cancel')) return;

        setIsDragging(true);
        dragStartRef.current = {
            x: e.clientX,
            y: e.clientY,
            startPosX: position.x,
            startPosY: position.y
        };
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
    };

    const handlePointerMove = (e: React.PointerEvent) => {
        if (!isDragging) return;
        const dx = e.clientX - dragStartRef.current.x;
        const dy = e.clientY - dragStartRef.current.y;

        const newX = Math.max(0, dragStartRef.current.startPosX + dx);
        const newY = Math.max(0, dragStartRef.current.startPosY + dy);

        setPosition({ x: newX, y: newY });
    };

    const handlePointerUp = (e: React.PointerEvent) => {
        setIsDragging(false);
        (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    };

    return (
        <div
            className="absolute z-50 flex flex-col bg-white/80 backdrop-blur-xl border border-white shadow-2xl rounded-2xl overflow-hidden transition-shadow"
            style={{
                left: position.x,
                top: position.y,
                width: 240,
                cursor: isDragging ? 'grabbing' : 'auto'
            }}
        >
            {/* Draggable Header */}
            <div
                className="bg-slate-800 text-white px-4 py-3 flex items-center justify-between cursor-grab active:cursor-grabbing select-none"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
            >
                <div className="flex items-center gap-2 pointer-events-none">
                    <Settings2Icon size={16} className="text-amber-400" />
                    <span className="font-bold text-sm tracking-wide">3D Controls</span>
                </div>

                {/* Drag Cancel elements (buttons) */}
                <div className="flex items-center gap-1 drag-cancel">
                    <GripHorizontalIcon size={16} className="text-slate-500 mr-1" />
                    <button
                        onClick={() => setIsExpanded(!isExpanded)}
                        className="p-1 hover:bg-slate-700 rounded-md transition-colors"
                    >
                        <ChevronDownIcon size={18} className={`transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`} />
                    </button>
                </div>
            </div>

            {/* Collapsible Body */}
            <div
                className={`flex flex-col gap-1 transition-all duration-300 ease-in-out origin-top border-t border-slate-200/50`}
                style={{
                    opacity: isExpanded ? 1 : 0,
                    height: isExpanded ? 'auto' : 0,
                    padding: isExpanded ? '12px' : '0 12px',
                    transform: isExpanded ? 'scaleY(1)' : 'scaleY(0)',
                    pointerEvents: isExpanded ? 'auto' : 'none'
                }}
            >
                {/* Toggles */}
                <button
                    onClick={() => setShowDimensions(!showDimensions)}
                    className={`flex items-center justify-between w-full p-2.5 rounded-xl text-sm font-semibold transition-all ${showDimensions ? 'bg-amber-100 text-amber-800' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'}`}
                >
                    <div className="flex items-center gap-2">
                        <RulerIcon size={16} className={showDimensions ? 'text-amber-600' : 'text-slate-400'} />
                        Dimensions
                    </div>
                    <div className={`w-8 h-4 rounded-full transition-colors relative ${showDimensions ? 'bg-amber-500' : 'bg-slate-300'}`}>
                        <div className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-all ${showDimensions ? 'left-4.5' : 'left-0.5'}`} />
                    </div>
                </button>

                <button
                    onClick={() => setTopView(!topView)}
                    className={`flex items-center justify-between w-full p-2.5 rounded-xl text-sm font-semibold transition-all ${topView ? 'bg-amber-100 text-amber-800' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'}`}
                >
                    <div className="flex items-center gap-2">
                        <ViewIcon size={16} className={topView ? 'text-amber-600' : 'text-slate-400'} />
                        Top View
                    </div>
                    <div className={`w-8 h-4 rounded-full transition-colors relative ${topView ? 'bg-amber-500' : 'bg-slate-300'}`}>
                        <div className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-all ${topView ? 'left-4.5' : 'left-0.5'}`} />
                    </div>
                </button>

                <button
                    onClick={() => setShowRoof(!showRoof)}
                    className={`flex items-center justify-between w-full p-2.5 rounded-xl text-sm font-semibold transition-all ${showRoof ? 'bg-amber-100 text-amber-800' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'}`}
                >
                    <div className="flex items-center gap-2">
                        <EyeOffIcon size={16} className={showRoof ? 'text-amber-600' : 'text-slate-400'} />
                        View Roof
                    </div>
                    <div className={`w-8 h-4 rounded-full transition-colors relative ${showRoof ? 'bg-amber-500' : 'bg-slate-300'}`}>
                        <div className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-all ${showRoof ? 'left-4.5' : 'left-0.5'}`} />
                    </div>
                </button>

                <div className="h-px bg-slate-200/50 my-1 w-full" />

                {/* Actions */}
                <button
                    onClick={() => setAutoRotate(!autoRotate)}
                    className={`flex items-center justify-center gap-2 w-full p-2.5 rounded-xl text-sm font-semibold transition-all border ${autoRotate ? 'border-amber-300 bg-amber-50 text-amber-700' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}
                >
                    <RotateCcwIcon size={16} className={`${autoRotate ? 'animate-spin-slow' : ''}`} />
                    {autoRotate ? 'Stop Rotation' : 'Auto Rotate'}
                </button>

                <button
                    onClick={onResetCamera}
                    className="flex items-center justify-center gap-2 w-full p-2.5 rounded-xl text-sm font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 hover:text-slate-900 transition-all active:scale-95 mt-1"
                >
                    <RefreshCwIcon size={16} />
                    Reset Camera
                </button>
            </div>
        </div>
    );
}

export function ThreeDHouse({ layout, project, dimensions }: ThreeDHouseProps) {
    const derived = useMemo(() => {
        if (project) return projectToHouseLayout(project);
        if (layout) return { layout, dimensions: dimensions ?? { width: 30, length: 30 } };
        return { layout: null as unknown as HouseLayout, dimensions: dimensions ?? { width: 30, length: 30 } };
    }, [dimensions, layout, project]);

    const effectiveLayout = derived.layout;
    const dims = useMemo(() => derived.dimensions, [derived.dimensions]);
    const structure = useMemo(() => calculateStructure(dims, effectiveLayout), [dims, effectiveLayout]);
    const maxFloorY = effectiveLayout.floors.length * 3;

    const [autoRotate, setAutoRotate] = useState(false);
    const [resetFlag, setResetFlag] = useState(0);
    const [showTransparentRoof, setShowTransparentRoof] = useState(false);
    const [showDimensions, setShowDimensions] = useState(false);
    const [walkthroughActive, setWalkthroughActive] = useState<boolean>(false);
    const [topView, setTopView] = useState(false);

    const handleResetCamera = () => {
        setResetFlag(f => f + 1);
        setWalkthroughActive(false);
        setTopView(false);
    };

    // Find the entrance bounds
    const entrancePlacement = effectiveLayout.floors[0].placements.find(p => p.zone === effectiveLayout.floors[0].entranceZone);
    const entranceBounds = entrancePlacement?.bounds;

    return (
        <div className="w-full h-full relative border border-gray-200 rounded-xl overflow-hidden shadow-inner bg-slate-50">

            {/* Draggable Mini Dashboard Component */}
            <ControlDashboard
                topView={topView} setTopView={setTopView}
                showDimensions={showDimensions} setShowDimensions={setShowDimensions}
                autoRotate={autoRotate} setAutoRotate={setAutoRotate}
                showRoof={showTransparentRoof} setShowRoof={setShowTransparentRoof}
                onResetCamera={handleResetCamera}
            />

            {/* Exit Walkthrough Fixed Button (if in walkthrough mode) */}
            {walkthroughActive && (
                <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20">
                    <button
                        onClick={() => setWalkthroughActive(false)}
                        className="px-6 py-3 bg-red-500 text-white rounded-full text-sm font-bold shadow-xl shadow-red-500/20 hover:bg-red-600 hover:scale-105 active:scale-95 transition-all animate-bounce"
                    >
                        Exit Walkthrough
                    </button>
                </div>
            )}

            {/* 3D Compass Indicator overlay */}
            <div className="absolute bottom-4 right-4 z-20 pointer-events-none bg-white/70 p-2 rounded-lg backdrop-blur shadow flex flex-col items-center">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{effectiveLayout.floors[0].entranceZone} Entry</span>
            </div>

            <Canvas shadows camera={{ position: [25, 20, 25], fov: 45 }}>
                {/* Lighting */}
                <ambientLight intensity={0.5} />
                <directionalLight
                    castShadow
                    position={[20, maxFloorY + 20, 10]}
                    intensity={1.5}
                    shadow-mapSize-width={1024}
                    shadow-mapSize-height={1024}
                />

                {/* Ground Framework */}
                <Grid
                    infiniteGrid
                    fadeDistance={100}
                    sectionColor="#94a3b8"
                    cellColor="#cbd5e1"
                    position={[0, -0.01, 0]}
                />
                <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, -0.05, 0]}>
                    <planeGeometry args={[100, 100]} />
                    <meshStandardMaterial color="#f8fafc" />
                </mesh>

                {/* Vastu Contextual Direction Guides */}
                <GroundCompass />
                <FloatingDirectionMarkers />

                {/* Rooms Stacked */}
                {effectiveLayout.floors.map((floor, fIdx) => (
                    <group key={`floor-${fIdx}`}>
                        {floor.placements.map((p, idx) => (
                            <RoomBlock key={`${fIdx}-${p.zone}-${idx}`} placement={p} floorIndex={fIdx} showDimensions={showDimensions} />
                        ))}

                        {/* Interactive Door (Walkthrough Trigger) */}
                        {fIdx === 0 && entranceBounds && !walkthroughActive && (() => {
                            const ez = floor.entranceZone;
                            let px = entranceBounds.x;
                            let pz = entranceBounds.z;
                            let rotY = 0;

                            if (ez === 'North') { pz = -dims.length / 2 - 0.1; rotY = Math.PI; }
                            else if (ez === 'South') { pz = dims.length / 2 + 0.1; rotY = 0; }
                            else if (ez === 'East') { px = dims.width / 2 + 0.1; rotY = -Math.PI / 2; }
                            else if (ez === 'West') { px = -dims.width / 2 - 0.1; rotY = Math.PI / 2; }
                            else { 
                                // default to South if it's North-West etc (simplification for visualization)
                                if (ez.includes('North')) { pz = -dims.length / 2 - 0.1; rotY = Math.PI; }
                                else if (ez.includes('South')) { pz = dims.length / 2 + 0.1; rotY = 0; }
                                else if (ez.includes('East')) { px = dims.width / 2 + 0.1; rotY = -Math.PI / 2; }
                                else if (ez.includes('West')) { px = -dims.width / 2 - 0.1; rotY = Math.PI / 2; }
                            }

                            return (
                                <mesh
                                    position={[px, 1.4, pz]}
                                    rotation={[0, rotY, 0]}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        document.body.style.cursor = 'auto';
                                        setWalkthroughActive(true);
                                    }}
                                    onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = 'pointer'; }}
                                    onPointerOut={(e) => { e.stopPropagation(); document.body.style.cursor = 'auto'; }}
                                >
                                    <boxGeometry args={[3, 2.8, 0.4]} />
                                    <meshStandardMaterial color="#8b5cf6" emissive="#4c1d95" emissiveIntensity={0.5} />
                                    <Text position={[0, 0, 0.25]} fontSize={0.5} outlineColor={"#000"} outlineWidth={0.05} color="white">Enter</Text>
                                </mesh>
                            );
                        })()}

                        {/* Transparent Roof Overlay per floor */}
                        {showTransparentRoof && (
                            <mesh position={[0, (fIdx * 3) + 2.9, 0]} rotation={[-Math.PI / 2, 0, 0]} castShadow receiveShadow>
                                <planeGeometry args={[dims.width, dims.length]} />
                                <meshStandardMaterial color="#f1f5f9" transparent opacity={0.6} side={THREE.DoubleSide} roughness={0.2} metalness={0.1} />
                            </mesh>
                        )}
                    </group>
                ))}

                {/* Structural Pillars Framework (Hidden as requested) */}
                {/* 
                <group>
                    {structure.pillars.map((pillar, i) => (
                        <mesh key={`pillar-${i}`} position={[pillar.x, maxFloorY / 2, pillar.y]} castShadow receiveShadow>
                            <boxGeometry args={[1.2, maxFloorY, 1.2]} />
                            <meshStandardMaterial color="#94a3b8" roughness={0.85} metalness={0.15} />
                        </mesh>
                    ))}
                </group>
                */}

                {/* Smart Camera Controller */}
                <CameraController
                    topView={topView}
                    autoRotate={autoRotate}
                    resetFlag={resetFlag}
                    walkthroughPos={walkthroughActive && entranceBounds ? new THREE.Vector3(entranceBounds.x, 0, entranceBounds.z) : null}
                />
            </Canvas>
        </div>
    );
}

