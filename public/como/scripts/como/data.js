/**
 * data.js — 数据访问唯一入口（接口收口点）+ 论文编号映射 + 几何关系推导
 *
 * ① 所有文件读取路径只在本文件出现（BASE）；
 * ② 论文编号 T1..T10 ↔ 数据 morph_type 的映射只在本文件出现；
 * ③ 除 IO 外均为纯函数，可在 Node 下直接 import 做单元测试。
 *
 * 将来若搬到服务器（后端提供 /api/...），只需改 BASE 与本文件实现，其余模块零改动（DESIGN.md §4.1）。
 */

/**
 * 数据请求基址。PROMPT_FRONTEND.md §2 规定用**相对路径** `./data/`：
 * 本地预览与部署到博客 `/como/` 都无需改路径。
 * （DESIGN.md §4.1 曾写 `/como/data/`，以提示词为准。）
 */
export const BASE = './data/';

/**
 * 论文编号 ↔ 数据 morph_type 映射（DESIGN.md §2.3，由论文图 3-5 的建筑数量唯一确定）。
 * 前端一律用 T1..T10 表示论文编号；数据文件里存 morph_type 原值。
 */
export const MORPH_TO_PAPER = {
  7: 'T1',
  10: 'T2',
  3: 'T3',
  9: 'T4',
  2: 'T5',
  1: 'T6',
  5: 'T7',
  8: 'T8',
  6: 'T9',
  4: 'T10',
};

/** 反向映射：'T1' → 7 */
export const PAPER_TO_MORPH = Object.fromEntries(
  Object.entries(MORPH_TO_PAPER).map(([morph, paper]) => [paper, Number(morph)]),
);

/** 论文编号顺序（列表渲染顺序用） */
export const PAPER_ORDER = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10'];

/** 汉字序号（构型条文案里的「类型八主导型」） */
export const CN_NUM = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];

/** 论文编号 → 中文序号：'T8' → '八' */
export function paperToCn(paper) {
  const idx = PAPER_ORDER.indexOf(paper);
  return idx >= 0 ? CN_NUM[idx] : '';
}

/** 论文编号 → morph_type */
export function paperToMorph(paper) {
  return PAPER_TO_MORPH[paper];
}

/** morph_type → 论文编号 */
export function morphToPaper(morphType) {
  return MORPH_TO_PAPER[Number(morphType)] || null;
}

// ---------------------------------------------------------------------------
// IO
// ---------------------------------------------------------------------------

async function getJSON(url, prefetchKey) {
  // index.html 在 HTML 解析阶段就把最大的两份数据请求发出去了（见 __COMO_PREFETCH__），
  // 这里优先复用它，避免重复下载、也把解析时间挪到 CDN 下载的等待窗口里。
  const store = typeof window !== 'undefined' ? window.__COMO_PREFETCH__ : null;
  if (prefetchKey && store && store[prefetchKey]) return store[prefetchKey];
  const res = await fetch(url);
  if (!res.ok) throw new Error(`数据请求失败 ${res.status} ${res.statusText}：${url}`);
  return res.json();
}

/** 地块面（含 has_core / dom_type / shannon） */
export function loadBlocks() {
  return getJSON(`${BASE}blocks.geojson`, 'blocks');
}

/** 核心建筑点（紧凑数组原始 JSON，用 parseCorePoints 解析） */
export function loadCorePoints() {
  return getJSON(`${BASE}core_points.json`, 'corePoints');
}

/** 单类型核心建筑面（懒加载，§2.5：仅在开启「真实轮廓」或下钻地块时请求） */
export function loadFaces(paper) {
  return getJSON(`${BASE}core_faces_${paper}.geojson`);
}

/** 十类元数据 */
export function loadTypes() {
  return getJSON(`${BASE}types.json`);
}

/** 雷达 z-score */
export function loadRadar() {
  return getJSON(`${BASE}radar.json`);
}

/** 概览 / 功能分布 / 构型分布 / 面积断点 */
export function loadStats() {
  return getJSON(`${BASE}stats.json`);
}

/** 首屏所需的全部数据（地块 + 核心点 + 三份 JSON） */
export async function loadAll() {
  const [blocks, coreRaw, types, radar, stats] = await Promise.all([
    loadBlocks(),
    loadCorePoints(),
    loadTypes(),
    loadRadar(),
    loadStats(),
  ]);
  return { blocks, coreRaw, types, radar, stats };
}

// ---------------------------------------------------------------------------
// 纯函数：解析 / 派生
// ---------------------------------------------------------------------------

