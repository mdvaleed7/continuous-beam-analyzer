import { analyzeBeam, spanTaperFromEndEI, toFrac } from '../components/beamEngine';
import { noTensionBearing } from '../components/footingEngine';
import { analyzeRetainingWall } from '../components/retainingWallEngine';

const f = (x: number) => toFrac(x);

test.each([
    [[1, 1, 1], [-19.76567020250725, -51.02410800385738], [15.0585824494, 49.7316779171, 77.4988979198, 27.7108417137]],
    [[2, 0.5, 1], [-15.89040901503901, -53.64286867013543], [16.0273977462, 47.6805256446, 78.9553435621, 27.3367330471]],
    [[3, 0.35, 1], [-13.45307438553827, -56.51500322236939], [16.6367314036, 46.1862804569, 80.2505600284, 26.9264281111]],
])('three unequal spans match independent released-span least work (depth ratios %j)', (ratios, moments, forces) => {
    const L = [4, 6, 7], EI = [18000, 32000, 24000], q = 10;
    // Values are independently computed by complementary-energy integration.
    // 16, 32 and 64 Gauss points agreed within 1e-10 in physical units.
    for (const ref of [0, 2]) {
        const result = analyzeBeam({
            nSpans: 3, loadCase: 'udl', endCond: 'pinned', spanLengths: L.map(f), spanEIs: EI.map(f),
            spanTapers: ratios.map((ratio, i) => ratio === 1 ? null : spanTaperFromEndEI(EI[i], ratio, L[i])),
            refSpanL: ref, refSpanEI: ref, L_ref_phys: L[ref], EI_ref_phys: EI[ref],
        });
        moments.forEach((M, i) => expect(Math.abs(result.spans[i + 1].MLeft_frac.fl() * q * L[ref] ** 2 - M)).toBeLessThan(1e-4));
        forces.forEach((R, i) => expect(Math.abs(result.reactions[i].Rv.fl() * q * L[ref] - R)).toBeLessThan(1e-4));
    }
});

test('virtual load-break node preserves equilibrium and does not add a support', () => {
    // A 6 m simply supported beam, with 15 kN/m on the first 2 m.
    // ΣM about A: R_C × 6 = 30 × 1. At the kink M = R_A × 2 − 30 × 1.
    const result = analyzeBeam({
        nSpans: 2, loadCase: 'custom', endCond: 'pinned', spanLengths: [2, 4].map(f), spanEIs: [30000, 30000].map(f),
        customLoads: [{ wL: f(1), wR: f(1) }, { wL: f(0), wR: f(0) }], supportMask: [true, false, true],
    });
    expect(result.reactions.map((b: { Rv: { fl: () => number } }) => b.Rv.fl() * 15 * 2)).toEqual([25, 0, 5]);
    expect(result.spans[1].MLeft_frac.fl() * 15 * 2 ** 2).toBeCloseTo(20, 10);
});

test.each([[1.2, 0.8, 400, 1, 1], [0.008, 0.007, 2000, -1, 1]])(
    'manufactured triangular footing stress field recovers peak and contact (%j×%j m)',
    (a, b, peak, sx, sz) => {
        const L = 3, B = 2;
        // Integrating p = peak(1-u/a-v/b) over u/a+v/b ≤ 1 gives N=peak*a*b/6
        // and pressure-resultant centroid (a/4,b/4) inward from the loaded corner.
        const N = peak * a * b / 6;
        const result = noTensionBearing(N, sx * (L / 2 - a / 4), sz * (B / 2 - b / 4), L, B);
        expect(result.overturning).toBe(false);
        expect(result.p_max).toBeCloseTo(peak, 6);
        expect(result.contactFraction).toBeCloseTo(a * b / (2 * L * B), 10);
    },
);

test('one-axis footing loss of contact satisfies the force and moment hand solution', () => {
    const result = noTensionBearing(600, 0.7, 0, 3, 2);
    const compressionLength = 3 * (1.5 - 0.7);
    expect(result.p_max).toBeCloseTo(2 * 600 / (compressionLength * 2), 7);
    expect(result.contactFraction).toBeCloseTo(compressionLength / 3, 10);
});

test('groundwater decreases stabilizing vertical load and adds the correct overturning moments', () => {
    const cfg = {
        H: 4000, H_soil: 4000, D_stem_base: 400, D_stem_top: 400, D_base: 400,
        B: 2600, B_toe: 600, phi: 30, gamma_soil: 18, gamma_concrete: 24,
        q_surcharge: 0, mu: 0.45, sbc: 300, waterTableDepth: 0,
        fck: 25, fy: 500, grade: 'M25', steelGrade: 'Fe500', cover: 50, loadFactor: 1.5,
    };
    const dry = analyzeRetainingWall(cfg), wet = analyzeRetainingWall({ ...cfg, waterTableEnabled: true });
    // Triangular heel-to-toe uplift acts upward through 2B/3 from the toe.
    const U = 0.5 * 9.81 * 4 * 2.6;
    const wetLateral = (9.81 + (18 - 9.81) / 3) * 4 ** 2 / 2;
    expect(dry.M_overturning).toBeCloseTo(0.5 * 18 / 3 * 4 ** 2 * (4 / 3), 8);
    expect(dry.SigmaV - wet.SigmaV).toBeCloseTo(U, 8);
    expect(wet.M_overturning).toBeCloseTo(wetLateral * (4 / 3) + U * (2 * 2.6 / 3), 8);
});

test('an unresolved thin-strip contact must not return an apparently passing finite pressure', () => {
    expect(() => noTensionBearing(1, 1.499999, 0.2, 3, 2)).toThrow(/did not converge to force and moment equilibrium/);
});
