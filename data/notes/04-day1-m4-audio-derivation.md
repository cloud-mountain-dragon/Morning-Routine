---
id: "04-day1-m4-audio-derivation"
title: "Day 1 核心推导：本课题 M=N=4 拓扑与音频应用瓶颈分析"
ap: "AP2"
category: "核心推导"
source: "Aufgabenstellung (Dez. 2026) + Butzen & Steyaert (JSSC 2019)"
updatedAt: "2026-12-27"
order: 4
tags: ["M=N=4", "音频放大器", "THD", "闭环控制", "反向相序", "AP2-AP5"]
---

# Day 1 核心推导：本课题 $M=N=4$ 拓扑与音频应用瓶颈分析

---

## 1. 课题定位与任务书对齐 (Aufgabenstellung, Dez. 2026)

本硕士论文旨在探索将原本仅用于 DC–DC 稳压的 **CSCR 开关电容变换器** 改造为**无电感、连续可调、闭环受控的音频功放输出级（mW 级、低压负载如 Piezo-MEMS / 微型扬声器）**。

- **与前沿参照系（Gruber et al., TUM/Infineon, JSSC & CICC 2026，留待 Day 2 精读）的清晰界线**：
  - Gruber et al. 2026 采用**串并联电荷泵（SP-CP）+ 二进制电容分压器**，通过多达 $249$ 个**离散电压电平**开环时域控制，面向高压（最高 $44\text{ V}_{\text{pp}}$）与 $100\text{ kHz}$ 超声调制（THD+N $0.3\%$，容性负载 $\text{PRF}$ 高达 $27$）；
  - 本课题明确走**“原理验证而非高压应用”**路线：不做高压升压，聚焦低压负载，通过 **CSCR 频率调制 $f_{\text{sw}}$ 连续控流 + 方向位实现源/汇（Quelle/Senke）双向能量回收 + 闭环反馈**，直接驱动音频基带（Audio-Band），并与 SP-CP 及 Class-D 在相同测试口径（频率、带宽、电平，尤其 $-20\text{ dBFS}$ 小信号）下对比 $\text{THD+N}$、动态范围与 $\text{PRF}$。
- **为何任务书 AP3 选定 $M=N=4$？**
  1. 源自 Butzen 2019 Sec. III-D (Fig. 12)：在全数值优化中，$M=4$ 具有最佳效率–功率密度折中；
  2. 硬件规模可控（仅 $1+4+4=9$ 核，启用 Outphasing 后仅 $2+2=4$ 条中间轨），适合在 Cadence 中完成从理想开关到真实晶体管级（AP3）及单核版图（AP7）的完整设计。

---

## 2. 严格代入 $M = N = 4$ 的核心方程推导

将 $M = 4, N = 4$ 严格代入 Butzen 2019 的 **Eq. (3)** 与 **Eq. (4)**（分母 $(M+1)(N+1) = 5 \times 5 = 25$）：

### 2.1 归一化单周期输出与输入电荷
$$
\frac{q_{\text{out}}}{C_{\text{tot}}} = \frac{4+2}{4+1} V_{\text{in}} - \frac{4+4+4}{(4+1)(4+1)} V_{\text{out}} = \frac{6}{5} V_{\text{in}} - \frac{12}{25} V_{\text{out}} = 1.2 V_{\text{in}} - 0.48 V_{\text{out}}
$$

$$
\frac{q_{\text{in}}}{C_{\text{tot}}} = \frac{1}{4+1} V_{\text{in}} + \frac{4 \times 4 + 4 - 2}{(4+1)(4+1)} V_{\text{out}} = \frac{1}{5} V_{\text{in}} + \frac{18}{25} V_{\text{out}} = 0.2 V_{\text{in}} + 0.72 V_{\text{out}}
$$

### 2.2 等效回转器参数与本征损耗 (Eq. 6–9, 11)
- **回转跨导**：$Y = f_{\text{sw}} C_{\text{tot}} \frac{16+4+4}{25} = \frac{24}{25} f_{\text{sw}} C_{\text{tot}} = 0.96\, f_{\text{sw}} C_{\text{tot}}$
- **输入并联负阻**：$R_A = -\frac{25}{f_{\text{sw}} C_{\text{tot}}}$
- **输出并联与桥接电阻**：$R_B = R_C = \frac{25}{6\, f_{\text{sw}} C_{\text{tot}}} \approx \frac{4.167}{f_{\text{sw}} C_{\text{tot}}}$
- **单周期本征能量损耗（Eq. 11）**：
$$
E_{\text{int}}\big|_{M=N=4} = \frac{C_{\text{tot}}}{5}\left( V_{\text{in}}^2 - \frac{12}{5} V_{\text{out}} (V_{\text{in}} - V_{\text{out}}) \right) = C_{\text{tot}}\left(0.2 V_{\text{in}}^2 - 0.48 V_{\text{in}} V_{\text{out}} + 0.48 V_{\text{out}}^2\right)
$$

