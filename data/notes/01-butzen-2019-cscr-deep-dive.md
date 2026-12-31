---
id: "01-butzen-2019-cscr-deep-dive"
title: "Butzen & Steyaert (JSSC 2019) - CSCR 深度精读"
ap: "AP1"
category: "文献精读"
source: "N. Butzen & M. Steyaert, IEEE JSSC, Vol. 54, No. 4, pp. 1039–1047, Apr. 2019"
updatedAt: "2026-12-27"
order: 1
tags: ["CSCR", "Butzen 2019", "Gyrator", "Outphasing", "Soft-Charging", "核心必读"]
---

# Butzen & Steyaert (JSSC 2019) — 单拓扑 CSCR 深度精读

> **文献信息**：N. Butzen and M. Steyaert, *"Design of Single-Topology Continuously Scalable-Conversion-Ratio Switched-Capacitor DC–DC Converters,"* IEEE J. Solid-State Circuits, vol. 54, no. 4, pp. 1039–1047, Apr. 2019. (DOI: 10.1109/JSSC.2018.2884351)

---

## 1. 传统 SC 与 Gearbox SC 的根本瓶颈 (Sec. I, Fig. 1–2)

### 1.1 为何传统 SC 必须限制飞跨电容电压摆幅 $\Delta V$？
当飞跨电容在恒压源（或另一电容）间切换并产生电压摆幅 $\Delta V$ 时：
- 电荷共享损耗 $E_{cs} \propto \Delta V^2$；
- 单周期转移电荷 $q \propto \Delta V$；
- 因此单次电荷转移效率满足 **Eq. (1)**：

$$
\frac{q}{E_{cs}} \propto \frac{1}{\Delta V} \tag{1}
$$

这意味着传统两相 SC 只能将飞跨电容工作在近乎恒定的偏置电压附近（$\Delta V \ll V_{\text{in}}$），因而仅在特定的有理数理想变比（$\text{iVCR}$，如 $2:1, 3:1$）附近高效（Fig. 1）。一旦所需 $\text{VCR} < \text{iVCR}$ 或输出功率增大，$\Delta V$ 被迫拉大，效率呈线性骤降——**VCR、效率与输出功率三者强耦合**。

### 1.2 Gearbox（多变比齿轮箱）SC 的三大痛点 (Fig. 2)
传统宽范围方案是将多种固定拓扑组合成 Gearbox SC，呈现典型的**锯齿形（Saw-tooth）效率曲线**（Fig. 2），但存在严重代价：
1. **开关串联电阻叠加**：每增加一种拓扑就引入额外功率管，在非本拓扑模式下成为额外串联损耗；
2. **拓扑切换控制开销大**：变比越多，实时检测并切换最优拓扑的控制电路损耗越高（例如文献 [7] 开启控制环路后，效率从 $94\%$ 跌至 $87\%$）；
3. **功率密度严重劣化**：变比数量增加会显著拉低单位面积的电容利用率（文献 [9]）。

---

## 2. CSCR 核心思想与拓扑构造 (Sec. II, Fig. 3–7)

### 2.1 打破“小 $\Delta V$”魔咒：高级多相软充电 (Sec. I–II, Eq. 2, Fig. 3)
若通过**高级多相软充电（Advanced Multiphasing Soft Charging）**将电荷转移分摊到 $S$ 个中间相完成，则电荷转移效率由 Eq. (1) 提升为 **Eq. (2)**：

$$
\frac{q}{E_{cs}} \propto \frac{S}{\Delta V} \tag{2}
$$

只要 $S$ 足够大，即便让飞跨电容电压在 **$0\text{ V}$ 至 $V_{\text{in}}$ 之间大幅摆动**（不再有固定直流偏置，无论 $V_{\text{out}}$ 是多少！见 Fig. 3），依然可以保持极高效率。为降低复杂度，论文限定为**单电容拓扑（Single-Capacitor Topology）**且**飞跨电容极性在整个周期内不翻转**。

### 2.2 有用软充电原则 (Useful Soft Charging, Sec. II-A)
并非所有软充电步都对能量转换有贡献。对单电容降压拓扑而言，“有用”的必要条件是：
1. **每次电荷转移必须向/从变换器外部端口（$V_{\text{in}}, V_{\text{out}}, V_{ss}$）净增/净减电荷**，且方向符合目标转换需求（例如降压模式下必须从 $V_{ss}$ 抽取电荷并送往 $V_{\text{out}}$）；
2. **映射到相序约束**：在任意相中，飞跨电容至少有一端连接在外部端口上；在一组连续软充电转移期间，**该极板必须保持连接在同一外部端口**，从而由另一极板逐步完成对该端口的充/放电。

