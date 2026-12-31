"""
AP2 Behavioral Audio Simulation: CSCR (M=N=4) vs. SP-CP Reference
=================================================================
Uses the EXACT verified M=N=4 Forward (Source) and Reverse (Sink) charge equations:
  Source: q_out/C_tot =  1.20 * Vin - 0.48 * Vout,  q_in/C_tot = 0.20 * Vin + 0.72 * Vout
  Sink:   q_out/C_tot = -0.72 * Vin - 0.48 * Vout,  q_in/C_tot = 0.20 * Vin - 1.20 * Vout

Evaluates on a capacitive Piezo-MEMS load (C_L = 10 nF, Vin = 2.0 V, f_sig = 1 kHz):
1. CSCR Open-Loop sinusoidal f_sw modulation (quantifies THD from -0.48*Vout & Source/Sink asymmetry)
2. CSCR Closed-Loop VCO + Direction Bit (discrete phase-packet model, 0 dBFS / -6 dBFS / -20 dBFS)
3. Reference Discrete-Level SP-CP (33 levels & 249 levels, Gruber et al. 2026 Eq. 1 PRF definition)
"""

from __future__ import annotations
import json
from pathlib import Path
import numpy as np


# Exact verified M=N=4 coefficients
def cscr_m4_charge(mode: str, vin: float, vout: float, c_tot: float) -> tuple[float, float]:
    """Returns (q_out, q_in) per full switching cycle (18 phases)."""
    if mode == "source":
        q_out = c_tot * (1.20 * vin - 0.48 * vout)
        q_in = c_tot * (0.20 * vin + 0.72 * vout)
    else:
        q_out = c_tot * (-0.72 * vin - 0.48 * vout)
        q_in = c_tot * (0.20 * vin - 1.20 * vout)
    return q_out, q_in


def compute_fft_thd(signal: np.ndarray, fs: float, f_sig: float, bw_hz: float = 20000.0) -> dict:
    """Computes coherent FFT THD and THD+N within [0, bw_hz] (removing DC)."""
    x = signal - np.mean(signal)
    N = len(x)
    spec = np.abs(np.fft.rfft(x)) / (N / 2.0)
    freqs = np.fft.rfftfreq(N, d=1.0 / fs)

    fund_bin = int(round(f_sig * N / fs))
    v_fund = spec[fund_bin]
    if v_fund < 1e-12:
        return {"v_fund": 0.0, "thd_pct": 100.0, "thdn_pct": 100.0, "hd2_db": 0.0, "hd3_db": 0.0}

    # Harmonics 2..10 within bandwidth
    harm_sq = 0.0
    h_amps = {}
    for k in range(2, 11):
        b = k * fund_bin
        if b < len(spec) and freqs[b] <= bw_hz:
            h_amps[k] = float(spec[b])
            harm_sq += spec[b] ** 2

    # All non-DC, non-fundamental bins inside audio bandwidth
    in_band_mask = (freqs > 0.5 * f_sig) & (freqs <= bw_hz)
    in_band_mask[fund_bin] = False
    dist_noise_sq = float(np.sum(spec[in_band_mask] ** 2))

    thd_pct = float(np.sqrt(harm_sq) / v_fund * 100.0)
    thdn_pct = float(np.sqrt(dist_noise_sq) / v_fund * 100.0)
    hd2_db = float(20.0 * np.log10(max(h_amps.get(2, 1e-12), 1e-12) / v_fund))
    hd3_db = float(20.0 * np.log10(max(h_amps.get(3, 1e-12), 1e-12) / v_fund))

    return {
        "v_fund": round(float(v_fund), 5),
        "thd_pct": round(thd_pct, 4),
        "thdn_pct": round(thdn_pct, 4),
        "hd2_db": round(hd2_db, 2),
        "hd3_db": round(hd3_db, 2),
    }