### 2.3 与 $M = N = 30$ 的关键工作点数值对比
| $\text{VCR} = V_{\text{out}}/V_{\text{in}}$ | $q_{\text{out}}/(C_{\text{tot}} V_{\text{in}})$ ($M=4$) | $q_{\text{out}}/(C_{\text{tot}} V_{\text{in}})$ ($M=30$) | 理想效率 $\eta$ ($M=4$) | 理想效率 $\eta$ ($M=30$) | 效率差距 |
| :---: | :---: | :---: | :---: | :---: | :---: |
| $0.20$ | $1.104$ | $1.019$ | $64.19\%$ | $90.40\%$ | $-26.21\%$ |
| $0.50$ | $0.960$ | $0.999$ | $85.71\%$ | $96.97\%$ | $-11.26\%$ |
| $0.60$ | $0.912$ | $0.992$ | $86.58\%$（近峰值） | $97.27\%$ | $-10.69\%$ |
| $0.80$ | $0.816$ | $0.979$ | $84.12\%$ | $97.31\%$ | $-13.19\%$ |
| $1.00$ | $0.720$ | $0.966$ | $78.26\%$ | $96.76\%$ | $-18.50\%$ |

---

## 3. 物理意义剖析：为何开环 $f_{\text{sw}}$ 正弦调制必然产生谐波失真 (THD)？

在理想回转器（$M, N \to \infty$）中，$I_{\text{out}} = f_{\text{sw}} C_{\text{tot}} V_{\text{in}}$，输出电流**仅与 $f_{\text{sw}}$ 成线性关系，完全独立于 $V_{\text{out}}$**。此时若对纯容性负载 $C_L$ 施加余弦调制的 $f_{\text{sw}}(t)$，积分即可直接得到无失真正弦电压 $V_{\text{out}}(t)$。

然而在本课题的 **$M=N=4$** 拓扑中，输出电流存在显著的**电压相关跌落项（$-0.48 V_{\text{out}}$）**：

$$
I_{\text{out}}(t) = f_{\text{sw}}(t) C_{\text{tot}} \left(1.2 V_{\text{in}} - 0.48 V_{\text{out}}(t)\right) = \underbrace{1.2 C_{\text{tot}} V_{\text{in}} \cdot f_{\text{sw}}(t)}_{\text{线性受控电流源}} - \underbrace{0.48 C_{\text{tot}} f_{\text{sw}}(t) \cdot V_{\text{out}}(t)}_{\text{随 } f_{\text{sw}} \text{ 同步时变的并联输出电导 } G_{\text{out}}(t)}
$$

这一项在音频放大器中会引发**三重非线性失真机制**：
1. **输出电压摆幅压缩（Gain Compression）**：当 $V_{\text{out}}$ 从 $0.2 V_{\text{in}}$ 摆动到 $0.8 V_{\text{in}}$ 时，同等 $f_{\text{sw}}$ 下的单位周期输出电荷从 $1.104$ 跌落至 $0.816$（降幅高达 **$26.1\%$**！），导致正半周顶部被明显压扁（软削波），产生严重的偶次与奇次谐波；
2. **双线性混频项 $f_{\text{sw}}(t) \cdot V_{\text{out}}(t)$**：驱动阻性或容性负载时，系统微分方程为
   $$C_L \frac{dV_{\text{out}}}{dt} + \frac{V_{\text{out}}}{R_L} + 0.48 C_{\text{tot}} f_{\text{sw}}(t) V_{\text{out}}(t) = 1.2 C_{\text{tot}} V_{\text{in}} f_{\text{sw}}(t)$$
   如果开环直接令 $f_{\text{sw}}(t) = f_0 + \Delta f \sin(\omega t)$，左端乘积项 $f_{\text{sw}}(t) V_{\text{out}}(t)$ 将直接把基波 $\omega$ 混频出 $2\omega, 3\omega \dots$ 谐波，直接抬高 $\text{THD+N}$；
3. **源/汇（Source/Sink）转换不对称性**：在正向供电时输出随 $V_{\text{out}}$ 升高而减弱（$-0.48 V_{\text{out}}$），而在反向能量回收（Sink）模式下，输出端与输入端的损耗不对称会导致上升沿与下降沿斜率不一致，诱发交越与偶次谐波失真。