/**
 * 把 `core_points.json` 的扁平整数数组解析成 GeoJSON Point 要素 + 每类重心 + 每类点数。
 *
 * flat 每 4 个数一组：lon*quant, lat*quant, area(m² 取整), morph_type（§2.6）。
 * 要素带 `idx`（在原数组中的序号），便于下钻时用 setFilter 精确筛选。
 */
export function parseCorePoints(raw) {
  const quant = raw.quant || 1e5;
  const flat = raw.flat || [];
  const features = [];
  const counts = Object.fromEntries(PAPER_ORDER.map((p) => [p, 0]));
  const morphCounts = {};
  const sums = {};
  for (let i = 0, idx = 0; i + 3 < flat.length; i += 4, idx += 1) {
    const lon = flat[i] / quant;
    const lat = flat[i + 1] / quant;
    const area = flat[i + 2];
    const morphType = flat[i + 3];
    const paper = morphToPaper(morphType);
    features.push({
      type: 'Feature',
      id: idx,
      properties: { idx, area, morph_type: morphType, paper_id: paper },
      geometry: { type: 'Point', coordinates: [lon, lat] },
    });
    if (paper) counts[paper] += 1;
    morphCounts[morphType] = (morphCounts[morphType] || 0) + 1;
    const s = (sums[morphType] = sums[morphType] || { lon: 0, lat: 0 });
    s.lon += lon;
    s.lat += lat;
  }
  // 每类重心：该类核心建筑的坐标均值（flyTo 目标，§5.2）
  const centroids = {};
  for (const [morphType, s] of Object.entries(sums)) {
    const paper = morphToPaper(morphType);
    const n = morphCounts[morphType];
    if (paper && n) centroids[paper] = [s.lon / n, s.lat / n];
  }
  return {
    count: features.length,
    quant,
    features,
    counts,
    morphCounts,
    centroids,
  };
}

/**
 * 地块的构型分组键（构型模式下 ②级列表的选项）。
 *
 * ⚠️ 关键：`dom_type === 0` 同时代表「多样混合型」与「无建筑地块」——数据里 28,863 个地块中
 * 有 25,233 个 dom_type=0，而构型统计口径只有 11,289 个多样混合型（DESIGN.md §2.4）。
 * 二者的判别依据是**该地块是否有建筑图**：无建筑地块的 dom_ratio、shannon 均为 0。
 *
 * @returns {string|null} 'diverse' | '1'..'10' | null（无建筑，不进构型统计）
 */
export function configGroupOf(props) {
  if (!props) return null;
  const hasGraph = (props.dom_ratio || 0) > 0 || (props.shannon || 0) > 0;
  if (!hasGraph) return null;
  return props.dom_type ? String(props.dom_type) : 'diverse';
}

/** 构型分组键 → 中文标签（dominant 类型经 §2.3 映射翻译成论文名称） */
export function configLabelOf(key, types) {
  if (key === 'diverse') return { title: '多样混合型', sub: '无主导形态（各地块内无类型占比 > 50%）' };
  const paper = morphToPaper(key);
  const meta = paper ? types[paper] : null;
  if (!meta) return { title: `类型${key}主导型`, sub: '' };
  return {
    title: `类型${paperToCn(paper)}主导型`,
    sub: meta.name_cn,
    paper_id: paper,
    color: meta.color,
  };
}

/** 按分组键统计地块数（应当与 stats.json 的 config_dist 完全一致） */
export function countByConfig(blockFeatures) {
  const out = {};
  for (const f of blockFeatures) {
    const key = configGroupOf(f.properties);
    if (!key) continue;
    out[key] = (out[key] || 0) + 1;
  }
  return out;
}

/** 按构型键取出地块要素（用于 fitBounds 与高亮计数） */
export function featuresByConfig(blockFeatures, key) {
  return blockFeatures.filter((f) => configGroupOf(f.properties) === key);
}

/** GeoJSON 要素集合的经纬度包围盒 → [[minLon, minLat], [maxLon, maxLat]]；空集合返回 null */
export function boundsOfFeatures(features) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  const visit = (coords) => {
    if (typeof coords[0] === 'number') {
      const [x, y] = coords;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      return;
    }
    for (const c of coords) visit(c);
  };
  for (const f of features) {
    if (f && f.geometry && f.geometry.coordinates) visit(f.geometry.coordinates);
  }
  if (!Number.isFinite(x0)) return null;
  return [
    [x0, y0],
    [x1, y1],
  ];
}

