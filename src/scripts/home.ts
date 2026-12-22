// 首页「夜光栅格」客户端编排。
//
// 分镜（1440×900）：
//   0 → 400px         曝光：暗场渐亮，文字比影像晚 120ms 入场
//   400px → 文档底部   无级放大 1.0 → 1.55，四个档位 I 总览 / II–IV 三个簇
//   聚焦某档          该簇高亮（琥珀点 + 11px 标签），其余压暗到 15%
//   点击簇            展开簇档案，并滚到该档中心；Esc / 点空白回总览（scroll 0）
//   ← / → 与右下进度线 换底图：900ms 交叉淡入 + 地球 phi 偏移 0.5，scroll 回 0 重新曝光
//   prefers-reduced-motion：跳过曝光 / 放大编排，直接给可读终态，仍可换图
//
// wheel / touch 不参与换图：它们只驱动页面滚动，也就是驱动上面这套编排。

import createGlobe from 'cobe';

type HeroCluster = { label: string; note: string; href: string; x: number; y: number };
type HeroPlate = {
	title: string;
	meta: string;
	width: number;
	height: number;
	clusters: HeroCluster[];
};

const EXPOSE_END = 400; // 曝光段：scroll 0 → 400px
const TIERS = 4; // I 总览 + 三个簇
const MAX_SCALE = 1.75; // 放大终值：单张夜光影像上聚焦各亮簇的缩放倍率
const EXPOSE_MIN = 0.82; // scroll 0 时的曝光量（夜光影像本身为暗场，保留城市光斑可见）
// 经度换算：可见半球中心 lon ≈ 270° - φ(deg)（theta 固定 0.32，中心纬度 ≈ 18°N）。
// φ = 2.8 rad（≈160°）时中心落在 110°E 左右，东亚 / 华南朝镜头，广州 marker 应在正面。
const PHI_BASE = 2.8;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const pad2 = (n: number) => String(n).padStart(2, '0');

const stageEl = document.querySelector<HTMLElement>('#stage');
if (stageEl) init(stageEl);

