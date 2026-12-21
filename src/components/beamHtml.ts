/**
 * beamHtml.ts — HTML rendering for the continuous beam analyzer.
 *
 * Split from beamEngine.ts (ARCH-01): the original 1,895-line file mixed the
 * mathematical solver, canvas drawing, and HTML rendering into a single
 * module. This file holds only the HTML string generators that produce the
 * reactions table, span cards, validation summary, and numeric results table.
 *
 * Expressions and numeric extrema come from the same solved spans.
 */

import { alphaLabel, formatCoeffTerm, F, ONE } from './beamEngine';
import { escapeHtml } from './reportCss';

export function renderReactionsHTML(result: any, wVal: number, LVal: any): { reactionsHtml: string; eqHtml: string } {
    const { reactions, endCond, labels, alphas, refSpanL, loadCase } = result;
    const isCombined = loadCase === 'udl+uvl';
    const allAlphaOne = alphas.every((a: any) => a.eq(ONE));
    const refSuffix = allAlphaOne ? '' : `<sub>${refSpanL + 1}</sub>`;
    const unitF = isCombined ? `l${refSuffix}` : `wl${refSuffix}`;
    const unitM = isCombined ? `l${refSuffix}²` : `wl${refSuffix}²`;

    // Always display decimals (3 dp) — no fraction output
    const { force } = result.equilibrium;
    const fmt = (v: any) => v.fl(result.w1Val, result.w2Val).toFixed(3);
    // ponytail: removed dead duplicate `fmtStr` (was byte-identical to `fmt`).
    const fmtStr = fmt;

    const headerLabel = 'Reaction (Numeric)';
    let html = `<div class="table-wrap"><table style="width:100%;border-collapse:collapse;"><thead><tr><th style="min-width:80px;">Support</th><th style="min-width:70px;">Type</th><th style="min-width:140px;">${headerLabel}</th><th style="min-width:100px;">Expression</th></tr></thead><tbody>`;
    for (let i = 0; i < reactions.length; i++) {
        const r = reactions[i];
        const isFixedLeft = i === 0 && (endCond === 'fixed' || endCond === 'fixed-fixed');
        const isFixedRight = i === reactions.length - 1 && (endCond === 'fixed-fixed' || endCond === 'fixed-right');
        const isFixed = isFixedLeft || isFixedRight;
        const Rv = r.Rv;
        html += `<tr>
            <td><strong>R<sub>${escapeHtml(r.label)}</sub></strong></td>
            <td>Force</td>
            <td>${fmt(Rv)}<span class="unit-label"> × ${unitF}</span></td>
            <td class="val-decimal">${fmtStr(Rv)}</td>
        </tr>`;
        if (isFixed) {
            const Mt = isFixedLeft ? r.Rt.neg() : r.Rt;
            html += `<tr>
                <td><strong>M<sub>${escapeHtml(r.label)}</sub></strong></td>
                <td>Moment</td>
                <td>${fmt(Mt)}<span class="unit-label"> × ${unitM}</span></td>
                <td class="val-decimal">${fmtStr(Mt)}</td>
            </tr>`;
        }
    }
    html += '</tbody></table></div>';

    const eqHtml = force.ok
        ? `<div class="equil-note">✓ Vertical equilibrium verified: ΣR = ${force.measured.toFixed(3)}</div>`
        : `<div class="equil-note error">✗ Vertical equilibrium failed: ΣR = ${force.measured.toFixed(3)}, Load = ${force.target.toFixed(3)}</div>`;
    
    return { reactionsHtml: html, eqHtml };
}

