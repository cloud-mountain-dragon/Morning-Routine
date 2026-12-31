---
id: "07-day3-architecture-comparison-metrics"
title: "Day 3 专题：Class-D / SP-CP / CSCR 三方架构对比与统一测量口径"
ap: "AP1"
category: "架构对比"
source: "Aufgabenstellung (AP1/AP8) + Butzen 2019 + Gruber 2026"
updatedAt: "2026-12-31"
order: 7
tags: ["Class-D", "SP-CP", "CSCR", "THD+N", "PRF", "测量口径", "AP8", "Day 3"]
---

# Day 3 专题：Class-D vs. SP-CP vs. CSCR 三方架构对比与统一评估口径

> 本笔记直接服务于任务书 **AP1（与现有技术界定）** 与 **AP8（公平量化对比）**，确立三种无损/高效率音频驱动架构的优劣边界与严格一致的评测方法论。

---

## 1. 三大音频驱动架构核心特征全景对比

| 对比维度 | **Class-D 音频功放**（PWM / $\Delta\Sigma$ 半桥或全桥） | **SP-CP + 二进制分压器**（Gruber et al., 2026） | **CSCR ($M=N=4$) 音频功放**（本课题路线） |
| :--- | :--- | :--- | :--- |
| **能量传递元件** | 外置大体积功率电感 $L$（或无滤波依赖动圈扬声器自身电感） | 纯开关 + 飞跨电容（全片集成，无电感） | 纯开关 + 飞跨电容（9 核全片集成，无电感） |
| **输出调控机制** | 高频占空比调制（PWM / PDM），经低通滤波解调 | **离散电压电平**时间表开环切换（33 / 249 级） | **连续开关频率 $f_{\text{sw}}$ 控流**（回转器特性）+ 方向位 |
| **反馈控制** | 成熟负反馈闭环（模拟 / 数字 $\Delta\Sigma$），线性度极高 | 开环时序控制（无电压反馈环） | **闭环控制（AP5：PI + VCO + 方向位）** |
| **驱动容性负载（Piezo-MEMS）能力** | 无外置 $LC$ 滤波器时无法直接驱动纯容性负载（引发巨额直通/硬充电流）；带 $LC$ 滤波虽可双向回收能量但电感难以小型化 | **专为高压容性负载优化**（44 Vpp 超声驱动，PRF 达 22–27） | **无电感双向能量回收**（正/反相序切换），适合低压 mW 级直接音频带驱动 |
| **音频带直驱 vs 超声调制** | 原生音频基带直驱（$20\text{ Hz}\text{--}20\text{ kHz}$） | 优化用于 $100\text{ kHz}$ 超声载波 AM 调制（7 kHz 语音） | **原生音频基带直驱**（无须超声解调非线性） |
| **小信号（$-20\text{ dBFS}$）效率痛点** | 静态开关/栅极驱动损耗 + $LC$ 纹波电流损耗主导，小信号效率急剧下滑 | 仅激活少数级，空闲级零功耗，但**可用电平骤减导致 THD+N 激增**（见 Day 4 仿真） | **飞跨电容始终全摆幅 $0 \leftrightarrow V_{\text{in}}$**，中点理论 $\text{PRF} = (M+2) V_{\text{pp}}/V_{\text{in}}$ 随幅值线性下降，小信号需防抖与电容闲置优化 |
| **工艺要求与面积** | 标准 CMOS / BCD + 外置大电感（占 PCB 主面积） | 依赖 **55-nm SOI + 高密度 MIM**（防体二极管导通及 1% 寄生天花板） | 低压单极性（$0\text{--}V_{\text{in}}$）兼容**标准体硅 CMOS**，全集成无外置电感 |

---

## 2. 任务书强制要求：统一音频测量口径 (Messmethodik, AP2 & AP8)

任务书明确强调：**“THD+N-Vergleiche nur bei gleicher Messmethodik (Frequenz, Bandbreite, Pegel).”** 直接拿不同论文表格里的数字硬比是不科学的（例如 Gruber CICC 2026 的 $0.3\%$ 是在 $100\text{ kHz}$ 载波、$10\text{ MHz}$ 带宽、$12\text{ V}$ 高幅值下测得的；而传统音频 Class-D 是在 $1\text{ kHz}$、$20\text{ Hz}\text{--}20\text{ kHz}$ AES17 砖墙滤波器下测得的）。

