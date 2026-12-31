export interface CSCRParams {
  M: number;
  N: number;
  Vin: number;    // V
  Vout: number;   // V
  CtotNf: number; // nF
  fswMhz: number; // MHz
}

export interface CSCRMetrics {
  vcr: number;
  cores: number;
  phasesPerCycle: number;
  nodesNoOutphasing: { top: number; bottom: number; total: number };
  nodesWithOutphasing: { top: number; bottom: number; total: number };
  qOutNorm: number; // q_out / C_tot [V]
  qInNorm: number;  // q_in / C_tot [V]
  coeffOutVin: number;
  coeffOutVout: number;
  coeffInVin: number;
  coeffInVout: number;
  iOutMa: number;   // mA
  iInMa: number;    // mA
  pOutMw: number;   // mW
  pInMw: number;    // mW
  efficiencyPct: number; // %
  eIntNj: number | null; // nJ per cycle (exact Eq. 11 when M === N, general qin*Vin - qout*Vout otherwise)
  Y_mS: number;     // mS
  RA_Ohm: number;   // Ohm (negative)
  RB_Ohm: number;   // Ohm
  RC_Ohm: number;   // Ohm
}

/**
 * Exact implementation of Butzen & Steyaert (JSSC 2019), Eq. (3)–(9) & (11).
 */
export function computeCSCRMetrics(p: CSCRParams): CSCRMetrics {
  const M = Math.max(1, Math.round(p.M));
  const N = Math.max(1, Math.round(p.N));
  const Vin = Math.max(0.01, p.Vin);
  const Vout = Math.max(0, p.Vout);
  const Ctot = Math.max(1e-12, p.CtotNf * 1e-9); // F
  const fsw = Math.max(1e3, p.fswMhz * 1e6);     // Hz

  const denom = (M + 1) * (N + 1);
  const coeffOutVin = (M + 2) / (M + 1);
  const coeffOutVout = (M + N + 4) / denom;
  const coeffInVin = 1 / (M + 1);
  const coeffInVout = (M * N + M - 2) / denom;

  // Eq. (3) and Eq. (4)
  const qOutNorm = coeffOutVin * Vin - coeffOutVout * Vout;
  const qInNorm = coeffInVin * Vin + coeffInVout * Vout;

  const qOut = qOutNorm * Ctot; // C
  const qIn = qInNorm * Ctot;   // C

  const iOut = fsw * qOut; // A
  const iIn = fsw * qIn;   // A

  const pOut = iOut * Vout; // W
  const pIn = iIn * Vin;    // W

  const efficiencyPct =
    pIn > 0 && qOutNorm > 0 ? Math.max(0, Math.min(100, (pOut / pIn) * 100)) : 0;

  // Intrinsic energy loss per cycle: E_int = q_in * V_in - q_out * V_out
  // Matches Eq. (11) identically when M === N
  const eIntJ = qIn * Vin - qOut * Vout;

  // Gyrator parameters Eq. (6)–(9)
  const fC = fsw * Ctot;
  const Y = fC * ((M * N + N + M) / denom);
  const RA = (-1 / fC) * denom;
  const RB = (1 / fC) * (denom / (M + 2));
  const RC = (1 / fC) * (denom / (N + 2));

  return {
    vcr: Vout / Vin,
    cores: 1 + M + N,
    phasesPerCycle: 2 * (1 + M + N),
    nodesNoOutphasing: { top: M, bottom: N, total: M + N },
    nodesWithOutphasing: {
      top: Math.ceil(M / 2),
      bottom: Math.ceil(N / 2),
      total: Math.ceil(M / 2) + Math.ceil(N / 2),
    },
    qOutNorm,
    qInNorm,
    coeffOutVin,
    coeffOutVout,
    coeffInVin,
    coeffInVout,
    iOutMa: iOut * 1e3,
    iInMa: iIn * 1e3,
    pOutMw: pOut * 1e3,
    pInMw: pIn * 1e3,
    efficiencyPct,
    eIntNj: eIntJ * 1e9,
    Y_mS: Y * 1e3,
    RA_Ohm: RA,
    RB_Ohm: RB,
    RC_Ohm: RC,
  };
}

export interface CurvePoint {
  vcr: number;
  effCurrent: number;
  effRef30: number;
  qOutCurrent: number;
  qOutRef30: number;
}

export function generateComparisonCurves(M: number, N: number, maxVcr = 1.6): CurvePoint[] {
  const pts: CurvePoint[] = [];
  const steps = 64;
  for (let i = 0; i <= steps; i++) {
    const vcr = (i / steps) * maxVcr;
    const cur = computeCSCRMetrics({ M, N, Vin: 1, Vout: vcr, CtotNf: 1, fswMhz: 1 });
    const ref = computeCSCRMetrics({ M: 30, N: 30, Vin: 1, Vout: vcr, CtotNf: 1, fswMhz: 1 });
    pts.push({
      vcr,
      effCurrent: cur.efficiencyPct,
      effRef30: ref.efficiencyPct,
      qOutCurrent: Math.max(0, cur.qOutNorm),
      qOutRef30: Math.max(0, ref.qOutNorm),
    });
  }
  return pts;
}
