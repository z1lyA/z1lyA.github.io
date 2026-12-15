/**
 * map.js — MapLibre 初始化、图层管理、setFilter、flyTo/fitBounds、高德底图 + 两级回退
 *
 * 图层顺序（DESIGN.md §8.6，自下而上，顺序错会被遮住）：
 *   bg（纯色背景） → basemap（高德栅格瓦片） → blocks（地块面） → blocks-hl（聚焦高亮）
 *   → core-faces（核心建筑面，懒加载） → core-circles（核心建筑点）
 *
 * 渲染顺序上**地块与建筑点不等待底图**：底图瓦片是独立 raster source，成败都不影响数据图层。
 */

import {
  AMAP_TILES,
  BASEMAP_CHAIN,
  TILE_TIMEOUT_MS,
  TILE_ERROR_LIMIT,
  BG_COLOR,
  CIRCLE_RADIUS,
  BLOCK_OPACITY,
  THEME_TOKENS,
  DIVERSE_COLOR,
  CAMERA,
  areaColorExpression,
  funcFillExpression,
  funcStrokeExpression,
  configFilter,
  FILTER_NONE,
  morphColorOf,
  basemapTiles,
  amapTileUrls,
} from './style.js';
import {
  boundsOfFeature,
  boundsOfFeatures,
  buildPointBlockIndex,
  featuresByConfig,
  loadFaces,
  paperToMorph,
  papersInBlock,
} from './data.js';
import { selectedPaper, selectedConfig, focusedBlockId } from './state.js';

export const SRC = { base: 'basemap', blocks: 'blocks', core: 'core', faces: 'core-faces' };
export const LYR = {
  bg: 'bg',
  base: 'basemap',
  blocksFill: 'blocks-fill',
  blocksLine: 'blocks-line',
  hlFill: 'blocks-hl-fill',
  hlLine: 'blocks-hl-line',
  facesFill: 'core-faces-fill',
  facesLine: 'core-faces-line',
  cores: 'core-circles',
};
const CLICKABLE_CORE = [LYR.cores, LYR.facesFill];
const CLICKABLE_BLOCKS = [LYR.blocksFill, LYR.hlFill];
const EMPTY_FC = { type: 'FeatureCollection', features: [] };

// ---------------------------------------------------------------------------
// style 就绪前的安全写入：MapLibre 在 style JSON 解析完成前调用 setPaintProperty/setFilter
// 会抛 "Style is not done loading."，因此统一走这两个包装。
//
// ⚠️ 判定条件必须用「图层是否存在」，**不能用 map.isStyleLoaded()**：
// 后者等价于 style.loaded()，只要还有任何瓦片在加载就返回 false，
// 用它当守卫会在相机移动/瓦片加载期间静默丢掉所有样式更新（实测会导致过滤器滞后一步）。
// 而 Style._loaded（_checkLoaded 判定的那个）只在整个 style JSON 解析完成前为 false，
// 图层存在即说明它已经是 true。
// ---------------------------------------------------------------------------
function setPaint(map, layer, prop, value) {
  if (!map.getLayer(layer)) return;
  map.setPaintProperty(layer, prop, value);
}

function setFilter(map, layer, filter) {
  if (!map.getLayer(layer)) return;
  map.setFilter(layer, filter);
}

/**
 * @param {object} opts
 * @param {HTMLElement} opts.container 地图容器
 * @param {object} opts.blocks blocks.geojson
 * @param {object} opts.types types.json
 * @param {object} opts.stats stats.json
 * @param {object} opts.coreData parseCorePoints() 的结果
 * @param {string} opts.theme 初始主题
 * @param {object} opts.on 回调：onSelectBlock / onBlockDenied / onBlank / onNotice / onBasemapState / onFacesLoaded
 */
