/**
 * style.js — 配色、明暗主题、面积色带、图层样式表达式、高德瓦片 URL（全部收口）
 *
 * 约定：本模块是**纯函数模块**，不触碰 DOM、不触碰 MapLibre 实例，
 *      因此可以在 Node 下直接 import 做单元测试。
 *      所有颜色 / 瓦片 URL / 透明度阈值都只在本文件出现一次。
 *
 * 底图：高德 AutoNavi（GCJ-02）。数据已在 `export_web_data.py` 导出阶段预纠偏为 GCJ-02，
 *      前端零纠偏、零反算（参见 DESIGN.md §8.6）。
 */

/** 高德开放平台申请的 key（可不填，瓦片一般可直连；正式上线建议填写以合规） */
export const AMAP_KEY = '';

/** 高德瓦片子域 {s} 取 1..4 */
export const AMAP_SUBDOMAINS = ['1', '2', '3', '4'];

const AMAP_KEY_PARAM = AMAP_KEY ? `&key=${encodeURIComponent(AMAP_KEY)}` : '';
const AMAP_TILE_BASE = `https://wprd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scl=1${AMAP_KEY_PARAM}`;

/** 两套高德栅格瓦片模板（同源 GCJ-02）：road = 路网+注记（style=7），satellite = 卫星影像（style=6） */
export const AMAP_TILES = {
  road: `${AMAP_TILE_BASE}&style=7&x={x}&y={y}&z={z}`,
  satellite: `${AMAP_TILE_BASE}&style=6&x={x}&y={y}&z={z}`,
};

/**
 * 把 `{s}` 展开成 4 个子域 URL。
 * 注意：MapLibre 的栅格图层**不解析 `{s}` 占位符**（只解析 {z}/{x}/{y}/{ratio}），
 * 直接给模板会让请求打到 `wprd0{s}.is.autonavi.com` 这种不存在的主机上。
 * MapLibre 会用 `tiles` 数组按 z/x/y 哈希选一个 URL，等价于子域轮换。
 */
export function amapTileUrls(kind) {
  const template = AMAP_TILES[kind] || AMAP_TILES.road;
  return AMAP_SUBDOMAINS.map((s) => template.replace('{s}', s));
}

/**
 * 两级回退的候选顺序（§8.6）：
 *   亮色主题首选路网，暗色主题首选卫星；1.5s 未回或瓦片错误累计 3 次即换下一个候选；
 *   候选耗尽 → 隐藏底图、纯色背景、不再重试。
 */
export const BASEMAP_CHAIN = {
  light: ['road', 'satellite'],
  dark: ['satellite', 'road'],
};

/** 首选底图 1.5 秒超时（DESIGN.md §8.6） */
export const TILE_TIMEOUT_MS = 1500;
/** 瓦片 4xx/5xx 累计次数上限 */
export const TILE_ERROR_LIMIT = 3;

/** 版权标注：强制常驻（使用高德瓦片服务的许可要求） */
export const ATTRIBUTION = {
  text: '© 高德地图 AutoNavi',
  href: 'https://www.amap.com/',
};

/** 降级后的纯色背景 */
export const BG_COLOR = {
  light: '#F5F5F3',
  dark: '#1A1A1A',
};

/** 功能 5 类色板（地块底图，§8.1）：填充统一 0.60 半透明 */
export const FUNC_STYLE = {
  1: { name: '住宅', fill: '#E8A33D', stroke: '#B87A22' },
  2: { name: '商业', fill: '#D9534F', stroke: '#A83A36' },
  3: { name: '工业', fill: '#8B6BB1', stroke: '#6A4E8C' },
  4: { name: '交通', fill: '#5B8FF9', stroke: '#3D6FD4' },
  5: { name: '公共管理与服务', fill: '#52A67B', stroke: '#3B7F5C' },
};

/** 功能编码顺序（图例顺序，§2.1 表格） */
export const FUNC_CODES = [1, 2, 3, 4, 5];

/** 面积色带 6 档顺序色阶（§8.5）：暗色主题反转明度，越大越亮 */
export const AREA_RAMP = {
  light: ['#EDF3F8', '#C6DBEF', '#9ECAE1', '#6BAED6', '#3182BD', '#08519C'],
  dark: ['#45566A', '#6C89A0', '#8FB8D4', '#B4D4E8', '#D6E9F5', '#F0F8FD'],
};

/** 地块填充 / 描边不透明度（§8.1、§8.3） */
export const BLOCK_OPACITY = {
  light: { overview: 0.6, dim: 0.12, highlight: 0.85, lineOverview: 0.5, lineDim: 0.12 },
  dark: { overview: 0.5, dim: 0.1, highlight: 0.85, lineOverview: 0.55, lineDim: 0.12 },
};

/** 各主题的通用色（背景、描边、建筑点描边、提示文字） */
export const THEME_TOKENS = {
  light: {
    bg: BG_COLOR.light,
    blockLine: 'rgba(255,255,255,0.55)',
    // 亮色底图上 L1/L2 是极浅的蓝白，若再描白边就完全看不见 → 用暗色细描边提升可辨性
    circleStroke: 'rgba(31,36,48,0.45)',
    highlight: '#3B6CF6',
    dark: false,
  },
  dark: {
    bg: BG_COLOR.dark,
    blockLine: 'rgba(0,0,0,0.45)',
    circleStroke: '#F2F6FF',
    highlight: '#6B93FF',
    dark: true,
  },
};

