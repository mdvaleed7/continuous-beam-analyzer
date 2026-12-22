# Beam and isolated footing safety gates

Audited baseline: `b51be98780fb3848e57e0c5a8e2d66b28ba06401`.

- Beam tab: length and physical stiffness are separate from reference display units. A tapered span's EI entry is its physical **right-end** EI; the depth ratio is left/right. The previous reference-dependent taper can change saved comparison results. Equivalent linear-depth rectangular taper; nonprismatic displacement recovery is not supported. No claim of full solver verification.
- Footing: column/pedestal plan must fit inside the footing; finite positive dimensions and cover/bar fit are required. A failed concrete load-transfer interface cannot pass or qualify for optimization. Required dowel area alone does not demonstrate provided reinforcement, force transfer or anchorage; no override is provided.
- These checks and benchmarks do not replace project geotechnical advice, adopted-code checks, and independent structural review.

Regression fixtures are in `src/__tests__/practicalSafetyGates.test.ts`. Reproduce with `npm ci`, `npm test -- --ci --runInBand`, `npm run typecheck`, `npm run lint`, and `npm run build`.

## Additional input controls

- Beam analysis rejects unknown support/load types, incomplete support masks and custom loads, and a final-span load cutoff beyond that span. Zero cutoff still means the full span.
- The retaining-wall module has a separate groundwater switch; 0 mm means at grade when enabled. Existing numerical input without the switch keeps legacy 0 = dry. The model still uses level Rankine backfill and its existing simplified soil-weight and uplift assumptions.
- Footing pedestal height and X/Z plan dimensions are independent in new input; older callers omitting height preserve offset-based geometry. Column, pedestal and footing are assumed centered.

- For the retaining wall, both total wall height and retained soil height are measured from the **bottom of the base slab**. Retained soil above the wall crest is outside the level-backfill model and is rejected, including by the optimizer. No load formulas changed for accepted inputs.

## Independent mechanics benchmarks

- Three simply supported-ended continuous spans of 4, 6 and 7 m under 10 kN/m, with right-end EI of 18,000, 32,000 and 24,000 kN·m². Independent complementary energy minimized Σ∫(M₀ + ΣmⱼNⱼ)²/(2EI) dx with linear unit-end-moment diagrams Nⱼ on pin-released spans and M₀ = w x(L−x)/2. For tapered spans, EI(x) is proportional to interpolated depth cubed. Independent Gauss–Legendre quadrature orders 16, 32 and 64 agreed within 1e-10 in physical units; the app was within 0.0001 kN or kN·m for the measured reactions/moments. Includes opposite depth ratios 2:1 and 0.5:1, and 3:1 and 0.35:1. This is reference quadrature convergence, not a displacement or mesh-convergence claim.
- Virtual discontinuity: an artificial node at the end of the loaded 2 m of a 6 m simply supported beam is not a support. Reactions are 25, 0 and 5 kN, with 20 kN·m at the kink. Prescribed support settlement and nonprismatic deflection are not validated features.
- Footing contact: the manufactured 8×7 mm triangular pressure wedge on a 3×2 m base has 2,000 kPa peak and resultant 0.0186667 kN. The previous iteration returned approximately 188 kPa. Corner triangles now use their exact force-centroid relation; other partial-contact results must satisfy explicit force and line-of-action residual checks, otherwise no design is returned. The manufactured tiny contact is a numerical test, not an acceptable foundation detail.
- Retaining wall: the 4 m at-grade water case confirms the signed horizontal hydrostatic overturning, upward uplift (reduces bearing resultant), and uplift moment 2B/3 from the toe for the modeled triangular uplift assumption.

- Footing scope is limited to compressive column action and the implemented base checks. A footing with no compressive bearing resultant cannot be reported as fully in contact. Tensile column transfer is rejected even if self-weight leaves some soil bearing; hold-down, moment transfer detailing and load-reversal reinforcement require independent design. This does not suppress eccentric-compression cases with contact loss where explicitly enabled.
