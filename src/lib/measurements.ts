export type MeasurementUnit = 'Feet' | 'Meter' | 'Yard';
export type AreaUnit = 'Sqft' | 'Sqm' | 'Cent' | 'SqYard';

// Base unit is always Feet for length, and Sqft for area internally.
export function toFeet(value: number, fromUnit: MeasurementUnit): number {
    switch (fromUnit) {
        case 'Meter': return value / 0.3048;
        case 'Yard': return value * 3;
        case 'Feet':
        default: return value;
    }
}

export function convertLength(valueInFeet: number, targetUnit: MeasurementUnit): number {
    switch (targetUnit) {
        case 'Meter': return valueInFeet * 0.3048;
        case 'Yard': return valueInFeet / 3;
        case 'Feet':
        default: return valueInFeet;
    }
}

export function convertArea(valueInSqft: number, targetUnit: AreaUnit): number {
    switch (targetUnit) {
        case 'Sqm': return valueInSqft * 0.092903;
        case 'Cent': return valueInSqft / 435.56;
        case 'SqYard': return valueInSqft / 9;
        case 'Sqft':
        default: return valueInSqft;
    }
}

export function formatLength(valueInFeet: number, targetUnit: MeasurementUnit): string {
    const converted = convertLength(valueInFeet, targetUnit);
    const fixed = converted % 1 === 0 ? converted.toFixed(0) : converted.toFixed(2);
    const suffix = targetUnit === 'Feet' ? 'ft' : targetUnit === 'Meter' ? 'm' : 'yd';
    return `${fixed} ${suffix}`;
}

export function formatArea(valueInSqft: number, targetUnit: AreaUnit): string {
    const converted = convertArea(valueInSqft, targetUnit);
    let fixed;
    if (targetUnit === 'Cent') {
        fixed = converted.toFixed(3); // Cent usually needs more precision
    } else {
        fixed = converted % 1 === 0 ? converted.toFixed(0) : converted.toFixed(2);
    }
    const suffix = targetUnit === 'Sqft' ? 'sqft' : targetUnit === 'Sqm' ? 'sqm' : targetUnit === 'SqYard' ? 'sqyd' : 'cent';
    return `${fixed} ${suffix}`;
}