/** 单个地块的包围盒 */
export function boundsOfFeature(feature) {
  return boundsOfFeatures([feature]);
}

// ---------------------------------------------------------------------------
// 纯函数：核心建筑点 → 地块 的归属索引
// ---------------------------------------------------------------------------

/**
 * 建立「核心建筑点 → 地块」索引。
 *
 * 为什么需要：`core_points.json` 契约里没有 `block_id`（§2.6），但下钻需要「该地块内
 * 的核心建筑」。用简化后的地块面做点落面（PIP）即可还原归属：12,197/12,249 直接命中，
 * 剩余 52 个因 simplify(0.00005) 的边界内缩落在面外，按**到多边形边界的最短距离**兜底
 * （而不是按质心距离，避免把点判给相邻大地块）。
 *
 * 只在首次下钻时调用一次并缓存（首屏不需要）。
 */
export function buildPointBlockIndex(coreFeatures, blockFeatures) {
  const target = blockFeatures.filter((f) => f.properties && f.properties.has_core === 1);
  const ringsOf = (f) => (f.geometry.type === 'Polygon' ? f.geometry.coordinates : f.geometry.coordinates.flat());
  const blocks = target.map((f) => {
    const rings = ringsOf(f);
    return { id: f.properties.block_id, rings, bbox: bboxOfRings(rings) };
  });

  const index = new Int32Array(coreFeatures.length).fill(-1);
  const pointsByBlock = new Map();
  let viaPip = 0;
  let viaDistance = 0;

  for (let i = 0; i < coreFeatures.length; i += 1) {
    const [x, y] = coreFeatures[i].geometry.coordinates;
    let hit = -1;
    let best = Infinity;
    for (const b of blocks) {
      if (x < b.bbox[0] || x > b.bbox[2] || y < b.bbox[1] || y > b.bbox[3]) continue;
      if (pointInRings(x, y, b.rings)) {
        hit = b.id;
        break;
      }
      const d = distanceToRings2(x, y, b.rings);
      if (d < best) best = d;
    }
    if (hit === -1) {
      // bbox 过滤后仍无命中的点：在**包围盒包含它的候选中**取边界最近者；
      // 若连包围盒都不含（极端情况），退化为全体最近边界。
      let fallbackBest = best;
      let fallbackId = -1;
      for (const b of blocks) {
        const d = distanceToRings2(x, y, b.rings);
        if (d < fallbackBest) {
          fallbackBest = d;
          fallbackId = b.id;
        }
      }
      hit = fallbackId !== -1 ? fallbackId : nearestByBBox(x, y, blocks);
      viaDistance += 1;
    } else {
      viaPip += 1;
    }
    index[i] = hit;
    if (!pointsByBlock.has(hit)) pointsByBlock.set(hit, []);
    pointsByBlock.get(hit).push(i);
  }

  return { index, pointsByBlock, viaPip, viaDistance, blocksWithCore: blocks.length };
}

/** 指定地块内的核心建筑点序号（下钻用） */
export function pointIdxInBlock(pointBlockIndex, blockId) {
  return pointBlockIndex.pointsByBlock.get(Number(blockId)) || [];
}

/** 指定地块内核心建筑覆盖的论文类型（决定懒加载哪几个 core_faces_T*.geojson） */
export function papersInBlock(coreFeatures, idxList) {
  const set = new Set();
  for (const i of idxList) {
    const paper = coreFeatures[i].properties.paper_id;
    if (paper) set.add(paper);
  }
  return [...set];
}

function bboxOfRings(rings) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const ring of rings) {
    for (const [x, y] of ring) {
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  return [x0, y0, x1, y1];
}

function pointInRings(x, y, rings) {
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}

function distanceToRings2(x, y, rings) {
  let best = Infinity;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
      const d = segmentDistance2(x, y, ring[j][0], ring[j][1], ring[i][0], ring[i][1]);
      if (d < best) best = d;
    }
  }
  return best;
}

function segmentDistance2(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  return (px - cx) ** 2 + (py - cy) ** 2;
}

function nearestByBBox(x, y, blocks) {
  let best = Infinity;
  let id = -1;
  for (const b of blocks) {
    const cx = (b.bbox[0] + b.bbox[2]) / 2;
    const cy = (b.bbox[1] + b.bbox[3]) / 2;
    const d = (cx - x) ** 2 + (cy - y) ** 2;
    if (d < best) {
      best = d;
      id = b.id;
    }
  }
  return id;
}
