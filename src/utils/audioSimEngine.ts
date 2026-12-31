export type ControlStrategy = 'open_loop' | 'closed_loop' | 'closed_loop_deadband';
export type SpcpOverlay = 'none' | '33' | '249';

export interface AudioSimConfig {
  control: ControlStrategy;
  ampDbfs: number;     // -24 .. 0 dBFS
  fSigKhz: number;     // 0.5 .. 10 kHz
  cLoadNf: number;     // 2 .. 50 nF
  cTotNf: number;      // 0.2 .. 3.0 nF
  deadbandMv: number;  // 0 .. 15 mV
  vin: number;         // V (default 2.0)
  spcpOverlay: SpcpOverlay;
}

export interface HarmonicBar {
  order: number;       // 1..10
  freqKhz: number;
  magDbc: number;      // dB relative to fundamental
}

export interface WaveformSample {
  tNorm: number;       // 0..1 across 1 steady-state cycle
  vRef: number;
  vOut: number;
  vSpcp: number;
  dir: number;         // +1 source, -1 sink, 0 idle
}

export interface AudioSimOutput {
  vppActual: number;
  vppTarget: number;
  thdPct: number;
  thdnPct: number;
  hd2Dbc: number;
  hd3Dbc: number;
  prf: number;
  prfIdealEnvelope: number;
  pInUw: number;
  pHardUw: number;
  rippleMvPp: number;
  packetStepMv: number;
  spcp33ThdnPct: number;
  spcp249ThdnPct: number;
  harmonics: HarmonicBar[];
  samples: WaveformSample[];
}

function m4Charge(mode: 'source' | 'sink', vin: number, vout: number, cTot: number): [number, number] {
  if (mode === 'source') {
    return [cTot * (1.2 * vin - 0.48 * vout), cTot * (0.2 * vin + 0.72 * vout)];
  }
  return [cTot * (-0.72 * vin - 0.48 * vout), cTot * (0.2 * vin - 1.2 * vout)];
}

/**
 * Exact coherent DFT over an integer number of audio cycles for harmonics 1..maxOrder.
 */
function computeHarmonicsDft(
  arr: Float64Array,
  nCycles: number,
  fSigKhz: number,
  maxOrder = 10
): {
  vFund: number;
  thdPct: number;
  thdnPct: number;
  hd2Dbc: number;
  hd3Dbc: number;
  bars: HarmonicBar[];
} {
  const N = arr.length;
  let mean = 0;
  for (let i = 0; i < N; i++) mean += arr[i];
  mean /= N;

  let totalAcPower = 0;
  for (let i = 0; i < N; i++) {
    const d = arr[i] - mean;
    totalAcPower += d * d;
  }
  totalAcPower /= N; // mean square = 0.5 * sum(A_k^2)

  const amps: number[] = [];
  for (let h = 1; h <= maxOrder; h++) {
    const k = h * nCycles;
    let re = 0;
    let im = 0;
    const step = (2 * Math.PI * k) / N;
    for (let n = 0; n < N; n++) {
      const v = arr[n] - mean;
      const ang = step * n;
      re += v * Math.cos(ang);
      im -= v * Math.sin(ang);
    }
    amps.push((2 / N) * Math.hypot(re, im));
  }

  const vFund = Math.max(amps[0], 1e-9);
  let harmSq = 0;
  for (let i = 1; i < amps.length; i++) harmSq += amps[i] * amps[i];

  const fundPower = 0.5 * vFund * vFund;
  const distNoisePower = Math.max(0, totalAcPower - fundPower);
  const thdPct = (Math.sqrt(harmSq) / vFund) * 100;
  const thdnPct = (Math.sqrt(2 * distNoisePower) / vFund) * 100;

  const toDbc = (a: number) => Math.max(-100, 20 * Math.log10(Math.max(a, 1e-9) / vFund));
  const bars: HarmonicBar[] = amps.map((a, idx) => ({
    order: idx + 1,
    freqKhz: (idx + 1) * fSigKhz,
    magDbc: toDbc(a),
  }));

  return {
    vFund,
    thdPct,
    thdnPct,
    hd2Dbc: toDbc(amps[1] ?? 1e-9),
    hd3Dbc: toDbc(amps[2] ?? 1e-9),
    bars,
  };
}

function spcpQuantizedThdn(nLevels: number, ampV: number, vppFs: number): number {
  const N = 512;
  const stepV = vppFs / (nLevels - 1);
  const q = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const v = ampV * Math.sin((2 * Math.PI * i) / N);
    q[i] = Math.round(v / stepV) * stepV;
  }
  return computeHarmonicsDft(q, 1, 1, 10).thdnPct;
}

