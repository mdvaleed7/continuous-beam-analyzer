/**
 * Benchmark tests against hand calculations for the 2026-07-04 audit fixes.
 *
 * These tests use textbook-style problems with fully hand-derived bearing
 * pressures, eccentricity, and force resultants. They serve as regression
 * guards to prevent the bugs from creeping back in:
 *
 *   1. RW-BM-1: 4 m dry cantilever retaining wall, surcharge 10 kN/m².
 *      Hand-derived (exact vertical-front, battered-back + batter soil wedge
 *      matching retainingWallRender.ts): soil over heel + batter wedge =
 *      90.72 + 6.48 = 97.20 kN/m, W_dead = 146.16 kN/m, M_R = 207.504 kN·m/m,
 *      M_O = 90.667 kN·m/m, 0.9·M_R/M_O = 2.060, sliding 0.965 < 1.4.
 *      Bearing governed without heel surcharge: x_bar = 0.79938 m,
 *      e = −0.40062 m, p_toe = 121.89 kN/m², p_heel = −0.09 kN/m².
 *
 *   2. RW-BM-2: 6 m wall with surcharge (textbook size). Hand-derived
 *      (vertical-front, battered-back + batter soil wedge): W_dead = 273.24,
 *      SigmaV = 293.74, M_R = 485.4735; governed with surcharge:
 *      x_bar = 0.85096 m, e = −0.64904 m, p_toe = 225.01 kN/m² (> SBC),
 *      p_heel = −29.19 kN/m² (tension → REVISE).
 *
 *   3. RW-BM-3: 5 m wall with water table at 2 m depth. Water, submerged
 *      soil, batter soil wedge (10.125 kN/m), and uplift (U = 39.73 kN/m):
 *      x_bar = 0.61693 m, p_toe = 159.15, p_heel = −38.08 kN/m² → REVISE.
 *
 *   4. WS-D-2: Waffle-slab effective depth tracks the user-supplied
 *      `rib_bar_dia` parameter (12/16/20/25 mm all give the expected d).
 *
 *   5. WS-ASTMIN-2: Waffle-slab Ast_min is always >= the IS 456 Cl. 26.5.1.1(a)
 *      beam-rule minimum (0.85/fy × bw × d), proving the fix is conservative.
 */

import { analyzeRetainingWall, type RetainingWallInput } from '../components/retainingWallEngine';
import { analyzeWaffleSlab } from '../components/waffleSlabEngine';

// ─── Retaining wall benchmarks ────────────────────────────────────────────

