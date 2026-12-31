---
id: "06-gruber-2026-jssc-bipolar-sc-mems-driver"
title: "Gruber et al. (JSSC 2026) - 双极性单端 SP-CP MEMS 驱动器精读"
ap: "AP1"
category: "文献精读"
source: "M. Gruber, B. Eversmann, L. Liao, and R. Brederlow, IEEE JSSC, Vol. 61, No. 4, pp. 1333–1341, Apr. 2026"
updatedAt: "2026-12-31"
order: 6
tags: ["Gruber 2026", "Bipolar SP-CP", "Parasitic Model", "SOI", "PRF", "Day 2"]
---

# Gruber et al. (IEEE JSSC 2026) — 双极性单端 SP-CP 驱动器理论与实现精读

> **文献信息**：M. Gruber, B. Eversmann, L. Liao, and R. Brederlow, *"A Fully Integrated Bipolar Single-Ended Switched-Capacitor MEMS Driver With Voltage Boost and Energy Recovery,"* IEEE J. Solid-State Circuits, vol. 61, no. 4, pp. 1333–1341, Apr. 2026. (DOI: 10.1109/JSSC.2026.3656701)

---

## 1. 核心创新：从单极性到单端双极性 SP-CP (Sec. I–II, Fig. 2)

- **传统单极性 SP-CP 的局限**：$N_{\text{SP}}$ 级只能向上串联叠加，输出范围为 $0 \to (N_{\text{SP}}+1) V_{\text{In}}$，最大 $\text{VCR} = N_{\text{SP}}+1$、最大 $\text{PRF} = N_{\text{SP}}+1$。
- **双极性单端 SP-CP（Bipolar Single-Ended SP-CP）**：在每个开关单元仅增加一个下拉串联通道（Fig. 2(b)），使同一组飞跨电容既可相对前级向上叠压（`Up`）也可向下叠压（`Down`），无需差分全桥（BTL）即可单端输出正负双极性波形：
  - 输出范围：$-N_{\text{SP}} V_{\text{In}} \text{ 至 } (N_{\text{SP}}+1) V_{\text{In}}$；
  - 最大峰峰值电压与变比：$\text{VCR}_{\max} = \frac{V_{\text{OutPP}}}{V_{\text{In}}} = 2 N_{\text{SP}} + 1$；
  - 最大理论功耗降低因子（**Eq. 1**）：
    $$\text{PRF} = \frac{f_{\text{Out}} C_L V_{\text{OutPP}}^2}{P_{\text{System}}} \le 2 N_{\text{SP}} + 1 \tag{1}$$
- **双倍收益与面积缩减**：在相同级数下，双极性 SP-CP 的 $V_{\text{OutPP}}$ 与 $\text{PRF}$ 几乎翻倍（实测 11 级时 VCR 提升 $+84\%$、PRF 提升 $+93\%$）；反过来，达到同样指标只需**一半级数**且飞跨电容压降更小，**总芯片面积可节省超 $50\%$**。

---

## 2. 计入寄生电容的精确递归理论模型 (Sec. III, Eq. 2–11, Fig. 3–4)

本文最重要的理论贡献在于：首次将全集成飞跨电容的顶板寄生 $C_{\text{TP}}$ 与底板寄生 $C_{\text{BP}}$ 纳入双极性 SP-CP 解析模型（用于直接指导 AP2 编写准确的 SP-CP 基准参考模型！）。

### 2.1 等效输入电容与总功耗递归式 (Eq. 2–6)
每一步 $n$，输入电源 $V_{\text{In}}$ 看到的等效输入电容 $C_{\text{In}}[n]$ 满足递归关系：

$$
C_{\text{In}}[0] = C_L, \qquad C_{\text{In}}[n] = C_{\text{BP}} + \frac{1}{\dfrac{1}{C_{\text{Fly}}} + \dfrac{1}{C_{\text{TP}} + C_{\text{In}}[n-1]}} \tag{2–4}
$$

由于电荷守恒，在降压回撤步（电容切回与 $V_{\text{In}}$ 并联）中电源无需额外供能。当 $C_{\text{TP}} = C_{\text{BP}}$ 时，完整周期内输入总功耗为：

$$
P_{\text{In}} = f_{\text{Out}} V_{\text{In}}^2 \left( C_L + 2 \sum_{i=1}^{N_{\text{SP}}} C_{\text{In}}[i] \right) \tag{6}
$$

### 2.2 电压步进与峰峰值输出递归式 (Eq. 7–11)
各级飞跨电容与后续级寄生电容构成级联分压，导致越靠后的步长衰减越明显：

