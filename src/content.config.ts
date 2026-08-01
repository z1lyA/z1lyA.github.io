import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// 所有内容（文章 / 地图 / 仓库）统一放 src/content/blog/
// 用 frontmatter 的 category 字段区分三类，作品索引页按 category 分组
const blog = defineCollection({
	loader: glob({ base: './src/content/blog', pattern: '**/*.{md,mdx}' }),
	schema: ({ image }) =>
		z.object({
			title: z.string(),
			description: z.string(),
			pubDate: z.coerce.date(),
			updatedDate: z.coerce.date().optional(),
			// 三类：文章（课程论文/skill/随笔）· 地图（截图+说明）· 仓库（GitHub 作品）
			category: z.enum(['文章', '地图', '仓库']).default('文章'),
			tags: z.array(z.string()).default([]),
			// 仓库类可用 repoUrl 指向 GitHub；地图/文章可留空
			repoUrl: z.string().url().optional(),
			heroImage: z.optional(image()),
		}),
});

export const collections = { blog };