### 2.3 基石相推导与改进拓扑 (Cornerstone Phases, Sec. II-B, Fig. 4–6)
不含软充电时定义拓扑骨架的相称为**基石相（Cornerstone Phases）**，其两端均连接至外部端口，且相邻两个基石相必须**共享一个极板连接**。
1. 为实现最大摆幅（极性不反转），必然存在两个极值基石相：
   - 满压相：$(V_{\text{in}}, V_{ss})$，电容电压 $V_C = V_{\text{in}}$；
   - 零压相：$V_C = 0$。
2. **为什么零压基石相只能接在 $V_{\text{out}}$ 上？（Fig. 4）**
   若零压相短接至 $V_{\text{in}}$，因极性不反转，其前后两相的顶板也必须接 $V_{\text{in}}$ 而底板接更低电位，导致电荷被反向泵入 $V_{\text{in}}$（浪费于降压转换）；接 $V_{ss}$ 同理。故零压基石相只能是 $(V_{\text{out}}, V_{\text{out}})$。
3. 由于 $(V_{\text{in}}, V_{ss})$ 与 $(V_{\text{out}}, V_{\text{out}})$ 不共享任何极板，中间至少还需插入两个过渡基石相：$(V_{\text{out}}, V_{ss})$ 和 $(V_{\text{in}}, V_{\text{out}})$，得到 **Fig. 5** 的 4 个初始基石相。
4. 观察 Fig. 5：顶板仅在 $V_{\text{in}} \leftrightarrow V_{\text{out}}$ 间切换，底板仅在 $V_{\text{out}} \leftrightarrow V_{ss}$ 间切换。因此在顶板插入 $M$ 个中间节点（$T_1\text{--}T_M$）、在底板插入 $N$ 个中间节点（$B_1\text{--}B_N$），得到基础拓扑 **Fig. 6(a)**。
5. **关键优化 — 省略初始两基石相（Fig. 6(b)）**：在 Fig. 6(a) 中，唯有 $(V_{\text{out}}, V_{\text{out}})$ 与 $(V_{\text{in}}, V_{ss})$ 两个初始基石相不产生对降压有用的电荷转移，直接删去即可得到**改进 CSCR 拓扑 Fig. 6(b)**！最终只保留两个基石相：
   - **`D1`**：顶板接 $V_{\text{out}}$，底板接 $V_{ss}$；
   - **`D2`**：顶板接 $V_{\text{in}}$，底板接 $V_{\text{out}}$。
   - 所需移相子核心数 $= 1 + M + N$，单周期总相数 $= 2(1 + M + N)$。

### 2.4 Outphasing 移相合并原理 (Sec. II-C, Fig. 7)
对比 **Fig. 7(a)**（无 Outphasing）与 **Fig. 7(b)**（启用 Outphasing，以 $M=N=2$、5 核为例）：
- 无 Outphasing 时，偶数号中间轨（$B_2, T_2$）仅在偶数时钟拍活跃，奇数号中间轨（$B_1, T_1$）仅在奇数时钟拍活跃，两者在时间上严格互斥；
- 启用 **Outphasing** 后，将相邻的奇/偶逻辑轨合并为同一物理轨（$B_1/B_2 \to B$，$T_1/T_2 \to T$），同时把软充电相的导通持续时间**相对于基石相翻倍（2 拍宽度）**；
- **收益**：在完全不改变任何核间电荷转移顺序与稳态性能的前提下，**中间节点数量减半（$M \to M/2, N \to N/2$），连接至中间节点的软充电开关数量同步减半**！

---

## 3. 稳态数学建模与回转器特性 (Sec. III-A, Eq. 3–9, Fig. 8–10)

**推导假设**：变换器处于稳态；每次电荷转移完全建立（开关电阻忽略）；$V_{ss} = 0$；输出端具有无限大去耦电容（$V_{\text{out}}$ 恒定）。

### 3.1 电荷方程 (Eq. 3–4, Fig. 8)
对 Fig. 6(b) 进行电荷守恒分析，得到适用于**降压与升压**的统一方程：

$$
\frac{q_{\text{out}}}{C_{\text{tot}}} = \frac{M+2}{M+1} V_{\text{in}} - \frac{M+N+4}{(M+1)(N+1)} V_{\text{out}} \tag{3}
$$

