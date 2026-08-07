---
title: '历史与未来土地利用对生境质量的响应特征（InVEST 模型）'
description: '基于 InVEST 生境质量模块，评估现状与未来土地利用情景下的生境质量，并通过栅格运算与贡献率分析揭示 LUCC 对生境的驱动机制。'
pubDate: 2023-11-28
tags: ['InVEST', '生境质量', '土地利用', 'LUCC', '课程作业']
---

## 背景

生境质量（Habitat Quality）是衡量区域生物多样性支撑能力的重要指标。本文记录如何用 **InVEST 模型**评估**现状（2020）与未来（2030）**两种土地利用情景下的生境质量，并进一步分析土地利用变化（LUCC）对生境质量的响应机制。

---

## 一、准备威胁源（现状 + 未来）

### 1.1 重分类提取威胁源

- 对土地利用（LUCC）栅格进行**重分类**：威胁源赋值为 `1`，其他（含 NoData）赋值为 `0`。
- 一次执行一个威胁源，保持清晰可控。

![重分类提取威胁源](../../assets/notes/invest-habitat-quality-lucc/01.webp)

### 1.2 导出与路径规范

- 导出威胁源栅格时，**路径与文件名使用全英文**，避免工具读取失败。

![导出威胁源](../../assets/notes/invest-habitat-quality-lucc/02.webp)
![导出命名示例](../../assets/notes/invest-habitat-quality-lucc/03.webp)

### 1.3 构建威胁源参数表（CSV）

- 建立威胁源 CSV 文件，参数（半衰期、权重、衰减类型等）**参考文献**设定。

![威胁源 CSV 输入路径](../../assets/notes/invest-habitat-quality-lucc/04.webp)

### 1.4 未来 LUCC 威胁源

- 对未来土地利用数据重复上述重分类流程，得到**未来情景威胁源**并补充路径。

![未来威胁源重分类](../../assets/notes/invest-habitat-quality-lucc/05.webp)

## 二、InVEST 生境质量评价

- 打开 InVEST 的 **Habitat Quality** 模块，提前建好空白文件夹存放结果。
- 输入各文件（土地利用、威胁源、敏感性表等），**半饱和常数（half-saturation）默认 0.05**。
- 运行结束后打开工作空间查看结果；输出的生境质量栅格可导入 ArcGIS 进一步分析。

![InVEST 生境质量模块](../../assets/notes/invest-habitat-quality-lucc/06.webp)
![输出结果](../../assets/notes/invest-habitat-quality-lucc/07.webp)

## 三、LUCC 对生境质量的响应机制

### 3.1 土地利用转移矩阵（栅格运算）

- 公式：`2020LUCC * 10 + 2030LUCC`
- 原理：将上一年份 LUCC × 10（提升到十位），再加下一年份 LUCC（个位），新数值的**十位 = 旧地类，个位 = 新地类**，由此可解析变化方向与变化面积。

![转移面积计算](../../assets/notes/invest-habitat-quality-lucc/08.webp)
![转移矩阵结果](../../assets/notes/invest-habitat-quality-lucc/09.webp)

### 3.2 生境质量变化制图

- 用 `Raster Calculator` 计算两期生境质量之差，得到**生境质量变化程度**栅格。

![生境质量变化计算](../../assets/notes/invest-habitat-quality-lucc/10.webp)

### 3.3 贡献率分析（Excel）

- 导出结果：先转为工作表，再导出为表格。
- 在 Excel 中按"不同 LUCC 变化类型"统计对应的生境质量变化，计算各类变化的**生境质量贡献率**。

![导出表格](../../assets/notes/invest-habitat-quality-lucc/11.webp)
![Excel 贡献率分析](../../assets/notes/invest-habitat-quality-lucc/12.webp)
![贡献率结果](../../assets/notes/invest-habitat-quality-lucc/13.webp)
![汇总图表](../../assets/notes/invest-habitat-quality-lucc/14.webp)

## 小结

1. **威胁源制备要规范**：全英路径 + 参考文献参数，是保证 InVEST 稳定运行的前提。
2. **半饱和常数 0.05** 是常用默认值，但应结合研究区威胁扩散特征校验。
3. **`LUCC×10 + LUCC` 编码法**是把"变化方向"压进单个栅格值的巧办法，便于转移矩阵分析。
4. 生境质量变化 = 栅格差值，贡献率 = Excel 交叉统计，二者结合可定位主要驱动地类。