function init(stage: HTMLElement): void {
	const dataEl = document.getElementById('hero-data');
	if (!dataEl?.textContent) return;

	let plates: HeroPlate[];
	try {
		plates = JSON.parse(dataEl.textContent) as HeroPlate[];
	} catch {
		return;
	}
	if (!plates.length) return;

	const zoomLayer = document.getElementById('plate-zoom');
	const veil = document.getElementById('veil');
	const statement = document.getElementById('statement');
	const archive = document.getElementById('cluster-file');
	const archiveNo = document.getElementById('file-no');
	const archiveLabel = document.getElementById('file-label');
	const archiveNote = document.getElementById('file-note');
	const archiveLink = document.getElementById('file-link');
	const capNo = document.getElementById('cap-no');
	const capTitle = document.getElementById('cap-title');
	const capMeta = document.getElementById('cap-meta');
	if (!zoomLayer || !veil || !statement || !capNo || !capTitle || !capMeta) return;

	const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	const plateEls = Array.from(stage.querySelectorAll<HTMLElement>('.plate'));
	const pipEls = Array.from(stage.querySelectorAll<HTMLButtonElement>('.pip'));
	const setEls = Array.from(stage.querySelectorAll<HTMLElement>('.cluster-set'));
	const tierEls = Array.from(stage.querySelectorAll<HTMLElement>('.tier'));
	const clusterSets = setEls.map((set) =>
		Array.from(set.querySelectorAll<HTMLButtonElement>('.cluster')),
	);

	let plate = 0;
	let archiveOpen = false;
	let focus: number | null = null;
	let appliedFocus: number | null = null;
	let originX = 0;
	let originY = 0;
	let scrollY = window.scrollY;
	let vw = window.innerWidth;
	let vh = window.innerHeight;
	let maxScroll = 1;
	let pending = false;
	let phiOffset = 0;
	let globe: ReturnType<typeof createGlobe> | null = null;
	let globeCss = 0;
	let globeTimer: ReturnType<typeof setTimeout> | undefined;
	let live = false;

	// —— 几何 ——

	function measure(): void {
		vw = window.innerWidth;
		vh = window.innerHeight;
		scrollY = window.scrollY;
	}

	// 轨道高度只随视口变化：滚动时不必每帧读 scrollHeight（会触发排版）
	function measureLayout(): void {
		measure();
		maxScroll = Math.max(1, document.documentElement.scrollHeight - vh);
	}

	// object-fit: cover 的换算：原图宽高 → 渲染框 + 偏移
	function coverRect(imageWidth: number, imageHeight: number) {
		const scale = Math.max(vw / imageWidth, vh / imageHeight);
		const w = imageWidth * scale;
		const h = imageHeight * scale;
		return { w, h, x: (vw - w) / 2, y: (vh - h) / 2 };
	}

	function basePos(cluster: HeroCluster) {
		const current = plates[plate];
		const rect = coverRect(current.width, current.height);
		const x = rect.x + (cluster.x / 100) * rect.w;
		const y = rect.y + (cluster.y / 100) * rect.h;
		// 保证标注和它的文字始终落在视口内（宽幅图竖屏时尤其需要）；
		// 窄屏底部有较高的 .statement 站名块，额外留出安全区避免与 h1 重叠
		const maxY = vw <= 720 ? Math.max(180, vh - 280) : vh - 104;
		return { x: clamp(x, 28, vw - 132), y: clamp(y, 96, maxY) };
	}

	function tierOf(progress: number): number {
		if (reduce) return 0;
		return clamp(Math.floor(progress / (1 / TIERS)), 0, TIERS - 1);
	}

	function currentFocus(progress: number): number | null {
		if (archiveOpen && focus !== null) return focus;
		const tier = tierOf(progress);
		return tier > 0 ? tier - 1 : null;
	}

	// —— 状态写 DOM ——

	function paintTiers(): void {
		const labels = ['总览', ...plates[plate].clusters.map((cluster) => cluster.label)];
		tierEls.forEach((el, index) => {
			const text = el.querySelector('b');
			if (text) text.textContent = labels[index] ?? '';
		});
	}

	function syncFocus(next: number | null): void {
		if (next === appliedFocus) return;
		appliedFocus = next;
		clusterSets.forEach((buttons, setIndex) => {
			buttons.forEach((button, index) => {
				const isFocus = setIndex === plate && next === index;
				const isDim = setIndex === plate && next !== null && next !== index;
				button.classList.toggle('is-focus', isFocus);
				button.classList.toggle('is-dim', isDim);
			});
		});
		tierEls.forEach((el, index) => el.classList.toggle('is-on', index === (next === null ? 0 : next + 1)));
	}

	// —— 编排主循环 ——

	function apply(): void {
		measure();
		const current = plates[plate];

		// 1) 曝光：0 → 400px 从暗场渐亮到目标亮度
		const exposeProgress = reduce ? 1 : clamp(scrollY / EXPOSE_END, 0, 1);
		const exposure = reduce ? 1 : EXPOSE_MIN + (1 - EXPOSE_MIN) * easeOut(exposeProgress);
		veil.style.opacity = (1 - exposure).toFixed(3);

		// 2) 无级放大：400px 之后 scroll progress → scale 1.0 → 1.55
		const zoomProgress = reduce
			? 0
			: clamp((scrollY - EXPOSE_END) / Math.max(1, maxScroll - EXPOSE_END), 0, 1);
		const zoom = 1 + zoomProgress * (MAX_SCALE - 1);
		const nextFocus = currentFocus(zoomProgress);
		syncFocus(nextFocus);

		// 3) 镜头原点跟随当前聚焦簇；总览时落在画面中心
		let targetX = vw / 2;
		let targetY = vh / 2;
		if (nextFocus !== null) {
			const cluster = current.clusters[nextFocus];
			if (cluster) {
				const base = basePos(cluster);
				targetX = base.x;
				targetY = base.y;
			}
		}
		const originEase = reduce ? 1 : 0.22;
		originX += (targetX - originX) * originEase;
		originY += (targetY - originY) * originEase;
		zoomLayer.style.transformOrigin = `${originX.toFixed(1)}px ${originY.toFixed(1)}px`;
		zoomLayer.style.transform = `scale(${zoom.toFixed(4)})`;

		// 4) 簇标注跟着同一套 cover + zoom 变换走，但字号不随缩放变大
		const buttons = clusterSets[plate] ?? [];
		buttons.forEach((button) => {
			const cluster = current.clusters[Number(button.dataset.cluster)];
			if (!cluster) return;
			const base = basePos(cluster);
			const x = originX + (base.x - originX) * zoom;
			const y = originY + (base.y - originY) * zoom;
			button.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
		});

		// 5) 进入放大后文字层轻微退场，把画面让给影像。
		//    390 打开簇档案时必须彻底隐藏站名/副文案：这里每帧写的内联 opacity
		//    会盖掉样式表里的 .is-archive-open 规则，所以隐藏也放在这一处判断。
		const textFade = reduce ? 0 : zoomProgress;
		const statementOpacity = 1 - textFade * 0.45;
		statement.style.opacity = archiveOpen && vw <= 720 ? '0' : String(statementOpacity);
		statement.style.transform = reduce ? '' : `translate3d(0, ${(-textFade * 10).toFixed(1)}px, 0)`;

		if (!live) {
			stage.classList.add('is-live');
			live = true;
		}

		// 原点仍在趋近目标时继续要帧（档位跳变会让镜头平移）
		if (Math.abs(targetX - originX) + Math.abs(targetY - originY) > 0.4) requestFrame();
	}

	function requestFrame(): void {
		if (pending) return;
		pending = true;
		requestAnimationFrame(() => {
			pending = false;
			apply();
		});
	}

	// —— 换底图 ——

	function scrollToTop(): void {
		window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
	}

	function setPlate(next: number): void {
		const count = plates.length;
		const index = ((next % count) + count) % count;
		if (index === plate) return;
		closeArchive(true);
		plate = index;
		const current = plates[plate];

		plateEls.forEach((el, i) => {
			const on = i === plate;
			el.classList.toggle('is-on', on);
			el.setAttribute('aria-hidden', on ? 'false' : 'true');
		});
		pipEls.forEach((button, i) => {
			const on = i === plate;
			button.classList.toggle('is-on', on);
			button.setAttribute('aria-current', on ? 'true' : 'false');
		});
		setEls.forEach((el, i) => el.classList.toggle('is-on', i === plate));

		capNo.textContent = `图 ${pad2(plate + 1)} / ${pad2(count)}`;
		capTitle.textContent = current.title;
		capMeta.textContent = current.meta;

		paintTiers();
		syncFocus(null);
		phiOffset += 0.5; // 换图 = 镜头离开光源，地球转过去一点
		scrollToTop(); // 回 0 重新曝光
		requestFrame();
	}

	// —— 簇档案 ——

	function archiveScrollTop(tier: number): number {
		const span = Math.max(1, maxScroll - EXPOSE_END);
		const progress = (tier + 0.5) / TIERS;
		return Math.round(EXPOSE_END + progress * span);
	}

	function openArchive(clusterIndex: number): void {
		const current = plates[plate];
		const cluster = current.clusters[clusterIndex];
		if (!cluster) return;
		archiveOpen = true;
		focus = clusterIndex;
		if (archiveNo) archiveNo.textContent = `簇档案 · ${pad2(clusterIndex + 1)} / ${pad2(current.clusters.length)}`;
		if (archiveLabel) archiveLabel.textContent = cluster.label;
		if (archiveNote) archiveNote.textContent = cluster.note;
		if (archiveLink) archiveLink.setAttribute('href', cluster.href);
		archive?.classList.add('is-open');
		archive?.setAttribute('aria-hidden', 'false');
		stage.classList.add('is-archive-open');

		// 滚到该档中心：放大与镜头平移交给滚动编排，档案先展开
		window.scrollTo({
			top: archiveScrollTop(clusterIndex + 1),
			behavior: reduce ? 'auto' : 'smooth',
		});
		appliedFocus = null;
		syncFocus(clusterIndex);
		requestFrame();
	}

	function closeArchive(silent = false): void {
		if (!archiveOpen) return;
		archiveOpen = false;
		focus = null;
		archive?.classList.remove('is-open');
		archive?.setAttribute('aria-hidden', 'true');
		stage.classList.remove('is-archive-open');
		if (!silent) {
			// 回档到总览：scroll 回 0，重新走一次曝光（聚焦类名交给下一帧的 syncFocus 清掉）
			scrollToTop();
			requestFrame();
		}
	}

	// —— 地球 ——

	function buildGlobe(): void {
		const canvas = document.getElementById('globe') as HTMLCanvasElement | null;
		if (!canvas) return;
		const css = Math.round(canvas.clientWidth) || (vw <= 720 ? 110 : 200);
		if (globe && Math.abs(css - globeCss) < 8) return;
		globe?.destroy();
		globeCss = css;
		// 按 2× CSS 像素渲染：1× 屏（截图 / 外接屏）下球面点阵不会糊成一片。
		// devicePixelRatio 必须同步传 2：phenomenon 会按 canvas.clientWidth * devicePixelRatio
		// 重设画布尺寸，两边不一致会把球放大 2 倍并裁切。
		const renderScale = 2;
		const size = Math.round(css * renderScale);
		canvas.width = size;
		canvas.height = size;
		const startMs = performance.now();
		globe = createGlobe(canvas, {
			devicePixelRatio: renderScale,
			width: size,
			height: size,
			phi: PHI_BASE,
			theta: 0.32,
			dark: 1,
			diffuse: 1.6,
			mapSamples: 20000,
			mapBrightness: 3.2,
			baseColor: [0.24, 0.28, 0.33],
			markerColor: [0.95, 0.71, 0.27],
			glowColor: [0.04, 0.06, 0.08],
			markers: [{ location: [23.129, 113.264], size: 0.06 }],
			onRender: (state: Record<string, unknown>) => {
				// 围绕东亚经度做微幅摆动，既保留呼吸感，也不会让广州 marker 转到背面
				const sway = reduce ? 0 : Math.sin((performance.now() - startMs) * 0.00035) * 0.18;
				state.phi = PHI_BASE + phiOffset + sway + scrollY * 0.00012;
			},
		});
	}

	function scheduleGlobe(): void {
		clearTimeout(globeTimer);
		globeTimer = setTimeout(buildGlobe, 240);
	}

	// —— 事件 ——

	clusterSets.forEach((buttons, setIndex) => {
		buttons.forEach((button) => {
			button.addEventListener('click', (event) => {
				event.stopPropagation();
				if (setIndex !== plate) return;
				openArchive(Number(button.dataset.cluster));
			});
		});
	});

	pipEls.forEach((button) => {
		button.addEventListener('click', (event) => {
			event.stopPropagation();
			setPlate(Number(button.dataset.plate));
		});
	});

	document.addEventListener('click', (event) => {
		if (!archiveOpen) return;
		const target = event.target as Element | null;
		// 簇、进度线、档案本身、顶栏链接都不算「点空白」
		if (target?.closest('.cluster, .pips, .cluster-file, .site-header')) return;
		closeArchive();
	});

	document.addEventListener('keydown', (event) => {
		if (event.key === 'Escape') {
			if (archiveOpen) closeArchive();
			return;
		}
		if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
		const target = event.target as HTMLElement | null;
		if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) {
			return;
		}
		event.preventDefault();
		setPlate(plate + (event.key === 'ArrowRight' ? 1 : -1));
	});

	window.addEventListener('scroll', requestFrame, { passive: true });
	window.addEventListener('resize', () => {
		measureLayout();
		requestFrame();
		scheduleGlobe();
	});

	// —— 启动 ——

	measureLayout();
	originX = vw / 2;
	originY = vh / 2;
	paintTiers();
	syncFocus(null);
	buildGlobe();
	requestFrame();
	// 字体 / 视口稳定后再量一次（移动端地址栏收起会改变视口高度）
	setTimeout(() => {
		measureLayout();
		requestFrame();
	}, 260);
}
