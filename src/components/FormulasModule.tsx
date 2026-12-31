import React, { useMemo, useState } from 'react';
import {
  Calculator,
  Plus,
  Search,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  X,
  Sliders,
} from 'lucide-react';
import type { FormulaCard, FormulaSymbol } from '../types';
import { renderLatex } from '../utils/markdown';
import {
  computeCSCRMetrics,
  generateComparisonCurves,
  type CSCRParams,
} from '../utils/cscrMath';

interface FormulasModuleProps {
  formulas: FormulaCard[];
  onSaveFormulas: (cards: FormulaCard[]) => Promise<FormulaCard[]>;
}

const PRESETS: Array<{ label: string; desc: string; params: Partial<CSCRParams> }> = [
  {
    label: '本课题 M=N=4',
    desc: 'AP3 音频端 9 核心方案',
    params: { M: 4, N: 4, Vin: 2.0, Vout: 1.0, CtotNf: 9.5, fswMhz: 2.0 },
  },
  {
    label: '论文参考 M=N=30',
    desc: 'Butzen 2019 Fig. 8/10 基准',
    params: { M: 30, N: 30, Vin: 2.0, Vout: 1.0, CtotNf: 9.5, fswMhz: 2.0 },
  },
  {
    label: '28nm 芯片 M=N=32',
    desc: 'Butzen 2019 Sec. IV (65 cores)',
    params: { M: 32, N: 32, Vin: 2.0, Vout: 1.65, CtotNf: 9.5, fswMhz: 0.1538 },
  },
  {
    label: '极简对照 M=N=1',
    desc: '3 核心单级软充电对照',
    params: { M: 1, N: 1, Vin: 2.0, Vout: 1.0, CtotNf: 9.5, fswMhz: 2.0 },
  },
];

function fmtVal(n: number, digits = 3): string {
  if (!Number.isFinite(n)) return '∞';
  const abs = Math.abs(n);
  if (abs >= 1e4 || (abs > 0 && abs < 1e-3)) return n.toExponential(2);
  return n.toFixed(digits);
}