/** 「多样混合型」没有主导形态，用中性强调色（§8.4 中它不属于任何一类形态色） */
export const DIVERSE_COLOR = { light: '#3B6CF6', dark: '#6B93FF' };

/** 建筑点半径（双通道编码：建筑只用「面积色带」这一个视觉通道，故半径固定） */
export const CIRCLE_RADIUS = 4.5;

/** 聚焦时的相机参数 */
export const CAMERA = {
  morphZoom: 11.2,
  morphDuration: 1200,
  configDuration: 1000,
  blockDuration: 900,
  blockMaxZoom: 17,
  fitPadding: 64,
  blockPadding: 96,
};

// ---------------------------------------------------------------------------
// 面积色带（数据驱动：断点来自 stats.json 的 area_breaks，绝不硬编码）
// ---------------------------------------------------------------------------

/**
 * 生成 MapLibre `interpolate` 表达式。
 *
 * 为什么不是简单地 [断点, 档色] 一一对应：`interpolate` 对首尾之外的输入会**夹紧**到端点色，
 * 于是「< 50 m²」这一档的颜色永远不会出现（L1 被 L2 顶掉），"6 档可辨" 就不成立。
 * 这里在每个断点两侧留 ±10% 档宽的平滑过渡带，档内保持该档的精确色值，
 * 既满足 §8.5「用 interpolate、断点之间平滑过渡」，又保证 6 档颜色都能真实出现。
 *
 * @param {number[]} breaks 升序断点（stats.json.area_breaks）
 * @param {'light'|'dark'} theme
 */
export function areaColorExpression(breaks, theme = 'light') {
  const colors = AREA_RAMP[theme] || AREA_RAMP.light;
  const stops = [0, colors[0]];
  for (let i = 0; i < breaks.length; i += 1) {
    const b = breaks[i];
    const prev = i === 0 ? 0 : breaks[i - 1];
    const band = Math.max(1, (b - prev) * 0.1);
    stops.push(round2(b - band), colors[i], round2(b + band), colors[i + 1]);
  }
  return ['interpolate', ['linear'], ['get', 'area'], ...stops];
}

/** 面积档位的中文标签（图例刻度显示真实 m²） */
export function areaLegendItems(breaks, theme = 'light') {
  const colors = AREA_RAMP[theme] || AREA_RAMP.light;
  const fmt = (n) => Number(n).toLocaleString('en-US');
  const labels = [`< ${fmt(breaks[0])}`];
  for (let i = 0; i < breaks.length - 1; i += 1) labels.push(`${fmt(breaks[i])} – ${fmt(breaks[i + 1])}`);
  labels.push(`≥ ${fmt(breaks[breaks.length - 1])}`);
  return labels.map((label, i) => ({ label, color: colors[i] }));
}

/** 单个面积值落在第几档（0..5），用于 hover 文案与自测 */
export function areaLevelOf(area, breaks) {
  let level = 0;
  while (level < breaks.length && area >= breaks[level]) level += 1;
  return level;
}

// ---------------------------------------------------------------------------
// 图层样式表达式
// ---------------------------------------------------------------------------

/** overview：地块按功能 5 类着色（§8.1） */
export function funcFillExpression() {
  const expr = ['match', ['get', 'func_code']];
  for (const code of FUNC_CODES) expr.push(code, FUNC_STYLE[code].fill);
  expr.push('#9AA4B2');
  return expr;
}

export function funcStrokeExpression() {
  const expr = ['match', ['get', 'func_code']];
  for (const code of FUNC_CODES) expr.push(code, FUNC_STYLE[code].stroke);
  expr.push('#7C8698');
  return expr;
}

/** 聚焦某构型时，高亮地块用其主导类型（morph_type）对应的形态色（§8.4） */
export function morphColorOf(morphType, types) {
  for (const key of Object.keys(types || {})) {
    if (types[key].morph_type === Number(morphType)) return types[key].color;
  }
  return null;
}

/**
 * 高亮地块的填充色表达式：按 dom_type 取形态色；diverse（dom_type=0）用中性强调色。
 * @param {object} types types.json
 * @param {'light'|'dark'} theme
 */
export function highlightColorExpression(types, theme = 'light') {
  const expr = ['match', ['get', 'dom_type']];
  for (const key of Object.keys(types || {})) {
    expr.push(Number(types[key].morph_type), types[key].color);
  }
  expr.push(theme === 'dark' ? DIVERSE_COLOR.dark : DIVERSE_COLOR.light);
  return expr;
}

/** 构件型筛选表达式：diverse 必须同时满足 shannon > 0（无建筑地块也是 dom_type=0） */
export function configFilter(key) {
  if (key === 'diverse') {
    return ['all', ['==', ['get', 'dom_type'], 0], ['>', ['get', 'shannon'], 0]];
  }
  return ['==', ['get', 'dom_type'], Number(key)];
}

/** 永不命中的过滤表达式（用于「隐藏」某图层，避免改 layout visibility 造成闪烁） */
export const FILTER_NONE = ['==', ['get', 'morph_type'], -1];

/** 瓦片 URL 与主题的映射（收口点）：返回 MapLibre raster source 可直接用的 tiles 数组 */
export function basemapTiles(kind) {
  return { tiles: amapTileUrls(kind) };
}

function round2(n) {
  return Math.round(n * 100) / 100;
}
