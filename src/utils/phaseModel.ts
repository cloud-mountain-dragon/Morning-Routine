export type OperationMode = 'source' | 'sink';

export type PhaseKind = 'cornerstone' | 'bottom_soft' | 'top_soft';

export interface CorePhaseState {
  localIndex: number;        // 0..17 in canonical forward cycle
  labelNoOut: string;        // e.g. D1, B1, B2, ..., T4, D2
  labelOut: string;          // e.g. D1, B1, B2, T1, T2, D2 (merged rails)
  direction: 'up' | 'down' | 'cornerstone';
  kind: PhaseKind;
  topPlateNoOut: string;     // Vin, Vout, T1..T4
  bottomPlateNoOut: string;  // Vout, Vss, B1..B4
  topPlateOut: string;       // Vin, Vout, T1..T2
  bottomPlateOut: string;    // Vout, Vss, B1..B2
  approxTopFrac: number;     // normalized 0..1 relative to Vin (assuming Vout = 0.5*Vin)
  approxBotFrac: number;     // normalized 0..1 relative to Vin (assuming Vout = 0.5*Vin)
  chargeNoteSource: string;
  chargeNoteSink: string;
}

/**
 * Canonical 18-phase sequence for M = N = 4 (9 cores, 18 phases)
 * Directly generalized from Butzen & Steyaert (JSSC 2019), Fig. 6(b) & Fig. 7(a)/(b).
 *
 * Forward (Source) sequence of Core 1 across phases 0..17:
 *   0: D1 (Top=Vout, Bot=Vss)
 *   1..4: B1↑..B4↑ (Top=Vout, Bot=B1..B4)
 *   5..8: T1↑..T4↑ (Top=T1..T4, Bot=Vout)
 *   9: D2 (Top=Vin, Bot=Vout)
 *  10..13: B4↓..B1↓ (Top=Vin, Bot=B4..B1)
 *  14..17: T4↓..T1↓ (Top=T4..T1, Bot=Vss)
 *
 * With Outphasing:
 *  - B1 & B2 merge -> B1' (consecutive slots 1,2 and 12,13)
 *  - B3 & B4 merge -> B2' (consecutive slots 3,4 and 10,11)
 *  - T1 & T2 merge -> T1' (consecutive slots 5,6 and 16,17)
 *  - T3 & T4 merge -> T2' (consecutive slots 7,8 and 14,15)
 */
