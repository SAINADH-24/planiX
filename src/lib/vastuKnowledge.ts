export type VastuZone =
    | 'North-West'
    | 'North'
    | 'North-East'
    | 'West'
    | 'Center'
    | 'East'
    | 'South-West'
    | 'South'
    | 'South-East';

export type RoomType =
    | 'Pooja'
    | 'Kitchen'
    | 'Master Bedroom'
    | 'Bedroom 2'
    | 'Bedroom 3'
    | 'Guest Room'
    | 'Toilet 1'
    | 'Toilet 2'
    | 'Toilet'
    | 'Living Room'
    | 'Great Room'
    | 'Dining'
    | 'Stairs'
    | 'Parking'
    | 'Corridor'
    | 'Storage'
    | 'Passage'
    | 'Laundry'
    | 'Home Office'
    | 'Utility'
    | 'Empty'; // Center should be empty (Brahmasthan)

export type Severity = 'High' | 'Medium' | 'Low';

export interface ZoneRule {
    best_for: RoomType[];
    neutral: RoomType[];
    avoid: RoomType[];
    severity: Severity;
    weight: number; // 0 to 10
}

export const vastuKnowledgeGraph: Record<VastuZone, ZoneRule> = {
    'North-East': {
        best_for: ['Pooja', 'Living Room', 'Great Room', 'Home Office'],
        neutral: ['Guest Room', 'Bedroom 2', 'Bedroom 3'],
        avoid: ['Toilet', 'Toilet 1', 'Toilet 2', 'Kitchen', 'Master Bedroom', 'Stairs'],
        severity: 'High',
        weight: 10,
    },
    'South-East': {
        best_for: ['Kitchen'],
        neutral: ['Dining'],
        avoid: ['Toilet', 'Toilet 1', 'Toilet 2', 'Pooja', 'Master Bedroom', 'Bedroom 2', 'Bedroom 3'],
        severity: 'High',
        weight: 10,
    },
    'South-West': {
        best_for: ['Master Bedroom'],
        neutral: ['Stairs'],
        avoid: ['Toilet', 'Toilet 1', 'Toilet 2', 'Kitchen', 'Pooja', 'Guest Room', 'Bedroom 2', 'Bedroom 3'],
        severity: 'High',
        weight: 10,
    },
    'North-West': {
        best_for: ['Guest Room', 'Bedroom 2', 'Bedroom 3', 'Toilet', 'Toilet 1', 'Toilet 2', 'Parking', 'Laundry', 'Master Bedroom'],
        neutral: ['Dining', 'Home Office'],
        avoid: ['Pooja', 'Kitchen'],
        severity: 'Medium',
        weight: 8,
    },
    'Center': {
        best_for: ['Empty'],
        neutral: [],
        avoid: ['Pooja', 'Kitchen', 'Master Bedroom', 'Bedroom 2', 'Bedroom 3', 'Guest Room', 'Toilet', 'Toilet 1', 'Toilet 2', 'Living Room', 'Dining', 'Stairs', 'Parking'],
        severity: 'High',
        weight: 10, // Brahmasthan violation is highly penalized
    },
    'North': {
        best_for: ['Living Room', 'Great Room', 'Home Office'],
        neutral: ['Guest Room', 'Bedroom 2', 'Bedroom 3', 'Parking'],
        avoid: ['Toilet', 'Toilet 1', 'Toilet 2', 'Kitchen', 'Master Bedroom'],
        severity: 'Medium',
        weight: 7,
    },
    'East': {
        best_for: ['Living Room', 'Great Room', 'Pooja', 'Home Office'],
        neutral: ['Guest Room', 'Bedroom 2', 'Bedroom 3'],
        avoid: ['Toilet', 'Toilet 1', 'Toilet 2', 'Kitchen', 'Master Bedroom'],
        severity: 'Medium',
        weight: 8,
    },
    'South': {
        best_for: ['Dining', 'Stairs'],
        neutral: ['Master Bedroom', 'Bedroom 2', 'Bedroom 3'],
        avoid: ['Toilet', 'Toilet 1', 'Toilet 2', 'Pooja', 'Kitchen'],
        severity: 'Medium',
        weight: 7,
    },
    'West': {
        best_for: ['Dining', 'Stairs'],
        neutral: ['Guest Room', 'Bedroom 2', 'Bedroom 3', 'Toilet', 'Toilet 1', 'Toilet 2'],
        avoid: ['Pooja', 'Kitchen'],
        severity: 'Medium',
        weight: 7,
    },
};
