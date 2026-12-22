import { analyzeRetainingWall, optimizeRetainingWall } from '../components/retainingWallEngine';
import { analyzeBeam, spanTaperFromEndEI, toFrac } from '../components/beamEngine';
import { analyzeFooting, optimizeFooting, type FootingConfig } from '../components/footingEngine';

const footing: FootingConfig = {
    label: 'F1', footingType: 'flat', col_a: 200, col_b: 200,
    Fy: 1200, Mx: 0, Mz: 0, sbc: 500, loadFactor: 1.5,
    depthFill: 1, gammaFill: 18, gammaConcrete: 25,
    fck: 25, fy: 500, grade: 'M25', steelGrade: 'Fe500',
    cover: 50, barDiaX: 16, barDiaZ: 16, L: 3, B: 3, D: 0.75,
    pedestalOffset: 0, pedestal_a: 200, pedestal_b: 200,
};
const trials = { minL: 3, maxL: 3, stepL: 0.1, minB: 3, maxB: 3, stepB: 0.1,
    minD: 0.75, maxD: 0.75, stepD: 0.05 };

test('failed concrete interface bearing with unverified dowels cannot pass or be optimized', () => {
    const result = analyzeFooting(footing);
    expect(result.bearing[0]).toMatchObject({ Pu: 1800, capacity: 900, ok: false, As_dowel_req: 2687 });
    expect(result.overallStatus).toBe('REVISE');
    expect(optimizeFooting(footing, trials)).toMatchObject({ feasibleCount: 0, optimum: null });
});

test('column or pedestal outside footing fails closed in analysis and optimization', () => {
    const column = { ...footing, col_a: 3200, col_b: 3200 };
    expect(() => analyzeFooting(column)).toThrow(/inside the footing/);
    expect(optimizeFooting(column, trials)).toMatchObject({ feasibleCount: 0, optimum: null });
    expect(() => analyzeFooting({ ...footing, col_a: 2800, pedestalOffset: 150 })).toThrow(/inside the footing/);
    expect(() => analyzeFooting({ ...footing, L: NaN })).toThrow(/finite and positive/);
});

test('changing normalization reference does not change physical tapered beam forces', () => {
    const L = [6, 6];
    const EI = [10000, 20000];
    const taper = spanTaperFromEndEI(EI[0], 2, L[0]);
    expect(taper.E * taper.b * taper.d2 ** 3 / 12).toBeCloseTo(EI[0], 8);
    function solve(ref: number) {
        const r = analyzeBeam({
            nSpans: 2, loadCase: 'udl', endCond: 'pinned',
            spanLengths: L.map(value => toFrac(value)), spanEIs: EI.map(value => toFrac(value)),
            spanTapers: [taper, null], refSpanL: ref, refSpanEI: ref,
            L_ref_phys: L[ref], EI_ref_phys: EI[ref],
        });
        return {
            M: r.spans[1].MLeft_frac.fl() * 10 * L[ref] ** 2,
            R: r.reactions.map((s: { Rv: { fl: () => number } }) => s.Rv.fl() * 10 * L[ref]),
        };
    }
    const a = solve(0), b = solve(1);
    expect(a.M).toBeCloseTo(-37.985022972, 6);
    expect(a.R[1]).toBeCloseTo(72.661674324, 6);
    expect(b.M).toBeCloseTo(a.M, 7);
    b.R.forEach((reaction: number, i: number) => expect(reaction).toBeCloseTo(a.R[i], 7));
});

test('invalid beam configurations do not silently become other engineering models', () => {
    const model = { nSpans: 1, loadCase: 'udl', endCond: 'pinned' };
    expect(() => analyzeBeam({ ...model, loadCase: 'UDL' })).toThrow(/Unsupported beam load/);
    expect(() => analyzeBeam({ ...model, endCond: 'pin' })).toThrow(/Unsupported beam end/);
    expect(() => analyzeBeam({ ...model, supportMask: [true] })).toThrow(/every beam node/);
    expect(() => analyzeBeam({ ...model, loadCase: 'custom', customLoads: [] })).toThrow(/endpoint loads/);
    expect(() => analyzeBeam({ ...model, lastSpanLoadStop: 2 })).toThrow(/exceeds the final span/);
    expect(() => analyzeBeam({ ...model, loadCase: 'uvl-span' })).not.toThrow();
});

