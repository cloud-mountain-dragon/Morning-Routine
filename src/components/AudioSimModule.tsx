import React, { useMemo, useState } from 'react';
import { Activity, Sliders, Radio, Zap, BarChart3, CheckCircle2 } from 'lucide-react';
import {
  runAudioBehavioralSim,
  type AudioSimConfig,
  type ControlStrategy,
  type SpcpOverlay,
} from '../utils/audioSimEngine';

const PYTHON_BENCHMARK_ROWS = [
  { label: 'CSCR M=N=4 开环 (Open-Loop)', t0: '1.466%', p0: '3.41', t6: '1.035%', p6: '2.00', t20: '2.348%', p20: '0.44' },
  { label: 'CSCR M=N=4 闭环 (普通 PI+VCO)', t0: '0.132%', p0: '3.09', t6: '0.398%', p6: '1.47', t20: '0.849%', p20: '0.08 (抖振)' },
  { label: 'CSCR M=N=4 闭环 + 死区 (±6 mV)', t0: '0.141%', p0: '3.42', t6: '0.392%', p6: '1.97', t20: '3.340%', p20: '0.44' },
  { label: 'SP-CP 基准 (33 电平，纯 SP-CP)', t0: '1.124%', p0: '≤ 32*', t6: '1.940%', p6: '≤ 16*', t20: '25.512%', p20: '≤ 3*' },
  { label: 'SP-CP 基准 (249 电平，Gruber 2026)', t0: '0.068%', p0: '≤ 248*', t6: '0.381%', p6: '≤ 124*', t20: '1.443%', p20: '≤ 25*' },
];