export function createMap(opts) {
  const {
    container,
    blocks,
    blocksUrl,
    coreData,
    types,
    stats,
    theme: initialTheme,
    on: { onSelectBlock, onBlockDenied, onBlank, onNotice, onBasemapState, onFacesLoaded } = {},
  } = opts;
  const maplibregl = window.maplibregl;
  if (!maplibregl) throw new Error('MapLibre GL JS 未加载（CDN 不可达？）');

  const theme0 = initialTheme === 'dark' ? 'dark' : 'light';
  const breaks = stats.area_breaks;
  const overviewBounds = boundsOfFeatures(blocks.features) || [
    [112.9, 22.6],
    [114.0, 23.75],
  ];
  const coreFC = { type: 'FeatureCollection', features: coreData.features };
  const indexByBlockId = new Map(blocks.features.map((f) => [f.properties.block_id, f]));

  const map = new maplibregl.Map({
    container,
    style: {
      version: 8,
      name: 'como-guangzhou',
      sources: {
        [SRC.base]: {
          type: 'raster',
          ...basemapTiles(BASEMAP_CHAIN[theme0][0]),
          tileSize: 256,
          minzoom: 3,
          maxzoom: 18,
        },
        [SRC.blocks]: {
          type: 'geojson',
          // 直接给 URL 让 MapLibre 在 worker 里自己取数并建索引：
          // 省掉主线程 JSON.parse + 16MB 对象图 structuredClone 的开销。
          data: blocksUrl || blocks,
          buffer: 0,
          // ⚠️ 不要调大 tolerance：geojson-vt 会把小于容差的地块简化掉。
          // 实测（全市视域）tolerance=1 → 只渲染 9,687/28,863 个地块（出现空洞），
          // 用 MapLibre 默认值 0.375 → 19,896（余下是 < 1 px 的碎地块，放大即出现）。
        },
        [SRC.faces]: { type: 'geojson', data: EMPTY_FC },
        [SRC.core]: { type: 'geojson', data: coreFC },
      },
      layers: [
        { id: LYR.bg, type: 'background', paint: { 'background-color': THEME_TOKENS[theme0].bg } },
        {
          id: LYR.base,
          type: 'raster',
          source: SRC.base,
          paint: { 'raster-opacity': 1, 'raster-fade-duration': 0 },
        },
        {
          id: LYR.blocksFill,
          type: 'fill',
          source: SRC.blocks,
          paint: {
            'fill-color': funcFillExpression(),
            'fill-opacity': BLOCK_OPACITY[theme0].overview,
            'fill-antialias': true,
          },
        },
        {
          id: LYR.blocksLine,
          type: 'line',
          source: SRC.blocks,
          paint: {
            'line-color': funcStrokeExpression(),
            'line-width': 0.5,
            'line-opacity': BLOCK_OPACITY[theme0].lineOverview,
          },
        },
        {
          id: LYR.hlFill,
          type: 'fill',
          source: SRC.blocks,
          filter: FILTER_NONE,
          paint: {
            'fill-color': THEME_TOKENS[theme0].highlight,
            'fill-opacity': BLOCK_OPACITY[theme0].highlight,
          },
        },
        {
          id: LYR.hlLine,
          type: 'line',
          source: SRC.blocks,
          filter: FILTER_NONE,
          paint: { 'line-color': THEME_TOKENS[theme0].highlight, 'line-width': 1.4, 'line-opacity': 0.95 },
        },
        {
          id: LYR.facesFill,
          type: 'fill',
          source: SRC.faces,
          filter: FILTER_NONE,
          paint: { 'fill-color': areaColorExpression(breaks, theme0), 'fill-opacity': 0.9 },
        },
        {
          id: LYR.facesLine,
          type: 'line',
          source: SRC.faces,
          filter: FILTER_NONE,
          paint: { 'line-color': THEME_TOKENS[theme0].circleStroke, 'line-width': 0.5, 'line-opacity': 0.9 },
        },
        {
          id: LYR.cores,
          type: 'circle',
          source: SRC.core,
          filter: FILTER_NONE,
          paint: {
            'circle-color': areaColorExpression(breaks, theme0),
            'circle-radius': CIRCLE_RADIUS,
            'circle-stroke-color': THEME_TOKENS[theme0].circleStroke,
            'circle-stroke-width': 0.6,
            'circle-opacity': 0.95,
          },
        },
      ],
    },
    center: [
      (overviewBounds[0][0] + overviewBounds[1][0]) / 2,
      (overviewBounds[0][1] + overviewBounds[1][1]) / 2,
    ],
    zoom: 9,
    minZoom: 7,
    maxZoom: 18,
    attributionControl: false,
    fadeDuration: 0,
    dragRotate: false,
    pitchWithRotate: false,
  });
  map.touchZoomRotate.disableRotation();

  let current = null; // 最近一次 applyState 的状态快照（事件处理用）
  let pendingState = null; // style 未就绪时暂存，load 后补应用
  let appliedTheme = theme0; // 样式里实际生效的主题
  const layerVisible = { [LYR.cores]: false, [LYR.facesFill]: false };
  let pointBlockIndex = null;
  let indexPromise = null;
  const faceCache = new Map(); // paper → features
  let facesPromise = Promise.resolve();
  let faceFeatureCount = 0; // 已加载进 faces source 的建筑面总数（自测用）

  const basemap = createBasemap({
    map,
    initialTheme: theme0,
    onNotice,
    onState: onBasemapState,
  });

  // -------------------------------------------------------------------------
  // 状态 → 图层
  // -------------------------------------------------------------------------

  function applyState(state) {
    current = state;
    // style JSON 尚未解析完（图层还不存在）时先暂存，map load 后补应用；
    // 注意不要用 isStyleLoaded()：瓦片加载期间它会一直为 false。
    if (!map.getLayer(LYR.blocksFill)) {
      pendingState = state;
      return;
    }
    pendingState = null;
    const theme = state.theme === 'dark' ? 'dark' : 'light';
    const op = BLOCK_OPACITY[theme];
    const isFocus = state.view.kind === 'focus';
    const paper = selectedPaper(state);
    const configKey = selectedConfig(state);
    const blockId = focusedBlockId(state);

    setPaint(map, LYR.blocksFill, 'fill-opacity', isFocus ? op.dim : op.overview);
    setPaint(map, LYR.blocksLine, 'line-opacity', isFocus ? op.lineDim : op.lineOverview);
    setPaint(map, LYR.blocksFill, 'fill-color', funcFillExpression());
    setPaint(map, LYR.hlFill, 'fill-opacity', op.highlight);

    hide(LYR.hlFill);
    hide(LYR.hlLine);
    hide(LYR.cores);
    hide(LYR.facesFill);
    hide(LYR.facesLine);
    map.getCanvas().style.cursor = '';

    if (paper) {
      const morphType = paperToMorph(paper);
      if (state.showFaces) {
        // 真实轮廓：按类型的核心建筑面（懒加载）
        applyFaces(paper, ['==', ['get', 'morph_type'], morphType], [paper]);
      } else {
        setFilter(map, LYR.cores, ['==', ['get', 'morph_type'], morphType]);
        layerVisible[LYR.cores] = true;
      }
    } else if (configKey) {
      const filter = configFilter(configKey);
      const color = morphColorOf(configKey, types) || DIVERSE_COLOR[theme];
      setFilter(map, LYR.hlFill, filter);
      setFilter(map, LYR.hlLine, filter);
      setPaint(map, LYR.hlFill, 'fill-color', color);
      setPaint(map, LYR.hlLine, 'line-color', color);
    } else if (blockId) {
      const filter = ['==', ['get', 'block_id'], blockId];
      setFilter(map, LYR.hlFill, filter);
      setFilter(map, LYR.hlLine, filter);
      setPaint(map, LYR.hlFill, 'fill-color', THEME_TOKENS[theme].highlight);
      setPaint(map, LYR.hlLine, 'line-color', THEME_TOKENS[theme].highlight);
      setPaint(map, LYR.hlFill, 'fill-opacity', 0.22);
      const idxList = pointIdxInBlock(blockId);
      if (idxList.length) {
        if (state.showFaces) {
          applyFaces(blockId, ['==', ['get', 'block_id'], blockId], papersInBlock(coreData.features, idxList));
        } else {
          setFilter(map, LYR.cores, ['in', ['get', 'idx'], ['literal', idxList]]);
          layerVisible[LYR.cores] = true;
        }
      }
    }
  }

  function hide(layerId) {
    setFilter(map, layerId, FILTER_NONE);
    if (layerId in layerVisible) layerVisible[layerId] = false;
  }

  /** 用面代替点：懒加载所需类型 → 合并进 source → 同步点/面显隐 */
  function applyFaces(key, faceFilter, papers) {
    setFilter(map, LYR.facesFill, faceFilter);
    setFilter(map, LYR.facesLine, faceFilter);
    layerVisible[LYR.facesFill] = true;
    setFilter(map, LYR.cores, FILTER_NONE);
    layerVisible[LYR.cores] = false;
    ensureFaces(papers).catch((err) => {
      console.warn('[CoMo] 核心建筑面加载失败，回退为点显示：', err && err.message);
      setFilter(map, LYR.facesFill, FILTER_NONE);
      setFilter(map, LYR.facesLine, FILTER_NONE);
      layerVisible[LYR.facesFill] = false;
      if (current && current.showFaces) {
        const st = current;
        const p = selectedPaper(st);
        const b = focusedBlockId(st);
        if (p) {
          setFilter(map, LYR.cores, ['==', ['get', 'morph_type'], paperToMorph(p)]);
          layerVisible[LYR.cores] = true;
        } else if (b) {
          setFilter(map, LYR.cores, ['in', ['get', 'idx'], ['literal', pointIdxInBlock(b)]]);
          layerVisible[LYR.cores] = true;
        }
      }
    });
  }

  /** 懒加载若干类型的核心建筑面（§2.5：只下当前类型，约 0.16 MB gzip） */
  function ensureFaces(papers) {
    const missing = papers.filter((p) => !faceCache.has(p));
    if (!missing.length) return facesPromise;
    facesPromise = facesPromise
      .then(() => Promise.all(missing.map((p) => loadFaces(p).then((gj) => faceCache.set(p, gj.features)))))
      .then(() => {
        const feats = [];
        for (const list of faceCache.values()) feats.push(...list);
        const src = map.getSource(SRC.faces);
        if (src) src.setData({ type: 'FeatureCollection', features: feats });
        faceFeatureCount = feats.length;
        if (onFacesLoaded) onFacesLoaded([...faceCache.keys()]);
      });
    return facesPromise;
  }

  // -------------------------------------------------------------------------
  // 相机 / 主题
  // -------------------------------------------------------------------------

  function handleEffect(effect) {
    if (!effect) return;
    switch (effect.type) {
      case 'camera:overview':
        map.fitBounds(overviewBounds, { padding: CAMERA.fitPadding / 2, duration: 800 });
        break;
      case 'camera:morph': {
        const center = coreData.centroids[effect.paper] || map.getCenter().toArray();
        map.flyTo({
          center,
          zoom: Math.max(map.getZoom(), CAMERA.morphZoom),
          duration: CAMERA.morphDuration,
          essential: true,
        });
        break;
      }
      case 'camera:config': {
        const b = boundsOfFeatures(featuresByConfig(blocks.features, effect.key));
        if (b) map.fitBounds(b, { padding: CAMERA.fitPadding, duration: CAMERA.configDuration, maxZoom: 14 });
        break;
      }
      case 'camera:block': {
        const f = indexByBlockId.get(Number(effect.blockId));
        const b = f ? boundsOfFeature(f) : null;
        if (b)
          map.fitBounds(b, {
            padding: CAMERA.blockPadding,
            duration: CAMERA.blockDuration,
            maxZoom: CAMERA.blockMaxZoom,
          });
        break;
      }
      case 'theme':
        applyTheme(effect.theme);
        break;
      default:
        break;
    }
  }

  function applyTheme(theme) {
    const t = theme === 'dark' ? 'dark' : 'light';
    if (!map.getLayer(LYR.bg)) {
      // style JSON 还没解析完：构建时已按初始主题渲染，等 load 后补应用
      pendingState = current;
      return;
    }
    appliedTheme = t;
    setPaint(map, LYR.bg, 'background-color', BG_COLOR[t]);
    setPaint(map, LYR.blocksLine, 'line-color', funcStrokeExpression());
    setPaint(map, LYR.cores, 'circle-color', areaColorExpression(breaks, t));
    setPaint(map, LYR.facesFill, 'fill-color', areaColorExpression(breaks, t));
    setPaint(map, LYR.cores, 'circle-stroke-color', THEME_TOKENS[t].circleStroke);
    setPaint(map, LYR.facesLine, 'line-color', THEME_TOKENS[t].circleStroke);
    setPaint(map, LYR.hlLine, 'line-color', THEME_TOKENS[t].highlight);
    if (current) applyState(current);
    basemap.setTheme(t);
  }

  // -------------------------------------------------------------------------
  // 点 → 地块 索引（懒构建，首屏不需要）
  // -------------------------------------------------------------------------
  function ensureIndex() {
    if (pointBlockIndex) return Promise.resolve(pointBlockIndex);
    if (!indexPromise) {
      indexPromise = new Promise((resolve) => {
        requestAnimationFrame(() => {
          pointBlockIndex = buildPointBlockIndex(coreData.features, blocks.features);
          resolve(pointBlockIndex);
        });
      });
    }
    return indexPromise;
  }

  function pointIdxInBlock(blockId) {
    if (!pointBlockIndex) return [];
    return pointBlockIndex.pointsByBlock.get(Number(blockId)) || [];
  }

  function blockIdOfPointIdx(idx) {
    if (!pointBlockIndex) return null;
    const v = pointBlockIndex.index[Number(idx)];
    return v >= 0 ? v : null;
  }

  // -------------------------------------------------------------------------
  // 交互：点击 / hover（§5.3 可点对象由 panelMode 决定）
  // -------------------------------------------------------------------------
  map.on('click', (e) => {
    const state = current;
    if (!state) return;
    if (layerVisible[LYR.cores] || layerVisible[LYR.facesFill]) {
      const layers = CLICKABLE_CORE.filter((l) => layerVisible[l]);
      const hit = map.queryRenderedFeatures(e.point, { layers });
      if (hit.length) {
        const p = hit[0].properties;
        if (p.block_id !== undefined) {
          onSelectBlock(p.block_id);
        } else {
          const idx = p.idx;
          ensureIndex().then(() => {
            const bid = blockIdOfPointIdx(idx);
            if (bid !== null) onSelectBlock(bid);
          });
        }
        return;
      }
    }
    if (state.panelMode === 'config') {
      const hit = map.queryRenderedFeatures(e.point, { layers: CLICKABLE_BLOCKS });
      if (hit.length) {
        const props = hit[0].properties;
        if (Number(props.has_core) === 1) onSelectBlock(props.block_id);
        else onBlockDenied(props.block_id);
        return;
      }
    } else if (state.view.kind === 'overview') {
      // 形态模式（全貌）：地块面不可点 → 视为点空白
      onBlank();
      return;
    }
    // 点空白处 = 返回全貌（§5.3）
    onBlank();
  });

  map.on('mousemove', (e) => {
    const state = current;
    if (!state) return;
    let cursor = '';
    let tip = null;
    const layers = CLICKABLE_CORE.filter((l) => layerVisible[l]);
    if (layers.length) {
      const hit = map.queryRenderedFeatures(e.point, { layers });
      if (hit.length) {
        const p = hit[0].properties;
        const area = Number(p.area);
        const blockId = p.block_id !== undefined ? p.block_id : blockIdOfPointIdx(p.idx);
        const areaText = Number.isInteger(area) ? formatM2(area) : formatM2(area.toFixed(1));
        tip = `占地面积 ${areaText} m²${blockId !== null && blockId !== undefined ? ` · 地块 #${blockId}` : ''}`;
        cursor = 'pointer';
      }
    }
    if (!tip && state.panelMode === 'config') {
      const hit = map.queryRenderedFeatures(e.point, { layers: CLICKABLE_BLOCKS });
      if (hit.length) cursor = Number(hit[0].properties.has_core) === 1 ? 'pointer' : 'not-allowed';
    }
    map.getCanvas().style.cursor = cursor;
    if (tip) showTip(e.point, tip);
    else hideTip();
  });

  map.on('mouseout', hideTip);

  // DOM tooltip（避免引 Symbol 图层与 glyphs 依赖）
  const tipEl = document.createElement('div');
  tipEl.className = 'como-tooltip';
  tipEl.setAttribute('role', 'tooltip');
  tipEl.hidden = true;
  container.appendChild(tipEl);
  function showTip(point, text) {
    tipEl.textContent = text;
    tipEl.hidden = false;
    tipEl.style.left = `${point.x + 12}px`;
    tipEl.style.top = `${point.y + 12}px`;
  }
  function hideTip() {
    tipEl.hidden = true;
  }

  // -------------------------------------------------------------------------
  // 就绪：首屏不等待底图（§8.6）
  // -------------------------------------------------------------------------
  const ready = new Promise((resolve) => {
    map.on('load', () => {
      map.fitBounds(overviewBounds, { padding: 4, duration: 0 });
      if (pendingState) {
        const st = pendingState;
        pendingState = null;
        applyState(st);
      }
      if (current && current.theme !== appliedTheme) applyTheme(current.theme);
      resolve(map);
    });
  });

  return {
    map,
    ready,
    applyState,
    handleEffect,
    ensureIndex,
    ensureFaces,
    getBasemapState: basemap.getState,
    pointIdxInBlock,
    /** 自测用：统计当前真正渲染出来的要素数（按属性去重，跨瓦片切片会重复） */
    debugHighlightCounts() {
      // 注意：queryRenderedFeatures 只能查到**当前视口已渲染**的瓦片，
      // 因此自测脚本会先把相机 fitBounds 到全市范围再调用本方法。
      // 另外它不接受裸 [[lng,lat],[lng,lat]] 作为包围盒（会被当成屏幕坐标数组），
      // 这里直接查整个视口。
      const count = (layerId, prop) => {
        if (layerId in layerVisible && !layerVisible[layerId]) return 0;
        const feats = map.queryRenderedFeatures({ layers: [layerId] });
        return new Set(feats.map((f) => f.properties[prop])).size;
      };
      return {
        corePoints: count(LYR.cores, 'idx'),
        faces: count(LYR.facesFill, 'building_id'),
        highlightBlocks: count(LYR.hlFill, 'block_id'),
        overviewBlocks: new Set(
          map.queryRenderedFeatures({ layers: [LYR.blocksFill] }).map((f) => f.properties.block_id),
        ).size,
      };
    },
    layerVisible: () => ({ ...layerVisible }),
    /** 自测用：已装载的建筑面总数（懒加载是否把该类型全部面拉进来） */
    debugFaceCount: () => faceFeatureCount,
    /** 自测用：本次懒加载过的类型 */
    debugLoadedPapers: () => [...faceCache.keys()],
    getLayerFilter: (id) => map.getFilter(id),
    getLayerPaint: (id, prop) => map.getPaintProperty(id, prop),
  };
}

