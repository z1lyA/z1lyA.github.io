---
title: 'NowTree —— 本地优先的 GTD 桌面应用'
description: '用 Tauri + React 构建的跨平台事务管理工具。数据存本地 SQLite，Inbox 零打扰，已发布 v1.0.0。'
pubDate: 2026-07-26
tags: ['Tauri', 'Rust', 'React', 'GTD']
repoUrl: 'https://github.com/z1lyA/NowTree'
heroImage: ../../assets/icons/nowtree-icon.png
---

> **零依赖、纯本地、数据自托管** —— 任务存本地 SQLite，跨平台打包，所有功能不连网也能用。

## 这是什么

一个轻量级 GTD（Getting Things Done）桌面应用。核心思路：**任务进 Inbox 后由人主动整理，不自动归类**，避免「系统替你决定」的隐性打扰。

## 技术栈与关键决策

- **Tauri 2** — 选型理由：Rust 内核 + 系统 WebView，体积比 Electron 小一个数量级（打包 ~6MB），启动 < 200ms。
- **React + TypeScript** — UI 层，组件化方便后续接入 AI 模块。
- **SQLite (本地)** — 任务数据存 `~/.nowtree/data.db`，跨设备靠手动备份（local-first 哲学）。
- **状态机而非优先级魔法** — 任务在 `Inbox / Active / Completed` 三态间流转，**系统永不自动把任务推进 Next Actions**，整理权完全在人。

## 已发布内容

### （v1.0.0）

- Inbox / Next Actions / Projects / Waiting / Someday 五区
- 任务字段：title、notes、deadline、priority
- 批量操作、排序、回收站

## 路线图（已规划未做）

- 主题（深/浅/跟随系统）
- AI 整理（Inbox 自动分类、周报月报）
- 多设备同步（暂不做云端，倾向 WebDAV）

## 仓库

[github.com/z1lyA/NowTree](https://github.com/z1lyA/NowTree) — v1.0.0 已发布，欢迎 Star / Issue。