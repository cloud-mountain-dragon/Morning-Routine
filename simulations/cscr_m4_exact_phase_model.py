"""
Exact Phase-by-Phase Charge Conservation Solver for CSCR (M, N)
===============================================================
Verifies:
1. Forward (Source) mode -> recovers Butzen & Steyaert (JSSC 2019) Eq. (3) & (4) to machine precision.
2. Reverse (Sink / Energy Recovery) mode -> derives EXACT analytical coefficients for finite M, N
   (specifically M = N = 4 for AP3/AP4) and checks energy recovery efficiency.
3. Explicit 9-core time-stepping verification both WITHOUT Outphasing (8 rails)
   and WITH Outphasing (4 merged rails, 2x soft-charging duration).
"""

from __future__ import annotations
import json
from fractions import Fraction
from pathlib import Path
import numpy as np


def build_canonical_cycle(M: int, N: int):
    """
    Canonical improved CSCR cycle from Butzen & Steyaert (JSSC 2019), Fig. 6(b) & Fig. 7(a).
    Total phases P = 2 * (1 + M + N).
    Returns list of dicts: {idx, name, top, bot, rail_group}
    where top/bot are in {'Vin', 'Vout', 'Vss', 'B1'..'BN', 'T1'..'TM'}.
    """
    cycle = []
    # 0: D1
    cycle.append({"idx": 0, "name": "D1", "top": "Vout", "bot": "Vss"})
    # 1..N: B1_up .. BN_up
    for k in range(1, N + 1):
        cycle.append({"idx": len(cycle), "name": f"B{k}_up", "top": "Vout", "bot": f"B{k}"})
    # N+1..N+M: T1_up .. TM_up
    for j in range(1, M + 1):
        cycle.append({"idx": len(cycle), "name": f"T{j}_up", "top": f"T{j}", "bot": "Vout"})
    # N+M+1: D2
    cycle.append({"idx": len(cycle), "name": "D2", "top": "Vin", "bot": "Vout"})
    # BN_dn .. B1_dn
    for k in range(N, 0, -1):
        cycle.append({"idx": len(cycle), "name": f"B{k}_dn", "top": "Vin", "bot": f"B{k}"})
    # TM_dn .. T1_dn
    for j in range(M, 0, -1):
        cycle.append({"idx": len(cycle), "name": f"T{j}_dn", "top": f"T{j}", "bot": "Vss"})
    return cycle


