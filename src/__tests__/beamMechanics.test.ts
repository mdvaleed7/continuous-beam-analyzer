import { analyzeBeam, computeSpanDeflection, F, toFrac } from '../components/beamEngine';
import { renderNumericResultsHTML, renderValidationHTML } from '../components/beamHtml';

const single = { nSpans: 1, loadCase: 'udl', endCond: 'pinned' };
const taper = { d1: 2, d2: 1, b: 12, E: 1, L: 1 };

function exact(value: F, p: number, q = 1) {
    expect(value.approx).toBe(false);
    expect(value.n / value.d).toBe(p / q);
}

test('decimal exponents retain small loads; invalid and unsafe values cannot masquerade as exact', () => {
    exact(toFrac(1e-7), 1, 10000000);
    exact(toFrac(-1.25e-7), -1, 8000000);
    expect(() => toFrac(Infinity)).toThrow();
    expect(() => new F(NaN)).toThrow();
    expect(new F(Number.MAX_SAFE_INTEGER).add(new F(1)).approx).toBe(true);
});

test('Set A: unit UDL with end restraints and two equal spans', () => {
    const ss = analyzeBeam(single);
    exact(ss.reactions[0].Rv, 1, 2);
    exact(ss.spans[0].maxMExact, 1, 8);
    const ff = analyzeBeam({ ...single, endCond: 'fixed-fixed' });
    exact(ff.spans[0].MLeft_frac, -1, 12);
    exact(ff.spans[0].MRight_frac, -1, 12);
    const fp = analyzeBeam({ ...single, endCond: 'fixed' });
    exact(fp.reactions[0].Rv, 5, 8);
    exact(fp.spans[0].MLeft_frac, -1, 8);
    const two = analyzeBeam({ ...single, nSpans: 2 });
    exact(two.reactions[1].Rv, 5, 4);
    exact(two.spans[1].MLeft_frac, -1, 8);
});

test('three-moment equation: spans 1 and 2, EI ratio 1:2, unit UDL', () => {
    // MB = -(1 + 8/2)/(8*(1 + 2/2)); RA = 1/2 + MB; RC = 1 + MB/2.
    const r = analyzeBeam({ ...single, nSpans: 2, spanLengths: [new F(1), new F(2)],
        spanEIs: [new F(1), new F(2)] });
    exact(r.spans[1].MLeft_frac, -5, 16);
    exact(r.reactions[0].Rv, 3, 16);
    exact(r.reactions[2].Rv, 27, 32);
    exact(r.totalReaction, 3);
});

test('partial uniform load: fixed end moments from integrating cubic rotation shapes', () => {
    const r = analyzeBeam({ ...single, endCond: 'fixed-fixed', lastSpanLoadStop: .5 });
    exact(r.reactions[0].Rv, 13, 32);
    exact(r.reactions[1].Rv, 3, 32);
    exact(r.reactions[0].Rt, 11, 192);
    exact(r.reactions[1].Rt, -5, 192);
});

test('partially loaded taper: sum of forces and first moment about left support', () => {
    const r = analyzeBeam({ ...single, spanTapers: [taper], lastSpanLoadStop: .5 });
    expect(r.reactions[0].Rv.fl()).toBeCloseTo(.375, 7);
    expect(r.reactions[1].Rv.fl()).toBeCloseTo(.125, 7);
    expect(r.spans[0].MRight).toBeCloseTo(0, 7);
    expect(r.spans[0].M(.75)).toBeCloseTo(.03125, 7);
});

test('combined loading retains both unit responses through a taper and cutoff', () => {
    const r = analyzeBeam({ ...single, spanTapers: [taper], lastSpanLoadStop: .5,
        loadCase: 'udl+uvl', w1Val: 0, w2Val: 6 });
    // Rising triangle over half the span: 1.5 at x=1/3. Reversed: centroid at 1/6.
    expect(r.reactions[0].Rv.fl(0, 6)).toBeCloseTo(1, 7);
    expect(r.reactions[1].Rv.fl(0, 6)).toBeCloseTo(.5, 7);
    expect(r.reactions[1].Rv.fl(6, 0)).toBeCloseTo(.25, 7);
    expect(renderValidationHTML(r)).not.toContain('valid-mismatch');
    expect(renderNumericResultsHTML(r, 99, 0, 6)).toContain('<td>1.000</td>');
});

test('fixed-fixed taper tends continuously to a prismatic member', () => {
    const r = analyzeBeam({ ...single, spanTapers: [{ ...taper, d1: 1.00001 }], endCond: 'fixed-fixed' });
    expect(r.reactions[0].Rv.fl()).toBeCloseTo(.5, 5);
    expect(r.reactions[0].Rt.fl()).toBeCloseTo(1 / 12, 5);
});

test('signed midspan displacement for unit UDL, L=1 m, EI=1 kN m2', () => {
    const r = analyzeBeam(single);
    const points = computeSpanDeflection(r.spans[0],
        { v_L: 0, v_R: 0, theta_L: -1 / 24, theta_R: 1 / 24 }, 1, 1, 1, 2);
    expect(points[1].deflection_mm).toBeCloseTo(-5000 / 384, 8);
});

test('Set B: propped wall, zero pressure at the top and unit pressure at the fixed base', () => {
    // Virtual work for unit prop load: integral (1-z) z^2 (3-z)/2 dz, z measured from base.
    const r = analyzeBeam({ ...single, endCond: 'fixed-right', loadCase: 'custom',
        customLoads: [{ wL: new F(0), wR: new F(1) }] });
    exact(r.reactions[0].Rv, 1, 10);
    exact(r.reactions[1].Rv, 2, 5);
    exact(r.spans[0].MLeft_frac, 0);
    exact(r.spans[0].MRight_frac, -1, 15);
    exact(r.totalReaction, 1, 2);
});

test('half-span load gives half the symmetric fixed-fixed midpoint displacement', () => {
    const r = analyzeBeam({ ...single, endCond: 'fixed-fixed', lastSpanLoadStop: .5 });
    const fixed = { v_L: 0, v_R: 0, theta_L: 0, theta_R: 0 };
    const pts = computeSpanDeflection(r.spans[0], fixed, 1, 1, 1, 2);
    expect(pts[1].deflection_mm).toBeCloseTo(-1000 / 768, 8);
    expect(pts[2].deflection_mm).toBeCloseTo(0, 10);
    expect(() => computeSpanDeflection(r.spans[0], fixed, 1, 1, 0)).toThrow(RangeError);
});

test('a 2 m load on a 6 m beam closes at the pin and includes the load cutoff on the diagram', () => {
    const r = analyzeBeam({ ...single, spanLengths: [new F(6)], lastSpanLoadStop: 2 });
    exact(r.reactions[0].Rv, 5, 18);
    exact(r.reactions[1].Rv, 1, 18);
    exact(r.spans[0].MRight_frac, 0);
    expect(r.spans[0].vPts).toContainEqual({ x: 1 / 3, v: expect.closeTo(-1 / 18, 9) });
    expect(r.equilibrium.moment.ok).toBe(true);
});