export const M4_N4_CANONICAL_CYCLE: CorePhaseState[] = [
  {
    localIndex: 0,
    labelNoOut: 'D1',
    labelOut: 'D1',
    direction: 'cornerstone',
    kind: 'cornerstone',
    topPlateNoOut: 'Vout',
    bottomPlateNoOut: 'Vss',
    topPlateOut: 'Vout',
    bottomPlateOut: 'Vss',
    approxTopFrac: 0.5,
    approxBotFrac: 0.0,
    chargeNoteSource: '基石相 D1：顶板接 Vout、底板接 Vss，向 Vout 输送最后一级放电电荷',
    chargeNoteSink: '基石相 D1（反向）：底板拉回 Vss，从 Vout 吸收末尾放电电荷',
  },
  {
    localIndex: 1,
    labelNoOut: 'B1',
    labelOut: 'B1',
    direction: 'up',
    kind: 'bottom_soft',
    topPlateNoOut: 'Vout',
    bottomPlateNoOut: 'B1',
    topPlateOut: 'Vout',
    bottomPlateOut: 'B1',
    approxTopFrac: 0.5,
    approxBotFrac: 0.1,
    chargeNoteSource: '底板经 B1 上升（1/5 Vout），顶板维持 Vout 向负载注入电荷',
    chargeNoteSink: '反向：底板经 B1 下降，顶板从 Vout 吸取电荷并供给 B1 节点',
  },
  {
    localIndex: 2,
    labelNoOut: 'B2',
    labelOut: 'B1',
    direction: 'up',
    kind: 'bottom_soft',
    topPlateNoOut: 'Vout',
    bottomPlateNoOut: 'B2',
    topPlateOut: 'Vout',
    bottomPlateOut: 'B1',
    approxTopFrac: 0.5,
    approxBotFrac: 0.2,
    chargeNoteSource: '底板经 B2 上升（2/5 Vout），顶板持续向 Vout 释放电荷',
    chargeNoteSink: '反向：底板经 B2 下降，持续从 Vout 吸取负载电荷',
  },
  {
    localIndex: 3,
    labelNoOut: 'B3',
    labelOut: 'B2',
    direction: 'up',
    kind: 'bottom_soft',
    topPlateNoOut: 'Vout',
    bottomPlateNoOut: 'B3',
    topPlateOut: 'Vout',
    bottomPlateOut: 'B2',
    approxTopFrac: 0.5,
    approxBotFrac: 0.3,
    chargeNoteSource: '底板经 B3 上升（3/5 Vout），顶板持续向 Vout 释放电荷',
    chargeNoteSink: '反向：底板经 B3 下降，持续从 Vout 吸取负载电荷',
  },
  {
    localIndex: 4,
    labelNoOut: 'B4',
    labelOut: 'B2',
    direction: 'up',
    kind: 'bottom_soft',
    topPlateNoOut: 'Vout',
    bottomPlateNoOut: 'B4',
    topPlateOut: 'Vout',
    bottomPlateOut: 'B2',
    approxTopFrac: 0.5,
    approxBotFrac: 0.4,
    chargeNoteSource: '底板经 B4 上升（4/5 Vout），电容接近零压，向 Vout 释能完毕',
    chargeNoteSink: '反向：底板刚离开 Vout 降至 B4，开始从 Vout 抽取容性负载能量',
  },
  {
    localIndex: 5,
    labelNoOut: 'T1',
    labelOut: 'T1',
    direction: 'up',
    kind: 'top_soft',
    topPlateNoOut: 'T1',
    bottomPlateNoOut: 'Vout',
    topPlateOut: 'T1',
    bottomPlateOut: 'Vout',
    approxTopFrac: 0.6,
    approxBotFrac: 0.5,
    chargeNoteSource: '省略 (Vout,Vout) 后底板接 Vout、顶板经 T1 上升，底板向 Vout 推入电荷',
    chargeNoteSink: '反向：底板接 Vout、顶板经 T1 下降，向 T1 释能并从 Vout 吸取电荷',
  },
  {
    localIndex: 6,
    labelNoOut: 'T2',
    labelOut: 'T1',
    direction: 'up',
    kind: 'top_soft',
    topPlateNoOut: 'T2',
    bottomPlateNoOut: 'Vout',
    topPlateOut: 'T1',
    bottomPlateOut: 'Vout',
    approxTopFrac: 0.7,
    approxBotFrac: 0.5,
    chargeNoteSource: '顶板经 T2 上升，底板维持 Vout 向负载泵送电荷',
    chargeNoteSink: '反向：顶板经 T2 下降，持续从 Vout 吸取电荷',
  },
  {
    localIndex: 7,
    labelNoOut: 'T3',
    labelOut: 'T2',
    direction: 'up',
    kind: 'top_soft',
    topPlateNoOut: 'T3',
    bottomPlateNoOut: 'Vout',
    topPlateOut: 'T2',
    bottomPlateOut: 'Vout',
    approxTopFrac: 0.8,
    approxBotFrac: 0.5,
    chargeNoteSource: '顶板经 T3 上升，底板维持 Vout 向负载泵送电荷',
    chargeNoteSink: '反向：顶板经 T3 下降，持续从 Vout 吸取电荷',
  },
  {
    localIndex: 8,
    labelNoOut: 'T4',
    labelOut: 'T2',
    direction: 'up',
    kind: 'top_soft',
    topPlateNoOut: 'T4',
    bottomPlateNoOut: 'Vout',
    topPlateOut: 'T2',
    bottomPlateOut: 'Vout',
    approxTopFrac: 0.9,
    approxBotFrac: 0.5,
    chargeNoteSource: '顶板经 T4 逼近 Vin，底板继续向 Vout 泵送电荷',
    chargeNoteSink: '反向：顶板从 Vin 退至 T4，开始将电荷从 Vout 转移至顶侧软充电轨',
  },
  {
    localIndex: 9,
    labelNoOut: 'D2',
    labelOut: 'D2',
    direction: 'cornerstone',
    kind: 'cornerstone',
    topPlateNoOut: 'Vin',
    bottomPlateNoOut: 'Vout',
    topPlateOut: 'Vin',
    bottomPlateOut: 'Vout',
    approxTopFrac: 1.0,
    approxBotFrac: 0.5,
    chargeNoteSource: '基石相 D2：顶板接 Vin、底板接 Vout，由输入电源补充最后一级充电电荷',
    chargeNoteSink: '基石相 D2（反向）：完成向 Vin 能量回馈并切换至顶板降压吸荷阶段',
  },
  {
    localIndex: 10,
    labelNoOut: 'B4',
    labelOut: 'B2',
    direction: 'down',
    kind: 'bottom_soft',
    topPlateNoOut: 'Vin',
    bottomPlateNoOut: 'B4',
    topPlateOut: 'Vin',
    bottomPlateOut: 'B2',
    approxTopFrac: 1.0,
    approxBotFrac: 0.4,
    chargeNoteSource: '顶板接 Vin、底板经 B4 下降，为处于 B4↑ 的另一核心软充电',
    chargeNoteSink: '反向：顶板接 Vin、底板经 B4 上升，将回收电荷泵回输入电源 Vin',
  },
  {
    localIndex: 11,
    labelNoOut: 'B3',
    labelOut: 'B2',
    direction: 'down',
    kind: 'bottom_soft',
    topPlateNoOut: 'Vin',
    bottomPlateNoOut: 'B3',
    topPlateOut: 'Vin',
    bottomPlateOut: 'B2',
    approxTopFrac: 1.0,
    approxBotFrac: 0.3,
    chargeNoteSource: '顶板接 Vin、底板经 B3 下降，向 B3 软充电轨释荷并由 Vin 充电',
    chargeNoteSink: '反向：顶板接 Vin、底板经 B3 上升，持续向 Vin 回馈能量',
  },
  {
    localIndex: 12,
    labelNoOut: 'B2',
    labelOut: 'B1',
    direction: 'down',
    kind: 'bottom_soft',
    topPlateNoOut: 'Vin',
    bottomPlateNoOut: 'B2',
    topPlateOut: 'Vin',
    bottomPlateOut: 'B1',
    approxTopFrac: 1.0,
    approxBotFrac: 0.2,
    chargeNoteSource: '顶板接 Vin、底板经 B2 下降，向 B2 软充电轨释荷并由 Vin 充电',
    chargeNoteSink: '反向：顶板接 Vin、底板经 B2 上升，持续向 Vin 回馈能量',
  },
  {
    localIndex: 13,
    labelNoOut: 'B1',
    labelOut: 'B1',
    direction: 'down',
    kind: 'bottom_soft',
    topPlateNoOut: 'Vin',
    bottomPlateNoOut: 'B1',
    topPlateOut: 'Vin',
    bottomPlateOut: 'B1',
    approxTopFrac: 1.0,
    approxBotFrac: 0.1,
    chargeNoteSource: '顶板接 Vin、底板经 B1 逼近 Vss，电容充至接近满压 Vin',
    chargeNoteSink: '反向：顶板刚切至 Vin、底板经 B1 上升，开始向 Vin 泵回回收电荷',
  },
  {
    localIndex: 14,
    labelNoOut: 'T4',
    labelOut: 'T2',
    direction: 'down',
    kind: 'top_soft',
    topPlateNoOut: 'T4',
    bottomPlateNoOut: 'Vss',
    topPlateOut: 'T2',
    bottomPlateOut: 'Vss',
    approxTopFrac: 0.9,
    approxBotFrac: 0.0,
    chargeNoteSource: '省略 (Vin,Vss) 后底板接 Vss、顶板经 T4 下降，为处于 T4↑ 的核心软充电',
    chargeNoteSink: '反向：底板接 Vss、顶板经 T4 上升逼近 Vin，准备切入向 Vin 回馈阶段',
  },
  {
    localIndex: 15,
    labelNoOut: 'T3',
    labelOut: 'T2',
    direction: 'down',
    kind: 'top_soft',
    topPlateNoOut: 'T3',
    bottomPlateNoOut: 'Vss',
    topPlateOut: 'T2',
    bottomPlateOut: 'Vss',
    approxTopFrac: 0.8,
    approxBotFrac: 0.0,
    chargeNoteSource: '底板接 Vss、顶板经 T3 下降，将储存电荷经 T3 软转移给升压核心',
    chargeNoteSink: '反向：底板接 Vss、顶板经 T3 上升，从 T3 软充电轨吸收回收电荷',
  },
  {
    localIndex: 16,
    labelNoOut: 'T2',
    labelOut: 'T1',
    direction: 'down',
    kind: 'top_soft',
    topPlateNoOut: 'T2',
    bottomPlateNoOut: 'Vss',
    topPlateOut: 'T1',
    bottomPlateOut: 'Vss',
    approxTopFrac: 0.7,
    approxBotFrac: 0.0,
    chargeNoteSource: '底板接 Vss、顶板经 T2 下降，向 T2 软充电轨释荷',
    chargeNoteSink: '反向：底板接 Vss、顶板经 T2 上升，从 T2 软充电轨吸收电荷',
  },
  {
    localIndex: 17,
    labelNoOut: 'T1',
    labelOut: 'T1',
    direction: 'down',
    kind: 'top_soft',
    topPlateNoOut: 'T1',
    bottomPlateNoOut: 'Vss',
    topPlateOut: 'T1',
    bottomPlateOut: 'Vss',
    approxTopFrac: 0.6,
    approxBotFrac: 0.0,
    chargeNoteSource: '底板接 Vss、顶板经 T1 逼近 Vout，下一拍进入基石相 D1',
    chargeNoteSink: '反向：离开 D1 后底板保持 Vss、顶板经 T1 开始逐级升压储能',
  },
];

