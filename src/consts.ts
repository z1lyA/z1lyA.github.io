import type { ImageMetadata } from 'astro';
import heroNtlPrd from './assets/hero-ntl-prd.webp';

// 站点全局数据：改这里即可换站名 / 简介 / 首页底图
export const SITE_TITLE = 'GeoPortfolio'; // 页面里显示的大标题
export const SITE_AUTHOR = 'z1lyA';
// 浏览器标签页显示的标题
export const SITE_TAB_TITLE = `${SITE_TITLE}: ${SITE_AUTHOR}`;
export const SITE_TAGLINE = '地理学人的项目集 · Code · Map · Think';
export const SITE_DESCRIPTION = 'GIS · GeoAI · 地图与代码项目 —— z1lyA 的个人空间';

// —— 首页底图（夜光栅格）——
// HERO_MODE = 'plates'：按 HERO_PLATES 的顺序轮换 5 张地图作品（数据来自 src/content/map）；
// HERO_MODE = 'single'：只用 HERO_SINGLE 一张（例如以后用 GEE 出的夜光遥感图替代），
//   换单张时把图片 import 进来填到 HERO_SINGLE.src，并准备好 4–6 个内容锚点（见 src/data/hero-clusters.ts）。
export type HeroPlate = {
	slug: string; // src/content/map/<slug>.md 的文件名（不含扩展名）
	note?: string; // 可选：图注第二行覆盖（默认由日期 + 首个标签生成）
};

export const HERO_PLATES: HeroPlate[] = [
	{ slug: 'thesis-guangzhou' },
	{ slug: 'guangzhou-population' },
	{ slug: 'haizhu-third-space' },
	{ slug: 'rs-guangzhou-lst' },
	{ slug: 'gis-mapping-practice' },
];

export const HERO_MODE: 'plates' | 'single' = 'single';

// 单张底图模式（HERO_MODE = 'single' 时生效）。src 需为 import 进来的 ImageMetadata。
export const HERO_SINGLE: {
	src: ImageMetadata;
	title: string;
	note: string;
} | null = {
	src: heroNtlPrd,
	title: '粤港澳大湾区 · 夜间灯光遥感影像',
	note: 'NASA VIIRS Black Marble · 500m · 111.6°E – 115.4°E',
};