describe('RW-BM-1: 4 m dry cantilever retaining wall (textbook benchmark)', () => {
    const input: RetainingWallInput = {
        H: 4000, D_stem_base: 400, D_stem_top: 200, D_base: 400,
        B: 2400, B_toe: 600,
        phi: 30, gamma_soil: 18, gamma_concrete: 24, q_surcharge: 10,
        mu: 0.45, sbc: 200, waterTableDepth: 0,
        fck: 25, fy: 500, grade: 'M25', steelGrade: 'Fe500',
        cover: 50, loadFactor: 1.5,
    };

    test('Ka = (1-sinφ)/(1+sinφ) = 1/3 for φ=30°', () => {
        const r = analyzeRetainingWall(input);
        expect(r.Ka).toBeCloseTo(1 / 3, 4);
    });

    test('Active earth pressure Pa = 0.5·Ka·γ·H² = 48 kN/m', () => {
        const r = analyzeRetainingWall(input);
        // 0.5 * (1/3) * 18 * 4² = 48 kN/m
        expect(r.Pa).toBeCloseTo(48.0, 2);
    });

    test('Surcharge pressure Pq = Ka·q·H = 13.33 kN/m', () => {
        const r = analyzeRetainingWall(input);
        // (1/3) * 10 * 4 = 13.333 kN/m
        expect(r.Pq).toBeCloseTo(13.333, 2);
    });

    test('M_overturning = Pa·H/3 + Pq·H/2 = 90.67 kN·m/m', () => {
        const r = analyzeRetainingWall(input);
        // 48 * 4/3 + 13.333 * 4/2 = 64 + 26.667 = 90.667
        expect(r.M_overturning).toBeCloseTo(90.67, 1);
    });

    test('vertical loads: heel soil + triangular batter wedge = 97.20 kN/m', () => {
        const r = analyzeRetainingWall(input);
        // Stem: 0.5*(0.4+0.2)*3.6*24 = 25.92 @ x = 0.75556 m
        // Base: 2.4*0.4*24 = 23.04 @ x = 1.2 m
        // Soil: heel 1.4*3.6*18 = 90.72 + batter wedge 0.5*0.2*3.6*18 = 6.48 → 97.20
        // Surcharge: (1.4 + 0.2)*10 = 16.0 (variable — bearing only)
        expect(r.W_soil).toBeCloseTo(97.20, 2);
        expect(r.W_dead).toBeCloseTo(146.16, 2);
        expect(r.SigmaV).toBeCloseTo(162.16, 2);   // W_dead + surcharge − U (U = 0, dry)
    });

    test('M_resisting (permanent loads about the toe) = 207.504 kN·m/m', () => {
        const r = analyzeRetainingWall(input);
        // Stem: 25.92 * 0.755556 = 19.584
        // Base: 23.04 * 1.2 = 27.648
        // Soil heel: 90.72 * 1.7 = 154.224; Soil batter wedge: 6.48 * 0.933333 = 6.048
        // Surcharge over the heel is not a restoring action (IS 456 Cl. 20.1)
        expect(r.M_resisting).toBeCloseTo(207.504, 2);
    });

    test('stability per IS 456 Cl. 20: 0.9·M_R/M_O = 2.060, 0.9·μ·ΣW/ΣH = 0.965 (sliding fails)', () => {
        const r = analyzeRetainingWall(input);
        expect(r.fos_overturning).toBeCloseTo(0.9 * 207.504 / 90.6667, 3);  // 2.060 ≥ 1.4
        expect(r.overturning_ok).toBe(true);
        expect(r.fos_sliding).toBeCloseTo(0.9 * 0.45 * 146.16 / 61.3333, 3); // 0.965 < 1.4
        expect(r.sliding_ok).toBe(false);
        expect(r.overallStatus).toBe('REVISE');
    });

    test('bearing governed by the case without heel surcharge: x_bar = 0.7994 m', () => {
        const r = analyzeRetainingWall(input);
        // Without surcharge: V = 146.16, x̄ = (207.504 − 90.6667)/146.16 = 0.79938 → p_toe 121.89
        expect(r.bearingCase).toBe('without surcharge');
        expect(r.V_bearing).toBeCloseTo(146.16, 2);
        expect(r.x_bar).toBeCloseTo(0.79938, 4);
        // The resultant is NOT M_resisting / ΣV (the old bug, 1.42 m)
        expect(r.x_bar).not.toBeCloseTo(207.504 / 146.16, 1);
    });

    test('eccentricity = −0.4006 m (NEGATIVE → resultant on toe side)', () => {
        const r = analyzeRetainingWall(input);
        // e = x_bar − B/2 = 0.79938 − 1.2
        expect(r.eccentricity).toBeCloseTo(-0.40062, 4);
        expect(r.eccentricity).toBeLessThan(0);
    });

    test('p_toe = 121.89 kN/m² (HIGHER than p_heel)', () => {
        const r = analyzeRetainingWall(input);
        expect(r.p_toe).toBeCloseTo(121.894, 2);
        expect(r.p_toe).toBeGreaterThan(r.p_heel);
    });

    test('p_heel = −0.094 kN/m² (just outside middle third at B=2.4 m; widening to B=2.6 m eliminates tension)', () => {
        const r = analyzeRetainingWall(input);
        expect(r.p_heel).toBeCloseTo(-0.094, 2);
        const rWide = analyzeRetainingWall({ ...input, B: 2600 });
        expect(rWide.p_heel).toBeGreaterThan(0);
        expect(rWide.bearing_ok).toBe(true);
    });

    test('prismatic stem (D_stem_top == D_stem_base) has zero batter soil wedge and centroid at B_toe + D/2', () => {
        const rPris = analyzeRetainingWall({ ...input, D_stem_top: 400 });
        // W_stem = 0.4*3.6*24 = 34.56 @ 0.8, W_base = 23.04 @ 1.2, W_soil = 90.72 @ 1.7
        expect(rPris.W_soil).toBeCloseTo(90.72, 4);
        expect(rPris.M_resisting).toBeCloseTo(34.56 * 0.8 + 23.04 * 1.2 + 90.72 * 1.7, 4);
    });
});

