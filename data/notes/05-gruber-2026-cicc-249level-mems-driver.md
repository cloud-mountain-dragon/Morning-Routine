---
id: "05-gruber-2026-cicc-249level-mems-driver"
title: "Gruber et al. (CICC 2026) - 249电平超声 MEMS 驱动器精读"
ap: "AP1"
category: "文献精读"
source: "M. Gruber, B. Eversmann, L. Liao, and R. Brederlow, IEEE CICC 2026, Paper 21-2"
updatedAt: "2026-12-31"
order: 5
tags: ["Gruber 2026", "SP-CP", "Binary Divider", "Piezo-MEMS", "PRF", "THD+N", "Day 2"]
---

# Gruber et al. (IEEE CICC 2026) — 249 电平 SP-CP + 二进制电容分压器 MEMS 驱动器精读

> **文献信息**：M. Gruber, B. Eversmann, L. Liao, and R. Brederlow (Infineon / TUM), *"A Fully Integrated 0.25Vpp-to-44Vpp 249 Level THD+N=0.3% Ultrasonic MEMS-Driver with a Power Reduction Factor of 22,"* IEEE CICC 2026, Paper 21-2. (DOI: 10.1109/CICC65509.2026.11509541)

---

## 1. 应用背景与核心问题 (Sec. I, Fig. 1)

- **超声调制 MEMS 扬声器原理**：将约 $7\text{ kHz}$ 语音音频信号幅度调制（AM）到 $100\text{ kHz}$ 超声载波上，由 MEMS 换能器通过声学非线性解调还原为人耳可听声波。
- **分辨率与 SNR 指标约束**：为达到 $\text{SNR} \ge 55\text{ dB}$ 的可用音质与动态范围，在 $100\text{ kHz}$ 载波下取过采样率 $\text{OSR} \approx 7$，由理想量化信噪比公式推得所需等效振幅分辨率约为 **8 bit**：
  $$\text{SNR} = 6.02 N + 1.76\text{ dB} + 10\log_{10}(\text{OSR})$$
- **高压容性无功功耗痛点（Fig. 1）**：MEMS 换能器等效电路以静态电容 $C_L$ 为绝对主导（机械支路 $R_M\text{--}L_M\text{--}C_M$ 相对次要）。驱动电压高达 $>40\text{ V}_{\text{pp}}$ 且频率达 $100\text{ kHz}$，直接硬充放电功耗高达：
  $$P_{\text{hard}} = f_{\text{US}} C_L V_{\text{PP}}^2$$
- **既有双极性 SP-CP（VLSI'25 [2]）的瓶颈**：虽然已实现全集成高压升压与能量回收（$\text{PRF} = 16.3$），但输出电平数受限于电荷泵级数 $N_{\text{SP}}$（仅 $2 N_{\text{SP}} + 2 = 32\text{--}33$ 个电平），**分辨率远不足以支撑低失真 AM 音频调制**。

---

## 2. 拓扑创新：双极性 SP-CP + 3 级二进制电容分压器 (Sec. II–III, Fig. 2–6)

### 2.1 系统架构与电平/PRF 理论上限 (Fig. 2–3)
在 $N_{\text{SP}} = 15$ 级双极性串并联电荷泵（Bipolar SP-CP）的输出端（完全位于最后一个电压域 Voltage Domain 15 内，无需高压管！），级联 $N_{\text{BD}} = 3$ 级**二进制电容分压器（Binary Capacitive Divider）**：
- 每级分压器将输入压差精确二分，经 $N_{\text{BD}}$ 级后步长缩小至 $1/2^{N_{\text{BD}}}$；
- **最大峰峰值电压不变**：$V_{\text{OutPP,max}} = (2 N_{\text{SP}} + 1) V_{\text{In}}$；
- **输出电平数提升约 8 倍**：
  $$N_{\text{Levels}} = 2^{N_{\text{BD}}}(2 N_{\text{SP}} + 1) + 1 = 2^3 \times 31 + 1 = 249\text{ 电平（等效 } 7.96\text{-bit DAC）}$$
- **能量回收与 PRF 定义（Sec. II, Table I）**：因分压器完全基于电容实现，充电时流入 $C_L$ 的电荷在降压台阶仍可回收，理想无损 PRF 上限扩大至：
  $$\text{PRF} = \frac{f_{\text{Out}} C_L V_{\text{OutPP}}^2}{P_{\text{In}}} \le 2^{N_{\text{BD}}}(2 N_{\text{SP}} + 1) = 248$$

### 2.2 关键电路实现细节 (Sec. III, Fig. 4–6)
1. **自动平衡分压单元（Fig. 5(a)）**：每级含两个等值分压电容 $C_P, C_N$ 和一个**平衡电容 $C_B$**。通过 `SHIFT<i>` 信号将 $C_B$ 交替并联到 $C_P$ 或 $C_N$ 上，既自动均衡上下分压电容电位，又将 $C_B$ 电压作为下一级分压器的输入范围；`ENOUT<i>` 选通中点 $V_h = (V_p + V_n)/2$ 至 $V_{\text{OUT}}$；旁路管 $M_P, M_N$ 用于直连 $V_P\langle 15 \rangle / V_N\langle 15 \rangle$。
2. **双层死区时序（Fig. 5(b)）**：当 SP-CP 与分压器同时换态时，死区发生器确保**分压器自举开关先断开（$\Delta t_{\text{BD}}$）→ SP-CP 切换（$\Delta t_{\text{SP-CP}}$）→ 分压器重新闭合**，杜绝跨域直通。
3. **低损耗改进型自举 NMOS 开关（BTS, Fig. 6）**：针对大尺寸主开关 $M_b$ 栅电容过大导致 $V_G$ 翻转缓慢、引起自举电容 $C_b$ 贯通漏电的问题，拆分出低寄生辅助节点 $V_G'$ 单独驱动控制管（$M_2, M_3, M_7$），大幅加快切换并削减 $C_b$ 损耗。
4. **跨域隔离**：15+3 级横跨 16 个电压域，全部采用**单电源域低压晶体管**（最大耐压 $\le V_{\text{In}} = 1.8\text{ V}$），域间控制信号依靠浮地电容耦合电平移位器传递，每域配 POR 保证安全上电。

