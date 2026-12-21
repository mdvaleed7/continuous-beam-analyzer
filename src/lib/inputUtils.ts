/**
 * Shared input utilities for the three analyzer components.
 *
 * Previously each analyzer parsed numeric inputs differently — BeamAnalyzer
 * had a `parseNumber` helper with min clamping, WallAnalyzer accepted raw
 * values, and SlabAnalyzer used `+e.target.value` casts. This module gives
 * all three a single, consistent API.
 */

/**
 * Parse a user-typed value as a number, clamping to a minimum and falling back
 * to a default on NaN.
 *
 * @param val  - the raw input value
 * @param min  - inclusive lower bound (NaN/undefined → no clamp)
 * @param fallback  - returned when val is NaN (default 0)
 * @returns the parsed, clamped number
 *
 * @example
 *   parseNumber('4.5', 0.001, 1)  // → 4.5
 *   parseNumber('',     0.001, 1)  // → 1 (NaN fallback)
 *   parseNumber('-2',   0.001, 1)  // → 0.001 (clamped)
 */
export function parseNumber(val: string | number, min?: number, fallback: number = 0): number {
    const num = typeof val === 'number' ? val : parseFloat(val);
    if (isNaN(num)) return fallback;
    if (min !== undefined && !isNaN(min) && num < min) return min;
    return num;
}

/** Discrete optimizer choices, in mm or metres (scale 100 for 0.01 m). */
export function sweepRange(min: number, max: number, step: number, scale = 1): number[] {
    if (![min, max, step, scale].every(Number.isFinite) || min <= 0 || max < min || step <= 0 || scale <= 0)
        throw new RangeError('Use positive, increasing bounds and a positive step.');
    const count = Math.floor((max - min + 1e-6) / step) + 1;
    if (count > 10000) throw new RangeError('Too many increments. Increase the step or narrow the range.');
    return [...new Set(Array.from({ length: count }, (_, i) => Math.round((min + i * step) * scale) / scale))];
}


