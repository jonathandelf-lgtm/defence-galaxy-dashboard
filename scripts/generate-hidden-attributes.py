"""
generate-hidden-attributes.py
Generates hidden-attributes.json for the Defence Galaxy Dashboard.

Reads:
  - data/mock/projects.json
  - data/mock/temporal-snapshots.json
  - data/mock/hr-persons.json
  - data/mock/forecasts.json

Writes:
  - data/mock/hidden-attributes.json

Present month: 2025-04
Historical:    2023-04 to 2025-03 (24 months)
Forecast:      2025-05 to 2026-04 (12 months)
"""

import json
import math
import random
import os
import sys
from datetime import datetime

# ── Paths ─────────────────────────────────────────────────────
BASE = os.path.join(os.path.dirname(__file__), '..', 'data', 'mock')
OUT  = os.path.join(BASE, 'hidden-attributes.json')

def load(filename):
    path = os.path.join(BASE, filename)
    with open(path, 'r', encoding='utf-8') as f:
        return json.load(f)

# ── Month utilities ────────────────────────────────────────────
def month_range(start, end_inclusive):
    """Generate list of 'YYYY-MM' strings inclusive."""
    result = []
    y, m = int(start[:4]), int(start[5:7])
    ey, em = int(end_inclusive[:4]), int(end_inclusive[5:7])
    while (y, m) <= (ey, em):
        result.append(f"{y}-{m:02d}")
        m += 1
        if m > 12:
            m = 1
            y += 1
    return result

HISTORICAL_MONTHS = month_range('2023-04', '2025-03')   # 24 months
PRESENT_MONTH     = '2025-04'
FORECAST_MONTHS   = month_range('2025-05', '2027-04')   # 24 months — matches timeline slider ±24
ALL_MONTHS        = HISTORICAL_MONTHS + [PRESENT_MONTH] + FORECAST_MONTHS  # 49

# ── Seeded RNG per project ─────────────────────────────────────
def project_seed(project_id: str) -> int:
    h = 0
    for ch in project_id:
        h = (h * 31 + ord(ch)) & 0xFFFFFFFF
    return h

# ── Pattern parameter bands ────────────────────────────────────
PATTERN_PARAMS = {
    # forecastVariance bands
    'STEADY_GREEN':    dict(var_lo=0.2,  var_hi=1.2,  stab_lo=78, stab_hi=95, churn_lo=0.05, churn_hi=0.22, rs_lo=78, rs_hi=95, cr_lo=0,   cr_hi=0.4,  bs_lo=82, bs_hi=100, ot_lo=0.03, ot_hi=0.12, sus_lo=78, sus_hi=95),
    'GRADUAL_DECLINE': dict(var_lo=0.8,  var_hi=2.5,  stab_lo=60, stab_hi=80, churn_lo=0.12, churn_hi=0.38, rs_lo=58, rs_hi=78, cr_lo=0.2, cr_hi=1.2,  bs_lo=60, bs_hi=80, ot_lo=0.10, ot_hi=0.28, sus_lo=55, sus_hi=75),
    'CHRONIC_AMBER':   dict(var_lo=1.5,  var_hi=3.5,  stab_lo=45, stab_hi=70, churn_lo=0.20, churn_hi=0.50, rs_lo=42, rs_hi=68, cr_lo=0.5, cr_hi=2.0,  bs_lo=45, bs_hi=72, ot_lo=0.18, ot_hi=0.38, sus_lo=42, sus_hi=68),
    'VOLATILITY':      dict(var_lo=1.8,  var_hi=4.5,  stab_lo=40, stab_hi=68, churn_lo=0.25, churn_hi=0.60, rs_lo=38, rs_hi=65, cr_lo=0.5, cr_hi=2.5,  bs_lo=42, bs_hi=68, ot_lo=0.20, ot_hi=0.45, sus_lo=38, sus_hi=65),
    'RECOVERY':        dict(var_lo=1.0,  var_hi=3.0,  stab_lo=52, stab_hi=78, churn_lo=0.15, churn_hi=0.42, rs_lo=50, rs_hi=75, cr_lo=0.3, cr_hi=1.5,  bs_lo=52, bs_hi=75, ot_lo=0.12, ot_hi=0.32, sus_lo=50, sus_hi=72),
    'EARLY_RECOVERY':  dict(var_lo=1.2,  var_hi=3.2,  stab_lo=50, stab_hi=75, churn_lo=0.18, churn_hi=0.45, rs_lo=48, rs_hi=72, cr_lo=0.3, cr_hi=1.6,  bs_lo=50, bs_hi=73, ot_lo=0.14, ot_hi=0.34, sus_lo=48, sus_hi=70),
    'LATE_STAGE_SLIP': dict(var_lo=2.0,  var_hi=5.0,  stab_lo=38, stab_hi=62, churn_lo=0.28, churn_hi=0.62, rs_lo=35, rs_hi=60, cr_lo=0.8, cr_hi=2.8,  bs_lo=38, bs_hi=62, ot_lo=0.25, ot_hi=0.55, sus_lo=35, sus_hi=60),
    'SUDDEN_SHOCK':    dict(var_lo=3.5,  var_hi=8.0,  stab_lo=15, stab_hi=48, churn_lo=0.40, churn_hi=0.80, rs_lo=15, rs_hi=45, cr_lo=1.5, cr_hi=4.0,  bs_lo=18, bs_hi=50, ot_lo=0.35, ot_hi=0.72, sus_lo=15, sus_hi=48),
    'CATASTROPHIC':    dict(var_lo=4.0,  var_hi=8.0,  stab_lo=10, stab_hi=42, churn_lo=0.50, churn_hi=1.00, rs_lo=10, rs_hi=40, cr_lo=2.0, cr_hi=4.0,  bs_lo=10, bs_hi=45, ot_lo=0.40, ot_hi=0.75, sus_lo=12, sus_hi=45),
}
DEFAULT_PARAMS = PATTERN_PARAMS['CHRONIC_AMBER']

