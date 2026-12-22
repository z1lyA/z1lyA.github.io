---
title: 'z1lyA-kit —— 科研学习技能箱'
description: '一套面向科研与自主学习的 AI Agent 技能集合，覆盖「读论文 → 学方法 → 炼项目」三条主线：论文带读、场景化学习引导、项目炼化。'
pubDate: 2026-08-02
tags: ['AI Agent', 'Skills', '科研']
repoUrl: 'https://github.com/z1lyA/z1lyA-kit'
heroImage: ../../assets/works/z1lya-kit.jpg
---

> 一套可复制到任意 Agent 的技能（skill）集合——把科研学习里反复遇到的任务，沉淀成 Agent 能直接调用的标准流程。

## 这是什么

z1lyA-kit 不是某个单一程序，而是一组 **AI Agent 技能（skill）**：把科研日常中反复出现的任务，固化为 Agent 可以一键调用的标准流程。克隆仓库后，把需要的技能文件夹复制到 Agent 的 skills 目录即可使用（以 WorkBuddy 为例：`~/.workbuddy/skills/`）。

## 包含的三个技能

- **paper-retriever-reading-guide** —— 论文「检索相关文献」+「交互式带读」。逐节渐进交付，并产出五字段速记（针对问题 / 解决方法 / 贡献 / 总结 / 思考）。
- **quick-learn** —— 6 种场景化学习引导：学习阶梯、20% 法则、考官模拟、速查表、资源筛选、费曼学习法。
- **project-distill** —— 把任意代码项目炼化为三份文档：环境配置、项目复盘、面试导论，便于复习与复盘。

## 为什么做这个

科研学习的大量时间花在「重复造流程」上：每篇论文都从头带读，每个项目都从零总结。把这些流程固化成技能，既能保证质量稳定，也能在需要时让 Agent 自动调用，把人从重复劳动里解放出来，专注真正需要判断的部分。

## 安装

```bash
git clone https://github.com/z1lyA/z1lyA-kit.git
cp -r paper-retriever-reading-guide quick-learn project-distill ~/.workbuddy/skills/
```

License：MIT。仓库地址见文末。