---

## 3. 55-nm SOI CMOS 实测结果与深度洞察 (Sec. IV, Fig. 7–12, Table I)

- **芯片参数**：55-nm SOI CMOS，总面积 $2.62\text{ mm}^2$（分压器仅增加 **$9\%$** 面积开销）；15 级 SP-CP 每级 $3\text{ nF}$ 飞跨电容。
  > **精读勘误标注**：原文 Sec. IV 正文写分压器电容为 `800 fF per stage`，但 Table I 写为 `3 × 0.8 nF`（相差 1000 倍，大概率为正文或表格笔误；考虑到负载 $C_L = 99\text{ pF}$ 需分压器电容远大于 $C_L$ 才能避免严重压降，Table I 的 $0.8\text{ nF}$ 在物理上更合理，引用时务必注意核对）。
- **三角波实测（$V_{\text{In}}=1.8\text{ V}, f_{\text{Out}}=100\text{ kHz}, C_L=99\text{ pF}$，Fig. 9–10）**：
  | 启用分压级数 | 电平数 | 输入功耗 $P_{\text{In}}$ | 实测 PRF | 关键物理结论 |
  | :---: | :---: | :---: | :---: | :--- |
  | 0 级（纯 SP-CP） | $33$ | $1.17\text{ mW}$ | $16.5$ | 基准水平 |
  | 1 级 | $63$ | $0.95\text{ mW}$ | $\approx 20.4$ | 回收增益显著超过开关损耗 |
  | **2 级（能效最优）** | $125$ | **$0.81\text{ mW}$** | **$24.3$（+47%）** | **峰值 PRF = 27 @ $C_L=149\text{ pF}, 0.94\text{ mW}$** |
  | **3 级（分辨率最优）** | **$249$** | $0.96\text{ mW}$ | $20.0$（+21%） | 新增第 3 级开关损耗 > 额外回收收益，PRF 反降 |
- **频率边界（Fig. 10）**：低频（$<50\text{ kHz}$）受**静态泄漏限制（Leakage Limited）**，高频（$>200\text{ kHz}$）受**建立时间限制（Settling Limited）**；超过 $300\text{ kHz}$ 后分压器来不及建立，反而不如纯 SP-CP。
- **正弦波实测与 THD+N 曲线（$100\text{ kHz}, C_L=99\text{ pF}$，**测量带宽 $\text{BW} = 10\text{ MHz}$**，Fig. 11–12）**：
  - 2 级分压实现最高正弦 $\text{PRF} = 22$（$P_{\text{In}} = 0.87\text{ mW}$，较纯 SP-CP 提高 $42\%$）；
  - 3 级分压使 THD+N 较纯 SP-CP 改善约 **$10\times$**，在基波幅值约 $12\text{ V}$ 时达到最低 **$\text{THD+N} = 0.3\%$**；
  - **高幅值平坦化**：幅值 $>12\text{ V}$ 时因第 3 级分压建立时间受限不得不跳过部分电平，THD+N 停留在 $\approx 0.3\%$；
  - **低幅值急剧恶化（Fig. 12(c) — 本课题关键切入点！）**：当输出幅值降至 $1\text{--}2\text{ V}$（对应约 $-20\text{ dBFS}$ 小信号）时，可用离散台阶急剧减少，THD+N 飙升至 **$2\%\text{--}10\%+$**！

---

## 4. 与本课题（CSCR 音频放大器）的精确对比定位

| 对比维度 | Gruber et al. (CICC 2026) | 本课题 CSCR ($M=N=4$) 方案 |
| :--- | :--- | :--- |
| **核心优势域** | 高压升压（$44\text{ V}_{\text{pp}}, \text{VCR}=24.4$）、$100\text{ kHz}$ 超声载波、极高容性 PRF（22–27） | **无级连续控流（$f_{\text{sw}}$ 调制）**、直接音频带（$20\text{ Hz}\text{--}20\text{ kHz}$）、闭环反馈线性化 |
| **控制机制** | **开环时域台阶调度**（FPGA/数字序列，无电压反馈） | **闭环控制（VCO + 方向位，AP5）**，抑制器件失配与非线性 |
| **小信号（$-20\text{ dBFS}$）表现** | 离散电平量化台阶导致 THD+N 显著抬头（Fig. 12c） | 连续变频无固定电压量化台阶，在 $-20\text{ dBFS}$ 具备失真优势潜力（但需关注纹波与小信号 PRF） |
| **工艺依赖** | 必须采用 **55-nm SOI + 高密度 MIM** 以隔绝体二极管与压低寄生 | 低压单极性（$0\text{--}V_{\text{in}}$）不超出衬底耐压，**标准体硅 CMOS 即可实现** |