export const NUM_CORES = 9;
export const NUM_PHASES = 18;

/**
 * Returns the canonical local state of `coreIndex` (0..8) at `stepIndex` (0..17).
 *
 * In Source mode (forward):
 *   localIndex = (stepIndex - 2 * coreIndex) mod 18
 *   Every core advances 0 -> 1 -> 2 -> ... -> 17 -> 0.
 *
 * In Sink mode (reverse, [推导/待人工核验]):
 *   Clock time runs backwards: stepIndex t maps to canonical phase (-t) mod 18,
 *   so each core traverses 0 -> 17 -> 16 -> ... -> 1 -> 0 while maintaining exact
 *   inter-core pairing symmetry on every intermediate node!
 */
export function getCoreStateAtStep(
  coreIndex: number,
  stepIndex: number,
  mode: OperationMode
): CorePhaseState {
  const effectivePhase = mode === 'source' ? stepIndex : (NUM_PHASES - stepIndex) % NUM_PHASES;
  const localIdx = (((effectivePhase - 2 * coreIndex) % NUM_PHASES) + NUM_PHASES) % NUM_PHASES;
  return M4_N4_CANONICAL_CYCLE[localIdx];
}

export interface ActivePair {
  nodeName: string;
  physicalRail: string;
  kind: 'top_soft' | 'bottom_soft';
  donorCore: number;      // 1-indexed core giving charge to the rail
  receiverCore: number;   // 1-indexed core receiving charge from the rail
  donorPlates: string;
  receiverPlates: string;
}

