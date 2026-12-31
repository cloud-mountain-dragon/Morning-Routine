---
id: "03-butzen-2016-2017-soft-charging-foundations"
title: "Butzen 2016 (SPCR) & 2017 (SO/MSC) - 软充电前导概念速览"
ap: "AP1"
category: "文献精读"
source: "N. Butzen & M. Steyaert, IEEE JSSC Dec. 2016 (SPCR) & Dec. 2017 (SO/MSC)"
updatedAt: "2026-12-27"
order: 3
tags: ["SPCR", "Stage Outphasing", "MSC", "Soft-Charging", "Butzen 2016", "Butzen 2017"]
---

# Butzen 2016 (SPCR) & 2017 (SO/MSC) — 软充电三部曲前导概念速览

> **阅读策略**：本笔记聚焦两篇前导论文如何构建**高级多相软充电（Advanced Multiphasing, AM）**的思想底座，并自然演化出 2019 年的 CSCR；按计划跳过晶体管级泄漏解析公式细节。

---

## 1. Butzen & Steyaert (JSSC 2016) — 可扩展寄生电荷再分配 (SPCR)

> **出处**：N. Butzen & M. S. J. Steyaert, *"Scalable Parasitic Charge Redistribution: Design of High-Efficiency Fully Integrated Switched-Capacitor DC–DC Converters,"* IEEE JSSC, vol. 51, no. 12, pp. 2843–2853, Dec. 2016.

### 1.1 问题背景：底板寄生电容 $\alpha_{BP}$ 锁死效率天花板 (Sec. I, Eq. 1)
传统全集成 SC 变换器在低功率密度下的最大理论效率受飞跨电容底板寄生比 $\alpha_{BP} = C_{BP}/C_{\text{fly}}$ 严格限制：

$$
\eta_{\max} = \frac{1}{1 + \sqrt{\alpha_{BP} K_{BP} K_c}} \tag{2016, Eq. 1}
$$

常规时间交错（Time Interleaving, TI）虽能将核心拆分以压低输出电压纹波，但每个子核的底板仍直接由 $V_H / V_L$ 硬充放电，**底板寄生损耗分毫不减**（Fig. 2）。

### 1.2 SPCR 核心思想：核间多级绝热寄生电荷再分配 (Sec. II-B, Fig. 3–4, Eq. 2–3)
- 为每个移相核心引入专用的**底板充电态（BP Charging）**与**底板放电态（BP Discharging）**，并在 $V_L$ 与 $V_H$ 之间设定 $CRS$（Charge Redistribution Steps）个中间电平；
- 每个时钟沿，处于充电态的核心与高一级放电态核心短接底板节点，通过电荷平均完成一次近似绝热传递；各中间电平无需初始化即可自动均匀分布在 $V_L$ 与 $V_H$ 之间；
- 最终电源仅需补足最高一级的小步长电荷，底板损耗严格降低 $CRS + 1$ 倍：

$$
P_{\text{BP,SPCR}} = \frac{P_{\text{BP,regular}}}{CRS + 1}, \qquad \text{需满足核心数约束 } N \ge CRS + 1 \tag{2016, Eq. 2–3}
$$

- **工程折中与实测**：引入专用电荷再分配状态会缩减常规功率管占空比至 $D = \frac{N - CRS}{2N}$（增大 FSL 损耗），且再分配晶体管（CRT）与静态泄漏构成新的优化边界。40-nm CMOS $1:2$ 闭环原型实测达 **$94.6\%$** 峰值效率。
- **对 2019 CSCR 的铺垫**：首次验证了“利用多移相子核 + 电荷再分配母线自动生成等距中间电压轨、无需额外控制与初始化”的可行性。

---

## 2. Butzen & Steyaert (JSSC 2017) — 级间移相 (SO) 与多相软充电 (MSC)

> **出处**：N. Butzen & M. S. J. Steyaert, *"Design of Soft-Charging Switched-Capacitor DC–DC Converters Using Stage Outphasing and Multiphase Soft-Charging,"* IEEE JSSC, vol. 52, no. 12, pp. 3132–3141, Dec. 2017.