export function renderSpanCardsHTML(result: any, wVal: number, LVal: any): string {
    const { alphas, refSpanL, loadCase } = result;
    const isCombined = loadCase === 'udl+uvl';    const allAlphaOne = alphas.every((a: any) => a.eq(ONE));
    const refSuffix = allAlphaOne ? '' : `<sub>${refSpanL + 1}</sub>`;
    const unitM = isCombined ? `l${refSuffix}²` : `wl${refSuffix}²`;
    const unitV = isCombined ? `l${refSuffix}` : `wl${refSuffix}`;

    let html = '';
    for (const sp of result.spans) {
        const si = sp.spanIdx;
        const delay = si * 80;
        const alpha = sp.alpha;
        const aLabel = alphaLabel(alpha);

        // Info badge
        const betaStr = result.betas[si].eq(ONE) ? '' : ` | EI ratio: ${result.betas[si].str()}`;
        const spanInfo = `Length: ${aLabel}${betaStr}`;

        let loadDesc;
        const wlf = sp.wL_frac, wrf = sp.wR_frac;
        if (wlf.isLinExpr) {
            loadDesc = wlf.eq(wrf) ? `Load: ${wlf.str()}` : `Load: ${wlf.str()} → ${wrf.str()}`;
        } else {
            loadDesc = wlf.eq(wrf) ? `UDL: w = ${wlf.str()}` : `Trapezoidal: ${wlf.str()} → ${wrf.str()}`;
        }
        if (sp.isPartialLoad) {
            const unit = isCombined ? '' : 'w';
            loadDesc = `Load: ${sp.wL.toFixed(3)}${unit} → ${sp.wStop.toFixed(3)}${unit} at x=${sp.loadStopDistA.toFixed(3)}l`;
        }
            // Shear equation
            let vEq = `V(x) = ${sp.VLeft_frac.str()}`;
            if (sp.isPartialLoad) {
                vEq = `V(x) [piecewise at a=${sp.loadStopDistA.toFixed(2)}]`;
            } else {
                if (!wlf.isZero()) {
                    if (wlf.isLinExpr) {
                        vEq += ` − (${wlf.str()})·x`;
                    } else {
                        vEq += formatCoeffTerm(wlf.neg(), 'x');
                    }
                }
                if (!wlf.eq(wrf)) {
                    const dwExpr = wlf.sub(wrf);
                    if (dwExpr.isLinExpr) {
                        vEq += ` + (${dwExpr.str()})·x²/(2·${alphaLabel(alpha)})`;
                    } else {
                        const dwCoeff = dwExpr.div(new F(2).mul(alpha));
                        vEq += formatCoeffTerm(dwCoeff, 'x²');
                    }
                }
            }
            // Moment equation
            let mEq = `M(x) = ${sp.MLeft_frac.str()}`;
            if (sp.isPartialLoad) {
                mEq = `M(x) [piecewise at a=${sp.loadStopDistA.toFixed(2)}]`;
            } else {
                if (sp.VLeft_frac.isLinExpr) {
                    mEq += ` + (${sp.VLeft_frac.str()})·x`;
                } else {
                    mEq += formatCoeffTerm(sp.VLeft_frac, 'x');
                }
                if (!wlf.isZero()) {
                    if (wlf.isLinExpr) {
                        mEq += ` − (${wlf.str()})·x²/2`;
                    } else {
                        mEq += formatCoeffTerm(wlf.div(new F(2)).neg(), 'x²');
                    }
                }
                if (!wlf.eq(wrf)) {
                    const dwExpr = wlf.sub(wrf);
                    if (dwExpr.isLinExpr) {
                        mEq += ` + (${dwExpr.str()})·x³/(6·${alphaLabel(alpha)})`;
                    } else {
                        const dw6a = dwExpr.div(new F(6).mul(alpha));
                        mEq += formatCoeffTerm(dw6a, 'x³');
                    }
                }
            }
            const fmtFl = (frac: any) => frac.fl(result.w1Val, result.w2Val).toFixed(3);
            const vLStr = fmtFl(sp.VLeft_frac);
            const vRStr = fmtFl(sp.VRight_frac);
            const mLStr = fmtFl(sp.MLeft_frac);
            const mRStr = fmtFl(sp.MRight_frac);

            const eqBlock = `
            <div class="span-section-title">Shear Force</div>
            <div class="span-expr">${vEq}</div>
            <div class="span-row"><span class="span-row-label">V(0)</span><span class="span-row-value">${vLStr}<span class="unit-label"> × ${unitV}</span></span></div>
            <div class="span-row"><span class="span-row-label">V(${aLabel})</span><span class="span-row-value">${vRStr}<span class="unit-label"> × ${unitV}</span></span></div>
            <div class="span-section-title">Bending Moment</div>
            <div class="span-expr">${mEq}</div>
            <div class="span-row"><span class="span-row-label">M(0)</span><span class="span-row-value">${mLStr}<span class="unit-label"> × ${unitM}</span></span></div>
            <div class="span-row"><span class="span-row-label">M(${aLabel})</span><span class="span-row-value">${mRStr}<span class="unit-label"> × ${unitM}</span></span></div>`;

        // Zero shear and max moment
        let zeroShearStr = '—', maxMStr = '—', distStr = '—';
        // Always show decimals (3 dp)
        if (sp.zeroShearX !== null) {
            zeroShearStr = `${sp.zeroShearX.toFixed(3)} l`;
        }
        if (sp.maxM !== null) {
            maxMStr = `${sp.maxM.toFixed(3)} ${unitM}`;
        }
        if (sp.maxMx !== null) {
            const cumDist = result.cumAlphas[si].fl();
            distStr = `${(cumDist + sp.maxMx).toFixed(3)} l from ${result.labels[0]}`;
        }

        html += `<div class="span-card" style="animation-delay:${delay}ms">
            <div class="span-card-header">
                <span class="span-card-title">Span ${si + 1} (${sp.leftLabel} → ${sp.rightLabel})</span>
                <span class="span-card-badge">${loadDesc}</span>
            </div>
            <div class="span-info-row">${spanInfo}</div>
            ${eqBlock}
            <div class="span-highlight">
                <div class="span-row"><span class="span-row-label">Zero Shear at</span><span class="span-row-value">${zeroShearStr}</span></div>
                <div class="span-row"><span class="span-row-label">Max Moment</span><span class="span-row-value">${maxMStr}</span></div>
                <div class="span-row"><span class="span-row-label">Distance from ${result.labels[0]}</span><span class="span-row-value">${distStr}</span></div>
            </div>
        </div>`;
    }
    return html;
}