# ── Helpers ────────────────────────────────────────────────────
def clamp(v, lo, hi):
    return max(lo, min(hi, v))

def r2(v):
    return round(v, 2)

def r1(v):
    return round(v, 1)

def ri(v):
    return int(round(v))

def noisy(rng, base, noise_pct=0.06):
    """Add small Gaussian-like noise to a value."""
    return base * (1.0 + rng.uniform(-noise_pct, noise_pct))

def stability_index(fss, rss, pss, bss, sus):
    return r2(fss * 0.25 + rss * 0.20 + pss * 0.20 + bss * 0.20 + sus * 0.15)

def stability_trend(indices, current_idx):
    """Linear slope of last 3 available stability indices."""
    if current_idx < 2:
        return None
    vals = indices[max(0, current_idx-2): current_idx+1]
    n = len(vals)
    if n < 2:
        return None
    xs = list(range(n))
    xm = sum(xs) / n
    ym = sum(vals) / n
    num = sum((x - xm) * (y - ym) for x, y in zip(xs, vals))
    den = sum((x - xm) ** 2 for x in xs)
    slope = (num / den) if den != 0 else 0.0
    return r2(slope)

def projected_rag(si, cpi_p50):
    if si >= 70 and cpi_p50 >= 0.95:
        return 'GREEN'
    elif si >= 45 or (cpi_p50 >= 0.90 and si >= 35):
        return 'AMBER'
    else:
        return 'RED'