def solve_exact_steady_state(M: int, N: int, mode: str, Vin: float, Vout: float):
    """
    Exact linear charge-conservation steady-state solver for single-core cycle.
    mode: 'source' (forward: p -> p+1) or 'sink' (reverse: p -> p-1).

    In each phase p, capacitor voltage is Vc[p] = V(top[p]) - V(bot[p]).
    Entering phase p from prev_p:
      dQ_top = +Cu * (Vc[p] - Vc[prev_p])  (charge entering TOP plate from node top[p])
      dQ_bot = -Cu * (Vc[p] - Vc[prev_p])  (charge entering BOTTOM plate from node bot[p])

    For every floating intermediate node R in {B1..BN, T1..TM}, total charge drawn from R
    by the two paired transitions must equal 0.
    """
    cycle = build_canonical_cycle(M, N)
    P = len(cycle)
    K = 1 + M + N  # number of cores; Cu = C_tot / K

    rail_names = [f"B{k}" for k in range(1, N + 1)] + [f"T{j}" for j in range(1, M + 1)]
    rail_idx = {name: i for i, name in enumerate(rail_names)}
    num_rails = len(rail_names)

    def node_vec(node_name: str):
        """Returns (coeff_array_over_rails, const_value) for potential V(node_name)."""
        vec = np.zeros(num_rails, dtype=float)
        const = 0.0
        if node_name == "Vin":
            const = Vin
        elif node_name == "Vout":
            const = Vout
        elif node_name == "Vss":
            const = 0.0
        else:
            vec[rail_idx[node_name]] = 1.0
        return vec, const

    def vc_vec(p: int):
        vt, ct = node_vec(cycle[p]["top"])
        vb, cb = node_vec(cycle[p]["bot"])
        return vt - vb, ct - cb

    A = np.zeros((num_rails, num_rails), dtype=float)
    b = np.zeros(num_rails, dtype=float)

    for p in range(P):
        prev_p = (p - 1) % P if mode == "source" else (p + 1) % P
        dv_vec, dv_const = vc_vec(p)[0] - vc_vec(prev_p)[0], vc_vec(p)[1] - vc_vec(prev_p)[1]

        top_node = cycle[p]["top"]
        bot_node = cycle[p]["bot"]

        # Charge drawn from top_node = +Cu * dVc
        if top_node in rail_idx:
            r = rail_idx[top_node]
            A[r, :] += dv_vec
            b[r] -= dv_const
        # Charge drawn from bot_node = -Cu * dVc
        if bot_node in rail_idx:
            r = rail_idx[bot_node]
            A[r, :] -= dv_vec
            b[r] += dv_const

    rail_voltages = np.linalg.solve(A, b)
    v_map = {"Vin": Vin, "Vout": Vout, "Vss": 0.0}
    for name, val in zip(rail_names, rail_voltages):
        v_map[name] = float(val)

    # Compute exact charge delivered per full cycle (all K cores combined):
    # Each core has capacitance Cu = C_tot / K, and there are K cores, so over one
    # full cycle of one core, summing over all K cores multiplies by K => factor C_tot!
    # Wait: let's keep normalized q / C_tot:
    # For 1 core of capacitance Cu = C_tot / K, total charge over 1 cycle is Cu * sum(dVc).
    # All K cores together complete K core-cycles per switching period T_sw -> total = K * Cu * sum = C_tot * sum!
    # Let's double-check against Butzen 2019 Eq. (3) & (4)!
    q_in_norm = 0.0   # charge LEAVING Vin (entering converter input) / C_tot
    q_out_norm = 0.0  # charge ENTERING Vout (delivered to load) / C_tot
    q_vss_norm = 0.0  # charge LEAVING Vss / C_tot

    vc = [v_map[s["top"]] - v_map[s["bot"]] for s in cycle]
    for p in range(P):
        prev_p = (p - 1) % P if mode == "source" else (p + 1) % P
        dvc = vc[p] - vc[prev_p]
        # Charge drawn FROM top_node into capacitor = +dvc
        # Charge drawn FROM bot_node into capacitor = -dvc
        if cycle[p]["top"] == "Vin":
            q_in_norm += dvc
        elif cycle[p]["bot"] == "Vin":
            q_in_norm -= dvc

        # Charge DELIVERED TO Vout = -(charge drawn FROM Vout)
        if cycle[p]["top"] == "Vout":
            q_out_norm -= dvc
        elif cycle[p]["bot"] == "Vout":
            q_out_norm += dvc

        if cycle[p]["top"] == "Vss":
            q_vss_norm += dvc
        elif cycle[p]["bot"] == "Vss":
            q_vss_norm -= dvc

    # Energy balance check: E_in - E_out = sum of hard/soft charge sharing losses >= 0
    # E_in = q_in_norm * Vin, E_out = q_out_norm * Vout
    e_loss_norm = q_in_norm * Vin - q_out_norm * Vout

    return {
        "mode": mode,
        "M": M,
        "N": N,
        "Vin": Vin,
        "Vout": Vout,
        "rail_voltages": {k: round(v_map[k], 6) for k in rail_names},
        "q_out_norm": float(q_out_norm),
        "q_in_norm": float(q_in_norm),
        "q_vss_norm": float(q_vss_norm),
        "e_loss_norm": float(e_loss_norm),
    }