export const AudioSimModule: React.FC = () => {
  const [cfg, setCfg] = useState<AudioSimConfig>({
    control: 'closed_loop_deadband',
    ampDbfs: 0,
    fSigKhz: 1.0,
    cLoadNf: 10,
    cTotNf: 1.0,
    deadbandMv: 6,
    vin: 2.0,
    spcpOverlay: '33',
  });

  const sim = useMemo(() => runAudioBehavioralSim(cfg), [cfg]);

  // SVG Waveform coordinates
  const W = 520;
  const H = 220;
  const padL = 44;
  const padR = 14;
  const padT = 18;
  const padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const xForT = (tNorm: number) => padL + tNorm * plotW;
  const yForV = (v: number) => padT + (1 - Math.max(0, Math.min(cfg.vin, v)) / cfg.vin) * plotH;

  const refPath = sim.samples
    .map((s, i) => `${i === 0 ? 'M' : 'L'} ${xForT(s.tNorm).toFixed(1)} ${yForV(s.vRef).toFixed(1)}`)
    .join(' ');
  const outPath = sim.samples
    .map((s, i) => `${i === 0 ? 'M' : 'L'} ${xForT(s.tNorm).toFixed(1)} ${yForV(s.vOut).toFixed(1)}`)
    .join(' ');
  const spcpPath = sim.samples
    .map((s, i) => `${i === 0 ? 'M' : 'L'} ${xForT(s.tNorm).toFixed(1)} ${yForV(s.vSpcp).toFixed(1)}`)
    .join(' ');

  // SVG Spectrum coordinates
  const SW = 460;
  const SH = 220;
  const sPadL = 42;
  const sPadR = 14;
  const sPadT = 18;
  const sPadB = 30;
  const sPlotW = SW - sPadL - sPadR;
  const sPlotH = SH - sPadT - sPadB;
  const yForDb = (db: number) => {
    const clamped = Math.max(-90, Math.min(0, db));
    return sPadT + ((0 - clamped) / 90) * sPlotH;
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Activity className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              AP2 音频行为仿真实验台 (CSCR M=N=4 vs. SP-CP 实时对比)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              内置 Day 4 Python 核验通过的正/反向精确电荷方程（Source: 1.2Vin−0.48Vout；Sink: −0.72Vin−0.48Vout），纯浏览器实时计算波形、FFT 谐波失真与 Gruber 口径 PRF
            </p>
          </div>

          {/* Quick Level Presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { label: '0 dBFS (满幅)', val: 0 },
              { label: '−6 dBFS (半幅)', val: -6 },
              { label: '−20 dBFS (小信号)', val: -20 },
            ].map((p) => (
              <button
                key={p.label}
                onClick={() => setCfg((prev) => ({ ...prev, ampDbfs: p.val }))}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                  cfg.ampDbfs === p.val
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Control Bar */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* Strategy & Reference Selectors */}
          <div className="xl:col-span-5 space-y-3">
            <div className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5 text-indigo-500" />
              控制模式与 SP-CP 对比叠加
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'open_loop', title: '开环调制', sub: '暴露 −0.48Vout 畸变' },
                  { id: 'closed_loop', title: '闭环 PI+VCO', sub: '最低 THD+N' },
                  { id: 'closed_loop_deadband', title: '闭环+死区', sub: '消除抖振保 PRF' },
                ] as Array<{ id: ControlStrategy; title: string; sub: string }>
              ).map((m) => (
                <button
                  key={m.id}
                  onClick={() => setCfg((prev) => ({ ...prev, control: m.id }))}
                  className={`p-2.5 rounded-xl border text-left transition ${
                    cfg.control === m.id
                      ? 'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-500 text-indigo-900 dark:text-indigo-100'
                      : 'bg-slate-50/70 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 hover:border-indigo-300'
                  }`}
                >
                  <div className="text-xs font-bold">{m.title}</div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">{m.sub}</div>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs font-medium text-slate-500">SP-CP 离散台阶叠加：</span>
              {(
                [
                  { id: 'none', label: '不叠加' },
                  { id: '33', label: '33 电平 (纯 SP-CP)' },
                  { id: '249', label: '249 电平 (Gruber CICC 2026)' },
                ] as Array<{ id: SpcpOverlay; label: string }>
              ).map((o) => (
                <button
                  key={o.id}
                  onClick={() => setCfg((prev) => ({ ...prev, spcpOverlay: o.id }))}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition ${
                    cfg.spcpOverlay === o.id
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>

          {/* Sliders */}
          <div className="xl:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
              <div className="flex justify-between text-[11px] mb-1">
                <span className="font-semibold flex items-center gap-1">
                  <Sliders className="w-3 h-3" /> 电平
                </span>
                <span className="font-mono font-bold text-indigo-600 dark:text-indigo-300">
                  {cfg.ampDbfs} dBFS
                </span>
              </div>
              <input
                type="range"
                min={-24}
                max={0}
                step={1}
                value={cfg.ampDbfs}
                onChange={(e) => setCfg({ ...cfg, ampDbfs: Number(e.target.value) })}
                className="w-full accent-indigo-600"
              />
              <div className="text-[10px] text-slate-400">目标 {sim.vppTarget.toFixed(3)} Vpp</div>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
              <div className="flex justify-between text-[11px] mb-1">
                <span className="font-semibold">音频 f_sig</span>
                <span className="font-mono font-bold">{cfg.fSigKhz.toFixed(1)} kHz</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={10}
                step={0.5}
                value={cfg.fSigKhz}
                onChange={(e) => setCfg({ ...cfg, fSigKhz: Number(e.target.value) })}
                className="w-full accent-indigo-600"
              />
              <div className="text-[10px] text-slate-400">音频带直驱测试</div>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
              <div className="flex justify-between text-[11px] mb-1">
                <span className="font-semibold">负载 C_L</span>
                <span className="font-mono font-bold">{cfg.cLoadNf} nF</span>
              </div>
              <input
                type="range"
                min={2}
                max={50}
                step={1}
                value={cfg.cLoadNf}
                onChange={(e) => setCfg({ ...cfg, cLoadNf: Number(e.target.value) })}
                className="w-full accent-indigo-600"
              />
              <div className="text-[10px] text-slate-400">Piezo-MEMS 容性负载</div>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
              <div className="flex justify-between text-[11px] mb-1">
                <span className="font-semibold">C_tot / 死区</span>
                <span className="font-mono font-bold">{cfg.cTotNf.toFixed(1)}nF</span>
              </div>
              <input
                type="range"
                min={0.2}
                max={3.0}
                step={0.1}
                value={cfg.cTotNf}
                onChange={(e) => setCfg({ ...cfg, cTotNf: Number(e.target.value) })}
                className="w-full accent-indigo-600"
              />
              <div className="flex items-center justify-between text-[10px] text-slate-400 mt-0.5">
                <span>ΔVpkt={sim.packetStepMv.toFixed(1)}mV</span>
                {cfg.control === 'closed_loop_deadband' && (
                  <label className="inline-flex items-center gap-1">
                    DB
                    <input
                      type="number"
                      min={1}
                      max={15}
                      value={cfg.deadbandMv}
                      onChange={(e) => setCfg({ ...cfg, deadbandMv: Math.max(0, Number(e.target.value) || 0) })}
                      className="w-9 px-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-mono text-slate-700 dark:text-slate-200"
                    />
                    mV
                  </label>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500">CSCR 实时 THD+N (THD)</div>
          <div className="text-xl font-bold font-mono text-indigo-700 dark:text-indigo-300 mt-0.5">
            {sim.thdnPct.toFixed(3)}%
          </div>
          <div className="text-[10px] font-mono text-slate-500 mt-0.5">
            THD={sim.thdPct.toFixed(3)}% · HD2={sim.hd2Dbc.toFixed(1)}dB · HD3={sim.hd3Dbc.toFixed(1)}dB
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500 flex items-center gap-1">
            <Zap className="w-3 h-3 text-emerald-500" />
            Gruber 口径 PRF (f·CL·Vpp² / Pin)
          </div>
          <div className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">
            {sim.prf.toFixed(2)}
          </div>
          <div className="text-[10px] font-mono text-slate-500 mt-0.5">
            理论中点包络 6·Vpp/Vin = {sim.prfIdealEnvelope.toFixed(2)} · Pin={sim.pInUw.toFixed(1)} μW
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500">输出纹波与电荷包粒度</div>
          <div className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100 mt-0.5">
            {sim.rippleMvPp.toFixed(1)} mVpp
          </div>
          <div className="text-[10px] font-mono text-slate-500 mt-0.5">
            单拍步长 ΔVpkt = {sim.packetStepMv.toFixed(2)} mV (C_tot/C_L = {(cfg.cTotNf / cfg.cLoadNf).toFixed(2)})
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500">同电平 SP-CP 量化失真对照</div>
          <div className="text-sm font-bold font-mono text-rose-600 dark:text-rose-400 mt-1">
            33级: {sim.spcp33ThdnPct.toFixed(2)}% · 249级: {sim.spcp249ThdnPct.toFixed(3)}%
          </div>
          <div className="text-[10px] text-slate-500 mt-1">
            {sim.thdnPct < sim.spcp249ThdnPct
              ? '当前条件下 CSCR 失真优于 249 电平 SP-CP'
              : '提示：尝试拖至 −20 dBFS 或减小 C_tot/C_L 观察优势'}
          </div>
        </div>
      </div>

      {/* Dual Interactive SVG Plots */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Time-Domain Waveform */}
        <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100">
              时域输出波形（1 个稳态音频周期 · 蓝底=Source 供电 / 琥珀底=Sink 能量回收）
            </h3>
            <div className="flex items-center gap-3 text-[10px]">
              <span className="inline-flex items-center gap-1 text-slate-400">
                <span className="w-3 border-t border-dashed border-slate-400 inline-block" /> V_ref
              </span>
              <span className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-semibold">
                <span className="w-3 h-0.5 bg-indigo-600 inline-block" /> CSCR V_out
              </span>
              {cfg.spcpOverlay !== 'none' && (
                <span className="inline-flex items-center gap-1 text-rose-500">
                  <span className="w-3 h-0.5 bg-rose-500 inline-block" /> SP-CP ({cfg.spcpOverlay}级)
                </span>
              )}
            </div>
          </div>

          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
            {/* Source/Sink background bands */}
            <rect x={padL} y={padT} width={plotW * 0.25} height={plotH} className="fill-sky-500/8" />
            <rect x={padL + plotW * 0.25} y={padT} width={plotW * 0.5} height={plotH} className="fill-amber-500/10" />
            <rect x={padL + plotW * 0.75} y={padT} width={plotW * 0.25} height={plotH} className="fill-sky-500/8" />

            {/* VCR = 1/6 net recovery threshold line */}
            <line
              x1={padL}
              x2={W - padR}
              y1={yForV(cfg.vin / 6)}
              y2={yForV(cfg.vin / 6)}
              stroke="#f59e0b"
              strokeDasharray="3 3"
              strokeWidth={1}
              opacity={0.7}
            />
            <text
              x={W - padR - 4}
              y={yForV(cfg.vin / 6) - 3}
              textAnchor="end"
              className="fill-amber-600 dark:fill-amber-400 text-[8.5px] font-mono"
            >
              回收阈值 VCR=1/6 ({(cfg.vin / 6).toFixed(2)}V)
            </text>

            {/* Y Grid */}
            {[0, 0.5, 1.0, 1.5, 2.0].map((v) => (
              <g key={v}>
                <line
                  x1={padL}
                  x2={W - padR}
                  y1={yForV(v)}
                  y2={yForV(v)}
                  className="stroke-slate-200 dark:stroke-slate-800"
                  strokeWidth={1}
                />
                <text
                  x={padL - 6}
                  y={yForV(v) + 3}
                  textAnchor="end"
                  className="fill-slate-400 text-[9px] font-mono"
                >
                  {v.toFixed(1)}V
                </text>
              </g>
            ))}

            {/* X Ticks */}
            {[0, 0.25, 0.5, 0.75, 1.0].map((t) => (
              <text
                key={t}
                x={xForT(t)}
                y={H - 8}
                textAnchor="middle"
                className="fill-slate-400 text-[9px] font-mono"
              >
                {(t * (1 / cfg.fSigKhz)).toFixed(2)} ms
              </text>
            ))}

            {cfg.spcpOverlay !== 'none' && (
              <path d={spcpPath} fill="none" stroke="#f43f5e" strokeWidth={1.3} opacity={0.8} />
            )}
            <path d={refPath} fill="none" stroke="#94a3b8" strokeWidth={1.3} strokeDasharray="4 3" />
            <path d={outPath} fill="none" stroke="#4f46e5" strokeWidth={2.0} />
          </svg>
        </div>

        {/* Harmonic Spectrum Bar Chart */}
        <div className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5 text-indigo-500" />
              相干 DFT 谐波频谱 (1次–10次谐波, dBc)
            </h3>
            <span className="text-[10px] font-mono text-slate-400">
              f1 = {cfg.fSigKhz.toFixed(1)} kHz
            </span>
          </div>

          <svg viewBox={`0 0 ${SW} ${SH}`} className="w-full h-auto">
            {[0, -20, -40, -60, -80].map((db) => (
              <g key={db}>
                <line
                  x1={sPadL}
                  x2={SW - sPadR}
                  y1={yForDb(db)}
                  y2={yForDb(db)}
                  className="stroke-slate-200 dark:stroke-slate-800"
                  strokeWidth={1}
                />
                <text
                  x={sPadL - 6}
                  y={yForDb(db) + 3}
                  textAnchor="end"
                  className="fill-slate-400 text-[9px] font-mono"
                >
                  {db}dB
                </text>
              </g>
            ))}

            {sim.harmonics.map((bar, idx) => {
              const slotW = sPlotW / sim.harmonics.length;
              const barW = slotW * 0.56;
              const x = sPadL + idx * slotW + (slotW - barW) / 2;
              const yTop = yForDb(bar.magDbc);
              const yBase = yForDb(-90);
              const h = Math.max(2, yBase - yTop);
              const isFund = bar.order === 1;
              return (
                <g key={bar.order}>
                  <rect
                    x={x}
                    y={yTop}
                    width={barW}
                    height={h}
                    rx={3}
                    fill={isFund ? '#4f46e5' : bar.magDbc > -50 ? '#f59e0b' : '#10b981'}
                  />
                  <text
                    x={x + barW / 2}
                    y={SH - 10}
                    textAnchor="middle"
                    className="fill-slate-500 dark:fill-slate-400 text-[9px] font-mono"
                  >
                    H{bar.order}
                  </text>
                  {bar.order <= 5 && !isFund && (
                    <text
                      x={x + barW / 2}
                      y={Math.max(sPadT + 8, yTop - 3)}
                      textAnchor="middle"
                      className="fill-slate-600 dark:fill-slate-300 text-[8px] font-mono"
                    >
                      {bar.magDbc.toFixed(0)}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Python 3.12 Verified Benchmark Reference Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            Day 4 Python 3.12 高精度基准仿真结果（2 MHz 时域网格 · 20 kHz 音频带宽 · CL=10 nF, Ctot=1 nF, Vin=2 V, fsig=1 kHz）
          </h3>
          <span className="text-[11px] font-mono text-slate-400">
            simulations/audio_ap2_behavioral_sim.py
          </span>
        </div>
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-800/80 text-slate-500">
              <th className="px-3 py-2 text-left font-semibold">架构与控制方案</th>
              <th className="px-3 py-2 text-center font-semibold">0 dBFS THD+N</th>
              <th className="px-3 py-2 text-center font-semibold">0 dBFS PRF</th>
              <th className="px-3 py-2 text-center font-semibold">−6 dBFS THD+N</th>
              <th className="px-3 py-2 text-center font-semibold">−6 dBFS PRF</th>
              <th className="px-3 py-2 text-center font-semibold">−20 dBFS THD+N</th>
              <th className="px-3 py-2 text-center font-semibold">−20 dBFS PRF</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
            {PYTHON_BENCHMARK_ROWS.map((r) => (
              <tr key={r.label} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                <td className="px-3 py-2 font-sans font-medium text-slate-800 dark:text-slate-200">
                  {r.label}
                </td>
                <td className="px-3 py-2 text-center">{r.t0}</td>
                <td className="px-3 py-2 text-center text-emerald-700 dark:text-emerald-400">{r.p0}</td>
                <td className="px-3 py-2 text-center">{r.t6}</td>
                <td className="px-3 py-2 text-center text-emerald-700 dark:text-emerald-400">{r.p6}</td>
                <td className="px-3 py-2 text-center">{r.t20}</td>
                <td className="px-3 py-2 text-center text-amber-700 dark:text-amber-400">{r.p20}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
};
