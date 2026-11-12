import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// 三类内容各自独立集合，目录即类别：
//   src/content/map/   → 地图作品（列表 /map/ + 详情 /map/<slug>/）
//   src/content/works/ → 代码项目（列表 /works/ + 详情 /works/<slug>/）
//   src/content/notes/ → 文字笔记（列表 /blog/ + 详情 /blog/<slug>/）
// category 字段已废弃：集合名本身就是类别，未来加文件无需再写对 category。
const frontmatter = ({ image }: { image: any }) =>
	z.object({
		title: z.string(),
		description: z.string(),
		pubDate: z.coerce.date(),
		updatedDate: z.coerce.date().optional(),
		tags: z.array(z.string()).default([]),
		repoUrl: z.string().url().optional(),
		heroImage: z.optional(image()),
		// 头图呈现方式：wide = 宽幅大图（照片/地图，默认）；icon = 方形应用图标（不裁成 2:1）
		heroStyle: z.enum(['wide', 'icon']).default('wide'),
	});

const map = defineCollection({
	loader: glob({ base: './src/content/map', pattern: '**/*.{md,mdx}' }),
	schema: frontmatter,
});
const works = defineCollection({
	loader: glob({ base: './src/content/works', pattern: '**/*.{md,mdx}' }),
	schema: frontmatter,
});
const notes = defineCollection({
	loader: glob({ base: './src/content/notes', pattern: '**/*.{md,mdx}' }),
	schema: frontmatter,
});

export const collections = { map, works, notes };