$$
\Delta V_{\text{Out}}[0] = V_{\text{In}}, \qquad \Delta V_{\text{Out}}[n] = \frac{C_{\text{Fly}}}{C_{\text{Fly}} + C_{\text{TP}} + C_{\text{In}}[n-1]} \Delta V_{\text{Out}}[n-1] \tag{7–9}
$$

$$
V_{\text{OutPP}} = V_{\text{In}} + 2 \sum_{i=1}^{N_{\text{SP}}} \Delta V_{\text{Out}}[i], \qquad P_{\text{Out}} = f_{\text{Out}} C_L V_{\text{OutPP}}^2 \tag{10–11}
$$

### 2.3 寄生电容决定的效率天花板 (Fig. 4 — 极其重要！)
| 寄生比例 ($C_{\text{TP}}/C_{\text{Fly}} = C_{\text{BP}}/C_{\text{Fly}}$) | 对应片上电容类型 | VCR 饱和上限 | 峰值 PRF（最优 $N_{\text{SP}}, C_{\text{Fly}}/C_L$） |
| :---: | :--- | :---: | :---: |
| **$3\%$** | 常规 MOS 电容 | $\approx 11$ | 仅 **$3.4$**（$N_{\text{SP}}=5, C_{\text{Fly}}/C_L=3$） |
| **$1\%$** | 普通 MIM 电容 | $\approx 17$ | 仅 **$5.8$**（$N_{\text{SP}}=9, C_{\text{Fly}}/C_L=5$） |
| **$0.1\%$** | **SOI 上层高密度 MIM** | 未在图内饱和 | **$>17$**（实测达 $16.3\text{--}17$） |

> **关键对比洞察**：在 SP-CP 中，寄生电容直接被每级硬充放电，**寄生比 $1\% \to 3\%$ 就会令 PRF 暴跌至 $3.4\text{--}5.8$**；而在 **CSCR（Butzen 2019 Sec. III-C）** 中，顶底板节点天然处于软充电状态，对寄生电容比 $\alpha_{\text{BP}}$ 的容忍度显著高于传统硬充 SP-CP！

---

## 3. 电路实现与线性度特性 (Sec. IV–V, Fig. 5–17)

1. **为什么必须用 SOI 工艺？（Fig. 6–7）**：双极性摆动时相邻电压域电位可能低于衬底地（$-25\text{ V}$），普通体硅 CMOS 会令体二极管正向导通短路，必须借助 SOI 埋氧层实现完全体隔离；同时埋氧层击穿电压决定了输出上限。
2. **开关单元“单周期仅翻转一次”巧妙设计（Fig. 7）**：`Up/Down` 管采用两管堆叠 NMOS 阻断 $2V_{\text{In}}$；并联管采用背靠背双管（$M_{P1/2}, M_{N1/2}$）双向阻断，且在 `Up` 态保持 $M_{P1}/M_{N2}$ 导通、`Down` 态保持 $M_{P2}/M_{N1}$ 导通，确保**全周期内每颗功率管仅开关一次**以压低栅极驱动损耗。
3. **损耗分布（Fig. 14，仿真 $C_L=97.8\text{ pF}, 450\text{ kHz}$）**：**开关单元导通与寄生损耗占 $\approx 91\%$**，栅极驱动占 $\approx 7\%$，POR + 电平移位器 + 控制逻辑合计 $<1.2\%$。
4. **恒定均值电压与谐波优势（Fig. 16–17）**：
   - 单极性 SP-CP 调幅时均值电压随幅度漂移且波形不对称，产生额外偶次谐波与 MEMS 直流偏置抖动；
   - 双极性 SP-CP 调幅时均值恒定为 $V_{\text{In}}/2$ 且上下完全对称；如需给 PMUT/CMUT 施加高压直流偏置（如 $25\text{ V}$），可在输出端加外置 $RC$ 偏置网络（$C_{\text{Bias}} \gg C_L$，转折频率 $f_{\text{Bias}} = \frac{1}{2\pi R_{\text{Bias}} C_{\text{Bias}}} \ll f_{\text{Out}}$）。
5. **55-nm SOI 实测汇总（Table I）**：$15$ 级 $\times 3\text{ nF}$、$2.52\text{ mm}^2$、$V_{\text{In}}=1.8\text{ V}$、$1.8\text{--}41.1\text{ V}_{\text{pp}}$ @ $450\text{ kHz}$（$22.8\text{ pF}$ 时达 $51.8\text{ V}_{\text{pp}}$）、$\text{PRF} = 16.3$（峰值 $17$ @ $122.8\text{ pF}, 225\text{ kHz}$），每级 PRF 增益达 $1.02$、VCR 增益达 $1.46$（均 $>1$，全面超越文献单极性方案）。
