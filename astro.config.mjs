// @ts-check

import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
	// GitHub Pages 用户站：仓库名即 <用户名>.github.io
	site: 'https://z1lyA.github.io',
	integrations: [mdx(), sitemap()],
	// 开发工具栏会遮住首页底部细线并出现在截图里；截图取证需要干净画面。
	devToolbar: { enabled: false },
});