def simulate_cscr_audio(
    control_mode: str,
    amp_dbfs: float = 0.0,
    vin: float = 2.0,
    v_bias: float = 1.0,
    v_amp_fs: float = 0.70,   # 0 dBFS => 1.40 Vpp (0.3 V to 1.7 V)
    f_sig: float = 1000.0,
    c_load: float = 10e-9,    # 10 nF capacitive Piezo-MEMS load
    c_tot: float = 1.0e-9,    # 1.0 nF total CSCR flying cap (9 cores => 111 pF/core)
    r_leak_load: float = 1e9, # nearly pure capacitive load
    n_cycles: int = 4,
    fs_sim: float = 2.0e6,    # 2 MHz discrete time-grid (1000x audio BW)
) -> dict:
    """
    Discrete-packet time-domain behavioral simulation of M=N=4 CSCR audio driver.
    Each clock phase tick (1/18 of a full CSCR cycle) injects/extracts 1/18 of the exact
    cycle charge q_out(mode, Vin, Vout) and draws/returns 1/18 of q_in(mode, Vin, Vout).
    """
    dt = 1.0 / fs_sim
    steps_per_cycle = int(round(fs_sim / f_sig))
    total_steps = steps_per_cycle * n_cycles
    t = np.arange(total_steps) * dt

    amp = v_amp_fs * (10.0 ** (amp_dbfs / 20.0))
    v_ref = v_bias + amp * np.sin(2.0 * np.pi * f_sig * t)
    # Ideal derivative current required by C_L: i_req = C_L * 2*pi*f_sig*amp*cos(w*t)
    i_req_ideal = c_load * (2.0 * np.pi * f_sig * amp) * np.cos(2.0 * np.pi * f_sig * t)

    # Nominal mid-rail charge per full cycle at Vout = Vin/2: 0.96 * Vin * C_tot
    q_nom_mid = 0.96 * vin * c_tot

    v_out = np.zeros(total_steps, dtype=float)
    v_cur = v_bias
    phase_acc = 0.0
    e_in_total = 0.0
    v_err_int = 0.0
    f_sw_max = 150e3  # 150 kHz full CSCR cycle => 2.7 MHz 18-phase NOC clock
    k_p = 2.8e6       # VCO proportional gain (Hz / V)
    k_i = 4.0e8       # PI integral gain (Hz / (V*s))

    # Measure metrics over the last 2 steady-state audio cycles
    start_meas = steps_per_cycle * (n_cycles - 2)
    e_in_meas = 0.0
    f_sw_trace = np.zeros(total_steps, dtype=float)
    dir_trace = np.zeros(total_steps, dtype=int)  # +1 source, -1 sink

    # Closed-loop AP5 controller: PI error + optional deadband + VCO + Direction bit
    deadband_v = 0.006 if control_mode == "closed_loop_deadband" else 0.0
    for n in range(total_steps):
        if control_mode == "open_loop":
            # Open-loop assumes ideal gyrator I_out = f_sw * q_nom_mid (ignores -0.48*Vout!)
            i_cmd = i_req_ideal[n]
            mode = "source" if i_cmd >= 0 else "sink"
            f_sw = min(abs(i_cmd) / q_nom_mid, f_sw_max)
        else:
            err = v_ref[n] - v_cur
            if abs(err) < deadband_v:
                mode = "source"
                f_sw = 0.0
            else:
                v_err_int = np.clip(v_err_int + err * dt, -0.05, 0.05)
                u = k_p * err + k_i * v_err_int
                mode = "source" if u >= 0 else "sink"
                f_sw = min(abs(u), f_sw_max)

        f_sw_trace[n] = f_sw
        dir_trace[n] = 1 if mode == "source" else -1

        # Advance 18-phase NOC accumulator: 18 discrete packets per full switching cycle
        phase_acc += 18.0 * f_sw * dt
        n_ticks = int(phase_acc)
        if n_ticks > 0:
            phase_acc -= n_ticks
            for _ in range(n_ticks):
                q_out_cyc, q_in_cyc = cscr_m4_charge(mode, vin, v_cur, c_tot)
                dq_out = q_out_cyc / 18.0
                dq_in = q_in_cyc / 18.0
                v_cur = np.clip(v_cur + dq_out / c_load, 0.0, vin)
                de_in = dq_in * vin
                e_in_total += de_in
                if n >= start_meas:
                    e_in_meas += de_in

        # Small load leakage
        v_cur -= (v_cur / (r_leak_load * c_load)) * dt
        v_out[n] = v_cur

    v_meas = v_out[start_meas:]
    v_ref_meas = v_ref[start_meas:]
    dur_meas = len(v_meas) * dt
    p_in_avg = e_in_meas / dur_meas  # W
    v_pp_actual = float(np.max(v_meas) - np.min(v_meas))

    # Exact Gruber 2026 Eq. (1) PRF = f_sig * C_L * V_OutPP^2 / P_in
    p_hard_ref = f_sig * c_load * (v_pp_actual ** 2)
    prf = float(p_hard_ref / p_in_avg) if p_in_avg > 0 else 0.0

    # Ripple estimate: high-pass residual against reference (for closed-loop) or fundamental fit
    fft_audio = compute_fft_thd(v_meas, fs_sim, f_sig, bw_hz=20000.0)
    fft_wide = compute_fft_thd(v_meas, fs_sim, f_sig, bw_hz=200000.0)
    ripple_mv_pp = float(np.max(v_meas - v_ref_meas) - np.min(v_meas - v_ref_meas)) * 1e3

    return {
        "control_mode": control_mode,
        "amp_dbfs": amp_dbfs,
        "v_pp_target_V": round(2.0 * amp, 4),
        "v_pp_actual_V": round(v_pp_actual, 4),
        "p_hard_ref_uW": round(p_hard_ref * 1e6, 3),
        "p_in_avg_uW": round(p_in_avg * 1e6, 3),
        "prf_intrinsic": round(prf, 2),
        "thd_audio_20k_pct": fft_audio["thd_pct"],
        "thdn_audio_20k_pct": fft_audio["thdn_pct"],
        "thdn_wide_200k_pct": fft_wide["thdn_pct"],
        "hd2_dB": fft_audio["hd2_db"],
        "hd3_dB": fft_audio["hd3_db"],
        "peak_error_or_ripple_mVpp": round(ripple_mv_pp, 2),
        "f_sw_peak_kHz": round(float(np.max(f_sw_trace[start_meas:])) / 1e3, 2),
    }


