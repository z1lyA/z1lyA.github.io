import { getCollection } from 'astro:content';
import rss from '@astrojs/rss';
import { SITE_DESCRIPTION, SITE_TITLE } from '../consts';

export async function GET(context) {
	const posts = await getCollection('blog');
	return rss({
		title: SITE_TITLE,
		description: SITE_DESCRIPTION,
		site: context.site,
		// 链接需与实际路由一致：地图/作品在 /works/，笔记在 /blog/
		items: posts.map((post) => ({
			...post.data,
			link: post.data.category === '笔记' ? `/blog/${post.id}/` : `/works/${post.id}/`,
		})),
	});
}