describe('RW-BM-2: 6 m wall with surcharge (textbook size — exceeds SBC)', () => {
    const input: RetainingWallInput = {
        H: 6000, D_stem_base: 500, D_stem_top: 200, D_base: 600,
        B: 3000, B_toe: 750,
        phi: 30, gamma_soil: 18, gamma_concrete: 24, q_surcharge: 10,
        mu: 0.5, sbc: 200, waterTableDepth: 0,
        fck: 25, fy: 500, grade: 'M25', steelGrade: 'Fe500',
        cover: 50, loadFactor: 1.5,
    };
    // Exact vertical-front, battered-back + batter soil wedge:
    // W_stem = 45.36 @ 0.935714 (M=42.444); W_base = 43.2 @ 1.5 (M=64.8);
    // W_soil_heel = 170.1 @ 2.125 (M=361.4625); W_soil_batter = 14.58 @ 1.15 (M=16.767)
    // W_surcharge = (1.75+0.3)*10 = 20.5 @ 1.975 (M=40.4875)
    // W_dead = 273.24, SigmaV = 293.74, M_R = 485.4735

    test('M_overturning = 276 kN·m/m, ΣV = 293.74 kN/m, M_R = 485.47 kN·m/m', () => {
        const r = analyzeRetainingWall(input);
        expect(r.M_overturning).toBeCloseTo(276.0, 1);
        expect(r.SigmaV).toBeCloseTo(293.74, 2);
        expect(r.M_resisting).toBeCloseTo(485.4735, 2);
    });

    test('governing case with surcharge: x_bar = 0.8510 m, eccentricity = −0.6490 m', () => {
        const r = analyzeRetainingWall(input);
        expect(r.bearingCase).toBe('with surcharge');
        expect(r.x_bar).toBeCloseTo(0.85096, 4);
        expect(r.eccentricity).toBeCloseTo(-0.64904, 4);
    });

    test('p_toe = 225.01 kN/m² (EXCEEDS SBC = 200 → REVISE)', () => {
        const r = analyzeRetainingWall(input);
        expect(r.p_toe).toBeCloseTo(225.013, 1);
        expect(r.p_toe).toBeGreaterThan(200); // exceeds SBC
    });

    test('p_heel = −29.19 kN/m² (TENSION at heel → REVISE)', () => {
        const r = analyzeRetainingWall(input);
        expect(r.p_heel).toBeCloseTo(-29.186, 1);
        expect(r.p_heel).toBeLessThan(0); // tension
    });

    test('bearing_ok = false (wall must be revised)', () => {
        const r = analyzeRetainingWall(input);
        expect(r.bearing_ok).toBe(false);
        expect(r.overallStatus).toBe('REVISE');
    });
});

describe('RW-BM-3: 5 m wall with water table at 2 m depth', () => {
    const input: RetainingWallInput = {
        H: 5000, D_stem_base: 450, D_stem_top: 200, D_base: 500,
        B: 2700, B_toe: 700,
        phi: 30, gamma_soil: 18, gamma_concrete: 24, q_surcharge: 0,
        mu: 0.5, sbc: 200, waterTableDepth: 2000, // WT at 2 m from top
        fck: 25, fy: 500, grade: 'M25', steelGrade: 'Fe500',
        cover: 50, loadFactor: 1.5,
    };
    // Exact vertical-front, battered-back + batter soil wedge:
    // W_stem = 35.1 @ 0.870513 (M=30.555), W_base = 32.4 @ 1.35 (M=43.74),
    // W_soil_heel = 125.55 @ 1.925 (M=241.68375), W_soil_batter = 10.125 @ 1.066667 (M=10.80)
    // W_dead = 203.175, M_R = 326.77875, U = 39.7305 @ 1.8

    test('M_overturning includes water, submerged soil and uplift', () => {
        const r = analyzeRetainingWall(input);
        expect(r.U).toBeCloseTo(39.7305, 3);
        expect(r.U_arm).toBeCloseTo(1.8, 6);
        expect(r.M_overturning).toBeCloseTo(154.43 + 39.7305 * 1.8, 1);   // 225.94
    });

    test('stability: 0.9·M_R/M_O = 1.302 (< 1.4), sliding 0.9·μ·(ΣW − U)/ΣH = 0.704', () => {
        const r = analyzeRetainingWall(input);
        expect(r.fos_overturning).toBeCloseTo(0.9 * 326.77875 / 225.9449, 3);
        expect(r.fos_sliding).toBeCloseTo(0.9 * 0.5 * (203.175 - 39.7305) / 104.43, 3);
        expect(r.overturning_ok).toBe(false);
        expect(r.sliding_ok).toBe(false);
    });

    test('x_bar = 0.6169 m, eccentricity = −0.7331 m (outside the middle third)', () => {
        const r = analyzeRetainingWall(input);
        // V = 203.175 − 39.7305 = 163.4445; x̄ = (326.77875 − 225.9449)/163.4445
        expect(r.V_bearing).toBeCloseTo(163.4445, 3);
        expect(r.x_bar).toBeCloseTo(0.61693, 4);
        expect(r.eccentricity).toBeCloseTo(-0.73307, 4);
    });

    test('p_toe = 159.15 kN/m², p_heel = −38.08 kN/m² (tension → REVISE)', () => {
        const r = analyzeRetainingWall(input);
        expect(r.p_toe).toBeCloseTo(159.15, 1);
        expect(r.p_heel).toBeCloseTo(-38.08, 1);
        expect(r.bearing_ok).toBe(false);
        expect(r.overallStatus).toBe('REVISE');
    });
});

