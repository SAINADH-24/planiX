import { Layout, scoreLayout } from './scoringEngine';
import { RoomType, VastuZone, vastuKnowledgeGraph } from './vastuKnowledge';
import { getPreferredZones, type PlotFacing } from './planModel';
import { getMatchingTemplates } from './floorPlanReferences';

function generateId(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

const allZones: VastuZone[] = [
    'North-West', 'North', 'North-East',
    'West', 'Center', 'East',
    'South-West', 'South', 'South-East'
];

export interface Dimensions {
    width: number;
    length: number;
}

export interface HouseLayout {
    id: string;
    floors: Layout[];
    isDuplex: boolean;
    scoreResult: import('./scoringEngine').ScoreResult;
}

export function generateLayouts(
    count: number,
    dimensions: Dimensions,
    entrance: VastuZone,
    requiredRooms: RoomType[],
    floorCount: number,
    isDuplex: boolean,
    bhk: '2BHK' | '3BHK' = '2BHK',
    plotFacing?: PlotFacing
): HouseLayout[] {
    const layouts: HouseLayout[] = [];
    const seenLayouts = new Set<string>();
    const maxAttempts = Math.max(500, count * 200); // ensure we try hard for layouts
    let attempts = 0;

    const mandatoryBHK2 = ['Master Bedroom', 'Bedroom 2', 'Living Room', 'Kitchen', 'Toilet 1'] as RoomType[];
    const mandatoryBHK3 = ['Master Bedroom', 'Bedroom 2', 'Bedroom 3', 'Living Room', 'Kitchen', 'Toilet 1', 'Toilet 2'] as RoomType[];
    const mandatoryRooms = bhk === '3BHK' ? mandatoryBHK3 : mandatoryBHK2;
    const needStairs = (isDuplex || floorCount > 1);
    // Merge: mandatory + optional. Max 8 zones (excl. center).
    const allRequested = Array.from(new Set([...mandatoryRooms, ...requiredRooms]));
    let finalRequiredRooms: RoomType[] = [...allRequested.filter(r => r !== 'Stairs'), ...(needStairs ? ['Stairs' as RoomType] : [])] as RoomType[];
    finalRequiredRooms = finalRequiredRooms.slice(0, 8); // hard cap at 8

    // Phase 1: Generate from Vastu-compliant layout templates (from reference floor plans)
    const templates = getMatchingTemplates(bhk === '3BHK' ? 3 : 2);
    for (let i = 0; i < Math.min(count, Math.max(1, templates.length * 2)); i++) {
        const template = templates[i % templates.length];
        const templateRooms = Object.entries(template.zones).filter(([, r]) => r !== 'Center');
        const roomMatch = (r: string, m: RoomType) => r === m || (m === 'Living Room' && r === 'Great Room');
        const templateHasAllMandatory = mandatoryRooms.every(m => templateRooms.some(([, r]) => roomMatch(r, m)));
        if (!templateHasAllMandatory) continue;

        const floors: Layout[] = [];
        let firstFloorStairsZone: VastuZone | null = null;
        for (let f = 0; f < floorCount; f++) {
            const floorLayout = generateLayoutFromTemplate(dimensions, entrance, template, firstFloorStairsZone, needStairs);
            if (floorLayout) {
                floors.push(floorLayout);
                if (f === 0) {
                    const stairs = floorLayout.placements.find(p => p.room === 'Stairs');
                    firstFloorStairsZone = stairs?.zone ?? null;
                }
            }
        }
        if (floors.length === floorCount) {
            const layoutKey = floors.map(fl => fl.placements.filter(p => p.room !== 'Empty').sort((a, b) => (a.zone + a.room).localeCompare(b.zone + b.room)).map(p => `${p.zone}:${p.room}`).join('|')).join(';;');
            if (!seenLayouts.has(layoutKey)) {
                seenLayouts.add(layoutKey);
                layouts.push({
                    id: generateId(),
                    floors,
                    isDuplex,
                    scoreResult: scoreLayout(floors[0])
                });
            }
        }
        if (layouts.length >= count) break;
    }

    // Phase 2: Random generation for more variety
    while (layouts.length < count && attempts < maxAttempts) {
        attempts++;
        const floors: Layout[] = [];
        let valid = true;

        const roomsToGenerate = [...finalRequiredRooms];

        let firstFloorStairsZone: VastuZone | null = null;

        for (let f = 0; f < floorCount; f++) {
            const floorLayout = generateSingleLayout(dimensions, entrance, roomsToGenerate, firstFloorStairsZone, plotFacing);
            if (floorLayout) {
                const placedRooms = floorLayout.placements.map(p => p.room);
                const allRequiredPlaced = roomsToGenerate.every(r => placedRooms.includes(r));

                if (allRequiredPlaced) {
                    floors.push(floorLayout);
                    if (f === 0) {
                        const stairs = floorLayout.placements.find(p => p.room === 'Stairs');
                        if (stairs) firstFloorStairsZone = stairs.zone;
                    }
                } else {
                    valid = false;
                    break;
                }
            } else {
                valid = false;
                break;
            }
        }

        if (valid && floors.length === floorCount) {
            // Deduplicate: same room->zone mapping = same layout
            const layoutKey = floors.map(f =>
                f.placements.filter(p => p.room !== 'Empty').sort((a, b) => (a.zone + a.room).localeCompare(b.zone + b.room)).map(p => `${p.zone}:${p.room}`).join('|')
            ).join(';;');
            if (seenLayouts.has(layoutKey)) continue;
            seenLayouts.add(layoutKey);

            // Score based on ground floor
            const scoreResult = scoreLayout(floors[0]);
            layouts.push({
                id: generateId(),
                floors,
                isDuplex,
                scoreResult
            });
        }
    }

    const result = layouts.sort((a, b) => b.scoreResult.score - a.scoreResult.score);

    // Fallback: if no layouts, use relaxed mode (ignore Vastu weights) - always succeeds
    if (result.length === 0) {
        for (let i = 0; i < Math.min(count, 8); i++) {
            const floors: Layout[] = [];
            let firstFloorStairsZone: VastuZone | null = null;
            for (let f = 0; f < floorCount; f++) {
                const floorLayout = generateSingleLayout(dimensions, entrance, finalRequiredRooms, firstFloorStairsZone, plotFacing, true);
                if (floorLayout) {
                    floors.push(floorLayout);
                    if (f === 0) {
                        const stairs = floorLayout.placements.find(p => p.room === 'Stairs');
                        firstFloorStairsZone = stairs?.zone ?? null;
                    }
                }
            }
            if (floors.length === floorCount) {
                result.push({
                    id: generateId(),
                    floors,
                    isDuplex,
                    scoreResult: scoreLayout(floors[0])
                });
            }
        }
    }

    return result;
}

/** Create a layout from a Vastu-compliant template (reference floor plan style) */
function generateLayoutFromTemplate(
    dimensions: Dimensions,
    entrance: VastuZone,
    template: { zones: Record<string, string> },
    forceStairsZone: VastuZone | null,
    needStairs: boolean
): Layout | null {
    const placements: Layout['placements'] = [];
    placements.push({ zone: 'Center', room: 'Empty' });

    const zoneEntries = Object.entries(template.zones).filter(([z]) => z !== 'Center');
    const templateHasStairs = zoneEntries.some(([, r]) => r === 'Stairs');

    for (const [zone, room] of zoneEntries) {
        let roomToPlace = room as RoomType;
        if (needStairs && forceStairsZone && zone === forceStairsZone) roomToPlace = 'Stairs' as RoomType;
        else if (needStairs && !templateHasStairs && !forceStairsZone && zone === 'South') roomToPlace = 'Stairs' as RoomType;
        placements.push({ zone: zone as VastuZone, room: roomToPlace });
    }

    const { width, length } = dimensions;
    const cw = width * 0.2, cl = length * 0.2;
    const lw = (width - cw) / 2, rw = (width - cw) / 2, tl = (length - cl) / 2, bl = (length - cl) / 2;
    const widths = { '-1': lw, '0': cw, '1': rw };
    const lengths = { '-1': tl, '0': cl, '1': bl };
    const xPositions = { '-1': -cw / 2 - lw / 2, '0': 0, '1': cw / 2 + rw / 2 };
    const zPositions = { '-1': -cl / 2 - tl / 2, '0': 0, '1': cl / 2 + bl / 2 };

    placements.forEach(p => {
        const grid = ZONE_POSITIONS[p.zone];
        if (!grid) return;
        const zoneW = widths[grid.x.toString() as keyof typeof widths];
        const zoneD = lengths[grid.z.toString() as keyof typeof lengths];
        // Full zone dimensions so room borders align with plot edges and corners
        p.bounds = {
            x: xPositions[grid.x.toString() as keyof typeof xPositions],
            z: zPositions[grid.z.toString() as keyof typeof zPositions],
            w: zoneW,
            d: zoneD
        };
        p.doors = [];
        p.windows = [];
        p.furniture = [];

        // Check if room touches outer bounds to add exterior window
        const touchedLeft = p.bounds.x === -cw / 2 - lw / 2;
        const touchedRight = p.bounds.x === cw / 2 + rw / 2;
        const touchedTop = p.bounds.z === -cl / 2 - tl / 2;
        const touchedBottom = p.bounds.z === cl / 2 + bl / 2;
        
        if (p.room !== 'Center' && p.room !== 'Passage' && p.room !== 'Corridor') {
             if (touchedTop) p.windows?.push({ type: 'Standard', width: 1.5, wall: 'top', positionOffset: 0 });
             else if (touchedBottom) p.windows?.push({ type: 'Standard', width: 1.5, wall: 'bottom', positionOffset: 0 });
             else if (touchedLeft) p.windows?.push({ type: 'Standard', width: 1.5, wall: 'left', positionOffset: 0 });
             else if (touchedRight) p.windows?.push({ type: 'Standard', width: 1.5, wall: 'right', positionOffset: 0 });
        }

        // Add mock furniture
        if (p.room.includes('Bedroom')) {
            p.furniture?.push({ type: 'Bed', xOffset: 0, zOffset: 0, rotation: 0, w: 1.6, d: 2.0 });
        } else if (p.room.includes('Living') || p.room === 'Great Room' || p.room === 'Hall') {
            p.furniture?.push({ type: 'Sofa', xOffset: 0, zOffset: 0, rotation: 0, w: 2.4, d: 0.9 });
        } else if (p.room === 'Kitchen') {
            p.furniture?.push({ type: 'KitchenCounter', xOffset: 0, zOffset: 0, rotation: 0, w: 2.5, d: 0.6 });
        } else if (p.room === 'Dining Room') {
            p.furniture?.push({ type: 'DiningTable', xOffset: 0, zOffset: 0, rotation: 0, w: 1.8, d: 0.9 });
        }
    });

    const centralHub = placements.find(p => p.zone === 'Center') || placements.find(p => p.room === 'Living Room' || p.room === 'Great Room') || placements[0];
    placements.forEach(p => {
        if (p === centralHub || !p.bounds) return;
        const dx = (centralHub.bounds?.x ?? 0) - p.bounds.x;
        const dz = (centralHub.bounds?.z ?? 0) - p.bounds.z;
        let bestWall: 'top' | 'bottom' | 'left' | 'right' = dx > 0 ? 'right' : 'left';
        if (Math.abs(dz) >= Math.abs(dx)) bestWall = dz > 0 ? 'bottom' : 'top';

        let doorType: import('./scoringEngine').Door['type'] = 'Single';
        let w = 0.9;
        const roomStr = p.room as string;
        if (roomStr.includes('Toilet') || roomStr === 'Washroom') w = 0.75;
        else if (roomStr === 'Storage') { doorType = 'Bifold'; w = 1.2; }
        else if (p.room === 'Passage' || p.room === 'Corridor') { doorType = 'Open'; w = 1.5; }

        p.doors?.push({ type: doorType, width: w, wall: bestWall, positionOffset: 0, swingDirection: 'in', hingeLeft: true });
    });

    const entrancePlacement = placements.find(p => p.zone === entrance);
    if (entrancePlacement && entrancePlacement.bounds) {
        let extWall: 'top' | 'bottom' | 'left' | 'right' = entrance.includes('North') ? 'top' : 'bottom';
        if (entrance === 'North') extWall = 'top';
        else if (entrance === 'South') extWall = 'bottom';
        else if (entrance === 'East') extWall = 'right';
        else if (entrance === 'West') extWall = 'left';
        
        // Offset main door slightly from center to avoid corner clash (0.5m offset)
        entrancePlacement.doors?.push({ type: 'Double', width: 1.8, wall: extWall, positionOffset: 0.5, swingDirection: 'in', hingeLeft: true });
        
        // Remove window if on same wall
        if (entrancePlacement.windows) {
            entrancePlacement.windows = entrancePlacement.windows.filter(w => w.wall !== extWall);
        }
    }

    return { id: generateId(), placements, entranceZone: entrance };
}

const ZONE_POSITIONS: Record<string, { x: number, z: number }> = {
    'North-West': { x: -1, z: -1 },
    'North': { x: 0, z: -1 },
    'North-East': { x: 1, z: -1 },
    'West': { x: -1, z: 0 },
    'Center': { x: 0, z: 0 },
    'East': { x: 1, z: 0 },
    'South-West': { x: -1, z: 1 },
    'South': { x: 0, z: 1 },
    'South-East': { x: 1, z: 1 },
};

function generateSingleLayout(dimensions: Dimensions, entrance: VastuZone, requiredRooms: RoomType[], forceStairsZone: VastuZone | null = null, plotFacing?: PlotFacing, relaxed = false): Layout | null {
    const availableZones: VastuZone[] = [...allZones];
    const placements: Layout['placements'] = [];

    // Remove center from available for rooms
    const centerIndex = availableZones.indexOf('Center');
    if (centerIndex > -1) {
        availableZones.splice(centerIndex, 1);
    }
    placements.push({ zone: 'Center', room: 'Empty' });

    if (forceStairsZone && requiredRooms.includes('Stairs')) {
        placements.push({ zone: forceStairsZone, room: 'Stairs' });
        const idx = availableZones.indexOf(forceStairsZone);
        if (idx > -1) availableZones.splice(idx, 1);
    }

    const priorityQueue: RoomType[] = [];
    if (requiredRooms.includes('Kitchen')) priorityQueue.push('Kitchen');
    if (requiredRooms.includes('Master Bedroom')) priorityQueue.push('Master Bedroom');
    if (requiredRooms.includes('Pooja')) priorityQueue.push('Pooja');

    const remainingRooms = requiredRooms.filter(r => !priorityQueue.includes(r) && r !== 'Empty');
    if (forceStairsZone) {
        const sIdx = remainingRooms.indexOf('Stairs');
        if (sIdx > -1) remainingRooms.splice(sIdx, 1);
    }

    const orderedRooms = [...priorityQueue, ...shuffleArray(remainingRooms)];

    // Place exactly all specified rooms
    for (const room of orderedRooms) {
        if (availableZones.length === 0) break; // Out of space

        const weightedZones = availableZones.map(zone => {
            if (relaxed) return { zone, weight: 1 }; // equal weight - always place
            const rules = vastuKnowledgeGraph[zone];
            let weight = 1;
            if (rules.best_for.includes(room)) weight += 10;
            if (rules.neutral.includes(room)) weight += 5;
            if (rules.avoid.includes(room)) weight -= 5; // reduced penalty - still allow placement
            if (plotFacing) {
                const roomForModel = room === 'Great Room' ? 'Living Room' : room;
                const preferredZones = getPreferredZones(plotFacing, roomForModel);
                const idx = preferredZones.indexOf(zone);
                if (idx === 0) weight += 12;
                else if (idx > 0) weight += 6;
            }
            return { zone, weight: Math.max(0.2, weight) };
        });

        const chosenZone = randomWeightedItem(weightedZones);
        if (chosenZone) {
            placements.push({ zone: chosenZone, room });
            const idx = availableZones.indexOf(chosenZone);
            if (idx > -1) availableZones.splice(idx, 1);
        }
    }

    // Fill remaining zones with fillers to fix empty space issue
    const fillers: RoomType[] = ['Passage', 'Corridor', 'Storage'];
    let fillerIdx = 0;
    while (availableZones.length > 0) {
        const zone = availableZones.pop();
        if (zone) {
            placements.push({ zone, room: fillers[fillerIdx % fillers.length] });
            fillerIdx++;
        }
    }

    // Compute bounding boxes for all placements using a custom grid that shrinks the center (Brahmasthan)
    // 20% center, 40% sides
    const { width, length } = dimensions;
    const cw = width * 0.2;
    const cl = length * 0.2;
    const lw = (width - cw) / 2;
    const rw = (width - cw) / 2;
    const tl = (length - cl) / 2;
    const bl = (length - cl) / 2;

    const widths = { '-1': lw, '0': cw, '1': rw };
    const lengths = { '-1': tl, '0': cl, '1': bl };

    // Offsets from 0,0 center
    const xPositions = {
        '-1': -cw / 2 - lw / 2,
        '0': 0,
        '1': cw / 2 + rw / 2
    };
    const zPositions = {
        '-1': -cl / 2 - tl / 2,
        '0': 0,
        '1': cl / 2 + bl / 2
    };

    placements.forEach(p => {
        const grid = ZONE_POSITIONS[p.zone];
        const zoneW = widths[grid.x.toString() as keyof typeof widths];
        const zoneD = lengths[grid.z.toString() as keyof typeof lengths];
        // Use full zone dimensions so room borders align with plot edges and corners
        p.bounds = {
            x: xPositions[grid.x.toString() as keyof typeof xPositions],
            z: zPositions[grid.z.toString() as keyof typeof zPositions],
            w: zoneW,
            d: zoneD
        };
        p.doors = []; // Initialize doors array
        p.windows = [];
        p.furniture = [];

        // Check if room touches outer bounds to add exterior window
        const touchedLeft = p.bounds.x === -cw / 2 - lw / 2;
        const touchedRight = p.bounds.x === cw / 2 + rw / 2;
        const touchedTop = p.bounds.z === -cl / 2 - tl / 2;
        const touchedBottom = p.bounds.z === cl / 2 + bl / 2;
        
        if (p.room !== 'Center' && p.room !== 'Passage' && p.room !== 'Corridor' && p.room !== 'Stairs') {
             if (touchedTop) p.windows?.push({ type: 'Standard', width: 1.5, wall: 'top', positionOffset: 0 });
             else if (touchedBottom) p.windows?.push({ type: 'Standard', width: 1.5, wall: 'bottom', positionOffset: 0 });
             else if (touchedLeft) p.windows?.push({ type: 'Standard', width: 1.5, wall: 'left', positionOffset: 0 });
             else if (touchedRight) p.windows?.push({ type: 'Standard', width: 1.5, wall: 'right', positionOffset: 0 });
        }

        // Add mock furniture
        if (p.room.includes('Bedroom')) {
            p.furniture?.push({ type: 'Bed', xOffset: 0, zOffset: 0, rotation: 0, w: 1.6, d: 2.0 });
        } else if (p.room.includes('Living') || p.room === 'Great Room' || p.room === 'Hall') {
            p.furniture?.push({ type: 'Sofa', xOffset: 0, zOffset: 0, rotation: 0, w: 2.4, d: 0.9 });
        } else if (p.room === 'Kitchen') {
            p.furniture?.push({ type: 'KitchenCounter', xOffset: 0, zOffset: 0, rotation: 0, w: 2.5, d: 0.6 });
        } else if (p.room === 'Dining Room') {
            p.furniture?.push({ type: 'DiningTable', xOffset: 0, zOffset: 0, rotation: 0, w: 1.8, d: 0.9 });
        }
    });

    // --- SMART DOOR PLACEMENT LOGIC ---
    // Rule definitions:
    // Entrance: Double Door (6ft / 1.8m) or Single Door (3ft / 0.9m) based on plot size
    // Bedrooms, Kitchen, Study: Single Door (3ft / 0.9m)
    // Washrooms (Toilets): Single Door (2.5ft / 0.75m)
    // Balcony: Sliding Door (6ft / 1.8m)
    // Closets / Storage: Bifold or Closet Door (4ft / 1.2m)
    // Corridors / Passages / Center: Open Doorway (Width depends on connection)

    // Find the center or primary connecting hub (Living Room or Passage)
    const centralHub = placements.find(p => p.zone === 'Center') ||
        placements.find(p => p.room === 'Living Room' || p.room === 'Hall') ||
        placements[0];


    placements.forEach(p => {
        if (p === centralHub || !p.bounds) return; // Skip central hub connecting logic on itself

        // Determine wall direction toward the center (or primary hub)
        const dx = (centralHub.bounds?.x ?? 0) - p.bounds.x;
        const dz = (centralHub.bounds?.z ?? 0) - p.bounds.z;

        let bestWall: 'top' | 'bottom' | 'left' | 'right' = 'right';
        if (Math.abs(dx) > Math.abs(dz)) {
            bestWall = dx > 0 ? 'right' : 'left';
        } else {
            bestWall = dz > 0 ? 'bottom' : 'top'; // top is -z, bottom is +z in 3D / standard 2D top down
        }

        // Apply specific symbol based on room type
        let doorType: import('./scoringEngine').Door['type'] = 'Single';
        let width = 0.9; // approx 3ft standard
        let swingDirection: 'in' | 'out' = 'in';

        const roomStr = p.room as string;
        if (roomStr.includes('Toilet') || roomStr === 'Washroom') {
            width = 0.75; // smaller 2.5ft door
        } else if (roomStr.includes('Balcony')) {
            doorType = 'Sliding';
            width = 1.8; // large visual sliding
        } else if (roomStr === 'Storage') {
            doorType = 'Bifold';
            width = 1.2;
            swingDirection = 'out';
        } else if (p.room === 'Passage' || p.room === 'Corridor') {
            doorType = 'Open';
            width = 1.5;
        }

        p.doors?.push({
            type: doorType,
            width,
            wall: bestWall,
            positionOffset: 0, // centered on that wall for now (can offset later for corner doors)
            swingDirection,
            hingeLeft: true // defaulting left hinge
        });
    });

    // Ensure entrance zone gets a main door facing out
    const entrancePlacement = placements.find(p => p.zone === entrance);
    if (entrancePlacement && entrancePlacement.bounds) {
        let extWall: 'top' | 'bottom' | 'left' | 'right' = 'bottom';
        if (entrance === 'North') extWall = 'top';
        else if (entrance === 'South') extWall = 'bottom';
        else if (entrance === 'East') extWall = 'right';
        else if (entrance === 'West') extWall = 'left';
        else {
            // Corner logic (e.g. North-East) - pick the primary face based on standard
            extWall = entrance.includes('North') ? 'top' : 'bottom';
        }

        entrancePlacement.doors?.push({
            type: 'Double',
            width: 1.8, // 6ft Double Door
            wall: extWall,
            positionOffset: 0.6, // Offset to avoid right in the corner
            swingDirection: 'in', // Opens into the house
            hingeLeft: true
        });
        
        if (entrancePlacement.windows) {
             entrancePlacement.windows = entrancePlacement.windows.filter(w => w.wall !== extWall);
        }
    }

    return {
        id: generateId(),
        placements,
        entranceZone: entrance,
    };
}

function randomWeightedItem(items: { zone: VastuZone; weight: number }[]): VastuZone | null {
    const totalWeight = items.reduce((sum, item) => sum + item.weight, 0);
    let random = Math.random() * totalWeight;

    for (const item of items) {
        if (random < item.weight) {
            return item.zone;
        }
        random -= item.weight;
    }
    return items.length > 0 ? items[0].zone : null;
}

function shuffleArray<T>(array: T[]): T[] {
    const newArr = [...array];
    for (let i = newArr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [newArr[i], newArr[j]] = [newArr[j], newArr[i]];
    }
    return newArr;
}
