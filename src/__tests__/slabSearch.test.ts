import { sweepRange } from '../lib/inputUtils';
import { getRequiredDeflectionCamber } from '../lib/is456';
import { optimizeSlab, optimizeSlabExtended } from '../components/slabEngine';
import { optimizeFlatSlab } from '../components/flatSlabEngine';
import { optimizeWaffleSlab } from '../components/waffleSlabEngine';
import { optimizeCantileverSlab } from '../components/cantileverSlabEngine';

test('discrete sweeps retain the last spacing and reject non-terminating searches', () => {
    expect(sweepRange(.7, 1, .1, 100)).toEqual([.7, .8, .9, 1]);
    expect(sweepRange(100, 101, .25)).toEqual([100, 101]);
    for (const step of [0, -1, Infinity, NaN, 1e-12])
        expect(() => sweepRange(100, 200, step)).toThrow(RangeError);
    expect(() => sweepRange(200, 100, 5)).toThrow(RangeError);
});

test.each([
    [15, 9, 0], [20, 10, 0], [25, 11, 5], [24, 16, 10], [35, 9, 5],
])('existing 5 mm step, post-construction cap: total %i, post %i', (total, post, expected) => {
    expect(getRequiredDeflectionCamber({
        a_total: total, a_post_construction: post, limit_total: 20, limit_post: 10,
    })).toBe(expected);
});

const common = { D: 200, cover: 25, fck: 25, fy: 500, w_live: 3, w_finish: 1.5, camber: 20 };

test('normal and extended searches remove unnecessary initial camber without mutating the panel', () => {
    const panel = { Lx: 5, Ly: 6, D: 150, fck: 25, fy: 500, grade: 'M25', LL: 3, SDL: 1.5, boundaryCase: 1, camber: 20 };
    expect(optimizeSlab(panel, [120]).optimum?.camber).toBe(0);
    expect(optimizeSlabExtended(panel, { thicknesses: [150], barDias: [12], barSpacings: [150] }).optimum?.camber).toBe(0);
    expect(panel.camber).toBe(20);
});

test('flat slab with both deflections below the limits needs no camber', () => {
    const r = optimizeFlatSlab({ ...common, L1: 6, L2: 6, c1: .5, c2: .5, hasDrop: false,
        dropL1: 0, dropL2: 0, dropDepth: 200, panelType: 'interior', bar_dia: 12, bar_spacing: 150 },
        { minD: 225, maxD: 225, stepD: 25, barDias: [12, 16], barSpacings: [100, 125, 150] });
    expect(r.optimum?.camber).toBe(0);
    expect(r.optimum?.result.deflection.status_post).toBe('OK');
});

test('waffle: 29.84 mm vs 28 mm total requires one 5 mm step, not the old input', () => {
    const r = optimizeWaffleSlab({ ...common, Lx: 7, Ly: 7, spacing_x: .9, spacing_y: .9, bw: 150,
        D: 350, Df: 75, cover: 30 }, { minD: 300, maxD: 300, stepD: 50, minDf: 75,
        minBw: 150, minSpacing: .9, ribBarDias: [12, 16], ribNBars: [2, 3] });
    expect(r.optimum?.camber).toBe(5);
    expect(r.optimum?.result.deflection).toMatchObject({ camber: 5, status_total: 'OK', status_post: 'OK' });
});

test('default waffle grid is exhaustive and no-top-bar choices are unique', () => {
    const r = optimizeWaffleSlab({ ...common, Lx: 8, Ly: 10, D: 400, Df: 100, bw: 150,
        spacing_x: 1, spacing_y: 1, w_live: 5 },
        { minD: 300, maxD: 500, stepD: 25, minDf: 75, maxDf: 125, stepDf: 25,
          minBw: 100, maxBw: 200, stepBw: 25, minSpacing: .75, maxSpacing: 1.5, stepSpacing: .25 });
    expect(r.fallback).toBe(false);
    expect(r.totalTrials).toBe(9 * 3 * 5 * 4 * 4 * 3);
    expect(r.optimum?.result.overallStatus).toBe('SAFE');
    expect(r.optimum?.rib_top_n_bars).toBe(0);
    expect(r.optimum?.D).toBe(450);
});

test('cantilever: 11.19 mm vs 9.55 mm total requires one step and a checked retry', () => {
    const r = optimizeCantileverSlab({ ...common, L: 2.3, cover: 20, bar_main: 12, spacing_main: 150,
        bar_dist: 8, spacing_dist: 200 }, { minD: 200, maxD: 200, stepD: 25, barDias: [10, 12],
        spacings: [150, 200], bottomBarDias: [0], bottomSpacings: [150] });
    expect(r.optimum?.camber).toBe(5);
    expect(r.optimum?.result.deflection).toMatchObject({ camber: 5, status_total: 'OK', status_post: 'OK' });
});
