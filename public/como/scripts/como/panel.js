/**
 * panel.js — 悬浮控制面板：两级选择、类型卡片、构型条、雷达容器、返回按钮、概览数字、图例
 *
 * DOM 骨架在 index.html（自包含入口），本模块只负责「按状态渲染 + 把用户动作转成 action」。
 * 所有数字都来自 data（types.json / stats.json），不在代码里硬编码统计值。
 */

import { FUNC_CODES, FUNC_STYLE, areaLegendItems, morphColorOf, DIVERSE_COLOR } from './style.js';
import { configLabelOf, paperToCn } from './data.js';
import { PANEL_MODE, selectedPaper, selectedConfig, focusedBlockId, canGoBack, viewTitle } from './state.js';

export function createPanel({ types, stats, radar, radarData, blockInfo, dispatch }) {
  const el = {
    overview: document.getElementById('panel-overview'),
    scope: document.getElementById('panel-scope'),
    tabs: [...document.querySelectorAll('[data-tab]')],
    list: document.getElementById('panel-list'),
    detail: document.getElementById('panel-detail'),
    detailTitle: document.getElementById('detail-title'),
    detailSub: document.getElementById('detail-sub'),
    detailMeta: document.getElementById('detail-meta'),
    radarBox: document.getElementById('radar-box'),
    radarNote: document.getElementById('radar-note'),
    back: document.getElementById('panel-back'),
    collapse: document.getElementById('panel-collapse'),
    legendBlocks: document.getElementById('legend-blocks'),
    legendArea: document.getElementById('legend-area'),
    legendConfig: document.getElementById('legend-config'),
    faces: document.getElementById('toggle-faces'),
    toast: document.getElementById('toast'),
    title: document.getElementById('panel-title'),
  };

  let lastRadarKey = null;
  let toastTimer = null;

  // 概览区（常驻，§3.2）：数字全部来自 stats.json
  const o = stats.overview;
  el.overview.textContent = `${num(o.blocks)} 地块 · ${num(o.graphs)} 图 · ${num(o.buildings_total)} 全量建筑 · ${num(o.buildings_core)} 核心建筑`;
  el.scope.textContent = `地图展示核心建筑 ${num(o.buildings_core)} 个（分布于 ${num(o.blocks_with_core)} 个地块）；全量 ${num(o.buildings_total)} 栋仅作统计口径`;

  el.tabs.forEach((btn) => {
    btn.addEventListener('click', () => dispatch({ type: 'selectTab', mode: btn.dataset.tab }));
  });
  el.back.addEventListener('click', () => dispatch({ type: 'back' }));
  el.collapse.addEventListener('click', () => dispatch({ type: 'togglePanel' }));
  el.faces.addEventListener('change', () => dispatch({ type: 'toggleFaces', value: el.faces.checked }));

  // ②级列表：事件委托
  el.list.addEventListener('click', (ev) => {
    const item = ev.target.closest('[data-kind]');
    if (!item) return;
    if (item.dataset.kind === 'morph') dispatch({ type: 'selectMorph', paper: item.dataset.value });
    else dispatch({ type: 'selectConfig', key: item.dataset.value });
  });

  function render(state) {
    document.body.classList.toggle('panel-collapsed', Boolean(state.panelCollapsed));
    el.collapse.setAttribute('aria-expanded', String(!state.panelCollapsed));
    el.collapse.textContent = state.panelCollapsed ? '☰' : '⟨';
    el.faces.checked = Boolean(state.showFaces);

    el.tabs.forEach((btn) => {
      const active = btn.dataset.tab === state.panelMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    renderList(state);
    renderDetail(state);
    renderLegend(state);
    el.title.textContent = viewTitle(state, types);
    el.back.disabled = !canGoBack(state);
  }

  // -------------------------------------------------------------------------
  // ②级列表（两级选择：切 Tab 只换列表，地图不动）
  // -------------------------------------------------------------------------
  function renderList(state) {
    const paper = selectedPaper(state);
    const config = selectedConfig(state);
    const blockId = focusedBlockId(state);
    const signature = [
      state.panelMode,
      state.theme,
      state.view.kind,
      paper || '',
      config || '',
      blockId || '',
    ].join('|');
    if (el.list.dataset.signature === signature) return;
    el.list.dataset.signature = signature;
    el.list.textContent = '';

    if (state.panelMode === PANEL_MODE.MORPH) {
      for (const key of ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10']) {
        const meta = types[key];
        if (!meta) continue;
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'como-item';
        item.dataset.kind = 'morph';
        item.dataset.value = key;
        item.setAttribute('role', 'option');
        item.setAttribute('aria-selected', String(key === paper));
        item.classList.toggle('is-active', key === paper);
        item.innerHTML =
          `<span class="como-item__swatch" style="background:${meta.color}"></span>` +
          '<span class="como-item__body">' +
          `<span class="como-item__title">类型${paperToCn(key)} · ${meta.name_cn}</span>` +
          `<span class="como-item__meta">全量 ${num(meta.count_all)} 栋（${meta.share.toFixed(1)}%）  ·  地图展示核心建筑 ${num(meta.count_core)} 个</span>` +
          '</span>';
        el.list.appendChild(item);
      }
    } else {
      for (const g of configGroups()) {
        const info = configLabelOf(g.key, types);
        const color = info.color || (state.theme === 'dark' ? DIVERSE_COLOR.dark : DIVERSE_COLOR.light);
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'como-item';
        item.dataset.kind = 'config';
        item.dataset.value = g.key;
        item.setAttribute('role', 'option');
        item.setAttribute('aria-selected', String(g.key === config));
        item.classList.toggle('is-active', g.key === config);
        item.innerHTML =
          `<span class="como-item__swatch" style="background:${color}"></span>` +
          '<span class="como-item__body">' +
          `<span class="como-item__title">${info.title}</span>` +
          `<span class="como-item__meta">${num(g.count)} 个地块（${g.share.toFixed(1)}%）${info.sub ? `  ·  ${info.sub}` : ''}</span>` +
          '</span>';
        el.list.appendChild(item);
      }
    }
  }

  /** 构型列表：以 stats.json 的 config_dist（14,919 个地块）为准，按数量降序 */
  function configGroups() {
    const total = stats.overview.graphs;
    return Object.entries(stats.config_dist)
      .map(([key, count]) => ({ key, count, share: (count / total) * 100 }))
      .sort((a, b) => b.count - a.count);
  }

  // -------------------------------------------------------------------------
  // 展开区（雷达 / 构型 / 地块）
  // -------------------------------------------------------------------------
  function renderDetail(state) {
    const paper = selectedPaper(state);
    const config = selectedConfig(state);
    const blockId = focusedBlockId(state);

    if (!paper && !config && !blockId) {
      el.detail.hidden = true;
      lastRadarKey = null;
      return;
    }
    el.detail.hidden = false;

    if (paper) {
      const meta = types[paper];
      el.detailTitle.textContent = `类型${paperToCn(paper)} · ${meta ? meta.name_cn : ''}`;
      el.detailSub.textContent = meta
        ? `全量 ${num(meta.count_all)} 栋（${meta.share.toFixed(1)}%）  ·  地图展示核心建筑 ${num(meta.count_core)} 个`
        : '';
      el.detailMeta.textContent = meta ? `特征签名：${meta.signature_cn}` : '';
      el.radarBox.hidden = false;
      el.radarNote.hidden = false;
      const values = radarData && radarData.series ? radarData.series[paper] : null;
      const radarKey = `${paper}|${state.theme}`;
      if (values && radarKey !== lastRadarKey) {
        const res = radar.render({
          paper,
          name: meta ? meta.name_cn : paper,
          color: meta ? meta.color : '#4E79A7',
          values,
          featuresCn: radarData.features_cn,
          theme: state.theme,
        });
        if (res) {
          lastRadarKey = radarKey;
          el.radarNote.textContent = `10 轴 z-score（0 = 全部核心建筑均值，虚线为 0 基准环）；本类半径上限 ±${res.axisMax}（按类型量级自适应，T9 等极端型不被压扁）`;
        } else if (!radar.isAvailable()) {
          el.radarNote.textContent = '雷达图不可用（ECharts 未加载）';
        }
      }
      return;
    }

    el.radarBox.hidden = true;
    el.radarNote.hidden = true;
    lastRadarKey = null;

    if (config) {
      const info = configLabelOf(config, types);
      const count = stats.config_dist[config] || 0;
      el.detailTitle.textContent = info.title;
      el.detailSub.textContent = `${num(count)} 个地块（${((count / stats.overview.graphs) * 100).toFixed(1)}%）`;
      el.detailMeta.textContent = info.sub
        ? `主导形态：${info.sub}`
        : '无单一主导形态（地块内无类型占比 > 50%）';
      return;
    }

    const info = blockInfo ? blockInfo(blockId) : null;
    el.detailTitle.textContent = `地块 #${blockId}`;
    el.detailSub.textContent = info ? `${num(info.coreCount)} 个核心建筑 · 功能：${info.func_cn}` : '';
    el.detailMeta.textContent = info
      ? `主导构型：${info.configLabel}${info.dominant ? `（占比 ${info.dominant}%）` : ''} · 香农多样性 ${info.shannon}`
      : '';
  }

  // -------------------------------------------------------------------------
  // 图例（数据驱动）
  // -------------------------------------------------------------------------
  function renderLegend(state) {
    const theme = state.theme === 'dark' ? 'dark' : 'light';

    el.legendBlocks.textContent = '';
    el.legendBlocks.appendChild(legendTitle('地块 · 5 类功能'));
    for (const code of FUNC_CODES) {
      el.legendBlocks.appendChild(swatch(FUNC_STYLE[code].fill, FUNC_STYLE[code].name));
    }

    const config = selectedConfig(state);
    el.legendConfig.textContent = '';
    if (config) {
      const info = configLabelOf(config, types);
      const color = morphColorOf(config, types) || (theme === 'dark' ? DIVERSE_COLOR.dark : DIVERSE_COLOR.light);
      el.legendConfig.appendChild(swatch(color, `高亮：${info.title}`));
    } else if (selectedPaper(state)) {
      el.legendConfig.appendChild(swatch('rgba(150,150,150,0.35)', '其余地块淡出'));
    }

    el.legendArea.textContent = '';
    el.legendArea.appendChild(legendTitle('建筑 · 占地面积（m²）'));
    for (const item of areaLegendItems(stats.area_breaks, theme)) {
      el.legendArea.appendChild(swatch(item.color, item.label));
    }
  }

  function legendTitle(text) {
    const span = document.createElement('span');
    span.className = 'como-legend__title';
    span.textContent = text;
    return span;
  }

  function swatch(color, label) {
    const span = document.createElement('span');
    span.className = 'como-legend__item';
    const chip = document.createElement('i');
    chip.style.background = color;
    const text = document.createElement('span');
    text.textContent = label;
    span.append(chip, text);
    return span;
  }

  function showToast(message) {
    if (!el.toast) return;
    el.toast.textContent = message;
    el.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.hidden = true;
    }, 2600);
  }

  return {
    render,
    showToast,
    resizeRadar: () => radar.resize(),
    /** ECharts 懒加载完成后调用：清掉雷达缓存键，下一次 render 会真正绘制 */
    invalidateRadar: () => {
      lastRadarKey = null;
    },
  };
}

function num(n) {
  return Number(n).toLocaleString('en-US');
}