// ─── Waffle-slab benchmark ────────────────────────────────────────────────

describe('WS-D-2: waffle-slab effective depth tracks rib_bar_dia', () => {
    const baseInput = {
        Lx: 6, Ly: 6,
        spacing_x: 0.9, spacing_y: 0.9,
        bw: 150, D: 350, Df: 75,
        cover: 30, fck: 25, fy: 500,
        w_live: 3, w_finish: 1.5,
    };

    test('default rib_bar_dia = 16 mm → d = 312 mm', () => {
        const r = analyzeWaffleSlab(baseInput);
        // d = D - cover - barDia/2 = 350 - 30 - 16/2 = 312
        expect(r.ribX.d_eff).toBe(312);
    });

    test('explicit rib_bar_dia = 20 mm → d = 310 mm', () => {
        const r = analyzeWaffleSlab({ ...baseInput, rib_bar_dia: 20 });
        // d = 350 - 30 - 20/2 = 310
        expect(r.ribX.d_eff).toBe(310);
    });

    test('explicit rib_bar_dia = 25 mm → d = 307.5 mm', () => {
        const r = analyzeWaffleSlab({ ...baseInput, rib_bar_dia: 25 });
        // d = 350 - 30 - 25/2 = 307.5
        expect(r.ribX.d_eff).toBe(307.5);
    });

    test('explicit rib_bar_dia = 12 mm → d = 314 mm', () => {
        const r = analyzeWaffleSlab({ ...baseInput, rib_bar_dia: 12 });
        // d = 350 - 30 - 12/2 = 314
        expect(r.ribX.d_eff).toBe(314);
    });

    test('d DECREASES as rib_bar_dia INCREASES (correct sensitivity)', () => {
        const r12 = analyzeWaffleSlab({ ...baseInput, rib_bar_dia: 12 });
        const r16 = analyzeWaffleSlab({ ...baseInput, rib_bar_dia: 16 });
        const r20 = analyzeWaffleSlab({ ...baseInput, rib_bar_dia: 20 });
        const r25 = analyzeWaffleSlab({ ...baseInput, rib_bar_dia: 25 });
        expect(r12.ribX.d_eff).toBeGreaterThan(r16.ribX.d_eff);
        expect(r16.ribX.d_eff).toBeGreaterThan(r20.ribX.d_eff);
        expect(r20.ribX.d_eff).toBeGreaterThan(r25.ribX.d_eff);
    });
});

describe('WS-ASTMIN-2: waffle-slab Ast_min is conservative (>= beam rule)', () => {
    test('narrow rib: slab rule governs, but engine value >= beam rule', () => {
        const r = analyzeWaffleSlab({
            Lx: 6, Ly: 6, spacing_x: 0.9, spacing_y: 0.9,
            bw: 150, D: 350, Df: 75, cover: 30, fck: 25, fy: 500,
            w_live: 3, w_finish: 1.5,
        });
        // Beam rule: 0.85/fy * bw * d = 0.85/500 * 150 * 312 = 79.56 mm²
        const beamRule = (0.85 / 500) * 150 * r.ribX.d_eff;
        expect(r.ribX.Ast_min).toBeGreaterThanOrEqual(beamRule);
        // The fix is conservative: never returns less than the beam rule.
    });

    test('wide rib: both rules comparable, engine value >= beam rule', () => {
        const r = analyzeWaffleSlab({
            Lx: 4, Ly: 4, spacing_x: 0.4, spacing_y: 0.4,
            bw: 300, D: 250, Df: 60, cover: 30, fck: 25, fy: 500,
            w_live: 3, w_finish: 1.5,
        });
        const beamRule = (0.85 / 500) * 300 * r.ribX.d_eff;
        expect(r.ribX.Ast_min).toBeGreaterThanOrEqual(beamRule);
    });

    test('deep rib with small flange: slab rule still wins (conservative)', () => {
        const r = analyzeWaffleSlab({
            Lx: 5, Ly: 5, spacing_x: 0.3, spacing_y: 0.3,
            bw: 200, D: 500, Df: 50, cover: 25, fck: 25, fy: 500,
            w_live: 3, w_finish: 1.5,
        });
        const beamRule = (0.85 / 500) * 200 * r.ribX.d_eff;
        expect(r.ribX.Ast_min).toBeGreaterThanOrEqual(beamRule);
    });
});