test('at-grade water differs from dry and matches a hydrostatic hand benchmark', () => {
    const input = {
        H: 4000, D_stem_base: 400, D_stem_top: 200, D_base: 400,
        B: 2400, B_toe: 600, phi: 30, gamma_soil: 18, gamma_concrete: 24,
        q_surcharge: 10, mu: 0.45, sbc: 200, waterTableDepth: 0,
        fck: 25, fy: 500, grade: 'M25', steelGrade: 'Fe500', cover: 50, loadFactor: 1.5,
    };
    expect(analyzeRetainingWall(input).Pa_water).toBe(0);
    const wet = analyzeRetainingWall({ ...input, waterTableEnabled: true });
    expect(wet.Pa_water).toBeCloseTo(0.5 * 9.81 * 4 ** 2, 8);
    expect(wet.Pa_water_arm).toBeCloseTo(4 / 3, 8);
    expect(wet.Pa).toBeCloseTo(0.5 * (1 / 3) * (18 - 9.81) * 4 ** 2, 8);
});

test('pedestal height and its plan geometry are independent and both drive self-weight', () => {
    const config = { ...footing, pedestalHeight: 300, pedestal_a: 500, pedestal_b: 700 };
    const r = analyzeFooting(config);
    expect(r.concreteVol).toBeCloseTo(3 * 3 * 0.75 + 0.5 * 0.7 * 0.3, 8);
    expect(r.bearing.map(entry => entry.location)).toEqual(['Column on pedestal', 'Pedestal on footing']);
    expect(analyzeFooting({ ...config, pedestalHeight: 400 }).concreteVol - r.concreteVol).toBeCloseTo(0.035, 8);
    expect(() => analyzeFooting({ ...config, pedestal_a: 150 })).toThrow(/inside the pedestal/);
});

test('level backfill above the retaining-wall crest is outside model scope and cannot be optimized', () => {
    const input = {
        H: 4000, H_soil: 5000, D_stem_base: 400, D_stem_top: 200, D_base: 400,
        B: 2400, B_toe: 600, phi: 30, gamma_soil: 18, gamma_concrete: 24,
        q_surcharge: 10, mu: 0.45, sbc: 200, waterTableDepth: 0,
        fck: 25, fy: 500, grade: 'M25', steelGrade: 'Fe500', cover: 50, loadFactor: 1.5,
    };
    expect(() => analyzeRetainingWall(input)).toThrow(/from the bottom of the base/);
    expect(() => analyzeRetainingWall({ ...input, H_soil: input.H })).not.toThrow();
    expect(optimizeRetainingWall(input, { minB: 2400, maxB: 2400, stepB: 100,
        minThk: 400, maxThk: 400, stepThk: 50, toeRatios: [0.25] }))
        .toMatchObject({ feasibleCount: 0, optimum: null });
});

test('unsupported tensile column transfer and zero bearing compression cannot appear SAFE', () => {
    const base = { ...footing, depthFill: 0 };
    const weight = base.L * base.B * base.D * base.gammaConcrete; // 168.75 kN
    for (const Fy of [-weight, -weight + 1]) {
        const c = { ...base, Fy };
        expect(() => analyzeFooting(c)).toThrow(/column uplift is outside this footing model/);
        expect(optimizeFooting(c, trials)).toMatchObject({ feasibleCount: 0, optimum: null });
    }
    const noCompression = analyzeFooting({ ...base, Fy: 0, gammaConcrete: 0 });
    expect(noCompression.soilPressure).toMatchObject({ contactOk: false, fullContact: false, sbcCheck: false, contactFraction: 0 });
    expect(noCompression.overallStatus).toBe('REVISE');
});
