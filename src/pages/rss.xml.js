import { getCollection } from 'astro:content';
import rss from '@astrojs/rss';
import { SITE_DESCRIPTION, SITE_TITLE } from '../consts';

export async function GET(context) {
	const mapPosts = await getCollection('map');
	const worksPosts = await getCollection('works');
	const notesPosts = await getCollection('notes');
	const posts = [...mapPosts, ...worksPosts, ...notesPosts];
	return rss({
		title: SITE_TITLE,
		description: SITE_DESCRIPTION,
		site: context.site,
		// 链接需与实际路由一致：地图在 /map/，作品在 /works/，笔记在 /blog/
		items: posts.map((post) => ({
			...post.data,
			link:
				post.collection === 'notes'
					? `/blog/${post.id}/`
					: post.collection === 'map'
						? `/map/${post.id}/`
						: `/works/${post.id}/`,
		})),
	});
}