def simulate_spcp_quantized_reference(
    n_levels: int,
    amp_dbfs: float = 0.0,
    v_pp_fs: float = 1.40,
    f_sig: float = 1000.0,
    c_load: float = 10e-9,
    fs_sim: float = 200e3,
) -> dict:
    """
    Behavioral quantization & ideal-step PRF reference for discrete-level SP-CP
    (e.g., 33 levels = SP-CP only; 249 levels = SP-CP + 3-stage binary divider as in Gruber CICC 2026)
    evaluated under IDENTICAL audio testbench (f_sig = 1 kHz, 20 kHz BW, 0 / -6 / -20 dBFS).
    """
    dt = 1.0 / fs_sim
    N = int(round(fs_sim / f_sig)) * 4
    t = np.arange(N) * dt
    amp = (v_pp_fs / 2.0) * (10.0 ** (amp_dbfs / 20.0))
    v_ideal = amp * np.sin(2.0 * np.pi * f_sig * t)

    # Uniform quantization grid across full-scale [-v_pp_fs/2, +v_pp_fs/2]
    step_v = v_pp_fs / (n_levels - 1)
    v_quant = np.round(v_ideal / step_v) * step_v

    fft_res = compute_fft_thd(v_quant, fs_sim, f_sig, bw_hz=20000.0)
    # Effective active steps used at this signal level
    active_steps = max(1, int(round((2.0 * amp) / step_v)))
    # Ideal lossless step-charging PRF equals number of active voltage steps (Gruber JSSC 2026 Sec. II)
    # Note: Real silicon PRF is lower due to parasitics & divider switching losses (e.g. 22-27 max vs 248 ideal).
    return {
        "architecture": f"SP-CP ({n_levels} levels)",
        "amp_dbfs": amp_dbfs,
        "step_mV": round(step_v * 1e3, 3),
        "active_steps": active_steps,
        "ideal_prf_upper_bound": active_steps,
        "quant_thd_20k_pct": fft_res["thd_pct"],
        "quant_thdn_20k_pct": fft_res["thdn_pct"],
    }


def main():
    print("=== AP2 Audio Behavioral Simulation (C_L=10nF, Vin=2V, f_sig=1kHz) ===")
    results = {
        "cscr_open_loop": [],
        "cscr_closed_loop": [],
        "cscr_closed_loop_deadband": [],
        "spcp_reference": [],
    }

    print("\n--- 1. CSCR M=N=4 Open-Loop vs Closed-Loop (Plain vs Deadband) ---")
    for dbfs in [0.0, -6.0, -20.0]:
        ol = simulate_cscr_audio("open_loop", amp_dbfs=dbfs)
        cl = simulate_cscr_audio("closed_loop", amp_dbfs=dbfs)
        cl_db = simulate_cscr_audio("closed_loop_deadband", amp_dbfs=dbfs)
        results["cscr_open_loop"].append(ol)
        results["cscr_closed_loop"].append(cl)
        results["cscr_closed_loop_deadband"].append(cl_db)
        print(
            f"Level={dbfs:5.1f} dBFS | "
            f"OL: THD={ol['thd_audio_20k_pct']:.3f}%, PRF={ol['prf_intrinsic']:.2f} | "
            f"CL: THD+N={cl['thdn_audio_20k_pct']:.4f}%, PRF={cl['prf_intrinsic']:.2f} | "
            f"CL+DB: THD+N={cl_db['thdn_audio_20k_pct']:.4f}%, Ripple={cl_db['peak_error_or_ripple_mVpp']:.1f}mVpp, PRF={cl_db['prf_intrinsic']:.2f}"
        )

    print("\n--- 2. SP-CP Discrete-Level Reference (Same 1 kHz / 20 kHz BW Testbench) ---")
    for levels in [33, 249]:
        for dbfs in [0.0, -6.0, -20.0]:
            sp = simulate_spcp_quantized_reference(levels, amp_dbfs=dbfs)
            results["spcp_reference"].append(sp)
            print(
                f"{sp['architecture']:20s} @ {dbfs:5.1f} dBFS | "
                f"ActiveSteps={sp['active_steps']:3d} | "
                f"Quant THD+N(20k)={sp['quant_thdn_20k_pct']:.4f}% | "
                f"Ideal PRF<= {sp['ideal_prf_upper_bound']}"
            )

    out_path = Path(__file__).parent / "audio_sim_results.json"
    out_path.write_text(json.dumps(results, indent=2), encoding="utf-8")
    print(f"\nSaved audio behavioral simulation results -> {out_path}")


if __name__ == "__main__":
    main()