### 2.1 必须严格统一的 5 个评测基准参数
1. **激励信号频率 $f_{\text{sig}}$**：统一采用 **$1\text{ kHz}$** 标准音频测试正弦波（补充 $5\text{ kHz}$ 考察高频摆率与带宽边界）；
2. **分析带宽（Measurement Bandwidth）**：
   - **音频基带口径**：严格限定在 **$20\text{ Hz}\text{--}20\text{ kHz}$**（反映人耳可听失真与带内噪声，需注意对带外高频开关纹波的处理方式须一致，例如统一施加 20 kHz 理想砖墙低通或 AES17 滤波器）；
   - **宽带对比口径**：单独报告宽带（如 $200\text{ kHz}$）与时域峰值纹波 $\Delta V_{\text{ripple,pp}}$，以公平反映开关残留纹波对 MEMS 振膜的潜在影响；
3. **测试电平梯度（Level Sweep）**：统一扫描 **$0\text{ dBFS}$**（满摆幅，如 $1.4\text{ V}_{\text{pp}}$ @ $V_{\text{in}}=2\text{ V}$）、**$-6\text{ dBFS}$**、**$-20\text{ dBFS}$**（日常聆听平均电平，重点暴露 SP-CP 量化台阶恶化与 CSCR/Class-D 小信号效率跌落）、**$-40\text{ dBFS}$**（动态范围底噪评估）；
4. **负载口径分类**：
   - **纯容性 / Piezo-MEMS 负载（$C_L$ 主导）**：主指标为 **$\text{PRF}$**（严格采用 Gruber 2026 Eq. 1 定义）+ $\text{THD+N}$；
   - **阻性 / 动圈微扬声器负载（$R_L$ 主导）**：主指标为有功功率效率 **$\eta = P_{\text{out,rms}} / P_{\text{in,avg}}$** + $\text{THD+N}$；
5. **动态范围（Dynamic Range, DR）**：按标准定义为满幅信号与 $-60\text{ dBFS}$ 小信号下输出底噪之比（$\text{DR} = 60\text{ dB} + \text{SNR}|_{-60\text{ dBFS}}$）。

---

## 3. 核心指标公式统一定义

### 3.1 容性负载功耗降低因子 (PRF — 对齐 Gruber 2026 Eq. 1)
$$
\text{PRF} = \frac{P_{\text{hard-charging}}}{P_{\text{in,avg}}} = \frac{f_{\text{sig}} C_L V_{\text{OutPP}}^2}{P_{\text{in,avg}}}
$$
- **物理含义**：将容性负载 $C_L$ 从 $0$ 充至 $V_{\text{OutPP}}$ 再硬放回地，单周期耗散能量为 $E_{\text{hard}} = C_L V_{\text{OutPP}}^2$（即 $P_{\text{hard}} = f_{\text{sig}} C_L V_{\text{OutPP}}^2$）。
- $\text{PRF} > 1$ 表示比直接硬充放电（无回收 Class-AB/开关驱动）更省电；$\text{PRF} < 1$ 表示驱动器自身内耗已超过直接硬充。

### 3.2 总谐波失真加噪声 (THD+N)
$$
\text{THD+N} = \frac{\sqrt{\sum_{k=2}^{K_{\max}} V_{k}^2 + V_{\text{noise,in-band}}^2}}{V_1} \times 100\%, \qquad \text{THD+N}_{\text{dB}} = 20\log_{10}\left(\frac{\text{THD+N}}{100\%}\right)
$$
其中 $V_1$ 为 $f_{\text{sig}}$ 基波幅值，$V_k$ 为带内第 $k$ 次谐波幅值，$V_{\text{noise,in-band}}$ 为 $20\text{ Hz}\text{--}20\text{ kHz}$ 内所有非基波非直流频谱分量的均方根值。
