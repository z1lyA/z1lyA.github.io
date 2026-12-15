/**
 * state.js — 状态机（panelMode + view 两个正交维度）+ 订阅 + 返回栈
 *
 * 纯函数优先：`reduce(state, action)` 不产生副作用，只返回新状态与「效果（effects）」列表；
 * 相机飞行、提示等副作用由 index.html 的订阅者执行。因此本模块可在 Node 下完整单测。
 *
 * 状态定义严格对齐 DESIGN.md §5.1 / §5.2。
 */

export const PANEL_MODE = { MORPH: 'morph', CONFIG: 'config' };

/** 地图视图：overview（默认） */
export const OVERVIEW = Object.freeze({ kind: 'overview' });

/** 当前主题取值 */
export const THEME = { LIGHT: 'light', DARK: 'dark' };

export function initialState(overrides = {}) {
  return {
    /** 维度一：面板视角（morph = 核心城市形态 / config = 主导地块构型） */
    panelMode: PANEL_MODE.MORPH,
    /** 维度二：地图视图 */
    view: OVERVIEW,
    /** 下钻返回栈（只压 focus 视图；「返回全貌」清空） */
    stack: [],
    /** 正交 UI 状态：面板折叠 / 真实轮廓（面代点） / 主题 */
    panelCollapsed: false,
    showFaces: false,
    theme: THEME.LIGHT,
    ...overrides,
  };
}

/** 视图构造子 */
export function focusMorph(paper) {
  return { kind: 'focus', mode: PANEL_MODE.MORPH, target: paper };
}
export function focusConfig(key) {
  return { kind: 'focus', mode: PANEL_MODE.CONFIG, target: key };
}
export function focusBlock(blockId) {
  return { kind: 'focus', mode: 'block', blockId: Number(blockId) };
}

export const actions = {
  /** ①级 Tab 切换：只换 ②级列表，地图不动（§5.2） */
  selectTab: (mode) => ({ type: 'selectTab', mode }),
  /** ②级形态类型卡片 */
  selectMorph: (paper) => ({ type: 'selectMorph', paper }),
  /** ②级构型条（key = 'diverse' | '1'..'10'，值为 morph_type 原值） */
  selectConfig: (key) => ({ type: 'selectConfig', key }),
  /** 下钻到某地块（调用方需先确认 has_core=1；否则用 selectBlockDenied） */
  selectBlock: (blockId) => ({ type: 'selectBlock', blockId }),
  /** 点到 has_core=0 的地块：状态不变，仅提示（§5.2） */
  selectBlockDenied: (blockId) => ({ type: 'selectBlockDenied', blockId }),
  back: () => ({ type: 'back' }),
  reset: () => ({ type: 'reset' }),
  toggleFaces: (value) => ({ type: 'toggleFaces', value }),
  togglePanel: (value) => ({ type: 'togglePanel', value }),
  setTheme: (theme) => ({ type: 'setTheme', theme }),
  notify: (message) => ({ type: 'notify', message }),
};

const NO_EFFECTS = [];

/**
 * 状态转移（DESIGN.md §5.2 表格逐条实现）。
 * @returns {{state: object, effects: Array<object>}}
 */