> **结论（自然引出 AP5）**：单纯的开环频率调制仅能满足任务书“Mindestergebnis（最低目标）”的定性正弦验证；要获得具备音频竞争力的低 $\text{THD+N}$（对标 Gruber 2026 的 $0.3\%$ 及 Class-D 基准），**必须引入 AP5 的闭环控制（VCO 调制 $f_{\text{sw}}$ + 源/汇方向位 Direction Bit）**，利用高环路增益在线自动补偿 $-0.48 V_{\text{out}}$ 跌落及负载非线性！

---

## 4. $M=N=4$ 的 9 核心 × 18 相正向相序表（Source / Quelle 模式）

依据 Butzen 2019 Fig. 6(b) 与 Fig. 7(a)/(b)，$M=N=4$ 对应 **$1+M+N=9$ 个子核心**与 **$2(1+M+N)=18$ 个时钟相**（$\phi_0 \dots \phi_{17}$）。每个核心按如下规范本地相序循环，且相邻核心滞后 **2 个时钟拍**：

$$
\text{Core } c \text{ 在全局相 } \phi_t \text{ 的本地索引：} \quad p(c, t) = (t - 2c) \bmod 18, \quad c \in \{0,\dots,8\}
$$

| 本地相 $p$ | 逻辑相态（无 Outphasing） | Outphasing 物理轨 | 顶板 (TP) | 底板 (BP) | 物理动作（正向 Source 模式） |
| :---: | :---: | :---: | :---: | :---: | :--- |
| $0$ | **`D1`** | **`D1`** | $V_{\text{out}}$ | $V_{ss}$ | 基石相 1：向 $V_{\text{out}}$ 交付末级放电电荷 |
| $1$ | $B_1\uparrow$ | $B_1$ (第1拍) | $V_{\text{out}}$ | $B_1$ | 底板上升，$B_1$ 与 $p=13$ ($B_1\downarrow$) 配对，顶板向 $V_{\text{out}}$ 释荷 |
| $2$ | $B_2\uparrow$ | $B_1$ (第2拍) | $V_{\text{out}}$ | $B_2$ | 底板上升，$B_2$ 与 $p=12$ ($B_2\downarrow$) 配对 |
| $3$ | $B_3\uparrow$ | $B_2$ (第1拍) | $V_{\text{out}}$ | $B_3$ | 底板上升，$B_3$ 与 $p=11$ ($B_3\downarrow$) 配对 |
| $4$ | $B_4\uparrow$ | $B_2$ (第2拍) | $V_{\text{out}}$ | $B_4$ | 底板上升，$B_4$ 与 $p=10$ ($B_4\downarrow$) 配对，电容近零压 |
| $5$ | $T_1\uparrow$ | $T_1$ (第1拍) | $T_1$ | $V_{\text{out}}$ | 顶板上升，$T_1$ 与 $p=17$ ($T_1\downarrow$) 配对，底板向 $V_{\text{out}}$ 泵荷 |
| $6$ | $T_2\uparrow$ | $T_1$ (第2拍) | $T_2$ | $V_{\text{out}}$ | 顶板上升，$T_2$ 与 $p=16$ ($T_2\downarrow$) 配对 |
| $7$ | $T_3\uparrow$ | $T_2$ (第1拍) | $T_3$ | $V_{\text{out}}$ | 顶板上升，$T_3$ 与 $p=15$ ($T_3\downarrow$) 配对 |
| $8$ | $T_4\uparrow$ | $T_2$ (第2拍) | $T_4$ | $V_{\text{out}}$ | 顶板上升，$T_4$ 与 $p=14$ ($T_4\downarrow$) 配对 |
| $9$ | **`D2`** | **`D2`** | $V_{\text{in}}$ | $V_{\text{out}}$ | 基石相 2：$V_{\text{in}}$ 完成补电，底板向 $V_{\text{out}}$ 输荷 |
| $10$ | $B_4\downarrow$ | $B_2$ (第1拍) | $V_{\text{in}}$ | $B_4$ | 底板下降供荷给 $B_4\uparrow$，顶板由 $V_{\text{in}}$ 充电 |
| $11$ | $B_3\downarrow$ | $B_2$ (第2拍) | $V_{\text{in}}$ | $B_3$ | 底板下降供荷给 $B_3\uparrow$ |
| $12$ | $B_2\downarrow$ | $B_1$ (第1拍) | $V_{\text{in}}$ | $B_2$ | 底板下降供荷给 $B_2\uparrow$ |
| $13$ | $B_1\downarrow$ | $B_1$ (第2拍) | $V_{\text{in}}$ | $B_1$ | 底板下降供荷给 $B_1\uparrow$，电容逼近满压 $V_{\text{in}}$ |
| $14$ | $T_4\downarrow$ | $T_2$ (第1拍) | $T_4$ | $V_{ss}$ | 顶板下降供荷给 $T_4\uparrow$ |
| $15$ | $T_3\downarrow$ | $T_2$ (第2拍) | $T_3$ | $V_{ss}$ | 顶板下降供荷给 $T_3\uparrow$ |
| $16$ | $T_2\downarrow$ | $T_1$ (第1拍) | $T_2$ | $V_{ss}$ | 顶板下降供荷给 $T_2\uparrow$ |
| $17$ | $T_1\downarrow$ | $T_1$ (第2拍) | $T_1$ | $V_{ss}$ | 顶板下降供荷给 $T_1\uparrow$，下一拍回到 `D1` |