export function runAudioBehavioralSim(cfg: AudioSimConfig): AudioSimOutput {
  const vin = cfg.vin;
  const vBias = vin * 0.5;
  const vAmpFs = vin * 0.35; // 0 dBFS => 1.40 Vpp at Vin=2V
  const vppFs = 2 * vAmpFs;
  const amp = vAmpFs * Math.pow(10, cfg.ampDbfs / 20);
  const fSig = cfg.fSigKhz * 1e3;
  const cLoad = cfg.cLoadNf * 1e-9;
  const cTot = cfg.cTotNf * 1e-9;

  // Coherent grid: 2048 steps per audio cycle across 3 cycles (measure last 1 cycle)
  const stepsPerCycle = 2048;
  const totalCycles = 3;
  const totalSteps = stepsPerCycle * totalCycles;
  const dt = 1 / (fSig * stepsPerCycle);

  const qNomMid = 0.96 * vin * cTot;
  const fSwMax = Math.max(250e3, (Math.PI * fSig * cLoad * vppFs) / (0.65 * vin * cTot));
  const kP = 2.8e6 * (fSig / 1000);
  const kI = 4.0e8 * (fSig / 1000);
  const deadbandV = cfg.control === 'closed_loop_deadband' ? cfg.deadbandMv * 1e-3 : 0;

  let vCur = vBias;
  let phaseAcc = 0;
  let vErrInt = 0;

  const startMeas = stepsPerCycle * (totalCycles - 1);
  const vOutMeas = new Float64Array(stepsPerCycle);
  const vRefMeas = new Float64Array(stepsPerCycle);
  const dirMeas = new Int8Array(stepsPerCycle);
  let eInMeas = 0;

  for (let n = 0; n < totalSteps; n++) {
    const t = n * dt;
    const angle = 2 * Math.PI * fSig * t;
    const vRef = vBias + amp * Math.sin(angle);
    const iReq = cLoad * (2 * Math.PI * fSig * amp) * Math.cos(angle);

    let mode: 'source' | 'sink' = 'source';
    let fSw = 0;
    let dirCode = 0;

    if (cfg.control === 'open_loop') {
      mode = iReq >= 0 ? 'source' : 'sink';
      fSw = Math.min(Math.abs(iReq) / qNomMid, fSwMax);
      dirCode = mode === 'source' ? 1 : -1;
    } else {
      const err = vRef - vCur;
      if (Math.abs(err) < deadbandV) {
        fSw = 0;
        dirCode = 0;
      } else {
        vErrInt = Math.max(-0.05, Math.min(0.05, vErrInt + err * dt));
        const u = kP * err + kI * vErrInt;
        mode = u >= 0 ? 'source' : 'sink';
        fSw = Math.min(Math.abs(u), fSwMax);
        dirCode = mode === 'source' ? 1 : -1;
      }
    }

    phaseAcc += 18 * fSw * dt;
    const nTicks = Math.floor(phaseAcc);
    if (nTicks > 0) {
      phaseAcc -= nTicks;
      for (let k = 0; k < nTicks; k++) {
        const [qOutCyc, qInCyc] = m4Charge(mode, vin, vCur, cTot);
        const dqOut = qOutCyc / 18;
        const dqIn = qInCyc / 18;
        vCur = Math.max(0, Math.min(vin, vCur + dqOut / cLoad));
        if (n >= startMeas) {
          eInMeas += dqIn * vin;
        }
      }
    }

    if (n >= startMeas) {
      const idx = n - startMeas;
      vOutMeas[idx] = vCur;
      vRefMeas[idx] = vRef;
      dirMeas[idx] = dirCode;
    }
  }

  let vMin = Infinity;
  let vMax = -Infinity;
  let errMin = Infinity;
  let errMax = -Infinity;
  for (let i = 0; i < stepsPerCycle; i++) {
    const v = vOutMeas[i];
    if (v < vMin) vMin = v;
    if (v > vMax) vMax = v;
    const e = v - vRefMeas[i];
    if (e < errMin) errMin = e;
    if (e > errMax) errMax = e;
  }

  const vppActual = vMax - vMin;
  const durMeas = stepsPerCycle * dt;
  const pIn = eInMeas / durMeas;
  const pHard = fSig * cLoad * vppActual * vppActual;
  const prf = pIn > 1e-12 ? pHard / pIn : 0;
  const prfIdealEnvelope = 6 * (vppActual / vin);

  const dft = computeHarmonicsDft(vOutMeas, 1, cfg.fSigKhz, 10);
  const spcpLevels = cfg.spcpOverlay === '33' ? 33 : 249;
  const spcpStep = vppFs / (spcpLevels - 1);

  // Downsample to 256 points for crisp SVG rendering
  const plotPts = 256;
  const samples: WaveformSample[] = [];
  for (let p = 0; p < plotPts; p++) {
    const idx = Math.floor((p / plotPts) * stepsPerCycle);
    const vRel = vRefMeas[idx] - vBias;
    const vSpcp = vBias + Math.round(vRel / spcpStep) * spcpStep;
    samples.push({
      tNorm: p / (plotPts - 1),
      vRef: vRefMeas[idx],
      vOut: vOutMeas[idx],
      vSpcp,
      dir: dirMeas[idx],
    });
  }

  return {
    vppActual,
    vppTarget: 2 * amp,
    thdPct: dft.thdPct,
    thdnPct: dft.thdnPct,
    hd2Dbc: dft.hd2Dbc,
    hd3Dbc: dft.hd3Dbc,
    prf,
    prfIdealEnvelope,
    pInUw: pIn * 1e6,
    pHardUw: pHard * 1e6,
    rippleMvPp: (errMax - errMin) * 1e3,
    packetStepMv: ((0.96 * vin * cTot) / (18 * cLoad)) * 1e3,
    spcp33ThdnPct: spcpQuantizedThdn(33, amp, vppFs),
    spcp249ThdnPct: spcpQuantizedThdn(249, amp, vppFs),
    harmonics: dft.bars,
    samples,
  };
}
