---
id: "02-huang-2024-cscr-advancements"
title: "Huang et al. (2024) - CSCR 近期进展综述"
ap: "AP1"
category: "文献精读"
source: "M. Huang, Y. Wang, R. P. Martins, and Y. Lu, J. Semicond., Vol. 45, No. 4, 040203, 2024"
updatedAt: "2026-12-27"
order: 2
tags: ["CSCR", "Huang 2024", "RCSC", "SIDO/DISO", "PMT", "综述"]
---

# Huang et al. (2024) — CSCR 2019–2024 技术演进脉络综述

> **文献信息**：M. Huang, Y. Wang, R. P. Martins, and Y. Lu, *"Recent advancements in continuously scalable conversion-ratio switched-capacitor converter,"* Journal of Semiconductors, vol. 45, no. 4, 040203, 2024. (DOI: 10.1088/1674-4926/45/4/040203)

---

## 1. 综述核心视角：从“离散 SC”到“连续 VCR 的 CSC/CSCR” (Sec. a, Fig. 1)
- 常规 $2:1$ SC 在 $V_{\text{out}} = V_{\text{in}}/2$ 时飞跨电容电压 $V_{CF}$ 纹波极小，电荷共享损耗 $P_{CS}$ 极低；但一旦偏离标称变比（例如 $V_{\text{out}} = V_{\text{in}}/3$），$V_{CF}$ 在 $V_{\text{in}}/3 \leftrightarrow 2V_{\text{in}}/3$ 间大幅硬跳变，$P_{CS}$ 剧增，导致传统 SC 表现为“离散变比”（Fig. 1(c)）。
- 将 $V_{CF}$ 的大摆幅切分为 $K$ 个等距微步，可将 $P_{CS}$ 压缩 $K$ 倍（Fig. 1(d)）。Butzen 2019（文中称为 CSC）通过多核多相自动生成内部电压轨，奠定了 2019–2024 后续演进的共同基座。

---

## 2. 2019–2024 四大核心演进方向 (Sec. b–d, Fig. 2)

### 2.1 非最优 VCR 下的 $\Delta V_T \neq \Delta V_B$ 失配与 RCSC 改进 (Sec. b, Fig. 2(b))
- **问题剖析**：在固定总复杂度（预设顶侧步数 $M$ 与底侧步数 $N$）的经典 CSCR 中，只有当顶板步长 $\Delta V_T$ 与底板步长 $\Delta V_B$ 相等（$\Delta V_T = \Delta V_B$）时才取得最优效率。当 VCR 偏离该点（如极低 $V_{\text{out}}$）时，底侧 $\Delta V_B$ 变得极小（对降损几乎无益），而顶侧 $\Delta V_T$ 却显著变大，引起 $P_{CS} \propto \sum (\Delta V)^2$ 恶化。
- **RCSC 方案（Wang et al., ISSCC 2023 [7]）**：提出**可重构 $V_{CF}$ 步长 CSC（Reconfigurable-$V_{CF}$ CSC, RCSC）**，在**不增加总复杂度（$M+N$ 恒定）**的前提下，根据当前 VCR 动态调整 $M$ 与 $N$ 的分配比例，使 $\Delta V_T \approx \Delta V_B$，从而显著拓宽高效 VCR 区间（总 $C_F = 19.8\text{ nF}$，最大输出功率 $39.7\text{ mW}$）。
- **对本课题的启发**：音频信号在小音量或低压瞬态期间（$\text{VCR} \ll 0.5$），固定 $M=N=4$ 同样面临 $\Delta V_T > \Delta V_B$ 的失配；未来在论文 AP8 讨论或展望中可将 RCSC 作为优化低电平（如 $-20\text{ dBFS}$）效率的演进方向。