$$
\frac{q_{\text{in}}}{C_{\text{tot}}} = \frac{1}{M+1} V_{\text{in}} + \frac{MN+M-2}{(M+1)(N+1)} V_{\text{out}} \tag{4}
$$

- 与常规 SC 完全不同：$q_{\text{in}}$ 与 $q_{\text{out}}$ 不再成固定比例，**不存在 $\text{iVCR}$**；
- 当 $M, N \to \infty$ 时，$q_{\text{out}}/C_{\text{tot}} \to V_{\text{in}}$（**输出电荷几乎恒定，与 $V_{\text{out}}$ 无关**，包括升压区！），而 $q_{\text{in}}/C_{\text{tot}} \to V_{\text{out}}$（与 VCR 成正比），从而实现全范围逼近 $100\%$ 的效率（Fig. 10）。

### 3.2 理想回转器与等效电路模型 (Eq. 5–9, Fig. 9)
当 $M, N \to \infty$ 时，拓扑退化为理想无损**回转器（Gyrator）**，其端口电流仅由另一端口电压决定：

$$
\begin{bmatrix} I_{\text{in}} \\ I_{\text{out}} \end{bmatrix} = \begin{bmatrix} 0 & Y \\ Y & 0 \end{bmatrix} \begin{bmatrix} V_{\text{in}} \\ V_{\text{out}} \end{bmatrix} \tag{5}
$$

对于有限 $M, N$，Fig. 9 给出了带三个等效电阻（$R_A, R_B, R_C$）的完整回转器模型，由 Eq. (3)–(4) 精确推导得：

$$
Y = f_{\text{sw}} C_{\text{tot}} \frac{MN + N + M}{(M+1)(N+1)} \tag{6}
$$

$$
R_A = \frac{-1}{f_{\text{sw}} C_{\text{tot}}} (M+1)(N+1) \tag{7}
$$

$$
R_B = \frac{1}{f_{\text{sw}} C_{\text{tot}}} \frac{(M+1)(N+1)}{M+2} \tag{8}
$$

$$
R_C = \frac{1}{f_{\text{sw}} C_{\text{tot}}} \frac{(M+1)(N+1)}{N+2} \tag{9}
$$

- **频率线性可控性**：尽管恒定 $V_{\text{in}}$ 下变换器表现为电流源，由 Eq. (6) 可知输出电流与开关频率 $f_{\text{sw}}$ 严格成正比——**这正是本课题通过调制 $f_{\text{sw}}$ 直接生成音频电流的物理基石！**
- **$M$ 与 $N$ 的非对称权重**：当 $\text{VCR} < 0.5$（降压比大于 $2:1$）时，$V_{\text{in}} - V_{\text{out}} > V_{\text{out}} - V_{ss}$，顶侧充放电损耗占比更大，故 **$M$ 更关键**；当 $\text{VCR} > 0.5$（含升压）时，**$N$ 更关键**。

---

## 4. 非理想损耗与功率密度优化 (Sec. III-B ~ III-D, Fig. 11–12)

### 4.1 有限开关电阻与电荷转移完成度 (Sec. III-B, Fig. 11)
常规 SC 可用 FSL（电容等效为理想电压源）解析近似开关损耗，但 CSCR 的核心正是大幅变化的电容电压，因此**不存在封闭形式 FSL 近似**，必须依赖数值仿真。
以 $M=N=16, \text{VCR}=2:1$ 为例（Fig. 11）：
| 总开关电导 | 电荷转移完成度 | 归一化损耗 | 结论 |
| :--- | :---: | :---: | :--- |
| $G_{\text{tot}}$（基准） | $99.93\%$ | $5.6\%$ | 接近完全建立，逼近理想效率 |
| $G_{\text{tot}}/4$ | $81\%$ | $8.1\%$ | 效率开始明显下滑 |
| $G_{\text{tot}}/16$ | $30\%$ | $35.5\%$ | **效率崩溃**——开关必须按近乎完全建立来定尺！ |

### 4.2 外在损耗与寄生电容自然软充电 (Sec. III-C)
- **巨大优势**：观察 Fig. 7(b)，CSCR 中**顶板与底板节点天然都经历软充电过程**，因此附着在两极板上的寄生电容（如 $C_{BP}$）同步被软充电，寄生耦合损耗不再像常规片上 SC 那样成为主导瓶颈；
- 外在损耗主要剩下**晶体管栅极驱动损耗 $P_{\text{trans}} \propto G'_{\text{tot}}$** 与**静态泄漏损耗 $P_{\text{leak}} \propto G'_{\text{tot}} / f_{\text{sw}} \propto G'_{\text{tot}} / P_D$**。

