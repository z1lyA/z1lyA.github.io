/**
 * radar.js — ECharts 雷达图（单类型 + 0 基准环）
 *
 * 规定（DESIGN.md §2.6、§8.3、§10）：
 *   ① 10 轴齐全，数值本身就是 z-score（全市均值 0 / 标准差 1），**必须画 0 基准环**；
 *   ② T9 是极端离群型（Area +11.11 / Perimeter +7.96），10 类同图会把其他类型压成一条缝，
 *      因此**只显示选中类型**，并按该类型的量级自动扩展半径（不截断、不压缩）；
 *   ③ 明暗主题两套色值，主题切换时重绘。
 */

/** ECharts 5.x（CDN）。按需加载：只有第一次展开雷达图时才请求，不占首屏关键路径 */
const ECHARTS_CDN = 'https://cdn.jsdelivr.net/npm/echarts@5.5.1/dist/echarts.min.js';

const T = {
  light: {
    label: '#4A5568',
    axis: 'rgba(74,85,104,0.35)',
    split: 'rgba(74,85,104,0.18)',
    zero: '#94A3B8',
    bg: 'transparent',
  },
  dark: {
    label: '#AEB9C9',
    axis: 'rgba(174,185,201,0.35)',
    split: 'rgba(174,185,201,0.16)',
    zero: '#64748B',
    bg: 'transparent',
  },
};

export function createRadar(container, { onReady } = {}) {
  let chart = null;
  let warned = false;
  let deferCount = 0;
  let loading = false;
  let pendingArgs = null;
  let placeholder = null;

  // 占位提示只用一个独立子节点，绝不动 container.textContent
  //（ECharts 的 canvas 是 container 的子节点，清空 textContent 会把图表一起删掉）
  function showPlaceholder(text) {
    if (!placeholder) {
      placeholder = document.createElement('span');
      placeholder.className = 'como-radar-placeholder';
      container.appendChild(placeholder);
    }
    placeholder.textContent = text;
  }

  function clearPlaceholder() {
    if (placeholder) {
      if (placeholder.parentNode) placeholder.parentNode.removeChild(placeholder);
      placeholder = null;
    }
  }

  /** 懒加载 ECharts（失败只记一条 warn，不影响地图与面板） */
  function loadEcharts() {
    if (loading || window.echarts) return;
    loading = true;
    const script = document.createElement('script');
    script.src = ECHARTS_CDN;
    script.async = true;
    script.onload = () => {
      loading = false;
      if (onReady) onReady();
    };
    script.onerror = () => {
      loading = false;
      if (!warned) {
        warned = true;
        console.warn('[CoMo] ECharts CDN 加载失败，雷达图不可用');
      }
      showPlaceholder('雷达图不可用（ECharts 未加载）');
    };
    document.head.appendChild(script);
  }

  function ensure() {
    if (chart) return chart;
    const echarts = window.echarts;
    if (!echarts) {
      if (!loading) {
        loadEcharts();
        if (pendingArgs && !window.echarts) loadEcharts();
      }
      return null;
    }
    chart = echarts.init(container, null, { renderer: 'canvas' });
    return chart;
  }

  /** 轴上半径上限：按选中类型量级自适应（偶数，保证 0 恰好落在一条分隔环上） */
  function axisMaxOf(values) {
    const maxAbs = values.reduce((m, v) => Math.max(m, Math.abs(Number(v) || 0)), 0.5);
    return Math.max(4, Math.ceil((maxAbs + 0.4) / 2) * 2);
  }

  return {
    isAvailable: () => Boolean(window.echarts),
    /**
     * @param {object} arg
     * @param {string} arg.paper 'T1'..'T10'
     * @param {string} arg.name 类型名称
     * @param {string} arg.color 类型色（§8.2）
     * @param {number[]} arg.values 10 个 z-score
     * @param {string[]} arg.featuresCn 10 个中文特征名
     * @param {string} arg.theme 'light' | 'dark'
     * @param {string} [arg.signature] 特征签名文案
     */
    render({ paper, name, color, values, featuresCn, theme = 'light', signature }) {
      pendingArgs = { paper, name, color, values, featuresCn, theme, signature };
      const c = ensure();
      if (!c) {
        // ECharts 正在懒加载：先占位，加载完成后 onReady() 会重绘
        showPlaceholder(loading ? '雷达图加载中…' : '雷达图不可用（ECharts 未加载）');
        return null;
      }
      clearPlaceholder();
      // 容器尚未布局（面板折叠 / 尚未显示）时推迟一帧，避免 ECharts 在 0 尺寸下初始化
      if ((!container.clientWidth || !container.clientHeight) && deferCount < 8) {
        deferCount += 1;
        requestAnimationFrame(() => this.render({ paper, name, color, values, featuresCn, theme, signature }));
        return null;
      }
      deferCount = 0;
      const t = T[theme] || T.light;
      const axisMax = axisMaxOf(values);
      const option = {
        backgroundColor: t.bg,
        animationDuration: 380,
        tooltip: { show: false },
        radar: {
          center: ['50%', '54%'],
          radius: '64%',
          splitNumber: 4,
          indicator: featuresCn.map((label) => ({ name: label, max: axisMax, min: -axisMax })),
          axisName: { color: t.label, fontSize: 10 },
          axisLine: { lineStyle: { color: t.axis } },
          splitLine: { lineStyle: { color: t.split } },
          splitArea: { show: false },
        },
        series: [
          {
            // 0 基准环：z-score 的正负分界，虚线常驻（否则会误读正负）
            type: 'radar',
            silent: true,
            symbol: 'none',
            z: 2,
            lineStyle: { color: t.zero, type: 'dashed', width: 1.2 },
            areaStyle: { opacity: 0 },
            data: [{ value: featuresCn.map(() => 0) }],
          },
          {
            type: 'radar',
            z: 3,
            symbolSize: 4,
            lineStyle: { color, width: 2 },
            itemStyle: { color },
            areaStyle: { color, opacity: 0.18 },
            data: [{ value: values.map((v) => Number(v)), name }],
          },
        ],
      };
      c.setOption(option, true);
      c.resize();
      container.dataset.axisMax = String(axisMax);
      container.dataset.paper = paper || '';
      return { axisMax, signature };
    },
    clear() {
      if (chart) chart.clear();
      delete container.dataset.paper;
      delete container.dataset.axisMax;
    },
    /** ECharts 懒加载完成后重新渲染上一次的参数（面板 invalidateRadar 配合使用） */
    renderPending() {
      if (!window.echarts || !pendingArgs) return null;
      return this.render(pendingArgs);
    },
    resize() {
      if (chart) chart.resize();
    },
    dispose() {
      if (chart) {
        chart.dispose();
        chart = null;
      }
    },
  };
}