export function reduce(state, action) {
  switch (action.type) {
    case 'selectTab': {
      if (action.mode === state.panelMode) return { state, effects: NO_EFFECTS };
      // 切 Tab 只换列表：view / stack 全不动
      return { state: { ...state, panelMode: action.mode }, effects: NO_EFFECTS };
    }

    case 'selectMorph': {
      const view = focusMorph(action.paper);
      if (viewEquals(view, state.view)) return { state, effects: NO_EFFECTS };
      // ②级选择总是开启一段新的聚焦轨迹（同层切换不压栈）
      return {
        state: { ...state, view, stack: [] },
        effects: [{ type: 'camera:morph', paper: action.paper }],
      };
    }

    case 'selectConfig': {
      const view = focusConfig(action.key);
      if (viewEquals(view, state.view)) return { state, effects: NO_EFFECTS };
      return {
        state: { ...state, view, stack: [] },
        effects: [{ type: 'camera:config', key: action.key }],
      };
    }

    case 'selectBlock': {
      const blockId = Number(action.blockId);
      if (state.view.kind === 'overview') return { state, effects: NO_EFFECTS };
      const view = focusBlock(blockId);
      if (viewEquals(view, state.view)) return { state, effects: NO_EFFECTS };
      if (state.view.mode === 'block') {
        // 已是下钻态：同层换地块，不压栈
        return { state: { ...state, view }, effects: [{ type: 'camera:block', blockId }] };
      }
      // 普通下钻：压栈（§5.2）
      return {
        state: { ...state, view, stack: [...state.stack, state.view] },
        effects: [{ type: 'camera:block', blockId }],
      };
    }

    case 'selectBlockDenied':
      // 点 has_core=0 的地块：状态完全不变，只提示
      return { state, effects: [{ type: 'toast', message: '该地块不含核心建筑，无法下钻' }] };

    case 'back': {
      if (state.view.kind === 'overview') return { state, effects: NO_EFFECTS };
      if (state.stack.length > 0) {
        const stack = state.stack.slice();
        const view = stack.pop();
        return { state: { ...state, view, stack }, effects: [cameraEffectFor(view)] };
      }
      // 栈空：回到全貌
      return { state: { ...state, view: OVERVIEW }, effects: [{ type: 'camera:overview' }] };
    }

    case 'reset': {
      if (state.view.kind === 'overview' && state.stack.length === 0) return { state, effects: NO_EFFECTS };
      return { state: { ...state, view: OVERVIEW, stack: [] }, effects: [{ type: 'camera:overview' }] };
    }

    case 'toggleFaces': {
      const showFaces = typeof action.value === 'boolean' ? action.value : !state.showFaces;
      return { state: { ...state, showFaces }, effects: NO_EFFECTS };
    }

    case 'togglePanel': {
      const panelCollapsed = typeof action.value === 'boolean' ? action.value : !state.panelCollapsed;
      return { state: { ...state, panelCollapsed }, effects: NO_EFFECTS };
    }

    case 'setTheme': {
      if (action.theme === state.theme) return { state, effects: NO_EFFECTS };
      return { state: { ...state, theme: action.theme }, effects: [{ type: 'theme', theme: action.theme }] };
    }

    case 'notify':
      return { state, effects: [{ type: 'toast', message: action.message }] };

    default:
      return { state, effects: NO_EFFECTS };
  }
}

/** 视图相等判定 */
export function viewEquals(a, b) {
  if (!a || !b) return false;
  if (a.kind !== b.kind) return false;
  if (a.kind === 'overview') return true;
  if (a.mode !== b.mode) return false;
  if (a.mode === 'block') return a.blockId === b.blockId;
  return a.target === b.target;
}

function cameraEffectFor(view) {
  if (!view || view.kind === 'overview') return { type: 'camera:overview' };
  if (view.mode === 'morph') return { type: 'camera:morph', paper: view.target, restored: true };
  if (view.mode === 'config') return { type: 'camera:config', key: view.target, restored: true };
  return { type: 'camera:block', blockId: view.blockId, restored: true };
}

// ---------------------------------------------------------------------------
// 选择器（派生状态，全部是纯函数）
// ---------------------------------------------------------------------------

/** 形态模式下选中的论文编号（否则 null）——雷达图据此显示 */
export function selectedPaper(state) {
  return state.view.kind === 'focus' && state.view.mode === 'morph' ? state.view.target : null;
}

/** 构型模式下选中的构型键（否则 null） */
export function selectedConfig(state) {
  return state.view.kind === 'focus' && state.view.mode === 'config' ? state.view.target : null;
}

/** 下钻中的地块 id（否则 null） */
export function focusedBlockId(state) {
  return state.view.kind === 'focus' && state.view.mode === 'block' ? state.view.blockId : null;
}

export function isOverview(state) {
  return state.view.kind === 'overview';
}

/** 是否可返回（返回按钮可用性） */
export function canGoBack(state) {
  return state.view.kind !== 'overview';
}

/** 面包屑标题（面板顶部与返回按钮文案） */
export function viewTitle(state, types) {
  const view = state.view;
  if (view.kind === 'overview') return '广州全貌';
  if (view.mode === 'block') return `地块 #${view.blockId}`;
  if (view.mode === 'morph') {
    const meta = types && types[view.target];
    return meta ? `类型${cnOf(view.target)} · ${meta.name_cn}` : `类型 ${view.target}`;
  }
  return view.target === 'diverse' ? '多样混合型' : `构型 ${view.target} 主导型`;
}

function cnOf(paper) {
  const order = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10'];
  const nums = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
  const i = order.indexOf(paper);
  return i >= 0 ? nums[i] : '';
}

// ---------------------------------------------------------------------------
// 订阅式 store
// ---------------------------------------------------------------------------

export function createStore(initial = initialState()) {
  let state = initial;
  const subscribers = new Set();
  return {
    getState: () => state,
    dispatch(action) {
      const result = reduce(state, action);
      state = result.state;
      for (const fn of [...subscribers]) fn(state, result.effects || NO_EFFECTS);
      return state;
    },
    subscribe(fn) {
      subscribers.add(fn);
      fn(state, NO_EFFECTS);
      return () => subscribers.delete(fn);
    },
  };
}