### 2.2 SIDO / DISO 多端口与 $C_F$ Idling 降损 (Sec. c, Fig. 2(c))
- **能量收集需求**：单输入双输出（SIDO）与双输入单输出（DISO）CSCR（Wang et al., ISSCC 2024 [8]）采用**时间复用控制（TMC）**替代有序功率分配控制（OPDC），以解耦输入与输出功率。
- **通道切换硬充痛点**：以 9-CF SIDO 为例（相邻核相位差 $2 T_{\text{CLK}}$），在 $V_{\text{BAT}}$ 与 $V_{\text{OUT}}$ 通道切换瞬间，即便调节部分飞跨电容相序，仍存在如 $V_{CF9}$ 的极大跳变 $\Delta V_{CF}$，既拉低效率又产生可能损毁开关的瞬态浪涌电流。
- **$C_F$ Idling + RCSC**：在向低电压通道供电时令部分飞跨电容闲置（$C_F$ idling），再结合 RCSC 在宽 VCR 范围内压低 $\sum (\Delta V_{CF})^2$，实测 SIDO/DISO 峰值效率分别达 $91.4\% / 92.6\%$，实现近乎无损的通道切换。

### 2.3 高功率密度集成与 Phase-Merging-Turbo (PMT) (Sec. d, Fig. 2(d))
- **4-nm IVR 突破（Butzen et al., ISSCC 2023 [9]）**：面向多核 CPU/GPU 集成稳压器（IVR），采用 4-nm 先进工艺与高密度片上 MIM 电容，并支持多核并联（ganging），最大电流密度高达 **$26\text{ A/mm}^2$**（峰值效率 $88.5\%$）。
- **Overhang PDN 电阻瓶颈与 PMT**：将 $C_F$ 铺设（overhang）在数字负载电路顶层金属上以换取最大电容面积时，长距离悬空配电网络（PDN）会带来严重寄生电阻。为此提出 **Phase-Merging-Turbo (PMT)**：将若干内部软充电轨合并，等效**并联开关与走线电阻**，显著改善**重载效率**；代价是可用软充电级数减少，**轻载效率下降**。

### 2.4 2:1 SC + CSCR + 2:1 SC 级联架构 (Sec. d, Fig. 2(e))
- **高压输入优化（Butzen et al., ISSCC 2024 [10]）**：针对更高 $V_{\text{in}}$（降低输入电流与系统配电损耗）场景，前端用常规 $2:1$ SC 将输入电压减半再送入 CSCR，后端再级联一个 $2:1$ SC 适配低压输出，并在常规 SC 级与 CSCR 级之间应用 **Stage Outphasing**。
- **效果**：借鉴了混合型（Hybrid）DC–DC 降压应力的设计哲学，用更少的 $C_F$ 实现多级 $V_{CF}$ 步进，实测达 $12.7\text{ W/mm}^2$ 功率密度与 $92\%$ 峰值效率。

---

## 3. CSCR 的核心痛点与未来热点 (Sec. e)

| 维度 | 现状与局限 | 与本课题（音频放大器）的关联 |
| :--- | :--- | :--- |
| **设计/版图复杂度** | 虽去除大体积电感，但需要海量飞跨电容与开关（如 Butzen 2019 约 $65$ 核、几十个开关/核），版图与 PCB 极难实现，分立外置 $C_F$ 几乎不可行 | **解释了为何 AP3 将拓扑精简至 $M=N=4$（仅 9 核）**，兼顾全集成可行性与效率 |
| **功率等级分化** | 学界集中于低功耗应用（mW 级、IoT/能量收集）；工业界高功率依赖极先进工艺的高密度片上 MIM 电容 | 本课题聚焦 **mW 级音频/MEMS 微型扬声器直驱**，恰好落在全集成 CSCR 最具优势的功率区间 |
| **动态瞬态优势** | 电容的瞬态充电电流能力远强于受 $di/dt = V/L$ 制约的电感，**具备极快瞬态响应潜力** | 为 CSCR 跳过电感滤波器、直接跟踪 $20\text{ Hz}\text{--}20\text{ kHz}$ 音频波形提供天然物理优势 |