// ───────────────────── Validation ─────────────────────

export function renderValidationHTML(result: any): string {
    const { force, moment } = result.equilibrium;
    const isEquilFy = force.ok, isEquilM = moment.ok;
    const numeric = force.tolerance > 0 || moment.tolerance > 0;
    const describe = (v: { target: number; measured: number; tolerance: number }) =>
        `Applied = ${v.target.toFixed(6)}, Reactions = ${v.measured.toFixed(6)}` +
        (v.tolerance ? ` (tolerance ${v.tolerance.toExponential(1)})` : '');
    const detailsFy = describe(force), detailsM = describe(moment);

    let html = `<div style="overflow-x: auto;"><table class="valid-table"><thead><tr><th>Condition</th><th>Status</th><th>Details</th></tr></thead><tbody>`;

    const statusFy = isEquilFy
        ? '<span class="valid-match">✓ Balanced</span>'
        : '<span class="valid-mismatch">✗ Failed</span>';
    html += `<tr>
        <td><strong>ΣF<sub>y</sub> = 0</strong> (Vertical Equilibrium)</td>
        <td>${statusFy}</td>
        <td>${detailsFy}</td>
    </tr>`;

    const statusM = isEquilM
        ? '<span class="valid-match">✓ Balanced</span>'
        : '<span class="valid-mismatch">✗ Failed</span>';
    html += `<tr>
        <td><strong>ΣM<sub>0</sub> = 0</strong> (Moment Equilibrium about Node A)</td>
        <td>${statusM}</td>
        <td>${detailsM}</td>
    </tr>`;

    html += '</tbody></table></div>';

    if (isEquilFy && isEquilM) {
        html += numeric
            ? '<div class="valid-ok-note">✓ Global equilibrium verified within numerical tolerance.</div>'
            : `<div class="valid-ok-note">✓ Global equilibrium mathematically verified via exact fractional integration across all spans.</div>`;
    } else {
        html += `<div class="valid-note"><strong>⚠ Error:</strong> The system is NOT in global equilibrium.</div>`;
    }

    return html;
}