export const FormulasModule: React.FC<FormulasModuleProps> = ({ formulas, onSaveFormulas }) => {
  const [params, setParams] = useState<CSCRParams>({
    M: 4,
    N: 4,
    Vin: 2.0,
    Vout: 1.0,
    CtotNf: 9.5,
    fswMhz: 2.0,
  });

  const [search, setSearch] = useState('');
  const [paperFilter, setPaperFilter] = useState('ALL');
  const [showAddModal, setShowAddModal] = useState(false);

  // New card form
  const [newTitle, setNewTitle] = useState('');
  const [newPaper, setNewPaper] = useState('Butzen & Steyaert (JSSC 2019)');
  const [newEqRef, setNewEqRef] = useState('');
  const [newCategory, setNewCategory] = useState('核心电荷与回转器模型');
  const [newLatex, setNewLatex] = useState('');
  const [newAssumptions, setNewAssumptions] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [newSymbolsText, setNewSymbolsText] = useState('V_{in} | 输入电压 | V\nV_{out} | 输出电压 | V');

  const metrics = useMemo(() => computeCSCRMetrics(params), [params]);
  const ref30Metrics = useMemo(
    () =>
      computeCSCRMetrics({
        ...params,
        M: 30,
        N: 30,
      }),
    [params]
  );

  const curves = useMemo(() => generateComparisonCurves(params.M, params.N, 1.6), [params.M, params.N]);

  const papers = useMemo(() => {
    const set = new Set<string>();
    formulas.forEach((f) => set.add(f.paper));
    return Array.from(set);
  }, [formulas]);

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return formulas.filter((f) => {
      if (paperFilter !== 'ALL' && f.paper !== paperFilter) return false;
      if (!q) return true;
      return (
        f.title.toLowerCase().includes(q) ||
        f.eqRef.toLowerCase().includes(q) ||
        f.paper.toLowerCase().includes(q) ||
        f.assumptions.toLowerCase().includes(q) ||
        f.notes.toLowerCase().includes(q) ||
        f.latex.toLowerCase().includes(q)
      );
    });
  }, [formulas, search, paperFilter]);

  const handleAddFormula = async (e: React.FormEvent) => {
    e.preventDefault();
    const symbols: FormulaSymbol[] = newSymbolsText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [symbol = '', meaning = '', unit = '-'] = line.split('|').map((s) => s.trim());
        return { symbol, meaning, unit };
      });
    const next: FormulaCard[] = [
      ...formulas,
      {
        id: `eq-${Date.now()}`,
        title: newTitle.trim(),
        paper: newPaper.trim(),
        eqRef: newEqRef.trim() || '自定义',
        category: newCategory.trim() || '其他',
        latex: newLatex.trim(),
        assumptions: newAssumptions.trim(),
        notes: newNotes.trim(),
        verificationTag: 'verified',
        symbols,
      },
    ];
    await onSaveFormulas(next);
    setShowAddModal(false);
    setNewTitle('');
    setNewEqRef('');
    setNewLatex('');
    setNewAssumptions('');
    setNewNotes('');
  };

  const handleDeleteCard = async (id: string, title: string) => {
    if (!window.confirm(`确定删除公式卡片 "${title}" 吗？`)) return;
    await onSaveFormulas(formulas.filter((f) => f.id !== id));
  };

  // SVG chart helper coordinates
  const W = 400;
  const H = 190;
  const padL = 42;
  const padR = 16;
  const padT = 16;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const xForVcr = (vcr: number) => padL + (Math.min(1.6, Math.max(0, vcr)) / 1.6) * plotW;
  const yForEff = (eff: number) => padT + (1 - Math.min(100, Math.max(0, eff)) / 100) * plotH;
  const yForQ = (q: number) => padT + (1 - Math.min(1.6, Math.max(0, q)) / 1.6) * plotH;

  const effPathCur = curves
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xForVcr(pt.vcr).toFixed(1)} ${yForEff(pt.effCurrent).toFixed(1)}`)
    .join(' ');
  const effPath30 = curves
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xForVcr(pt.vcr).toFixed(1)} ${yForEff(pt.effRef30).toFixed(1)}`)
    .join(' ');
  const qPathCur = curves
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xForVcr(pt.vcr).toFixed(1)} ${yForQ(pt.qOutCurrent).toFixed(1)}`)
    .join(' ');
  const qPath30 = curves
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xForVcr(pt.vcr).toFixed(1)} ${yForQ(pt.qOutRef30).toFixed(1)}`)
    .join(' ');

  return (
    <div className="space-y-6">
      {/* Interactive Gyrator & Charge Calculator */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 bg-gradient-to-r from-indigo-50/80 via-white to-emerald-50/60 dark:from-indigo-950/40 dark:via-slate-900 dark:to-emerald-950/30 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Calculator className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              Butzen 2019 电荷与等效回转器交互计算器 (Eq. 3–9 & 11)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              拖动参数实时观察 <span className="font-mono">M=N=4</span> 与{' '}
              <span className="font-mono">M=N=30</span> 在效率、输出电荷斜率及回转器寄生电阻上的差异
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((pr) => (
              <button
                key={pr.label}
                onClick={() => setParams((prev) => ({ ...prev, ...pr.params }))}
                title={pr.desc}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-300 transition shadow-2xs"
              >
                {pr.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 sm:p-5 grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Controls Column */}
          <div className="xl:col-span-4 space-y-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
              <Sliders className="w-3.5 h-3.5 text-indigo-500" />
              拓扑与工作点输入
            </div>

            <div className="grid grid-cols-2 gap-3">
              {/* M */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-semibold">顶侧软充电相 M</span>
                  <input
                    type="number"
                    min={1}
                    max={64}
                    value={params.M}
                    onChange={(e) => setParams({ ...params, M: Math.max(1, Number(e.target.value) || 1) })}
                    className="w-14 text-right font-mono font-bold bg-white dark:bg-slate-900 rounded px-1 border border-slate-300 dark:border-slate-600"
                  />
                </div>
                <input
                  type="range"
                  min={1}
                  max={40}
                  step={1}
                  value={Math.min(40, params.M)}
                  onChange={(e) => setParams({ ...params, M: Number(e.target.value) })}
                  className="w-full accent-indigo-600"
                />
              </div>

              {/* N */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-semibold">底侧软充电相 N</span>
                  <input
                    type="number"
                    min={1}
                    max={64}
                    value={params.N}
                    onChange={(e) => setParams({ ...params, N: Math.max(1, Number(e.target.value) || 1) })}
                    className="w-14 text-right font-mono font-bold bg-white dark:bg-slate-900 rounded px-1 border border-slate-300 dark:border-slate-600"
                  />
                </div>
                <input
                  type="range"
                  min={1}
                  max={40}
                  step={1}
                  value={Math.min(40, params.N)}
                  onChange={(e) => setParams({ ...params, N: Number(e.target.value) })}
                  className="w-full accent-indigo-600"
                />
              </div>

              {/* Vin */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-semibold">Vin [V]</span>
                  <input
                    type="number"
                    step={0.1}
                    min={0.5}
                    max={12}
                    value={params.Vin}
                    onChange={(e) => setParams({ ...params, Vin: Math.max(0.1, Number(e.target.value) || 1) })}
                    className="w-16 text-right font-mono font-bold bg-white dark:bg-slate-900 rounded px-1 border border-slate-300 dark:border-slate-600"
                  />
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={5.0}
                  step={0.1}
                  value={Math.min(5, params.Vin)}
                  onChange={(e) => setParams({ ...params, Vin: Number(e.target.value) })}
                  className="w-full accent-indigo-600"
                />
              </div>

              {/* Vout */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-semibold">Vout [V]</span>
                  <input
                    type="number"
                    step={0.05}
                    min={0.05}
                    max={12}
                    value={params.Vout}
                    onChange={(e) => setParams({ ...params, Vout: Math.max(0, Number(e.target.value) || 0) })}
                    className="w-16 text-right font-mono font-bold bg-white dark:bg-slate-900 rounded px-1 border border-slate-300 dark:border-slate-600"
                  />
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={Number((params.Vin * 1.5).toFixed(2))}
                  step={0.05}
                  value={Math.min(params.Vin * 1.5, params.Vout)}
                  onChange={(e) => setParams({ ...params, Vout: Number(e.target.value) })}
                  className="w-full accent-indigo-600"
                />
              </div>

              {/* Ctot */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-semibold">Ctot [nF]</span>
                  <input
                    type="number"
                    step={0.5}
                    min={0.1}
                    max={500}
                    value={params.CtotNf}
                    onChange={(e) => setParams({ ...params, CtotNf: Math.max(0.01, Number(e.target.value) || 1) })}
                    className="w-16 text-right font-mono font-bold bg-white dark:bg-slate-900 rounded px-1 border border-slate-300 dark:border-slate-600"
                  />
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={50}
                  step={0.5}
                  value={Math.min(50, params.CtotNf)}
                  onChange={(e) => setParams({ ...params, CtotNf: Number(e.target.value) })}
                  className="w-full accent-indigo-600"
                />
              </div>

              {/* fsw */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-semibold">fsw [MHz]</span>
                  <input
                    type="number"
                    step={0.1}
                    min={0.01}
                    max={200}
                    value={params.fswMhz}
                    onChange={(e) => setParams({ ...params, fswMhz: Math.max(0.001, Number(e.target.value) || 0.1) })}
                    className="w-16 text-right font-mono font-bold bg-white dark:bg-slate-900 rounded px-1 border border-slate-300 dark:border-slate-600"
                  />
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={20}
                  step={0.1}
                  value={Math.min(20, params.fswMhz)}
                  onChange={(e) => setParams({ ...params, fswMhz: Number(e.target.value) })}
                  className="w-full accent-indigo-600"
                />
              </div>
            </div>

            <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-800 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-300">当前 VCR (Vout / Vin)</span>
                <span className="font-mono font-bold text-indigo-700 dark:text-indigo-300">
                  {metrics.vcr.toFixed(3)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-300">核心数 / 单周期相数</span>
                <span className="font-mono font-semibold">
                  {metrics.cores} Cores / {metrics.phasesPerCycle} Phases
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-300">中间节点（无 / 有 Outphasing）</span>
                <span className="font-mono font-semibold">
                  {metrics.nodesNoOutphasing.total} → {metrics.nodesWithOutphasing.total}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-300">输出/输入电流 (Iout / Iin)</span>
                <span className="font-mono font-semibold">
                  {fmtVal(metrics.iOutMa, 2)} mA / {fmtVal(metrics.iInMa, 2)} mA
                </span>
              </div>
            </div>
          </div>

          {/* Metrics & Comparison Column */}
          <div className="xl:col-span-8 space-y-4">
            {/* Primary Computed Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
                <div className="text-[11px] text-slate-500">q_out / C_tot [V]</div>
                <div className="text-lg font-mono font-bold text-indigo-700 dark:text-indigo-300 mt-0.5">
                  {fmtVal(metrics.qOutNorm, 4)}
                </div>
                <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                  {metrics.coeffOutVin.toFixed(3)}Vin − {metrics.coeffOutVout.toFixed(3)}Vout
                </div>
                <div className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-1">
                  M=N=30: {fmtVal(ref30Metrics.qOutNorm, 4)} V
                </div>
              </div>

              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
                <div className="text-[11px] text-slate-500">q_in / C_tot [V]</div>
                <div className="text-lg font-mono font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                  {fmtVal(metrics.qInNorm, 4)}
                </div>
                <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                  {metrics.coeffInVin.toFixed(3)}Vin + {metrics.coeffInVout.toFixed(3)}Vout
                </div>
                <div className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-1">
                  M=N=30: {fmtVal(ref30Metrics.qInNorm, 4)} V
                </div>
              </div>

              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
                <div className="text-[11px] text-slate-500">理想本征效率 η</div>
                <div className="text-lg font-mono font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                  {metrics.efficiencyPct.toFixed(2)}%
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  本征损耗 E_int = {fmtVal(metrics.eIntNj ?? 0, 2)} nJ/cyc
                </div>
                <div className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-1">
                  M=N=30: {ref30Metrics.efficiencyPct.toFixed(2)}% (Δ{' '}
                  {(metrics.efficiencyPct - ref30Metrics.efficiencyPct).toFixed(2)}%)
                </div>
              </div>

              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
                <div className="text-[11px] text-slate-500">输出功率 P_out</div>
                <div className="text-lg font-mono font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                  {fmtVal(metrics.pOutMw, 2)} mW
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  输入功率 P_in = {fmtVal(metrics.pInMw, 2)} mW
                </div>
                <div className="text-[10px] text-slate-500 mt-1">
                  f_clk(NOC) = {(params.fswMhz * metrics.phasesPerCycle).toFixed(2)} MHz
                </div>
              </div>
            </div>

            {/* Equivalent Gyrator Parameters Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
              <div className="px-3 py-2 rounded-lg bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-900">
                <div className="text-[11px] text-slate-500">回转电导 Y (Eq. 6)</div>
                <div className="font-mono font-bold text-indigo-700 dark:text-indigo-300 text-sm">
                  {fmtVal(metrics.Y_mS, 3)} mS
                </div>
                <div className="text-[10px] text-slate-400">M=N=30: {fmtVal(ref30Metrics.Y_mS, 3)} mS</div>
              </div>
              <div className="px-3 py-2 rounded-lg bg-amber-50/60 dark:bg-amber-950/25 border border-amber-200/70 dark:border-amber-900">
                <div className="text-[11px] text-slate-500">输入并联负阻 R_A (Eq. 7)</div>
                <div className="font-mono font-bold text-amber-800 dark:text-amber-300 text-sm">
                  {fmtVal(metrics.RA_Ohm, 1)} Ω
                </div>
                <div className="text-[10px] text-slate-400">M=N=30: {fmtVal(ref30Metrics.RA_Ohm, 1)} Ω</div>
              </div>
              <div className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                <div className="text-[11px] text-slate-500">输出并联电阻 R_B (Eq. 8)</div>
                <div className="font-mono font-bold text-slate-800 dark:text-slate-100 text-sm">
                  {fmtVal(metrics.RB_Ohm, 1)} Ω
                </div>
                <div className="text-[10px] text-slate-400">M=N=30: {fmtVal(ref30Metrics.RB_Ohm, 1)} Ω</div>
              </div>
              <div className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                <div className="text-[11px] text-slate-500">桥接电阻 R_C (Eq. 9)</div>
                <div className="font-mono font-bold text-slate-800 dark:text-slate-100 text-sm">
                  {fmtVal(metrics.RC_Ohm, 1)} Ω
                </div>
                <div className="text-[10px] text-slate-400">M=N=30: {fmtVal(ref30Metrics.RC_Ohm, 1)} Ω</div>
              </div>
            </div>

            {/* Dual SVG Comparison Plots */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {/* Plot 1: Efficiency vs VCR */}
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/40">
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    理想效率 η (%) vs. VCR
                  </span>
                  <div className="flex items-center gap-2 text-[10px]">
                    <span className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400">
                      <span className="w-3 h-0.5 bg-indigo-600 inline-block" /> M={params.M},N={params.N}
                    </span>
                    <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                      <span className="w-3 h-0.5 border-t border-dashed border-emerald-600 inline-block" /> M=N=30
                    </span>
                  </div>
                </div>
                <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
                  {[0, 25, 50, 75, 100].map((v) => (
                    <g key={v}>
                      <line
                        x1={padL}
                        x2={W - padR}
                        y1={yForEff(v)}
                        y2={yForEff(v)}
                        className="stroke-slate-200 dark:stroke-slate-800"
                        strokeWidth={1}
                      />
                      <text
                        x={padL - 6}
                        y={yForEff(v) + 3}
                        textAnchor="end"
                        className="fill-slate-400 text-[9px] font-mono"
                      >
                        {v}%
                      </text>
                    </g>
                  ))}
                  {[0, 0.4, 0.8, 1.2, 1.6].map((v) => (
                    <text
                      key={v}
                      x={xForVcr(v)}
                      y={H - 10}
                      textAnchor="middle"
                      className="fill-slate-400 text-[9px] font-mono"
                    >
                      {v.toFixed(1)}
                    </text>
                  ))}
                  <path
                    d={effPath30}
                    fill="none"
                    stroke="#10b981"
                    strokeWidth={1.8}
                    strokeDasharray="4 3"
                  />
                  <path d={effPathCur} fill="none" stroke="#4f46e5" strokeWidth={2.2} />
                  {metrics.vcr <= 1.6 && (
                    <circle
                      cx={xForVcr(metrics.vcr)}
                      cy={yForEff(metrics.efficiencyPct)}
                      r={4.2}
                      fill="#4f46e5"
                      stroke="#ffffff"
                      strokeWidth={1.5}
                    />
                  )}
                </svg>
              </div>

              {/* Plot 2: Normalized Output Charge vs VCR */}
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/40">
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    归一化输出电荷 q_out/(C_tot·V_in) vs. VCR
                  </span>
                  <span className="text-[10px] text-amber-600 dark:text-amber-400">
                    斜率 = −{metrics.coeffOutVout.toFixed(3)}
                  </span>
                </div>
                <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
                  {[0, 0.4, 0.8, 1.2, 1.6].map((v) => (
                    <g key={v}>
                      <line
                        x1={padL}
                        x2={W - padR}
                        y1={yForQ(v)}
                        y2={yForQ(v)}
                        className="stroke-slate-200 dark:stroke-slate-800"
                        strokeWidth={1}
                      />
                      <text
                        x={padL - 6}
                        y={yForQ(v) + 3}
                        textAnchor="end"
                        className="fill-slate-400 text-[9px] font-mono"
                      >
                        {v.toFixed(1)}
                      </text>
                    </g>
                  ))}
                  {[0, 0.4, 0.8, 1.2, 1.6].map((v) => (
                    <text
                      key={v}
                      x={xForVcr(v)}
                      y={H - 10}
                      textAnchor="middle"
                      className="fill-slate-400 text-[9px] font-mono"
                    >
                      {v.toFixed(1)}
                    </text>
                  ))}
                  <path
                    d={qPath30}
                    fill="none"
                    stroke="#10b981"
                    strokeWidth={1.8}
                    strokeDasharray="4 3"
                  />
                  <path d={qPathCur} fill="none" stroke="#4f46e5" strokeWidth={2.2} />
                  {metrics.vcr <= 1.6 && (
                    <circle
                      cx={xForVcr(metrics.vcr)}
                      cy={yForQ(Math.max(0, metrics.qOutNorm / params.Vin))}
                      r={4.2}
                      fill="#4f46e5"
                      stroke="#ffffff"
                      strokeWidth={1.5}
                    />
                  )}
                </svg>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Formula Cards Filter Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative min-w-[220px] flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索公式名称、方程编号、符号或推导假设..."
              className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <select
            value={paperFilter}
            onChange={(e) => setPaperFilter(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
          >
            <option value="ALL">全部文献 ({formulas.length})</option>
            {papers.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white transition"
        >
          <Plus className="w-4 h-4" />
          新增公式卡片
        </button>
      </div>

      {/* Formula Cards Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filteredCards.map((card) => (
          <article
            key={card.id}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-2xs"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-indigo-100 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-200">
                      {card.eqRef}
                    </span>
                    {card.verificationTag === 'derived' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
                        <AlertTriangle className="w-3 h-3" />
                        推导/待人工核验
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                        <CheckCircle2 className="w-3 h-3" />
                        原文核对
                      </span>
                    )}
                    <span className="text-[11px] text-slate-400">{card.category}</span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-1.5">
                    {card.title}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{card.paper}</p>
                </div>
                <button
                  onClick={() => void handleDeleteCard(card.id, card.title)}
                  title="删除卡片"
                  className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* KaTeX Rendered Formula */}
              <div
                className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 overflow-x-auto text-center"
                dangerouslySetInnerHTML={{ __html: renderLatex(card.latex, true) }}
              />

              {/* Assumptions & Notes */}
              <div className="space-y-1.5 text-xs">
                <p className="text-slate-600 dark:text-slate-300">
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    推导前提假设：
                  </span>
                  {card.assumptions}
                </p>
                {card.notes && (
                  <p className="text-slate-600 dark:text-slate-300">
                    <span className="font-semibold text-slate-800 dark:text-slate-100">
                      物理意义与课题关联：
                    </span>
                    {card.notes}
                  </p>
                )}
              </div>

              {/* Symbols Table */}
              {card.symbols.length > 0 && (
                <div className="overflow-x-auto rounded-lg border border-slate-200/80 dark:border-slate-800">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500">
                      <tr>
                        <th className="px-2.5 py-1.5 text-left font-semibold">符号</th>
                        <th className="px-2.5 py-1.5 text-left font-semibold">物理意义</th>
                        <th className="px-2.5 py-1.5 text-left font-semibold">单位</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {card.symbols.map((s, idx) => (
                        <tr key={idx}>
                          <td
                            className="px-2.5 py-1.5 font-medium whitespace-nowrap"
                            dangerouslySetInnerHTML={{ __html: renderLatex(s.symbol, false) }}
                          />
                          <td className="px-2.5 py-1.5 text-slate-700 dark:text-slate-300">
                            {s.meaning}
                          </td>
                          <td className="px-2.5 py-1.5 font-mono text-slate-500 whitespace-nowrap">
                            {s.unit}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </article>
        ))}
      </div>

      {/* Add Formula Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleAddFormula}
            className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl p-6 space-y-3.5 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">新增公式卡片（持久化至 data/formulas.json）</h3>
              <button type="button" onClick={() => setShowAddModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">公式标题 *</label>
                <input
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">原文公式编号 *</label>
                <input
                  required
                  value={newEqRef}
                  onChange={(e) => setNewEqRef(e.target.value)}
                  placeholder="例如：Eq. (11)"
                  className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">出处文献 *</label>
                <input
                  required
                  value={newPaper}
                  onChange={(e) => setNewPaper(e.target.value)}
                  className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">分类</label>
                <input
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">LaTeX 公式 *</label>
              <textarea
                required
                rows={3}
                value={newLatex}
                onChange={(e) => setNewLatex(e.target.value)}
                className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                placeholder="\eta = \frac{q_{\text{out}} V_{\text{out}}}{q_{\text{in}} V_{\text{in}}}"
              />
              {newLatex.trim() && (
                <div
                  className="mt-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-center overflow-x-auto"
                  dangerouslySetInnerHTML={{ __html: renderLatex(newLatex, true) }}
                />
              )}
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">推导前提假设</label>
              <input
                value={newAssumptions}
                onChange={(e) => setNewAssumptions(e.target.value)}
                className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">物理意义与课题说明</label>
              <input
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                符号表（每行格式：LaTeX符号 | 物理意义 | 单位）
              </label>
              <textarea
                rows={3}
                value={newSymbolsText}
                onChange={(e) => setNewSymbolsText(e.target.value)}
                className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700"
              >
                取消
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                保存公式卡片
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