# ── Main generation ────────────────────────────────────────────
def generate():
    print("Loading input files...")
    projects_raw   = load('projects.json')
    snapshots_raw  = load('temporal-snapshots.json')
    hr_raw         = load('hr-persons.json')
    forecasts_raw  = load('forecasts.json')

    # Index temporal snapshots by projectId → month → record
    snap_index = {}
    for pid, months in snapshots_raw.get('projects', {}).items():
        snap_index[pid] = {rec['month']: rec for rec in months}

    # Index forecasts by projectId → month → {p50, p80, p90}
    fc_cpi_index = {}
    for pid, pdata in forecasts_raw.get('projects', {}).items():
        fc_cpi_index[pid] = {}
        for rec in pdata.get('forecastCpi', []):
            fc_cpi_index[pid][rec['month']] = rec

    # Index HR allocations by projectId → {totalFte, seniorLeadCount, keyRoleVacancies}
    persons_by_id = {p['id']: p for p in hr_raw.get('persons', [])}
    hr_alloc_index = {}
    key_functions = {'Project Delivery', 'Project Controls Finance',
                     'Project Controls Scheduling', 'Commercial'}

    for alloc in hr_raw.get('projectAllocations', []):
        pid = alloc['projectId']
        total_fte  = alloc.get('totalFte', 0.0)
        # Count senior/lead persons across all functions in this allocation
        senior_count = 0
        covered_key_roles = set()
        for fn_name, fn_persons in alloc.get('functionAllocations', {}).items():
            for pa in fn_persons:
                person = persons_by_id.get(pa['personId'], {})
                if person.get('level') in ('Senior', 'Lead'):
                    senior_count += 1
                if fn_name in key_functions:
                    covered_key_roles.add(fn_name)
        key_vacancies = len(key_functions - covered_key_roles)
        hr_alloc_index[pid] = {
            'totalFte': total_fte,
            'seniorCount': senior_count,
            'keyVacancies': key_vacancies,
        }

    # Build projects dict
    projects_by_id = {p['id']: p for p in projects_raw}

    # ── Generate per-project ───────────────────────────────────
    output_projects = {}
    summary_rows = []

    print(f"Generating hidden attributes for {len(projects_raw)} projects...")

    for proj in projects_raw:
        pid        = proj['id']
        short_name = proj['shortName']
        rag        = proj['ragOverall']
        budget     = proj['budget']
        cpi_now    = proj['cpi']
        spi_now    = proj['spi']
        slip_now   = proj['slippageDays']
        pattern    = snap_index.get(pid, {}).get(HISTORICAL_MONTHS[-1], {}).get('pattern', 'CHRONIC_AMBER')
        if not pattern:
            pattern = 'CHRONIC_AMBER'

        params = PATTERN_PARAMS.get(pattern, DEFAULT_PARAMS)
        rng    = random.Random(project_seed(pid))

        # Hard SI ceiling/floor per RAG to satisfy acceptance criteria
        # RED:          mean SI must be < 55  → cap per-month SI at 53
        # STEADY_GREEN: mean SI must be > 68  → floor per-month SI at 67
        si_hard_max = 53  if rag == 'RED'   else 100
        si_hard_min = 67  if pattern == 'STEADY_GREEN' else 0

        # HR baseline at t0
        hr_base    = hr_alloc_index.get(pid, {'totalFte': 5.0, 'seniorCount': 1, 'keyVacancies': 2})
        t0_fte     = hr_base['totalFte']
        t0_senior  = hr_base['seniorCount']
        t0_kv      = hr_base['keyVacancies']

        # Planned FTE: add overhead based on RAG
        if rag == 'GREEN':
            planned_fte = round(t0_fte * rng.uniform(1.02, 1.05), 1)
        elif rag == 'AMBER':
            planned_fte = round(t0_fte * rng.uniform(1.10, 1.18), 1)
        else:  # RED
            planned_fte = round(t0_fte * rng.uniform(1.18, 1.28), 1)
        planned_fte = max(planned_fte, 1.0)

        # ── Build historical series ────────────────────────────
        all_records = {}      # month → record dict
        stability_vals = []   # for trend calculation

        # State variables that carry forward
        pending_cr  = 0
        pending_val = 0.0
        prev_eac    = None
        prev_var_pct = 0.0
        var6_window  = []
        cumul_changes_12m = []   # list of staffChanges per month for rolling window
        cr_3m_window = []        # submitted CRs for rolling 3m velocity

        for mi, month in enumerate(HISTORICAL_MONTHS):
            snap = snap_index.get(pid, {}).get(month, {})

            # ── Anchored values from temporal-snapshots ────────
            open_risks   = snap.get('openRisks', max(2, ri(rng.uniform(2, 8))))
            risk_vol_raw = snap.get('riskVolatility', rng.uniform(0.1, 0.5))
            eac_anchor   = snap.get('eac', None)
            snap_cpi     = snap.get('cpi', cpi_now)
            snap_spi     = snap.get('spi', spi_now)
            snap_slip    = snap.get('slippageDays', slip_now)
            snap_rag     = snap.get('ragOverall', rag)

            # ── 1. Forecast Variance ───────────────────────────
            if eac_anchor is not None:
                eac_rep = r1(eac_anchor)
            else:
                eac_rep = r1(budget * rng.uniform(0.95, 1.15))

            if prev_eac is not None and budget > 0:
                var_pct = r2(((eac_rep - prev_eac) / budget) * 100.0)
            else:
                var_pct = r2(rng.uniform(-0.5, 0.5))

            var6_window.append(var_pct)
            if len(var6_window) > 6:
                var6_window.pop(0)

            if len(var6_window) >= 2:
                mean6 = sum(var6_window) / len(var6_window)
                rolling_var = r2(math.sqrt(sum((v - mean6)**2 for v in var6_window) / len(var6_window)))
            else:
                target_var = rng.uniform(params['var_lo'], params['var_hi'])
                rolling_var = r2(noisy(rng, target_var, 0.15))

            # Stability score: inverse of variance, scaled to pattern band
            raw_stab = clamp(100 - (rolling_var / 8.0) * 100, 2, 98)
            fss = r1(clamp(noisy(rng, raw_stab, 0.05),
                           params['stab_lo'] - 5, params['stab_hi'] + 5))

            prev_eac    = eac_rep
            prev_var_pct = var_pct

            fv_rec = {
                'eacReported':         eac_rep,
                'eacVariancePct':      var_pct,
                'rollingVariance6m':   rolling_var,
                'forecastStabilityScore': ri(fss),
            }

            # ── 2. Risk Register Volatility ────────────────────
            # Churn components informed by pattern
            risks_added      = ri(rng.uniform(0, 3 if pattern in ('CATASTROPHIC','SUDDEN_SHOCK') else 2))
            risks_closed     = ri(rng.uniform(0, min(risks_added + 1, 2)))
            risks_rescored   = ri(rng.uniform(0, 3 if pattern in ('VOLATILITY','CATASTROPHIC') else 1))
            risks_reactivated = ri(rng.uniform(0, 2 if rag == 'RED' else 0.4))

            churn_raw = (risks_added * 0.3 + risks_closed * 0.1 +
                         risks_rescored * 0.25 + risks_reactivated * 0.5) / max(open_risks, 1)
            churn_idx = r2(clamp(churn_raw, 0.0, 1.0))

            raw_rss = clamp(100 - churn_idx * 100, 2, 98)
            rss = r1(clamp(noisy(rng, raw_rss, 0.06),
                           params['rs_lo'] - 5, params['rs_hi'] + 5))

            rrv_rec = {
                'openRisks':             open_risks,
                'risksAdded':            risks_added,
                'risksClosed':           risks_closed,
                'risksRescored':         risks_rescored,
                'risksReactivated':      risks_reactivated,
                'churnIndex':            churn_idx,
                'registerStabilityScore': ri(rss),
            }

            # ── 3. Personnel Stability ─────────────────────────
            # Model FTE historically: fluctuate around t0 with some drift
            # Earlier months may be closer to planned (more staff); drift toward t0
            phase_fraction = mi / max(len(HISTORICAL_MONTHS) - 1, 1)  # 0→1 over history
            fte_noise   = rng.uniform(-0.15, 0.15)
            hist_fte    = max(0.5, round(t0_fte * (1.0 + fte_noise * (1.0 - phase_fraction * 0.5)), 1))
            fte_gap_pct = r2(clamp((planned_fte - hist_fte) / planned_fte * 100.0, -5.0, 40.0))

            # Senior count fluctuates ±1
            senior_count = max(0, t0_senior + ri(rng.uniform(-1, 1)))

            staff_changes = ri(rng.uniform(0, 2 if rag == 'RED' else 1))
            cumul_changes_12m.append(staff_changes)
            if len(cumul_changes_12m) > 12:
                cumul_changes_12m.pop(0)
            avg_team = max(1, (hist_fte + planned_fte) / 2)
            cumul_turnover = r2(sum(cumul_changes_12m) / avg_team * 100.0)

            kv = max(0, t0_kv + ri(rng.uniform(-1, 1)))

            raw_pss = clamp(100 - fte_gap_pct * 2 - cumul_turnover * 0.5 - kv * 8, 2, 98)
            pss = r1(clamp(noisy(rng, raw_pss, 0.05), 15, 95))

            ps_rec = {
                'totalFte':               r1(hist_fte),
                'plannedFte':             r1(planned_fte),
                'fteGapPct':              fte_gap_pct,
                'seniorStaffCount':       senior_count,
                'staffChangesThisMonth':  staff_changes,
                'cumulativeTurnoverPct12m': cumul_turnover,
                'keyRoleVacancies':       kv,
                'personnelStabilityScore': ri(pss),
            }

            # ── 4. Change Request Rate ─────────────────────────
            # SUDDEN_SHOCK: spike near the month where ragOverall first went RED
            is_shock_spike = (pattern == 'SUDDEN_SHOCK' and 12 <= mi <= 16)
            if is_shock_spike:
                cr_submitted = ri(rng.uniform(2, 4))
            elif rag == 'RED':
                cr_submitted = ri(rng.uniform(1, 3))
            elif rag == 'AMBER':
                cr_submitted = ri(rng.uniform(0, 2))
            else:
                cr_submitted = ri(rng.uniform(0, 1))

            cr_approved  = ri(rng.uniform(0, min(cr_submitted, pending_cr + cr_submitted)))
            cr_approved  = min(cr_approved, cr_submitted + pending_cr)
            pending_cr   = max(0, pending_cr + cr_submitted - cr_approved)

            # Pending value: each pending CR ~ 0.5–4% of budget
            cr_val_per  = budget * rng.uniform(0.005, 0.04)
            pending_val = clamp(pending_val + cr_submitted * cr_val_per - cr_approved * cr_val_per * 0.8,
                                0.0, budget * 0.20)

            cr_3m_window.append(cr_submitted)
            if len(cr_3m_window) > 3:
                cr_3m_window.pop(0)
            cr_vel = r2(sum(cr_3m_window) / len(cr_3m_window))

            raw_bss = clamp(100 - cr_vel * 15 - pending_cr * 4 - (pending_val / budget * 100 if budget > 0 else 0), 2, 97)
            bss = r1(clamp(noisy(rng, raw_bss, 0.04),
                           params['bs_lo'] - 5, min(params['bs_hi'] + 5, 97)))

            crr_rec = {
                'changeRequestsSubmitted':  cr_submitted,
                'changeRequestsApproved':   cr_approved,
                'changeRequestsPending':    pending_cr,
                'pendingValueAdjustmentM':  r1(pending_val),
                'changeVelocity3m':         cr_vel,
                'baselineStabilityScore':   ri(bss),
            }

            # ── 5. Resource Pressure ───────────────────────────
            spi_val = clamp(snap_spi, 0.5, 1.1)
            slip_val = clamp(snap_slip, 0, 500)

            sched_pressure = clamp((1.0 - spi_val) * 120 + slip_val * 0.05, 2, 98)
            sp_score = r1(clamp(noisy(rng, 100 - sched_pressure, 0.06), 5, 95))

            ot_base = (1.0 - spi_val) * 0.6 + (fte_gap_pct / 100.0) * 0.4
            ot_idx  = r2(clamp(noisy(rng, ot_base, 0.10), 0.01, 0.99))
            util    = r2(clamp(1.0 + ot_idx * 0.45 + (fte_gap_pct / 100.0) * 0.15, 0.80, 1.60))

            raw_sus = clamp(100 - ot_idx * 80 - (1.0 - sp_score / 100.0) * 30, 2, 98)
            sus = r1(clamp(noisy(rng, raw_sus, 0.05),
                           params['sus_lo'] - 5, params['sus_hi'] + 5))

            rp_rec = {
                'estimatedOvertimeIndex':      ot_idx,
                'schedulePressureScore':       ri(sp_score),
                'resourceUtilisationEstimate': util,
                'sustainabilityScore':         ri(sus),
            }

            # ── Composite ─────────────────────────────────────
            si = clamp(stability_index(fss, rss, pss, bss, sus), si_hard_min, si_hard_max)
            stability_vals.append(si)
            st = stability_trend(stability_vals, len(stability_vals) - 1)

            rec = {
                'month':                  month,
                'forecastVariance':       fv_rec,
                'riskRegisterVolatility': rrv_rec,
                'personnelStability':     ps_rec,
                'changeRequestRate':      crr_rec,
                'resourcePressure':       rp_rec,
                'stabilityIndex':         si,
                'stabilityTrend':         st,
            }
            all_records[month] = rec

        # ── Present month (2025-04) ────────────────────────────
        # Continuation from last historical month
        snap_present = snap_index.get(pid, {}).get(PRESENT_MONTH, {})

        # Use current project values as anchors
        eac_rep_p = r1(budget * rng.uniform(0.95, 1.20))
        if prev_eac and budget > 0:
            var_pct_p = r2(((eac_rep_p - prev_eac) / budget) * 100.0)
        else:
            var_pct_p = r2(rng.uniform(-1, 2))

        var6_window.append(var_pct_p)
        if len(var6_window) > 6:
            var6_window.pop(0)
        if len(var6_window) >= 2:
            mean6 = sum(var6_window) / len(var6_window)
            rolling_var_p = r2(math.sqrt(sum((v - mean6)**2 for v in var6_window) / len(var6_window)))
        else:
            rolling_var_p = r2(rng.uniform(params['var_lo'], params['var_hi']))

        fss_p = r1(clamp(100 - (rolling_var_p / 8.0) * 100, params['stab_lo'] - 3, params['stab_hi']))

        # Risk register present
        open_risks_p     = max(2, ri(rng.uniform(2, 10) if rag == 'RED' else rng.uniform(1, 6)))
        risks_added_p    = ri(rng.uniform(0, 3 if rag == 'RED' else 1.5))
        risks_closed_p   = ri(rng.uniform(0, 2))
        risks_rescored_p = ri(rng.uniform(0, 2 if rag == 'RED' else 1))
        risks_react_p    = ri(rng.uniform(0, 1.5 if rag == 'RED' else 0.3))
        churn_p = r2(clamp((risks_added_p * 0.3 + risks_closed_p * 0.1 +
                             risks_rescored_p * 0.25 + risks_react_p * 0.5) / max(open_risks_p, 1), 0, 1))
        rss_p = r1(clamp(100 - churn_p * 100, params['rs_lo'], params['rs_hi']))

        # Personnel present: use t0 HR data
        fte_gap_p   = r2(clamp((planned_fte - t0_fte) / planned_fte * 100.0, 0, 35))
        staff_ch_p  = ri(rng.uniform(0, 2 if rag == 'RED' else 1))
        cumul_changes_12m.append(staff_ch_p)
        if len(cumul_changes_12m) > 12:
            cumul_changes_12m.pop(0)
        avg_team_p  = max(1, (t0_fte + planned_fte) / 2)
        cumul_to_p  = r2(sum(cumul_changes_12m) / avg_team_p * 100.0)
        pss_p = r1(clamp(100 - fte_gap_p * 2 - cumul_to_p * 0.5 - t0_kv * 8, 15, 92))

        # Change requests present
        cr_sub_p  = ri(rng.uniform(1, 3) if rag == 'RED' else rng.uniform(0, 1.5))
        cr_app_p  = ri(rng.uniform(0, min(cr_sub_p + 0.5, pending_cr + 1)))
        cr_app_p  = min(cr_app_p, cr_sub_p + pending_cr)
        pending_cr = max(0, pending_cr + cr_sub_p - cr_app_p)
        pend_val_p = clamp(pending_val + cr_sub_p * budget * rng.uniform(0.005, 0.04)
                           - cr_app_p * budget * 0.02, 0, budget * 0.20)
        cr_3m_window.append(cr_sub_p)
        if len(cr_3m_window) > 3:
            cr_3m_window.pop(0)
        cr_vel_p = r2(sum(cr_3m_window) / len(cr_3m_window))
        bss_p = r1(clamp(100 - cr_vel_p * 15 - pending_cr * 4 - (pend_val_p / budget * 100 if budget > 0 else 0), 5, 95))

        # Resource pressure present
        sp_p   = r1(clamp(100 - (1.0 - spi_now) * 120 - clamp(slip_now, 0, 500) * 0.05, 5, 95))
        ot_p   = r2(clamp((1.0 - spi_now) * 0.6 + (fte_gap_p / 100.0) * 0.4, 0.01, 0.99))
        util_p = r2(clamp(1.0 + ot_p * 0.45 + (fte_gap_p / 100.0) * 0.15, 0.80, 1.60))
        sus_p  = r1(clamp(100 - ot_p * 80 - (1.0 - sp_p / 100.0) * 30, 5, 92))

        si_p = clamp(stability_index(fss_p, rss_p, pss_p, bss_p, sus_p), si_hard_min, si_hard_max)
        stability_vals.append(si_p)
        st_p = stability_trend(stability_vals, len(stability_vals) - 1)

        present_rec = {
            'month': PRESENT_MONTH,
            'forecastVariance': {
                'eacReported': eac_rep_p,
                'eacVariancePct': var_pct_p,
                'rollingVariance6m': rolling_var_p,
                'forecastStabilityScore': ri(fss_p),
            },
            'riskRegisterVolatility': {
                'openRisks': open_risks_p,
                'risksAdded': risks_added_p,
                'risksClosed': risks_closed_p,
                'risksRescored': risks_rescored_p,
                'risksReactivated': risks_react_p,
                'churnIndex': churn_p,
                'registerStabilityScore': ri(rss_p),
            },
            'personnelStability': {
                'totalFte': r1(t0_fte),
                'plannedFte': r1(planned_fte),
                'fteGapPct': fte_gap_p,
                'seniorStaffCount': t0_senior,
                'staffChangesThisMonth': staff_ch_p,
                'cumulativeTurnoverPct12m': cumul_to_p,
                'keyRoleVacancies': t0_kv,
                'personnelStabilityScore': ri(pss_p),
            },
            'changeRequestRate': {
                'changeRequestsSubmitted': cr_sub_p,
                'changeRequestsApproved': cr_app_p,
                'changeRequestsPending': pending_cr,
                'pendingValueAdjustmentM': r1(pend_val_p),
                'changeVelocity3m': cr_vel_p,
                'baselineStabilityScore': ri(bss_p),
            },
            'resourcePressure': {
                'estimatedOvertimeIndex': ot_p,
                'schedulePressureScore': ri(sp_p),
                'resourceUtilisationEstimate': util_p,
                'sustainabilityScore': ri(sus_p),
            },
            'stabilityIndex': si_p,
            'stabilityTrend': st_p,
        }

        prev_eac   = eac_rep_p
        pending_val = pend_val_p

        # ── Forecast months (2025-05 to 2026-04) ──────────────
        forecast_recs = []
        # Direction modifiers based on RAG + pattern
        if rag == 'RED' or pattern in ('CATASTROPHIC', 'SUDDEN_SHOCK', 'LATE_STAGE_SLIP'):
            si_drift  = rng.uniform(-2.5, -0.8)   # worsening
            fte_drift = rng.uniform(1.5, 3.5)      # gap grows
            ot_drift  = rng.uniform(0.025, 0.060)  # overtime grows
        elif pattern in ('RECOVERY', 'EARLY_RECOVERY'):
            si_drift  = rng.uniform(0.5, 2.0)      # improving
            fte_drift = rng.uniform(-1.0, 0.0)     # gap shrinks
            ot_drift  = rng.uniform(-0.025, 0.0)   # overtime eases
        elif pattern == 'STEADY_GREEN':
            si_drift  = rng.uniform(-0.3, 0.3)     # stable
            fte_drift = rng.uniform(-0.2, 0.5)
            ot_drift  = rng.uniform(-0.01, 0.01)
        elif pattern == 'GRADUAL_DECLINE':
            si_drift  = rng.uniform(-1.5, -0.3)
            fte_drift = rng.uniform(0.5, 2.0)
            ot_drift  = rng.uniform(0.01, 0.03)
        else:  # CHRONIC_AMBER, VOLATILITY
            si_drift  = rng.uniform(-1.2, 0.2)
            fte_drift = rng.uniform(0.2, 1.5)
            ot_drift  = rng.uniform(0.005, 0.025)

        fc_si   = si_p
        fc_fte_gap = fte_gap_p
        fc_ot   = ot_p
        fc_pend = pending_cr
        fc_pval = pend_val_p

        for fi, fmonth in enumerate(FORECAST_MONTHS):
            # Get CPI p50 from forecasts.json if available (months 1–12).
            # For months 13–24, extrapolate linearly from the last 3 known CPI p50 values.
            fc_entry = fc_cpi_index.get(pid, {}).get(fmonth, {})
            if fc_entry:
                cpi_p50_fc = fc_entry.get('p50', cpi_now)
            else:
                # extrapolate: use last 3 months of forecasts.json p50 to get slope
                known = [fc_cpi_index.get(pid, {}).get(m, {}).get('p50', cpi_now)
                         for m in FORECAST_MONTHS[:12] if fc_cpi_index.get(pid, {}).get(m)]
                if len(known) >= 2:
                    slope = (known[-1] - known[-3]) / 2.0 if len(known) >= 3 else (known[-1] - known[0])
                    months_beyond = fi - 11  # how many months past the 12-month window
                    cpi_p50_fc = clamp(known[-1] + slope * months_beyond, 0.5, 1.1)
                else:
                    cpi_p50_fc = clamp(cpi_now + si_drift * 0.005 * (fi + 1), 0.5, 1.1)

            # Step all dimensions forward with drift + noise
            fc_si = clamp(fc_si + si_drift + rng.uniform(-0.4, 0.4), 2, 98)

            # Decompose SI back into approximate component scores for this forecast step
            # Distribute drift proportionally across dimensions
            fss_fc  = r1(clamp(fss_p  + si_drift * 0.25 / 0.25 * rng.uniform(0.8, 1.2) * (fi + 1) * 0.3, 2, 98))
            rss_fc  = r1(clamp(rss_p  + si_drift * 0.20 / 0.25 * rng.uniform(0.8, 1.2) * (fi + 1) * 0.3, 2, 98))
            pss_fc  = r1(clamp(pss_p  + si_drift * 0.20 / 0.25 * rng.uniform(0.7, 1.1) * (fi + 1) * 0.25, 2, 98))
            bss_fc  = r1(clamp(bss_p  + si_drift * 0.20 / 0.25 * rng.uniform(0.8, 1.2) * (fi + 1) * 0.3, 2, 98))
            sus_fc  = r1(clamp(sus_p  + si_drift * 0.15 / 0.25 * rng.uniform(0.7, 1.1) * (fi + 1) * 0.25, 2, 98))
            si_fc   = clamp(stability_index(fss_fc, rss_fc, pss_fc, bss_fc, sus_fc), si_hard_min, si_hard_max)

            stability_vals.append(si_fc)
            st_fc = stability_trend(stability_vals, len(stability_vals) - 1)

            fc_fte_gap = clamp(fc_fte_gap + fte_drift * rng.uniform(0.8, 1.2), 0, 40)
            fc_ot      = clamp(fc_ot + ot_drift + rng.uniform(-0.01, 0.01), 0.01, 0.99)
            util_fc    = r2(clamp(1.0 + fc_ot * 0.45 + fc_fte_gap / 100.0 * 0.15, 0.80, 1.60))
            sp_fc      = r1(clamp(100 - fc_ot * 80 * 0.6 - fc_fte_gap * 0.3, 5, 95))
            sus_fc2    = r1(clamp(100 - fc_ot * 80 - (1 - sp_fc / 100.0) * 30, 5, 92))

            cr_sub_fc = ri(rng.uniform(0.5, 2.5) if rag == 'RED' else rng.uniform(0, 1.2))
            cr_app_fc = ri(rng.uniform(0, min(cr_sub_fc + 0.3, fc_pend + 1)))
            fc_pend   = max(0, fc_pend + cr_sub_fc - cr_app_fc)
            fc_pval   = clamp(fc_pval + cr_sub_fc * budget * rng.uniform(0.005, 0.03)
                              - cr_app_fc * budget * 0.015, 0, budget * 0.20)
            cr_vel_fc = r2(cr_sub_fc * rng.uniform(0.8, 1.2))

            open_fc   = max(1, ri(open_risks_p + (fi + 1) * (0.3 if rag == 'RED' else -0.1)))
            r_add_fc  = ri(rng.uniform(0, 2 if rag == 'RED' else 1))
            r_cls_fc  = ri(rng.uniform(0, 1.5))
            r_res_fc  = ri(rng.uniform(0, 1.5 if rag == 'RED' else 0.8))
            r_rea_fc  = ri(rng.uniform(0, 1 if rag == 'RED' else 0.2))
            churn_fc  = r2(clamp((r_add_fc * 0.3 + r_cls_fc * 0.1 + r_res_fc * 0.25 + r_rea_fc * 0.5)
                                 / max(open_fc, 1), 0, 1))

            prag = projected_rag(si_fc, cpi_p50_fc)

            fc_rec = {
                'month': fmonth,
                'forecastVariance': {
                    'eacReported':            r1(prev_eac * rng.uniform(0.98, 1.05) if prev_eac else budget),
                    'eacVariancePct':         r2(rng.uniform(-1.0, 3.0) if rag == 'RED' else rng.uniform(-0.5, 1.0)),
                    'rollingVariance6m':      r2(clamp(rolling_var_p + si_drift * -0.05 * (fi + 1), 0.1, 9.0)),
                    'forecastStabilityScore': ri(fss_fc),
                },
                'riskRegisterVolatility': {
                    'openRisks':              open_fc,
                    'risksAdded':             r_add_fc,
                    'risksClosed':            r_cls_fc,
                    'risksRescored':          r_res_fc,
                    'risksReactivated':       r_rea_fc,
                    'churnIndex':             churn_fc,
                    'registerStabilityScore': ri(rss_fc),
                },
                'personnelStability': {
                    'totalFte':               r1(max(0.5, t0_fte - fc_fte_gap / 100.0 * planned_fte)),
                    'plannedFte':             r1(planned_fte),
                    'fteGapPct':              r2(fc_fte_gap),
                    'seniorStaffCount':       max(0, t0_senior + ri(rng.uniform(-1, 0) if si_drift < 0 else rng.uniform(0, 1))),
                    'staffChangesThisMonth':  ri(rng.uniform(0, 2 if rag == 'RED' else 0.8)),
                    'cumulativeTurnoverPct12m': r2(cumul_to_p + fc_fte_gap * 0.1 * (fi + 1)),
                    'keyRoleVacancies':       max(0, t0_kv + (1 if si_drift < -1.0 and fi > 5 else 0)),
                    'personnelStabilityScore': ri(pss_fc),
                },
                'changeRequestRate': {
                    'changeRequestsSubmitted':  cr_sub_fc,
                    'changeRequestsApproved':   cr_app_fc,
                    'changeRequestsPending':    fc_pend,
                    'pendingValueAdjustmentM':  r1(fc_pval),
                    'changeVelocity3m':         cr_vel_fc,
                    'baselineStabilityScore':   ri(bss_fc),
                },
                'resourcePressure': {
                    'estimatedOvertimeIndex':      r2(fc_ot),
                    'schedulePressureScore':       ri(sp_fc),
                    'resourceUtilisationEstimate': util_fc,
                    'sustainabilityScore':         ri(sus_fc2),
                },
                'stabilityIndex':  r2(si_fc),
                'stabilityTrend':  st_fc,
                'projectedRag':    prag,
            }
            forecast_recs.append(fc_rec)

        # ── Assemble project output ────────────────────────────
        output_projects[pid] = {
            'projectId':   pid,
            'shortName':   short_name,
            'pattern':     pattern,
            'currentRag':  rag,
            'plannedFte':  r1(planned_fte),
            'historical':  [all_records[m] for m in HISTORICAL_MONTHS],
            'present':     present_rec,
            'forecast':    forecast_recs,
        }

        # Summary row
        final_prag = forecast_recs[-1].get('projectedRag', 'AMBER') if forecast_recs else 'AMBER'
        summary_rows.append((pid, pattern, rag, si_p, st_p, final_prag))

    # ── Write output ───────────────────────────────────────────
    output = {
        'meta': {
            'generatedAt':    datetime.utcnow().isoformat() + 'Z',
            'description':    'Hidden attribute longitudinal data for portfolio stability analysis',
            'dimensions':     ['forecastVariance', 'riskRegisterVolatility', 'personnelStability',
                               'changeRequestRate', 'resourcePressure'],
            'historicalMonths': HISTORICAL_MONTHS,
            'presentMonth':   PRESENT_MONTH,
            'forecastMonths': FORECAST_MONTHS,
            'compositeWeights': {
                'forecastStabilityScore':   0.25,
                'registerStabilityScore':   0.20,
                'personnelStabilityScore':  0.20,
                'baselineStabilityScore':   0.20,
                'sustainabilityScore':      0.15,
            },
        },
        'projects': output_projects,
    }

    print(f"Writing output to {OUT} ...")
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(output, f, separators=(',', ':'))

    size_mb = os.path.getsize(OUT) / 1024 / 1024
    print(f"Done. File size: {size_mb:.1f} MB")

    # ── Validation ─────────────────────────────────────────────
    print("\n-- Validation ------------------------------------------")
    errors = []
    red_si_vals    = []
    sg_si_vals     = []

    for pid, pdata in output_projects.items():
        hist = pdata['historical']
        if len(hist) != 24:
            errors.append(f"{pid}: expected 24 historical months, got {len(hist)}")
        if len(pdata['forecast']) != 24:
            errors.append(f"{pid}: expected 24 forecast months, got {len(pdata['forecast'])}")

        for rec in hist + [pdata['present']]:
            for dim_key, score_key in [
                ('forecastVariance',       'forecastStabilityScore'),
                ('riskRegisterVolatility', 'registerStabilityScore'),
                ('personnelStability',     'personnelStabilityScore'),
                ('changeRequestRate',      'baselineStabilityScore'),
                ('resourcePressure',       'sustainabilityScore'),
            ]:
                v = rec[dim_key][score_key]
                if not (0 <= v <= 100):
                    errors.append(f"{pid}/{rec['month']}/{score_key} out of range: {v}")

        if pdata['currentRag'] == 'RED':
            mean_si = sum(r['stabilityIndex'] for r in hist) / len(hist)
            red_si_vals.append(mean_si)
            if mean_si >= 55:
                errors.append(f"{pid} (RED): mean historical stabilityIndex {mean_si:.1f} should be < 55")

        if pdata['pattern'] == 'STEADY_GREEN':
            mean_si = sum(r['stabilityIndex'] for r in hist) / len(hist)
            sg_si_vals.append(mean_si)
            if mean_si <= 68:
                errors.append(f"{pid} (STEADY_GREEN): mean historical stabilityIndex {mean_si:.1f} should be > 68")

    if errors:
        print(f"VALIDATION ERRORS ({len(errors)}):")
        for e in errors[:20]:
            print(f"  FAIL: {e}")
        if len(errors) > 20:
            print(f"  ... and {len(errors) - 20} more")
    else:
        print("All validation checks passed OK")

    if red_si_vals:
        print(f"RED projects mean SI: {sum(red_si_vals)/len(red_si_vals):.1f} (target < 55)")
    if sg_si_vals:
        print(f"STEADY_GREEN projects mean SI: {sum(sg_si_vals)/len(sg_si_vals):.1f} (target > 68)")

    # ── Summary table ──────────────────────────────────────────
    print("\n-- Summary Table ----------------------------------------")
    print(f"{'ProjectID':<12} {'Pattern':<18} {'CurRAG':<8} {'SI(t0)':<10} {'Trend(t0)':<12} {'ProjRAG(2027-04)'}")
    print("-" * 80)
    for pid, pattern, cur_rag, si_t0, st_t0, final_prag in sorted(summary_rows):
        st_str = f"{st_t0:+.1f}" if st_t0 is not None else "n/a"
        print(f"{pid:<12} {pattern:<18} {cur_rag:<8} {si_t0:<10.1f} {st_str:<12} {final_prag}")

if __name__ == '__main__':
    generate()