// ---------------------------------------------------------------------------
// 底图控制器：高德路网 → 高德卫星 → 纯色背景（§8.6 两级回退，降级后不重试）
// ---------------------------------------------------------------------------
function createBasemap({ map, initialTheme, onNotice, onState }) {
  let theme = initialTheme;
  let chain = BASEMAP_CHAIN[theme].slice();
  let index = 0;
  let errors = 0;
  let settled = false;
  let degraded = false;
  let timer = null;

  function report() {
    const state = {
      theme,
      degraded,
      kind: degraded ? null : chain[index],
      tileUrl: degraded ? null : AMAP_TILES[chain[index]],
      attempts: index + 1,
      errors,
    };
    if (onState) onState(state);
    return state;
  }

  function clearTimer() {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  }

  function arm() {
    clearTimer();
    timer = setTimeout(() => {
      if (settled || degraded) return;
      next();
    }, TILE_TIMEOUT_MS);
  }

  function useCandidate(kind) {
    const src = map.getSource(SRC.base);
    if (!src) return;
    settled = false;
    errors = 0;
    src.setTiles(amapTileUrls(kind));
    if (map.getLayer(LYR.base)) map.setLayoutProperty(LYR.base, 'visibility', 'visible');
    setPaint(map, LYR.bg, 'background-color', BG_COLOR[theme]);
    report();
    arm();
  }

  function next() {
    clearTimer();
    if (index + 1 < chain.length) {
      console.warn(
        `[CoMo] 底图候选 ${chain[index]} 未在 ${TILE_TIMEOUT_MS}ms 内返回，切换到 ${chain[index + 1]}`,
      );
      index += 1;
      useCandidate(chain[index]);
    } else {
      degrade();
    }
  }

  function degrade() {
    if (degraded) return;
    degraded = true;
    settled = false;
    clearTimer();
    if (map.getLayer(LYR.base)) map.removeLayer(LYR.base);
    if (map.getSource(SRC.base)) map.removeSource(SRC.base);
    setPaint(map, LYR.bg, 'background-color', BG_COLOR[theme]);
    console.warn('[CoMo] 高德瓦片候选全部失败，已隐藏底图并切换纯色背景（不再重试）');
    if (onNotice) onNotice('底图加载失败，已切换纯色背景');
    report();
  }

  function settle() {
    if (settled || degraded) return;
    settled = true;
    clearTimer();
    report();
  }

  map.on('data', (e) => {
    if (degraded || settled) return;
    if (e.sourceId !== SRC.base || !e.tile) return;
    if (e.tile.state === 'loaded') settle();
  });

  map.on('sourcedata', (e) => {
    if (degraded || settled) return;
    if (e.sourceId !== SRC.base || !e.isSourceLoaded) return;
    if (map.areTilesLoaded && map.areTilesLoaded()) settle();
  });

  map.on('error', (e) => {
    if (degraded) return;
    const sourceId = e && e.sourceId;
    const msg = e && e.error ? String(e.error.message || '') : '';
    if (sourceId !== SRC.base && !msg.includes('autonavi')) return;
    errors += 1;
    if (errors >= TILE_ERROR_LIMIT) next();
  });

  return {
    getState: report,
    setTheme(t) {
      theme = t === 'dark' ? 'dark' : 'light';
      if (degraded) {
        setPaint(map, LYR.bg, 'background-color', BG_COLOR[theme]);
        report();
        return;
      }
      chain = BASEMAP_CHAIN[theme].slice();
      index = 0;
      useCandidate(chain[0]);
    },
  };
}

function formatM2(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value);
  return n.toLocaleString('en-US');
}