// ───────────────────── Numeric Results ─────────────────────

// (Old UI logic removed)

export function renderNumericResultsHTML(result: any, wVal: number, w1Val: number, w2Val: number): string {
    try {
        const { nSpans, reactions, spans, spanLengths, refSpanL, loadCase } = result;
        const refL = spanLengths[refSpanL].fl();

        const getPhysV = (val: any): any => {
            if (!val) return 0;
            if (val.isLinExpr) {
                return val.fl(w1Val, w2Val) * refL;
            }
            return val.fl() * wVal * refL;
        };

        const getPhysM = (val: any): any => {
            if (!val) return 0;
            if (val.isLinExpr) {
                return val.fl(w1Val, w2Val) * refL * refL;
            }
            return val.fl() * wVal * refL * refL;
        };

        const fmt = (num: any): any => {
            if (Math.abs(num) < 1e-10) return "0.000";
            return num.toFixed(3);
        };

        // 1. Reactions Table
        let html = `
            <div style="margin-bottom: 24px; overflow-x: auto;">
                <h3 style="margin-top: 0; color: var(--text-primary); font-size: 16px;">Support Reactions & Moments</h3>
                <table class="data-table" style="min-width: 500px;">
                    <thead>
                        <tr>
                            <th>Support</th>
                            <th>Vertical Reaction (R)</th>
                            <th>Bending Moment (M)</th>
                        </tr>
                    </thead>
                    <tbody>
        `;

        for (let i = 0; i <= nSpans; i++) {
        const R = getPhysV(reactions[i].Rv);
        const M = (i < nSpans) ? getPhysM(spans[i].MLeft_frac) : getPhysM(spans[nSpans - 1].MRight_frac);
        const supportName = String.fromCharCode(65 + i);
            html += `
                <tr>
                    <td><strong>${supportName}</strong></td>
                    <td>${fmt(R)}</td>
                    <td>${fmt(M)}</td>
                </tr>
            `;
        }
        html += `</tbody></table></div>`;

        // 2. Span Maximums Table
        html += `
            <div style="overflow-x: auto;">
                <h3 style="margin-top: 0; color: var(--text-primary); font-size: 16px;">Span Maximum Sagging Moments</h3>
                <table class="data-table" style="min-width: 500px;">
                    <thead>
                        <tr>
                            <th>Span</th>
                            <th>Max Sagging Moment</th>
                            <th>Distance from Left Support</th>
                        </tr>
                    </thead>
                    <tbody>
        `;

        for (let i = 0; i < nSpans; i++) {
            const sp = spans[i];
            const L = spanLengths[i].fl();
            const scale = loadCase === 'udl+uvl' ? 1 : wVal;
            const hasPeak = sp.maxM !== null && sp.maxM >= 0 && scale > 0;
            const x0 = hasPeak ? sp.maxMx * refL : null;
            const maxM = hasPeak ? sp.maxM * scale * refL * refL : null;

            const spanName = `${String.fromCharCode(65 + i)}-${String.fromCharCode(66 + i)}`;
            html += `
                <tr>
                    <td><strong>${spanName}</strong> (L = ${fmt(L)})</td>
                    <td>${maxM !== null ? fmt(maxM) : '<em>None</em>'}</td>
                    <td>${x0 !== null ? fmt(x0) : '<em>N/A</em>'}</td>
                </tr>
            `;
        }

        html += `</tbody></table></div>`;
        return html;
    } catch {
        return '<p>Numeric results unavailable.</p>';
    }
}