- **奇偶拍无冲突验证**：任意偶数全局拍 $\phi_{2k}$，9 核恰好占据 $\{0,2,4,6,8,10,12,14,16\}$（1 个 `D1` + $B_2, B_4, T_2, T_4$ 各 1 对）；任意奇数全局拍 $\phi_{2k+1}$，9 核恰好占据 $\{1,3,5,7,9,11,13,15,17\}$（1 个 `D2` + $B_1, B_3, T_1, T_3$ 各 1 对）。

---

## 5. 反向相序（Sink / 能量回收模式）推导与 Day 4 Python 核验结果

> **✅ [Day 4 Python 数值核验已通过 — 仍待 AP4 Cadence 晶体管级复核]** Day 1 提出的时钟时间反演反向相序逻辑，已于 Day 4 通过 `simulations/cscr_m4_exact_phase_model.py`（18 相线性电荷守恒矩阵 + 9 核显式逐拍时域仿真）以 **$4.44 \times 10^{-16}$ 机器精度**验证，并导出严格解析解（详见笔记 `09-day4-python-phase-verification-and-audio-sim.md`）。

### 5.1 反向相序构造（时钟时间反演）
将 18 相非交叠环形时钟计数器的移位方向反转（全局步进 $t \mapsto (18 - t) \bmod 18$），使每个子核心严格按逆序 $p: 0 \to 17 \to 16 \to \dots \to 1 \to 0$ 遍历：
1. **`D1` $\to T_1 \to T_2 \to T_3 \to T_4$**（底板接 $V_{ss}$）：顶板电压由 $V_{\text{out}}$ 逐步软升压至接近 $V_{\text{in}}$，从 $T$ 软充电轨吸收回收能量；
2. **$B_1 \to B_2 \to B_3 \to B_4 \to$ `D2`**（顶板接 $V_{\text{in}}$）：底板由 $V_{ss}$ 逐步升至 $V_{\text{out}}$，顶板向 $V_{\text{in}}$ **反向泵回电荷（实现容性负载能量回收）**；
3. **`D2` $\to T_4 \to T_3 \to T_2 \to T_1$**（底板接 $V_{\text{out}}$）：顶板由 $V_{\text{in}}$ 逐步软降压至接近 $V_{\text{out}}$，**从 $V_{\text{out}}$ 抽取负载电荷**并供给 $T$ 软充电轨；
4. **$B_4 \to B_3 \to B_2 \to B_1 \to$ `D1`**（顶板接 $V_{\text{out}}$）：底板由 $V_{\text{out}}$ 逐步软降压至 $V_{ss}$，继续**从 $V_{\text{out}}$ 抽取负载电荷**并供给 $B$ 软充电轨。

### 5.2 已核验的 $M=N=4$ 反向电荷精确方程（等效回转器仅 $Y \to -Y$）
$$
\frac{q_{\text{out,sink}}}{C_{\text{tot}}} = -\frac{18}{25} V_{\text{in}} - \frac{12}{25} V_{\text{out}} = -0.72 V_{\text{in}} - 0.48 V_{\text{out}}
$$

$$
\frac{q_{\text{in,sink}}}{C_{\text{tot}}} = \frac{1}{5} V_{\text{in}} - \frac{6}{5} V_{\text{out}} = 0.20 V_{\text{in}} - 1.20 V_{\text{out}}
$$

- **关键结论**：正如 Day 1 所预判，反向方程**并非**正向 Eq. (3)–(4) 简单取负，而是等效回转器中 **$R_A, R_B, R_C$ 严格不变、仅跨导 $Y \to -Y$**；且存在净能量回收阈值 **$\text{VCR} > 1/6 \approx 16.7\%$**（$\text{VCR}=0.7$ 时峰值回收效率达 **$86.58\%$**），Outphasing 4 轨合并在反向模式下同样严格等价。
