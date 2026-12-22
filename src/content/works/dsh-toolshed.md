---
title: 'dsh-toolshed —— DSH 工具棚（已并入 LifeHud 2.0）'
description: 'DeepSeek Harness 的工具面管理插件：把 MCP 服务、Skills、已归档会话与宿主机重启收进一个侧栏入口；已于 2026-12-10（v2.9.1-final）归档并物理并入 dsh-lifehud 2.0.0。'
pubDate: 2026-11-18
updatedDate: 2026-12-10
tags: ['DSH', 'Plugin', 'TypeScript', 'MCP']
repoUrl: 'https://github.com/z1lyA/dsh-toolshed'
heroImage: ../../assets/works/dsh-toolshed.jpg
---

> **归档说明（2026-12-10，`v2.9.1-final`）**：本项目全部功能已物理并入 [dsh-lifehud 2.0.0](/works/lifehud/)。原数据目录（`~/.dsh/skills`、`~/.dsh/session-admin`、profile 的 `cordis.patch.yml`）一行未动。

## 它解决什么问题

DeepSeek Harness（DSH）的日常维护分散在好几个地方：改 MCP 要翻 `cordis.patch.yml`、删归档会话要进 `dsh-session-admin`、管理技能要开文件管理器、改完 Host 代码还得手动找进程重启。

`dsh-toolshed`（Fork 自 `functy23/dsh-mcp-studio`）把四件高频操作统一收进一个侧栏入口：

| 模块 | 能力 |
|---|---|
| **技能（Skills）** | 查看 / 编辑 / 启停 / 删除技能，支持从 GitHub 仓库导入与打开本地目录（`~/.dsh/skills` / `~/.agents/skills`） |
| **插件（Plugins）** | 第三方 npm bundle 清单、安装（带两轮审批）、启停、检查更新与卸载，官方插件分流至官方入口 |
| **归档（Archive）** | 复用 `dsh-session-admin` 能力：批量取消归档、先 dry-run 再永久删除、待删除队列 |
| **MCP** | 增删改 MCP 行、开关、连通性 check、跨 scope 复制与导入，写回 `cordis.patch.yml` 时保留注释与顺序 |
| **宿主机重启** | 重启前先探测运行中的会话、排队输入与后台任务，列出「会被中断什么」后再执行 |

## 为什么最终并入 LifeHud

工具页和个人工作台都是高频使用的 DSH 扩展，拆成两个插件会导致侧栏多占一个入口、Host 路由各维护一套。于是在 `v2.9.1-final` 封版归档，将四个 TS/TSX 工具页与 esbuild 构建链整体迁入 [dsh-lifehud 2.0.0](/works/lifehud/) 的顶部 Tab 栏，数据路径完全保持原位。

## 仓库

[github.com/z1lyA/dsh-toolshed](https://github.com/z1lyA/dsh-toolshed) — MIT，已归档（`v2.9.1-final`），新功能请移步 [dsh-lifehud](https://github.com/z1lyA/dsh-lifehud)。
