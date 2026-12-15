// 通用列表页交互：标题搜索 + 标签筛选 + 客户端翻页
// 容器需加 class="listing" 与 data-per-page；内部包含：
//   [data-search]        搜索框（按标题子串匹配）
//   [data-tags]          标签容器（脚本自动填入标签 chip）
//   [data-item]          每条内容（需 data-title / data-tags="a|b|c"）
//   [data-empty]         无结果时的空状态
//   [data-count]         显示当前匹配数量
//   [data-reset]         清除筛选按钮
//   [data-pager]         翻页控件容器

export function initListing(root: HTMLElement): void {
	const items = Array.from(root.querySelectorAll<HTMLElement>('[data-item]'));
	const searchInput = root.querySelector<HTMLInputElement>('[data-search]');
	const tagsWrap = root.querySelector<HTMLElement>('[data-tags]');
	const pager = root.querySelector<HTMLElement>('[data-pager]');
	const emptyEl = root.querySelector<HTMLElement>('[data-empty]');
	const countEl = root.querySelector<HTMLElement>('[data-count]');
	const resetBtn = root.querySelector<HTMLButtonElement>('[data-reset]');
	const perPage = Number(root.dataset.perPage) || 6;

	const selected = new Set<string>();
	let query = '';
	let page = 1;

	// 汇总本页所有标签（按出现频次降序，同频按中文拼音序），避免高频标签被字母序埋没
	const tagCounts = new Map<string, number>();
	for (const it of items) {
		for (const t of (it.dataset.tags || '').split('|')) {
			if (t) tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1);
		}
	}
	const allTags = Array.from(tagCounts.keys()).sort(
		(a, b) => (tagCounts.get(b)! - tagCounts.get(a)!) || a.localeCompare(b, 'zh-Hans-CN'),
	);

	const MAX_COLLAPSED_TAGS = 10;
	let tagsExpanded = false;
	const extraChips: HTMLButtonElement[] = [];
	let syncMore: (() => void) | null = null;

	allTags.forEach((t, idx) => {
		const chip = document.createElement('button');
		chip.type = 'button';
		chip.className = 'tag-chip';
		if (idx >= MAX_COLLAPSED_TAGS) {
			chip.classList.add('is-hidden');
			extraChips.push(chip);
		}
		chip.textContent = t;
		chip.setAttribute('aria-pressed', 'false');
		chip.addEventListener('click', () => {
			if (selected.has(t)) {
				selected.delete(t);
				chip.classList.remove('active');
				chip.setAttribute('aria-pressed', 'false');
			} else {
				selected.add(t);
				chip.classList.add('active');
				chip.setAttribute('aria-pressed', 'true');
			}
			page = 1;
			render();
		});
		tagsWrap?.appendChild(chip);
	});

	if (extraChips.length > 0 && tagsWrap) {
		const moreBtn = document.createElement('button');
		moreBtn.type = 'button';
		moreBtn.className = 'tag-chip is-more';
		moreBtn.setAttribute('aria-expanded', 'false');
		syncMore = () => {
			for (const c of extraChips) {
				const keepVisible = tagsExpanded || c.classList.contains('active');
				c.classList.toggle('is-hidden', !keepVisible);
			}
			const hiddenCount = extraChips.filter((c) => c.classList.contains('is-hidden')).length;
			moreBtn.textContent = tagsExpanded ? '收起标签' : `+${hiddenCount} 更多`;
			moreBtn.style.display = !tagsExpanded && hiddenCount === 0 ? 'none' : '';
			moreBtn.setAttribute('aria-expanded', tagsExpanded ? 'true' : 'false');
		};
		syncMore();
		moreBtn.addEventListener('click', () => {
			tagsExpanded = !tagsExpanded;
			syncMore();
		});
		tagsWrap.appendChild(moreBtn);
	}

	function itemTags(it: HTMLElement): string[] {
		return (it.dataset.tags || '').split('|').filter(Boolean);
	}

	function matches(it: HTMLElement): boolean {
		const title = (it.dataset.title || '').toLowerCase();
		if (query && !title.includes(query)) return false;
		if (selected.size) {
			const its = itemTags(it);
			if (!Array.from(selected).some((s) => its.includes(s))) return false;
		}
		return true;
	}

	function render(): void {
		const visible = items.filter(matches);
		const totalPages = Math.max(1, Math.ceil(visible.length / perPage));
		if (page > totalPages) page = totalPages;
		const start = (page - 1) * perPage;
		const pageItems = visible.slice(start, start + perPage);

		for (const it of items) it.style.display = 'none';
		for (const it of pageItems) it.style.display = '';

		if (emptyEl) emptyEl.style.display = visible.length ? 'none' : '';
		if (countEl) countEl.textContent = String(visible.length);
		// 清除筛选按钮常驻可见：默认浅色提示态，有筛选时高亮
		if (resetBtn) {
			resetBtn.style.display = '';
			resetBtn.classList.toggle('is-active', Boolean(query) || selected.size > 0);
		}
		renderPager(totalPages);
	}

	function renderPager(totalPages: number): void {
		if (!pager) return;
		pager.innerHTML = '';
		if (totalPages <= 1) return;

		const prev = document.createElement('button');
		prev.className = 'page-btn';
		prev.textContent = '← 上一页';
		prev.disabled = page <= 1;
		prev.addEventListener('click', () => {
			if (page > 1) {
				page--;
				render();
			}
		});

		const label = document.createElement('span');
		label.className = 'page-label';
		label.textContent = `第 ${page} / ${totalPages} 页`;

		const next = document.createElement('button');
		next.className = 'page-btn';
		next.textContent = '下一页 →';
		next.disabled = page >= totalPages;
		next.addEventListener('click', () => {
			if (page < totalPages) {
				page++;
				render();
			}
		});

		pager.append(prev, label, next);
	}

	searchInput?.addEventListener('input', () => {
		query = (searchInput.value || '').trim().toLowerCase();
		page = 1;
		render();
	});

	resetBtn?.addEventListener('click', () => {
		query = '';
		selected.clear();
		page = 1;
		if (searchInput) searchInput.value = '';
		tagsWrap?.querySelectorAll('.tag-chip.active').forEach((c) => {
			c.classList.remove('active');
			c.setAttribute('aria-pressed', 'false');
		});
		render();
	});

	render();
}
