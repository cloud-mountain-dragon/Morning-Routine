---
id: "08-day3-load-model-closed-loop-architecture"
title: "Day 3 架构设计：音频负载模型、AP5 闭环控制与 AP3/AP6 前置规划"
ap: "AP5"
category: "架构设计"
source: "Aufgabenstellung (AP3–AP6) + Butzen 2019 + Gruber 2026"
updatedAt: "2026-12-31"
order: 8
tags: ["Piezo-MEMS", "闭环控制", "VCO", "BTL", "AP3", "AP5", "AP6", "Day 3"]
---

# Day 3 架构设计：负载模型、AP5 闭环控制与 AP3/AP6 电路前置规划

---

## 1. AP3 音频负载等效电路模型 (Lastmodell)

在 Cadence 与 Python 仿真中，需覆盖任务书 AP3 提及的两类典型微声学负载：

### 1.1 压电 MEMS 微型扬声器（Piezo-MEMS / PMUT — 容性主导）
依据 Tilmans 等效电路（Gruber JSSC 2026 Fig. 1），压电换能器由静态电学电容 $C_L$ 与并联机械谐振支路（$R_M, L_M, C_M$）组成：
- **电学主导项**：静态压电薄膜电容 $C_L$（低压音频 MEMS 扬声器典型值约 **$5\text{ nF}\text{--}100\text{ nF}$**，超声小尺寸单元约 $50\text{--}200\text{ pF}$）；
- **无功电流需求**：驱动频率 $f_{\text{sig}}$、峰峰值 $V_{\text{pp}}$ 正弦波时，峰值充电电流为：
  $$I_{\text{peak}} = \pi f_{\text{sig}} C_L V_{\text{pp}}$$
  例如 $C_L = 10\text{ nF}, V_{\text{pp}} = 1.4\text{ V}, f_{\text{sig}} = 20\text{ kHz}$ 时，$I_{\text{peak}} \approx 0.88\text{ mA}$；当 $f_{\text{sig}} = 1\text{ kHz}$ 时仅 $44\,\mu\text{A}$——说明音频带低频段 CSCR 仅需极低开关频率，高频 $20\text{ kHz}$ 决定最大 $f_{\text{sw,max}}$ 定尺！
- **有功机械损耗支路**：仅在机械谐振峰附近呈现低阻 $R_M$，在基带非谐振区总负载几乎呈纯容性（功率因数 $\cos\varphi \approx 0$），**必须依赖 AP4 反向相序回收能量才能获得高 PRF**。

### 1.2 动圈式微型扬声器（Mikrolautsprecher — 阻性主导）
- 等效为音圈直流电阻 $R_e$（$8\text{--}32\,\Omega$，微型耳机/助听器单元可达 $16\text{--}64\,\Omega$）串联音圈电感 $L_e$（数十 $\mu\text{H}$），再串联并联机械谐振 $R_m \| L_m \| C_m$；
- 在 mW 级低压驱动下（如 $1\text{ mW} @ 32\,\Omega \Rightarrow V_{\text{rms}} = 0.18\text{ V}, I_{\text{peak}} \approx 8\text{ mA}$），功率主要为有功功耗，需重点评估 CSCR 自身等效输出阻抗 $R_{\text{out}} = \frac{1}{0.48 f_{\text{sw}} C_{\text{tot}}}$ 与负载 $R_e$ 的匹配关系。

---

## 2. AP5 闭环控制系统架构 (VCO + 方向位 + 死区防抖)

为消除 $M=N=4$ 固有非理想项（$-0.48 V_{\text{out}}$ 跌落、源/汇对称点以外的 $35\%$ 电流不对称、负载变化），AP5 闭环控制由以下 4 个核心模块组成：

```text
  V_ref(t) ──(+)──► [ 误差放大器 + PI 补偿 ] ──► u(t) ──┬──► [ 比较器 + 滞回 ] ──► DIR (1=Source / 0=Sink)
              ▲ (-)                                    │
              │                                        └──► [ |u(t)| + 死区 ] ──► [ VCO ] ──► F_CLK (18×f_sw)
              │                                                                                  │
              └─────────────────── 反馈分压/直连 ◄─── V_out(t) ◄── [ CSCR M=N=4 (9 Core) ] ◄── [ 18相双向 NOC ]
```