def extract_linear_coefficients(M: int, N: int, mode: str):
    """Extract exact rational coefficients a, b, c, d for q_out/C_tot = a*Vin + b*Vout and q_in/C_tot = c*Vin + d*Vout."""
    r10 = solve_exact_steady_state(M, N, mode, Vin=1.0, Vout=0.0)
    r01 = solve_exact_steady_state(M, N, mode, Vin=0.0, Vout=1.0)
    a = Fraction(r10["q_out_norm"]).limit_denominator(10000)
    b = Fraction(r01["q_out_norm"]).limit_denominator(10000)
    c = Fraction(r10["q_in_norm"]).limit_denominator(10000)
    d = Fraction(r01["q_in_norm"]).limit_denominator(10000)
    return {
        "q_out_Vin": (float(a), str(a)),
        "q_out_Vout": (float(b), str(b)),
        "q_in_Vin": (float(c), str(c)),
        "q_in_Vout": (float(d), str(d)),
    }


def simulate_explicit_9core_timestepping(M: int, N: int, mode: str, use_outphasing: bool, Vin: float, Vout: float, cycles: int = 250):
    """
    Independent explicit time-stepping simulation of all K = 1 + M + N cores simultaneously!
    Starts from all flying capacitors at 0 V and explicitly enforces charge sharing between
    every pair of cores connected to the same physical rail at every clock step.
    Verifies both non-outphased (8 rails) and outphased (4 merged rails) operation!
    """
    cycle = build_canonical_cycle(M, N)
    P = len(cycle)
    K = 1 + M + N
    Cu = 1.0 / K  # normalized C_tot = 1

    # Outphasing rail map for M=N=4 (merges B1&B2->B_1, B3&B4->B_2, T1&T2->T_1, T3&T4->T_2)
    def physical_node(node: str) -> str:
        if not use_outphasing or node in ("Vin", "Vout", "Vss"):
            return node
        prefix = node[0]  # 'B' or 'T'
        num = int(node[1:])
        merged = (num + 1) // 2
        return f"{prefix}_out{merged}"

    vc = np.zeros(K, dtype=float)
    q_in_last = 0.0
    q_out_last = 0.0

    for cyc in range(cycles):
        q_in_cyc = 0.0
        q_out_cyc = 0.0
        for step in range(P):
            eff_phase = step if mode == "source" else (P - step) % P
            # Group cores by physical floating rail
            rail_groups: dict[str, list[tuple[int, str, str]]] = {}
            cornerstone_ops = []

            for c_idx in range(K):
                local_p = (eff_phase - 2 * c_idx) % P
                st = cycle[local_p]
                tp = physical_node(st["top"])
                bp = physical_node(st["bot"])
                if tp in ("Vin", "Vout", "Vss") and bp in ("Vin", "Vout", "Vss"):
                    cornerstone_ops.append((c_idx, tp, bp))
                elif tp not in ("Vin", "Vout", "Vss"):
                    rail_groups.setdefault(tp, []).append((c_idx, "top", bp))
                else:
                    rail_groups.setdefault(bp, []).append((c_idx, "bot", tp))

            fixed_v = {"Vin": Vin, "Vout": Vout, "Vss": 0.0}

            # 1. Cornerstone cores connect directly to two fixed terminals
            for c_idx, tp, bp in cornerstone_ops:
                new_vc = fixed_v[tp] - fixed_v[bp]
                dvc = new_vc - vc[c_idx]
                vc[c_idx] = new_vc
                if tp == "Vin":
                    q_in_cyc += Cu * dvc
                if tp == "Vout":
                    q_out_cyc -= Cu * dvc
                if bp == "Vout":
                    q_out_cyc += Cu * dvc

            # 2. Floating rail groups (must have exactly 2 cores!)
            for rail, members in rail_groups.items():
                assert len(members) == 2, f"Collision on rail {rail}: {len(members)} cores!"
                # Solve rail voltage Vr from charge conservation:
                # For each member (c_idx, side_on_rail, fixed_other_terminal):
                #   If side == 'top': new_vc = Vr - V_other, charge entering rail from cap = -Cu*(new_vc - old_vc)
                #   If side == 'bot': new_vc = V_other - Vr, charge entering rail from cap = +Cu*(new_vc - old_vc)
                # Sum of charges entering rail = 0 => sum_i (Vr - (V_other + old_vc) or Vr - (V_other - old_vc)) = 0
                # Specifically:
                #   If side == 'top': -(Vr - V_other - old_vc) = 0 term -> Vr = V_other + old_vc
                #   If side == 'bot': +(V_other - Vr - old_vc) = 0 term -> Vr = V_other - old_vc
                vr_terms = []
                for c_idx, side, other in members:
                    vo = fixed_v[other]
                    vr_terms.append(vo + vc[c_idx] if side == "top" else vo - vc[c_idx])
                vr = float(np.mean(vr_terms))

                for c_idx, side, other in members:
                    vo = fixed_v[other]
                    new_vc = (vr - vo) if side == "top" else (vo - vr)
                    dvc = new_vc - vc[c_idx]
                    vc[c_idx] = new_vc
                    # Charge with fixed terminal `other`:
                    # If side == 'top', bottom plate is `other` -> charge drawn from `other` = -Cu*dvc
                    # If side == 'bot', top plate is `other` -> charge drawn from `other` = +Cu*dvc
                    if side == "bot":
                        if other == "Vin":
                            q_in_cyc += Cu * dvc
                        elif other == "Vout":
                            q_out_cyc -= Cu * dvc
                    else:
                        if other == "Vin":
                            q_in_cyc -= Cu * dvc
                        elif other == "Vout":
                            q_out_cyc += Cu * dvc

        q_in_last = q_in_cyc
        q_out_last = q_out_cyc

    return {"q_out_norm": float(q_out_last), "q_in_norm": float(q_in_last)}


