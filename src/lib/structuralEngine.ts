import { Dimensions, HouseLayout } from './layoutEngine';

export interface Point {
    x: number;
    y: number;
}

export interface StructuralData {
    pillars: Point[]; // 2D coordinates for pillars
    pillarCount: number;
    beams: { start: Point; end: Point }[];
}

export function calculateStructureForPlot(dimensions: Dimensions): StructuralData {
    const { width, length } = dimensions;
    const pillars: Point[] = [];
    const beams: { start: Point; end: Point }[] = [];

    // Max span is 12 ft. 
    // We already have a primary 3x3 Vastu grid. Let's find out how many divisions we need.
    const xDivisions = Math.ceil(width / 12);
    const yDivisions = Math.ceil(length / 12);

    // To align with the Vastu grid, we must at least have the 3x3 grid boundaries (which means 3 divisions minimum).
    // Let's take the max of 3 and the required divisions.
    const finalXDivisions = Math.max(3, xDivisions);
    const finalYDivisions = Math.max(3, yDivisions);

    const xStep = width / finalXDivisions;
    const yStep = length / finalYDivisions;

    // Generate Pillars at intersections
    for (let i = 0; i <= finalXDivisions; i++) {
        for (let j = 0; j <= finalYDivisions; j++) {
            const px = i * xStep;
            const py = j * yStep;

            // Adjust coordinates to be centered around 0,0 for mapping to 3D/SVG later
            // Assuming Top-Left is (-width/2, -length/2)
            pillars.push({
                x: px - (width / 2),
                y: py - (length / 2)
            });
        }
    }

    // Generate Beams (connecting adjacent pillars)
    // Horizontal beams
    for (let j = 0; j <= finalYDivisions; j++) {
        for (let i = 0; i < finalXDivisions; i++) {
            const p1 = pillars[i * (finalYDivisions + 1) + j];
            const p2 = pillars[(i + 1) * (finalYDivisions + 1) + j];
            beams.push({ start: p1, end: p2 });
        }
    }
    // Vertical beams
    for (let i = 0; i <= finalXDivisions; i++) {
        for (let j = 0; j < finalYDivisions; j++) {
            const p1 = pillars[i * (finalYDivisions + 1) + j];
            const p2 = pillars[i * (finalYDivisions + 1) + (j + 1)];
            beams.push({ start: p1, end: p2 });
        }
    }

    // Load adjustments: 
    // In a real structural engine, higher floors require bigger ground pillars.
    // Here we just calculate the base grid and count.

    return {
        pillars,
        pillarCount: pillars.length,
        beams
    };
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- _houseLayout kept for API consistency
export function calculateStructure(dimensions: Dimensions, _houseLayout: HouseLayout): StructuralData {
    return calculateStructureForPlot(dimensions);
}