### 关键设计要点（结合 Day 4 仿真预判）：
1. **单拍电荷包粒度与纹波约束**：
   9 核 18 相 CSCR 在每一个 NOC 时钟拍（$1/(18 f_{\text{sw}})$）向输出电容 $C_L$ 注入/抽取一个离散电荷包，造成的单步电压阶跃约为：
   $$\Delta V_{\text{pkt}} \approx \frac{q_{\text{out}}}{18 C_L} \approx \frac{0.96\, V_{\text{in}} C_{\text{tot}}}{18 C_L}$$
   - 例如 $V_{\text{in}}=2\text{ V}, C_{\text{tot}}=1\text{ nF}, C_L=10\text{ nF}$ 时，$\Delta V_{\text{pkt}} \approx 10.7\text{ mV}$；
   - **设计准则**：为在小信号（$-20\text{ dBFS}$）保持极低纹波与低 THD+N，需满足 **$C_{\text{tot}} / C_L \ll 1$**（例如 $C_{\text{tot}} \le C_L / 10$）或在输出端并接小滤波电容 $C_{\text{out}}$；同时 $f_{\text{sw,max}}$ 须满足音频最高频满摆幅斜率：$f_{\text{sw,max}} \ge \frac{\pi f_{\text{audio,max}} C_L V_{\text{pp}}}{0.72\, V_{\text{in}} C_{\text{tot}}}$（按最恶劣工作点 $\text{VCR}=1$ 处 $0.72$ 系数留足裕量）。
2. **源/汇方向切换防抖（Deadband / Hysteresis）**：
   - 若无死区，闭环稳态误差在零附近轻微过冲会触发 `Source ↔ Sink` 高频往复抖动（Limit-Cycle Chattering），虽然 THD+N 极低，但每一次无意义的正反切换都在空耗 $\frac{1}{6} V_{\text{in}} \Delta Q$，导致小信号 PRF 断崖下跌（Day 4 仿真证实 $-20\text{ dBFS}$ 下无死区 PRF 从 $0.44$ 跌至 $0.08$）；
   - 引入恰当的滞回死区（$\pm V_{\text{db}} \approx 0.3\text{--}0.5\,\Delta V_{\text{pkt}}$）或动态死区，可在满幅与中幅（$0 / -6\text{ dBFS}$）完全消除抖振损耗、完整保住理论 PRF！
3. **VCO 最小频率与停振（Zero-Frequency Sleep）**：
   - 与固定频 PWM Class-D 不同，当音频信号处于静音或平台期（$|\text{err}| < V_{\text{db}}$）时，VCO 可直接将 $f_{\text{sw}}$ 降至 $0$（脉冲跳跃/停振），使动态开关损耗近乎归零，这是 CSCR 音频架构的独特省电潜力！

---

## 3. AP6 可选扩展：双 CSCR 桥接双极性输出 (BTL)

单极性 CSCR（输出受限在 $0 \dots V_{\text{in}}$，静态偏置于 $V_{\text{in}}/2$）驱动扬声器存在两大不便：需隔直大电容、最大峰峰值受限于 $< V_{\text{in}}$。采用 **AP6 桥接负载（Bridge-Tied Load, BTL）** 由两个对称 CSCR 分别输出 $V_{\text{out+}} = \frac{V_{\text{in}}}{2} + \frac{v_{\text{sig}}}{2}$ 与 $V_{\text{out-}} = \frac{V_{\text{in}}}{2} - \frac{v_{\text{sig}}}{2}$：
1. **差分峰峰值翻倍**：$V_{\text{diff}} = V_{\text{out+}} - V_{\text{out-}} \in (-V_{\text{in}}, +V_{\text{in}})$，纯双极性无需外置隔直电容；
2. **天然抵消偶次谐波（HD2 抑制）**：单极性 $M=N=4$ 因正半周与负半周偏离 $\text{VCR}=0.5$ 时源/汇增益不对称而产生的二次谐波，在全差分 BTL 结构中因共模对称而被自然抵消；
3. **电荷直接互传潜力**：当左半桥处于 Source 态供电时，右半桥恰好处于 Sink 态从同一容性负载回收电荷，两者在输入电源端部分电流互抵，进一步减轻 $V_{\text{in}}$ 去耦压力。

---

## 4. AP3 Cadence 晶体管级设计前置检查表

1. **工艺友好性**：因所有节点电压严格被钳位在 $[V_{ss}, V_{\text{in}}]$ 内（无负压、无超高压），**常规体硅 CMOS（如 65 nm / 28 nm / 180 nm 标准库）即可实现**，无需 Gruber 2026 的昂贵 55-nm SOI；
2. **开关尺寸底线（Butzen 2019 Sec. III-B, Fig. 11）**：每个开关的导通电阻 $R_{\text{on}}$ 必须确保在最高开关频率 $f_{\text{sw,max}}$ 下单相导通时间内达到 **$\ge 99\%$ 电荷转移完成度**（即 $t_{\text{phase}} = \frac{1}{18 f_{\text{sw,max}}} \ge 4.6\, R_{\text{on}} C_{\text{core}}$；启用 Outphasing 后软充电相宽翻倍为 $2 t_{\text{phase}}$，软充电开关电阻可相应放宽一倍！）；
3. **双向阻断与栅极自举**：4 条软充电物理轨（$T_1, T_2, B_1, B_2$）上的开关需阻断正负双向 $V_{DS}$，按 Butzen 2019 Sec. IV 可采用传输门（CMOS Transmission Gate）或带三态缓冲器的背靠背/自举 NMOS 实现。
