import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  Layers,
  AlertTriangle,
  Cpu,
  Zap,
  RotateCcw,
} from 'lucide-react';
import {
  NUM_CORES,
  NUM_PHASES,
  getActivePairsAtStep,
  getCoreStateAtStep,
  type CorePhaseState,
  type OperationMode,
} from '../utils/phaseModel';

export const PhaseWorkbenchModule: React.FC = () => {
  const [mode, setMode] = useState<OperationMode>('source');
  const [useOutphasing, setUseOutphasing] = useState<boolean>(true);
  const [activeStep, setActiveStep] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setActiveStep((prev) => (prev + 1) % NUM_PHASES);
    }, 1050);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  const currentCoreStates = useMemo(() => {
    return Array.from({ length: NUM_CORES }, (_, c) => ({
      coreNum: c + 1,
      state: getCoreStateAtStep(c, activeStep, mode),
    }));
  }, [activeStep, mode]);

  const activePairs = useMemo(
    () => getActivePairsAtStep(activeStep, mode, useOutphasing),
    [activeStep, mode, useOutphasing]
  );

  const cornerstoneCore = useMemo(
    () => currentCoreStates.find((item) => item.state.kind === 'cornerstone'),
    [currentCoreStates]
  );

  const cellColorClass = (st: CorePhaseState, isSelectedCol: boolean) => {
    const ring = isSelectedCol ? 'ring-2 ring-amber-400 z-10 scale-[1.03]' : '';
    if (st.kind === 'cornerstone') {
      return `bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-bold ${ring}`;
    }
    if (st.kind === 'bottom_soft') {
      return st.direction === 'up'
        ? `bg-sky-600 text-white ${ring}`
        : `bg-sky-800 text-sky-100 ${ring}`;
    }
    return st.direction === 'up'
      ? `bg-emerald-600 text-white ${ring}`
      : `bg-teal-800 text-teal-100 ${ring}`;
  };

  // Visual arrow indicator reflecting actual voltage step direction under Source vs Sink
  const directionGlyph = (st: CorePhaseState) => {
    if (st.kind === 'cornerstone') return '';
    const movingUp = mode === 'source' ? st.direction === 'up' : st.direction === 'down';
    return movingUp ? '↑' : '↓';
  };

  // SVG coordinates for 9-core instantaneous plate voltage view (assuming Vout = 0.5*Vin)
  const svgW = 540;
  const svgH = 260;
  const topY = 26;
  const botY = 226;
  const yForFrac = (frac: number) => botY - frac * (botY - topY);

  return (
    <div className="space-y-5">
      {/* Topology Invariant KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500">子核心数量 (1 + M + N)</div>
          <div className="text-xl font-bold font-mono text-indigo-700 dark:text-indigo-300 mt-0.5">
            9 Cores
          </div>
          <div className="text-[11px] text-slate-400">AP3 指定 M = N = 4</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500">单周期时钟相数 2(1+M+N)</div>
          <div className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100 mt-0.5">
            18 Phases
          </div>
          <div className="text-[11px] text-slate-400">相邻 Core 移相 2 拍 (40°)</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500">基石相 (Cornerstone Phases)</div>
          <div className="text-sm font-bold font-mono text-slate-900 dark:text-slate-100 mt-1">
            D1: (Vout, Vss) · D2: (Vin, Vout)
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">每拍恰好 1 个 Core 处于 D1 或 D2</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500">软充电中间节点 (软充电开关数)</div>
          <div className="text-sm font-bold font-mono text-emerald-700 dark:text-emerald-400 mt-1">
            {useOutphasing ? 'T1–T2, B1–B2 (4 轨 · 减半)' : 'T1–T4, B1–B4 (8 轨 · 标准)'}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {useOutphasing ? 'Outphasing: 每相导通宽度翻倍 (2 拍)' : '无 Outphasing: 奇偶拍独立轨'}
          </div>
        </div>
      </div>

      {/* Mode & Step Controls */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Source vs Sink Toggle */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 flex items-center gap-1">
              <ArrowLeftRight className="w-3.5 h-3.5" />
              工作模式：
            </span>
            <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 p-1 bg-slate-100/80 dark:bg-slate-800">
              <button
                onClick={() => setMode('source')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                  mode === 'source'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                正向相序 · Source (Quelle 供电)
              </button>
              <button
                onClick={() => setMode('sink')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                  mode === 'sink'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                反向相序 · Sink (Senke 能量回收)
              </button>
            </div>
          </div>

          {/* Outphasing Toggle */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 flex items-center gap-1">
              <Layers className="w-3.5 h-3.5" />
              Outphasing：
            </span>
            <button
              onClick={() => setUseOutphasing((v) => !v)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                useOutphasing
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-400 text-emerald-800 dark:text-emerald-200'
                  : 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              {useOutphasing ? '已启用 (T1–T2, B1–B2 · Fig. 7b)' : '已关闭 (T1–T4, B1–B4 · Fig. 7a)'}
            </button>
          </div>
        </div>

        {/* Sink Mode Verified Banner */}
        {mode === 'sink' && (
          <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 text-xs text-emerald-950 dark:text-emerald-100 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-1 leading-relaxed">
              <div className="font-bold">
                ✅ [Day 4 Python 逐相核验通过 · 待 AP4 Cadence 电路级复核] 反向相序（Sink / Energierückgewinnung）精确解
              </div>
              <p>
                时钟时间反演（<span className="font-mono">φ₀ → φ₁₇ → ... → φ₁</span>）已由{' '}
                <span className="font-mono">cscr_m4_exact_phase_model.py</span> 以{' '}
                <span className="font-mono">4.44×10⁻¹⁶</span> 精度验证（含 Outphasing 4 轨严格等价）：等效回转器仅跨导反号（
                <span className="font-mono">Y → −Y</span>），<span className="font-mono">R_A, R_B, R_C</span> 不变，精确方程为{' '}
                <span className="font-mono font-semibold">q_out,sink/C_tot = −0.72·Vin − 0.48·Vout</span>、
                <span className="font-mono font-semibold">q_in,sink/C_tot = 0.20·Vin − 1.20·Vout</span>。仅当{' '}
                <span className="font-mono font-semibold">VCR &gt; 1/6 (16.7%)</span> 时净向电源回馈能量（VCR=0.7 时峰值回收效率 86.58%）。
              </p>
            </div>
          </div>
        )}

        {/* Step Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveStep((s) => (s - 1 + NUM_PHASES) % NUM_PHASES)}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              title="上一时钟相"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => setIsPlaying((p) => !p)}
              className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isPlaying ? '暂停步进' : '自动演示'}
            </button>
            <button
              onClick={() => setActiveStep((s) => (s + 1) % NUM_PHASES)}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              title="下一时钟相"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <span className="ml-2 text-xs font-mono font-bold px-2.5 py-1 rounded-md bg-amber-100 dark:bg-amber-900/40 text-amber-900 dark:text-amber-200">
              当前时钟拍：Step {activeStep} (φ{activeStep}) ·{' '}
              {activeStep % 2 === 0 ? '偶数拍 (D1 + 偶轨)' : '奇数拍 (D2 + 奇轨)'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-slate-900 dark:bg-slate-100 inline-block" /> 基石相 D1/D2
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-sky-600 inline-block" /> 底板软充电 B (升/降)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-emerald-600 inline-block" /> 顶板软充电 T (升/降)
            </span>
          </div>
        </div>
      </div>

      {/* 9 x 18 Interactive Phase Matrix */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 overflow-hidden">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
            <Cpu className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            9-Core × 18-Phase 交互相序矩阵（点击任意列查看该拍全部 9 个 Core 连接状态）
          </h3>
          <span className="text-[11px] text-slate-400 font-mono">
            {mode === 'source' ? '时间轴 → 正向 (0..17)' : '时间轴 → 反向步进 (等效本地相递减)'}
          </span>
        </div>

        <div className="overflow-x-auto pb-1">
          <table className="w-full border-separate border-spacing-1 text-center text-[11px] font-mono">
            <thead>
              <tr>
                <th className="px-2 py-1.5 text-left text-slate-500 sticky left-0 bg-white dark:bg-slate-900 z-20">
                  Core
                </th>
                {Array.from({ length: NUM_PHASES }, (_, step) => (
                  <th key={step} className="p-0">
                    <button
                      onClick={() => {
                        setIsPlaying(false);
                        setActiveStep(step);
                      }}
                      className={`w-full min-w-[40px] py-1.5 rounded-md transition font-semibold ${
                        step === activeStep
                          ? 'bg-amber-500 text-white shadow-xs'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/50'
                      }`}
                    >
                      φ{step}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: NUM_CORES }, (_, c) => (
                <tr key={c}>
                  <td className="px-2 py-1 text-left font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap sticky left-0 bg-white dark:bg-slate-900 z-20">
                    Core {c + 1}
                  </td>
                  {Array.from({ length: NUM_PHASES }, (_, step) => {
                    const st = getCoreStateAtStep(c, step, mode);
                    const label = useOutphasing ? st.labelOut : st.labelNoOut;
                    const isSelected = step === activeStep;
                    return (
                      <td key={step} className="p-0">
                        <button
                          onClick={() => {
                            setIsPlaying(false);
                            setActiveStep(step);
                          }}
                          title={`Core ${c + 1} @ φ${step}: ${st.labelNoOut} (物理轨 ${label}) | Top=${
                            useOutphasing ? st.topPlateOut : st.topPlateNoOut
                          }, Bot=${useOutphasing ? st.bottomPlateOut : st.bottomPlateNoOut}`}
                          className={`w-full py-1.5 px-1 rounded-md transition text-[10px] leading-none ${cellColorClass(
                            st,
                            isSelected
                          )}`}
                        >
                          {label}
                          <span className="opacity-80 ml-0.5">{directionGlyph(st)}</span>
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Single-Step Inspector: SVG Voltage Snapshot + Pairing + 9-Core Connection Table */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left: SVG Plate Potential Diagram & Active Soft-Charging Pairs */}
        <div className="xl:col-span-6 space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100">
                φ{activeStep} 瞬时飞跨电容极板电位分布示意 (设 Vout = 0.5·Vin)
              </h4>
              {cornerstoneCore && (
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
                  基石相：Core {cornerstoneCore.coreNum} → {cornerstoneCore.state.labelNoOut}
                </span>
              )}
            </div>

            <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto">
              {/* Voltage Reference Rails */}
              {[
                { label: 'Vin', frac: 1.0, dashed: false },
                { label: 'Vout', frac: 0.5, dashed: false },
                { label: 'Vss', frac: 0.0, dashed: false },
              ].map((rail) => (
                <g key={rail.label}>
                  <line
                    x1={42}
                    x2={svgW - 12}
                    y1={yForFrac(rail.frac)}
                    y2={yForFrac(rail.frac)}
                    className="stroke-slate-300 dark:stroke-slate-700"
                    strokeWidth={1.2}
                  />
                  <text
                    x={36}
                    y={yForFrac(rail.frac) + 3.5}
                    textAnchor="end"
                    className="fill-slate-600 dark:fill-slate-300 text-[10px] font-mono font-bold"
                  >
                    {rail.label}
                  </text>
                </g>
              ))}

              {/* Intermediate soft-charging levels */}
              {[0.1, 0.2, 0.3, 0.4, 0.6, 0.7, 0.8, 0.9].map((f) => (
                <line
                  key={f}
                  x1={42}
                  x2={svgW - 12}
                  y1={yForFrac(f)}
                  y2={yForFrac(f)}
                  className="stroke-slate-100 dark:stroke-slate-800/80"
                  strokeDasharray="3 3"
                  strokeWidth={1}
                />
              ))}

              {/* 9 Cores Capacitor Bars */}
              {currentCoreStates.map(({ coreNum, state }) => {
                const x = 68 + (coreNum - 1) * 54;
                const yT = yForFrac(state.approxTopFrac);
                const yB = yForFrac(state.approxBotFrac);
                const color =
                  state.kind === 'cornerstone'
                    ? '#4f46e5'
                    : state.kind === 'bottom_soft'
                    ? '#0284c7'
                    : '#059669';
                const label = useOutphasing ? state.labelOut : state.labelNoOut;
                return (
                  <g key={coreNum}>
                    {/* Capacitor body vertical line */}
                    <line x1={x} x2={x} y1={yT} y2={yB} stroke={color} strokeWidth={3} />
                    {/* Top plate */}
                    <line x1={x - 12} x2={x + 12} y1={yT} y2={yT} stroke={color} strokeWidth={3.2} />
                    {/* Bottom plate */}
                    <line x1={x - 12} x2={x + 12} y1={yB} y2={yB} stroke={color} strokeWidth={3.2} />
                    {/* Label */}
                    <text
                      x={x}
                      y={svgH - 8}
                      textAnchor="middle"
                      className="fill-slate-700 dark:fill-slate-300 text-[10px] font-mono font-bold"
                    >
                      C{coreNum}
                    </text>
                    <text
                      x={x}
                      y={14}
                      textAnchor="middle"
                      fill={color}
                      className="text-[10px] font-mono font-bold"
                    >
                      {label}
                      {directionGlyph(state)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* 4 Active Soft-Charging Pairs */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2.5">
            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100">
              φ{activeStep} 活跃软充电配对（共 {activePairs.length} 组电荷直传）
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {activePairs.map((pair) => (
                <div
                  key={pair.nodeName}
                  className={`p-3 rounded-xl border text-xs ${
                    pair.kind === 'top_soft'
                      ? 'bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800'
                      : 'bg-sky-50/60 dark:bg-sky-950/30 border-sky-200 dark:border-sky-800'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono font-bold">
                    <span>
                      逻辑轨 {pair.nodeName}
                      {useOutphasing ? ` → 物理轨 ${pair.physicalRail}` : ''}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/80 dark:bg-slate-900/70">
                      {pair.kind === 'top_soft' ? '顶板软充电' : '底板软充电'}
                    </span>
                  </div>
                  <div className="mt-1.5 font-mono text-[11px] text-slate-800 dark:text-slate-100">
                    Core {pair.donorCore} (供荷) ──▶ Core {pair.receiverCore} (受荷)
                  </div>
                  <div className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
                    供荷: {pair.donorPlates} | 受荷: {pair.receiverPlates}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: 9-Core Detailed Connection Table */}
        <div className="xl:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 overflow-x-auto">
          <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100 mb-3">
            φ{activeStep} 全部 9 个 Core 极板连接与物理动作明细
          </h4>
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/80 text-slate-500">
                <th className="px-2.5 py-2 text-left font-semibold">Core</th>
                <th className="px-2.5 py-2 text-left font-semibold">相态</th>
                <th className="px-2.5 py-2 text-left font-semibold">顶板 (TP)</th>
                <th className="px-2.5 py-2 text-left font-semibold">底板 (BP)</th>
                <th className="px-2.5 py-2 text-left font-semibold">
                  物理过程 ({mode === 'source' ? 'Source' : 'Sink'})
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {currentCoreStates.map(({ coreNum, state }) => (
                <tr
                  key={coreNum}
                  className={
                    state.kind === 'cornerstone'
                      ? 'bg-indigo-50/60 dark:bg-indigo-950/30 font-medium'
                      : ''
                  }
                >
                  <td className="px-2.5 py-2 font-mono font-bold whitespace-nowrap">
                    Core {coreNum}
                  </td>
                  <td className="px-2.5 py-2 font-mono whitespace-nowrap">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[11px] font-semibold ${
                        state.kind === 'cornerstone'
                          ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                          : state.kind === 'bottom_soft'
                          ? 'bg-sky-100 text-sky-900 dark:bg-sky-900/50 dark:text-sky-200'
                          : 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/50 dark:text-emerald-200'
                      }`}
                    >
                      {useOutphasing ? state.labelOut : state.labelNoOut}
                      {directionGlyph(state)}
                    </span>
                  </td>
                  <td className="px-2.5 py-2 font-mono whitespace-nowrap">
                    {useOutphasing ? state.topPlateOut : state.topPlateNoOut}
                  </td>
                  <td className="px-2.5 py-2 font-mono whitespace-nowrap">
                    {useOutphasing ? state.bottomPlateOut : state.bottomPlateNoOut}
                  </td>
                  <td className="px-2.5 py-2 text-slate-600 dark:text-slate-300 leading-snug">
                    {mode === 'source' ? state.chargeNoteSource : state.chargeNoteSink}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