export function getActivePairsAtStep(
  stepIndex: number,
  mode: OperationMode,
  useOutphasing: boolean
): ActivePair[] {
  const groups = new Map<string, Array<{ coreNum: number; state: CorePhaseState }>>();
  for (let c = 0; c < NUM_CORES; c++) {
    const st = getCoreStateAtStep(c, stepIndex, mode);
    if (st.kind === 'cornerstone') continue;
    const key = st.labelNoOut; // Exact logical pairing node (always pairs exactly 2 cores!)
    const arr = groups.get(key) ?? [];
    arr.push({ coreNum: c + 1, state: st });
    groups.set(key, arr);
  }

  const pairs: ActivePair[] = [];
  for (const [logicalNode, members] of groups.entries()) {
    if (members.length !== 2) continue;
    const upMember = members.find((m) => m.state.direction === 'up')!;
    const downMember = members.find((m) => m.state.direction === 'down')!;
    // In Source mode: 'down' core releases charge onto intermediate rail -> 'up' core receives charge.
    // In Sink mode (reversed time): roles reverse! 'up' canonical state is now stepping downward in voltage,
    // releasing charge onto the rail -> 'down' canonical state is stepping upward in voltage, receiving charge!
    const donor = mode === 'source' ? downMember : upMember;
    const receiver = mode === 'source' ? upMember : downMember;
    const rail = useOutphasing ? donor.state.labelOut : logicalNode;
    pairs.push({
      nodeName: logicalNode,
      physicalRail: rail,
      kind: donor.state.kind === 'top_soft' ? 'top_soft' : 'bottom_soft',
      donorCore: donor.coreNum,
      receiverCore: receiver.coreNum,
      donorPlates: `Top=${useOutphasing ? donor.state.topPlateOut : donor.state.topPlateNoOut}, Bot=${
        useOutphasing ? donor.state.bottomPlateOut : donor.state.bottomPlateNoOut
      }`,
      receiverPlates: `Top=${useOutphasing ? receiver.state.topPlateOut : receiver.state.topPlateNoOut}, Bot=${
        useOutphasing ? receiver.state.bottomPlateOut : receiver.state.bottomPlateNoOut
      }`,
    });
  }

  pairs.sort((a, b) => a.nodeName.localeCompare(b.nodeName));
  return pairs;
}
