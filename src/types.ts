export type APCode = 'AP1' | 'AP2' | 'AP3' | 'AP4' | 'AP5' | 'AP6' | 'AP7' | 'AP8';

export interface NoteDocument {
  id: string;
  title: string;
  ap: string;
  category: string;
  source: string;
  updatedAt: string;
  tags: string[];
  order: number;
  content: string;
  filename?: string;
}

export interface GlossaryEntry {
  id: string;
  en: string;
  de: string;
  zh: string;
  explanationZh: string;
  explanationDe: string;
  source: string;
  tags: string[];
}

export interface FormulaSymbol {
  symbol: string;
  meaning: string;
  unit: string;
}

export interface FormulaCard {
  id: string;
  title: string;
  paper: string;
  eqRef: string;
  category: string;
  latex: string;
  assumptions: string;
  notes: string;
  verificationTag?: 'verified' | 'derived';
  symbols: FormulaSymbol[];
}

export type ActiveTab = 'notes' | 'glossary' | 'formulas' | 'phases' | 'audioSim';

export const AP_DESCRIPTIONS: Record<APCode, string> = {
  AP1: '文献调研与边界界定 (Literaturrecherche)',
  AP2: 'Python/Matlab 行为建模 (Verhaltensmodell)',
  AP3: 'Cadence M=N=4 电路设计 (Schaltungsdesign)',
  AP4: '源/汇双向与能量回收 (Quelle/Senke)',
  AP5: 'VCO 与方向位闭环控制 (Regelung)',
  AP6: '双 CSCR 桥接双极性输出 (BTL, Optional)',
  AP7: '单元版图设计 (Layout, Optional)',
  AP8: '性能评估与对比文档 (Bewertung & Doku)',
};