def main():
    M, N = 4, 4
    print("=== CSCR M=N=4 Exact Phase-by-Phase Verification ===")

    fwd_coeffs = extract_linear_coefficients(M, N, "source")
    rev_coeffs = extract_linear_coefficients(M, N, "sink")

    print("\n1. Forward (Source) Exact Linear Coefficients:")
    print(f"   q_out / C_tot = ({fwd_coeffs['q_out_Vin'][1]}) * Vin + ({fwd_coeffs['q_out_Vout'][1]}) * Vout")
    print(f"   q_in  / C_tot = ({fwd_coeffs['q_in_Vin'][1]}) * Vin + ({fwd_coeffs['q_in_Vout'][1]}) * Vout")

    # Cross-check against Butzen 2019 Eq. (3) & (4)
    assert abs(fwd_coeffs["q_out_Vin"][0] - 1.2) < 1e-12
    assert abs(fwd_coeffs["q_out_Vout"][0] - (-0.48)) < 1e-12
    assert abs(fwd_coeffs["q_in_Vin"][0] - 0.2) < 1e-12
    assert abs(fwd_coeffs["q_in_Vout"][0] - 0.72) < 1e-12
    print("   [PASS] Matches Butzen 2019 Eq. (3)-(4) to < 1e-12!")

    print("\n2. Reverse (Sink / Energy Recovery) Exact Linear Coefficients:")
    print(f"   q_out_sink / C_tot = ({rev_coeffs['q_out_Vin'][1]}) * Vin + ({rev_coeffs['q_out_Vout'][1]}) * Vout")
    print(f"   q_in_sink  / C_tot = ({rev_coeffs['q_in_Vin'][1]}) * Vin + ({rev_coeffs['q_in_Vout'][1]}) * Vout")

    # Also check general M, N formula pattern for Sink mode across M=2,4,8,16
    print("\n   Checking general (M, N) Reverse Sink pattern:")
    for m_test, n_test in [(2, 2), (4, 4), (4, 6), (8, 8), (30, 30)]:
        rc = extract_linear_coefficients(m_test, n_test, "sink")
        print(
            f"   M={m_test:2d}, N={n_test:2d}: "
            f"q_out = ({rc['q_out_Vin'][1]})Vin + ({rc['q_out_Vout'][1]})Vout | "
            f"q_in = ({rc['q_in_Vin'][1]})Vin + ({rc['q_in_Vout'][1]})Vout"
        )

    # 3. Verify 9-core explicit time-stepping WITH and WITHOUT Outphasing!
    print("\n3. Explicit 9-Core Time-Stepping Verification (Vin=2.0V, Vout=1.0V):")
    for mode in ("source", "sink"):
        exact = solve_exact_steady_state(M, N, mode, Vin=2.0, Vout=1.0)
        sim_no_out = simulate_explicit_9core_timestepping(M, N, mode, False, Vin=2.0, Vout=1.0)
        sim_out = simulate_explicit_9core_timestepping(M, N, mode, True, Vin=2.0, Vout=1.0)
        err_no = max(abs(exact["q_out_norm"] - sim_no_out["q_out_norm"]), abs(exact["q_in_norm"] - sim_no_out["q_in_norm"]))
        err_out = max(abs(exact["q_out_norm"] - sim_out["q_out_norm"]), abs(exact["q_in_norm"] - sim_out["q_in_norm"]))
        print(
            f"   Mode={mode:6s} | Exact q_out={exact['q_out_norm']:+.6f}, q_in={exact['q_in_norm']:+.6f} "
            f"| err(no-out)={err_no:.2e} | err(outphasing)={err_out:.2e}"
        )
        assert err_no < 1e-9 and err_out < 1e-9

    # 4. Sweep VCR table for M=N=4 Source & Sink
    vcr_sweep = []
    for vcr in [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0]:
        s_fwd = solve_exact_steady_state(M, N, "source", Vin=1.0, Vout=vcr)
        s_rev = solve_exact_steady_state(M, N, "sink", Vin=1.0, Vout=vcr)
        eta_fwd = (s_fwd["q_out_norm"] * vcr) / (s_fwd["q_in_norm"] * 1.0) * 100.0 if s_fwd["q_in_norm"] > 0 else 0.0
        # In Sink mode, load supplies |q_out| * Vout (q_out < 0), and converter returns |q_in| * Vin (q_in < 0)
        p_from_load = -s_rev["q_out_norm"] * vcr
        p_to_vin = -s_rev["q_in_norm"] * 1.0
        eta_sink = (p_to_vin / p_from_load * 100.0) if (p_from_load > 0 and p_to_vin > 0) else 0.0
        vcr_sweep.append({
            "vcr": vcr,
            "fwd_q_out": round(s_fwd["q_out_norm"], 5),
            "fwd_q_in": round(s_fwd["q_in_norm"], 5),
            "fwd_eff_pct": round(eta_fwd, 2),
            "sink_q_out": round(s_rev["q_out_norm"], 5),
            "sink_q_in": round(s_rev["q_in_norm"], 5),
            "sink_eff_pct": round(eta_sink, 2),
        })

    print("\n4. M=N=4 Forward vs Reverse VCR Sweep:")
    for row in vcr_sweep:
        print(
            f"   VCR={row['vcr']:.1f} | "
            f"FWD: q_out={row['fwd_q_out']:+.4f}, q_in={row['fwd_q_in']:+.4f}, eff={row['fwd_eff_pct']:5.2f}% | "
            f"SINK: q_out={row['sink_q_out']:+.4f}, q_in={row['sink_q_in']:+.4f}, rec_eff={row['sink_eff_pct']:5.2f}%"
        )

    out_path = Path(__file__).parent / "phase_verification_results.json"
    out_path.write_text(
        json.dumps(
            {
                "M": M,
                "N": N,
                "forward_coeffs": fwd_coeffs,
                "reverse_coeffs": rev_coeffs,
                "vcr_sweep": vcr_sweep,
                "outphasing_verified": True,
            },
            indent=2,
        ),
        encoding="utf-8",
    )
    print(f"\nSaved exact phase verification results -> {out_path}")


if __name__ == "__main__":
    main()