### 2.1 从“软充寄生电容”跨越到“软充飞跨电容本身” (Sec. I–II)
在固定变比 $N:1$ Dickson 拓扑中，相邻级飞跨电容间直接硬转移电荷 $q$ 会产生电荷共享损耗 $P_{cs} \propto q^2 / C_k$（2017, Eq. 1）。文章将 2016 年的多移相核交互概念抽象为**高级多相（Advanced Multiphasing, AM）**，提出两种直接压缩 $P_{cs}$ 的核心机制：

1. **级间移相（Stage Outphasing, SO — Sec. II-B, Fig. 5–7）**：
   - 将每一级拆分为反相运行的 2 个子单元，并令相邻两级之间移相 **$90^\circ$**；
   - 单个单元在充/放电期间先后与相邻级的 2 个子单元对接，将电荷转移拆成等量两步（$q_1 = q_2 = q/2$），且每次对接都发生在**电压最接近的单元之间**；
   - **收益**：**不增加任何额外功率晶体管**，即令电荷共享损耗减半（等效片上飞跨电容密度翻倍！）：
     $$P_{cs,\text{SO}} \propto \frac{q^2}{2 C_k} \tag{2017, Eq. 4}$$

2. **多相软充电（Multiphase Soft-Charging, MSC — Sec. II-C, Fig. 8–10）**：
   - 将级间中间节点进一步拆分为 $M$ 条等距电位轨 $(k,1)\text{--}(k,M)$，每级拆为 $M$ 个移相 $360^\circ/M$ 的单元，令电荷共享损耗降低 $M$ 倍（$P_{cs} \propto q^2 / (M C_k)$，Eq. 5）；
   - **SO + MSC 联合使用**：软充电总步数达 $S = 2M$，电荷共享损耗降低 $S$ 倍：
     $$P_{cs,\text{SO+MSC}} \propto \frac{q^2}{2M C_k} = \frac{q^2}{S C_k} \tag{2017, Eq. 6}$$

### 2.2 全拓扑效应与折中 (Sec. II-D, Fig. 11–12)
- 固定直流端口边界（首级接 $V_{\text{in}}-V_{\text{out}}$、末级接 $V_{\text{out}}-V_{ss}$）无法与另一电容配对，故仍为硬充；其余 $2(N-2)$ 次电容间转移损耗均缩减 $S$ 倍，使 SSL 拓扑因子降至：
  $$K_{c,\text{sc}} = \frac{N-1}{N^2}\left(1 + \frac{N-2}{S}\right) \tag{2017, Eq. 9}$$
- 代价在于 MSC 需增设中间轨开关，导致 FSL 开关拓扑因子 $K_s$ 随 $\sqrt{M}$ 增长（Eq. 10），因此 $M$ 存在随 VCR 与功率密度变化的最优值。3:1 Dickson 原型实测达到 **$1.1\text{ W/mm}^2$ 功率密度 @ $82\%$ 效率**。

---

## 3. 三部曲演进主线：2016 → 2017 → 2019 CSCR

| 年份与论文 | 软充电对象 | 关键机制 | 核心数学收益 | 遗留局限 / 下一步演进 |
| :--- | :--- | :--- | :--- | :--- |
| **2016 (SPCR)** | 底板寄生电容 $C_{BP}$ | 核间寄生电荷再分配母线（$CRS$ 步） | $P_{BP}$ 降低 $CRS+1$ 倍 | 仅解决低功率密度寄生上限，未改变飞跨电容 SSL 损耗与固定变比 |
| **2017 (SO/MSC)** | 固定变比级间 $C_{\text{fly}}$ | 级间移相（SO）+ 多相中间轨（MSC） | $P_{cs}$ 降低 $S$ 倍，等效 $C_{\text{fly}}$ 密度倍增 | 仍受限于固定有理数变比（如 3:1 Dickson），宽 VCR 仍需 Gearbox |
| **2019 (CSCR)** | 跨全摆幅（$0 \leftrightarrow V_{\text{in}}$）的 $C_{\text{fly}}$ 及寄生电容 | 顶/底独立多相软充电 + 基石相 D1/D2 + Outphasing | 消除 iVCR，形成频率可控**回转器**，单拓扑宽 VCR 高效 | 复杂度与开关数量高 → 2023–2024 RCSC / PMT / 级联，以及本课题 **$M=N=4$ 精简音频端级** |
