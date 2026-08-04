import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// 所有内容（笔记 / 地图 / 作品）统一放 src/content/blog/
// 用 frontmatter 的 category 字段区分三类：
//   地图 + 作品 → 「作品集」页(/works)；笔记 → 「笔记」页(/blog)
const blog = defineCollection({
	loader: glob({ base: './src/content/blog', pattern: '**/*.{md,mdx}' }),
	schema: ({ image }) =>
		z.object({
			title: z.string(),
			description: z.string(),
			pubDate: z.coerce.date(),
			updatedDate: z.coerce.date().optional(),
		// 三类：笔记（课程笔记/论文速记/技术心得）· 地图（截图+说明）· 作品（GitHub 代码项目等）
		category: z.enum(['笔记', '地图', '作品']).default('笔记'),
		tags: z.array(z.string()).default([]),
		// 作品类可用 repoUrl 指向 GitHub；地图/笔记可留空
			repoUrl: z.string().url().optional(),
			heroImage: z.optional(image()),
		}),
});

export const collections = { blog };
