import type { RoomType, VastuZone } from './vastuKnowledge';

export interface Door {
    type: 'Single' | 'Double' | 'Sliding' | 'Bifold' | 'Pocket' | 'Open' | 'Closet';
    width: number;
    wall: 'top' | 'bottom' | 'left' | 'right'; // relative to the room's bounds
    positionOffset: number; // offset from the center of the wall
    swingDirection?: 'in' | 'out'; // for swinging doors
    hingeLeft?: boolean; // true if hinge is on left when facing the door
}

export interface Window {
    type: 'Standard' | 'Large' | 'Small';
    width: number;
    wall: 'top' | 'bottom' | 'left' | 'right';
    positionOffset: number;
}

export interface Furniture {
    type: 'Bed' | 'Sofa' | 'DiningTable' | 'KitchenCounter';
    xOffset: number; // offset from center x
    zOffset: number; // offset from center z
    rotation: number; // radians
    w: number;
    d: number;
}

export interface Placement {
    room: RoomType | string;
    zone: VastuZone;
    bounds?: { x: number, z: number, w: number, d: number };
    doors?: Door[];
    windows?: Window[];
    furniture?: Furniture[];
}

export interface Layout {
    id: string;
    placements: Placement[];
    entranceZone: VastuZone;
}

export interface ScoreResult {
    score: number;
    rating: 'Excellent' | 'Good' | 'Average' | 'Poor';
    explanation: string[];
}

export function scoreLayout(layout: Layout): ScoreResult {
    let score = 100;
    const explanation: string[] = [];

    // Rules
    // +15 Entrance correct (Assume East or North is correct)
    if (['East', 'North', 'North-East'].includes(layout.entranceZone)) {
        score += 15;
        explanation.push('Good entrance direction (+15)');
    }

    // Iterate placements for specific rules
    layout.placements.forEach(p => {
        // Center rule
        if (p.zone === 'Center' && p.room !== 'Empty') {
            score -= 40;
            explanation.push(`Brahmasthan blocked by ${p.room} (-40)`);
        }

        // Kitchen rules
        if (p.room === 'Kitchen') {
            if (p.zone === 'South-East') {
                score += 10;
                explanation.push('Kitchen in correct zone South-East (+10)');
            } else {
                score -= 10;
                explanation.push(`Kitchen in wrong zone ${p.zone} (-10)`);
            }
        }

        // Master Bedroom rules
        if (p.room === 'Master Bedroom' && p.zone === 'South-West') {
            score += 10;
            explanation.push('Master Bedroom in correct zone South-West (+10)');
        }

        // Pooja rules
        if (p.room === 'Pooja' && p.zone === 'North-East') {
            score += 10;
            explanation.push('Pooja in correct zone North-East (+10)');
        }

        // Living Room / Great Room rules (North, East, North-East preferred)
        if ((p.room === 'Living Room' || p.room === 'Great Room') && ['North', 'East', 'North-East'].includes(p.zone)) {
            score += 8;
            explanation.push(`${p.room} in favourable zone ${p.zone} (+8)`);
        }

        // Toilet rules
        if ((p.room === 'Toilet' || p.room === 'Toilet 1' || p.room === 'Toilet 2') && p.zone === 'North-East') {
            score -= 25;
            explanation.push('Toilet in North-East is a major violation (-25)');
        }

        // Stair rules
        if (p.room === 'Stairs' && p.zone === 'North-East') {
            score -= 15;
            explanation.push('Stairs in North-East is a violation (-15)');
        }
    });

    // Check for combinations
    const rooms = layout.placements.map(p => p.room);
    if (rooms.includes('Dining Room') && rooms.includes('Kitchen')) {
        score += 5;
        explanation.push('Dining Room and Kitchen are present (+5)');
    }
    if (rooms.includes('Toilet 1') || rooms.includes('Toilet')) {
        score += 5;
        explanation.push('Attached or common Toilet provided (+5)');
    }

    // Map raw score (e.g., -50 to 150) to a constrained 65-92 range logically
    // Let's assume a realistic poor score is around 0, and a perfect score is around 140.
    const minRaw = 0;
    const maxRaw = 60; // based on typical accumulations in a standard plan
    
    // Clamp raw score
    const clampedRaw = Math.max(minRaw, Math.min(score, maxRaw));
    
    // Map to 65-92
    const minTarget = 65;
    const maxTarget = 92;
    const finalScore = Math.floor(minTarget + ((clampedRaw - minRaw) / (maxRaw - minRaw)) * (maxTarget - minTarget));

    // Calculate rating based on mapped score
    let rating: ScoreResult['rating'] = 'Poor';
    if (finalScore >= 85) rating = 'Excellent';
    else if (finalScore >= 75) rating = 'Good';
    else if (finalScore >= 65) rating = 'Average';

    return { score: finalScore, rating, explanation };
}
