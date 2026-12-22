// 首页「夜光栅格」每张底图的三个亮簇（内容锚点）。
//
// x / y 是原图上的百分比坐标（0–100，左上为原点）：脚本会按 object-fit: cover
// 的几何换算成视口坐标，因此换底图 / 改图片尺寸后不用重新手调百分比。
// label 控制在 4 个汉字内：它同时出现在簇标注和底部四档读数里。
// note 是点击后「簇档案」里的一句话说明，href 指向对应图版详情页 /map/<slug>/。
//
// 注意：首页底图用的是每篇 map 的 heroImage（不是整组图），所以三个簇只描述
// 「这张底图里真实可见」的区域，不引用图组里另外几张图的内容。
// 全部事实来自 src/content/map/*.md，不编造数据。

export type HeroCluster = {
	label: string;
	note: string;
	href: string;
	x: number;
	y: number;
};

export const HERO_CLUSTERS: Record<string, HeroCluster[]> = {
	// 单张夜光遥感底图 = hero-ntl-prd.webp（NASA VIIRS Black Marble 500m，111.6°E–115.4°E）
	// 坐标由投影公式反算，分别对应广佛核心、深港走廊与珠澳湾口三处真实夜光亮簇。
	nightlight: [
		{
			label: '广佛核心',
			note: '以广州—佛山连片建成区为研究原点，聚焦城市形态、功能混合与可解释 GNN。',
			href: '/works/como-extraction/',
			x: 41.6,
			y: 30.9,
		},
		{
			label: '深港走廊',
			note: '东莞—深圳—香港高密度创新走廊：桌面工具、DSH 插件与 GeoAI 工程实践。',
			href: '/works/',
			x: 65.4,
			y: 58.9,
		},
		{
			label: '珠澳湾口',
			note: '珠江口西岸与海湾岸线：遥感反演、空间自相关与论文方法笔记。',
			href: '/blog/',
			x: 51.3,
			y: 70.6,
		},
	],

	// 图 01 · 底图 = thesis-urban-function.webp（Fig 2 广州城市功能分布）
	// 图面：左侧越秀区位缩略图 + 主图 EULUC 功能配色、黄色越秀区边界、图例、指北针与比例尺。
	'thesis-guangzhou': [
		{
			label: '越秀区位',
			note: '左侧缩略图交代越秀在广州的位置，主图以越秀及周边核心研究区为焦点。',
			href: '/map/thesis-guangzhou/',
			x: 18,
			y: 43,
		},
		{
			label: '功能分布',
			note: 'EULUC 2.0 五类城市功能用地分层配色：居住、商业、工业、交通、公共管理与服务。',
			href: '/map/thesis-guangzhou/',
			x: 55,
			y: 28,
		},
		{
			label: '越秀边界',
			note: '黄色线勾出越秀区边界，主图放大核心研究区，功能与形态分析都在此范围内。',
			href: '/map/thesis-guangzhou/',
			x: 56,
			y: 43,
		},
	],

	// 图 02 · 底图 = thematic-guangzhou-population.webp（整张人口分布图，宽幅 2000×975）
	'guangzhou-population': [
		{
			label: '分级断点',
			note: '人口数据长尾明显，用等间距分级会让绝大多数单元挤在同一色阶，因此按数据分布调整断点。',
			href: '/map/guangzhou-population/',
			x: 30,
			y: 44,
		},
		{
			label: '单色渐变',
			note: '低饱和到高饱和的单色渐变表达数量递增，保持从低到高的顺序感。',
			href: '/map/guangzhou-population/',
			x: 52,
			y: 38,
		},
		{
			label: '宽幅版面',
			note: '宽幅横版下图例横排、标题居上，主图占满中部，图面平衡是这张图的训练重点。',
			href: '/map/guangzhou-population/',
			x: 70,
			y: 55,
		},
	],

	// 图 03 · 底图 = haizhu-hotspot.webp（Getis-Ord Gi* 冷热点图）
	// 图面：西北连片红色热点、北部赤岗一带次级热点、东南海珠湿地蓝色冷点，左侧图例。
	'haizhu-third-space': [
		{
			label: '西北热点',
			note: '热点集中在西北江南中—昌岗一带，是 99% 置信度的连片红色高聚集区。',
			href: '/map/haizhu-third-space/',
			x: 26,
			y: 31,
		},
		{
			label: '赤岗',
			note: '北部赤岗一带的次级热点，紧邻广州塔与琶洲。',
			href: '/map/haizhu-third-space/',
			x: 48,
			y: 23,
		},
		{
			label: '湿地冷点',
			note: '东南海珠湿地及生态管控区为冷点，与西北热点构成「西北高、东南低」的格局。',
			href: '/map/haizhu-third-space/',
			x: 60,
			y: 48,
		},
	],

	// 图 04 · 底图 = rs-guangzhou-lst.webp（2021-12-05 广州地表温度反演图，竖幅 2000×2829）
	// 图面：中南部建成区连片高温、珠江水系与北部水库冷色、从化山地低温，左侧图例与比例尺。
	'rs-guangzhou-lst': [
		{
			label: '建成区',
			note: '建成区连片高温，中心城区与外围的温差是这张图最直观的读点。',
			href: '/map/rs-guangzhou-lst/',
			x: 46,
			y: 58,
		},
		{
			label: '水体低温',
			note: '珠江水系与水库在温度栅格上呈蓝色低温，与建成区连片高温形成对照。',
			href: '/map/rs-guangzhou-lst/',
			x: 44,
			y: 48,
		},
		{
			label: '山地低温',
			note: '北部从化山地与林地低温，构成这幅 LST 图的冷色背景。',
			href: '/map/rs-guangzhou-lst/',
			x: 61,
			y: 36,
		},
	],

	// 图 05 · 底图 = gis-taishan-terrain.webp（台山市地形图）
	// 图面：高程色带（低地绿—山地褐）、浅蓝水系叠加、行政边界与乡镇注记，左侧图例。
	'gis-mapping-practice': [
		{
			label: '高程色带',
			note: '高程色带从低地绿到山地褐，是这张地形图的底图语言。',
			href: '/map/gis-mapping-practice/',
			x: 62,
			y: 55,
		},
		{
			label: '水系叠加',
			note: '河流与水库以浅蓝叠加在地形上，是台山地形图的水系要素。',
			href: '/map/gis-mapping-practice/',
			x: 50,
			y: 60,
		},
		{
			label: '台山边界',
			note: '行政边界勾出台山市范围，乡镇注记与点位叠加在地形底图上。',
			href: '/map/gis-mapping-practice/',
			x: 46,
			y: 38,
		},
	],
};
