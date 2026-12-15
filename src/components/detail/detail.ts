// 详情页共用工具：集合元信息、字数粗算、上下篇 / 相关条目、日期格式。
// 只给 src/pages/{works,map,blog}/[...slug].astro 与 src/layouts/BlogPost.astro 使用。
import type { CollectionEntry } from 'astro:content';

export type CollectionName = 'works' | 'map' | 'notes';

export type CollectionMeta = { label: string; code: string; listHref: string };

// 三类集合的卷宗编号前缀与列表出口
export const COLLECTION_META: Record<CollectionName, CollectionMeta> = {
	works: { label: '项目', code: 'W', listHref: '/works/' },
	map: { label: '地图', code: 'M', listHref: '/map/' },
	notes: { label: '笔记', code: 'N', listHref: '/blog/' },
};

// 三类集合共用同一份 frontmatter schema，这里取 works 的 data 类型即可
export type DetailData = CollectionEntry<'works'>['data'];

export type DetailPost = {
	id: string;
	collection: CollectionName;
	body?: string;
	data: DetailData;
};

export type Heading = { depth: number; slug: string; text: string };

export type Neighbor = { href: string; title: string };

export type DetailContext = {
	number: number;
	prev: Neighbor | null;
	next: Neighbor | null;
	related: Neighbor[];
};

type DetailEntry = {
	id: string;
	data: { title: string; pubDate: Date; tags: string[] };
};

export function pad2(n: number): string {
	return String(n).padStart(2, '0');
}

// 2026-07-26 → 2026.07.26（等宽注记里的日期口径）
export function formatDate(date: Date): string {
	return date.toISOString().slice(0, 10).replace(/-/g, '.');
}

// 字数粗算：去掉代码块 / 行内代码 / 图片 / 链接 URL / HTML 标签与 Markdown 语法后，
// 按非空白字符计数，再约整到百位（只用于卷宗栏的「约 N 字」，不做精确统计）。
export function countWords(markdown: string | undefined): number {
	if (!markdown) return 0;
	let text = markdown;
	text = text.replace(/^---[\s\S]*?---/, ''); // frontmatter 兜底（正常已由 body 剥离）
	text = text.replace(/```[\s\S]*?```/g, '');
	text = text.replace(/~~~[\s\S]*?~~~/g, '');
	text = text.replace(/`[^`\n]*`/g, '');
	text = text.replace(/<[^>]+>/g, '');
	text = text.replace(/!\[[^\]]*\]\([^)]*\)/g, '');
	text = text.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');
	text = text.replace(/https?:\/\/\S+/g, '');
	text = text.replace(/[#>*_~|]/g, ' ');
	const chars = text.replace(/\s+/g, '').length;
	return Math.round(chars / 100) * 100;
}

// 卷宗编号 / 上下篇 / 相关条目：列表按发布日期倒序（最新 = 01）。
// 上一篇 = 更早发布，下一篇 = 更新发布（与列表页顺序一致）。
export function detailContext<T extends DetailEntry>(
	all: T[],
	currentId: string,
	collection: CollectionName,
): DetailContext {
	const href = (id: string) => `${COLLECTION_META[collection].listHref}${id}/`;
	const sorted = [...all].sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());
	const idx = sorted.findIndex((p) => p.id === currentId);
	const current = idx >= 0 ? sorted[idx] : undefined;

	const prevEntry = idx >= 0 && idx + 1 < sorted.length ? sorted[idx + 1] : null;
	const nextEntry = idx > 0 ? sorted[idx - 1] : null;

	const related = current
		? sorted
				.filter((p) => p.id !== currentId)
				.map((p) => ({
					entry: p,
					score: p.data.tags.filter((t) => current.data.tags.includes(t)).length,
				}))
				.filter((x) => x.score > 0)
				.sort((a, b) => b.score - a.score)
				.slice(0, 2)
				.map((x) => ({ href: href(x.entry.id), title: x.entry.data.title }))
		: [];

	return {
		number: idx >= 0 ? idx + 1 : 1,
		prev: prevEntry ? { href: href(prevEntry.id), title: prevEntry.data.title } : null,
		next: nextEntry ? { href: href(nextEntry.id), title: nextEntry.data.title } : null,
		related,
	};
}