### 4.3 本征能量损耗与功率密度优化律 (Sec. III-D, Eq. 10–15, Fig. 12)
因输出电荷基本恒定，目标功率密度 $P_D$ 直接钉死了所需开关频率：

$$
f_{\text{sw}} \propto P_D \tag{10}
$$

在 $M = N$ 且完全建立假设下，由回转器模型得单周期**本征能量损耗（Intrinsic Energy Loss）**：

$$
E_{\text{int}} = \frac{C_{\text{tot}}}{M+1} \left( V_{\text{in}}^2 - 2 V_{\text{out}} \frac{M+2}{M+1} (V_{\text{in}} - V_{\text{out}}) \right) \tag{11}
$$

保持最优电荷建立度（即 $RC \cdot f_{\text{sw}} \cdot p \approx \text{const}$）给出近似关系：

$$
\frac{M^2}{G'_{\text{tot}}} \propto \frac{1}{f_{\text{sw}}} \quad \Longrightarrow \quad E_{\text{int}} \propto \sqrt{\frac{P_D}{G'_{\text{tot}}}} \tag{12–13}
$$

数值优化揭示出 **3 个工作区间（Fig. 12）**：
1. **低功率密度区（泄漏主导）**：$G'_{\text{tot}} \propto P_D$，$P_N, M \propto 1$（Eq. 14），本征损耗与泄漏损耗平衡，达到**效率天花板**；
2. **高功率密度区（驱动主导）**：$P_N, G'_{\text{tot}} \propto P_D^{1/3}$，$M \propto P_D^{-1/3}$（Eq. 15），总损耗按功率密度的立方根增长，与常规 SC 标度律一致；在此前两区间内，$P_{\text{int}}$ 约恒占总损耗的 $65\%$（Fig. 12(b)）；
3. **极高功率密度第三区间（本课题核心依据！）**：当 $M$ 持续缩小时，大 $M$ 近似失效，$P_{\text{int}}$ 占比见顶，**数值优化表明 $M = 4$ 是效率–功率密度折中的最优值（"the presented topology with $M=4$ has the best efficiency–power–density tradeoff"）**！这也直接解释了任务书 AP3 选择 $M=N=4$ 的深层原因。

---

## 5. 28-nm CMOS 原型实现与实测基准 (Sec. IV–V, Fig. 13–18, Table I)
- **参数**：28-nm CMOS，$M=N=32$，$1+M+N=65$ 个移相核；启用 Outphasing 后仅需 **16 条顶轨 + 16 条底轨**；外部 $F_{\text{CLK}}$ 经非交叠时钟发生器分频产生 **130 相**控制信号；
- **开关与自举**：采用两管堆叠薄栅氧晶体管支持 $V_{\text{in}}=2\text{ V}$；每个核配 4 个 $3\text{ pF}$ 自举电容（$TP_p/TP_m, BP_p/BP_m$），在极板连接 $V_{\text{out}}$ 时由外部 $V_{\text{outp}}(+1\text{ V})$ 与 $V_{\text{outm}}(-0.85\text{ V})$ 轨补电；中间轨开关需双向阻断正负 $V_{DS}$，采用**三态缓冲器（Tristate Buffers）**驱动；
- **电容与面积**：$9.5\text{ nF}$ MOM + 厚栅氧 MOS（高阻偏置 $V_{\text{bias}}=3\text{ V}$）+ $780\text{ pF}$ 自举电容，总面积 $1.05\text{ mm}^2$；
- **实测性能（$V_{\text{in}}=2\text{ V}$）**：
  - $F_{\text{CLK}}=20\text{ MHz}$ 时输出约 $3\text{ mA}$，电流随 $F_{\text{CLK}}$ 严格线性缩放（Fig. 15）；
  - 峰值效率 **$93\%$**（$V_{\text{out}}=1.65\text{ V}$，$P_D = 4.6\text{ mW/mm}^2$）；
  - **单拓扑高效范围**：$\eta > 90\%$ 覆盖 $0.9\text{--}2.03\text{ V}$（VCR 跨度 $0.56$），$\eta > 80\%$ 覆盖 $0.43\text{--}2.13\text{ V}$（VCR 跨度 $0.85$，刷新全集成 SC 纪录）。
