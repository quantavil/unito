import { categoryList } from '#lib/registry/index.ts';
import { PANEL_TABS } from '#lib/stores/settings.ts';

export interface NavItem {
	id: string;
	label: string;
}

/** Registry group names are data; these are the headings people read. */
const GROUP_LABELS: Record<string, string> = {
	Common: 'Everyday',
	'Regional-heavy': 'Everyday'
};

/** Registry categories grouped in first-seen order, with the panel tools second so they're in view. */
export const navGroups: { label: string; items: NavItem[] }[] = (() => {
	const groups = new Map<string, NavItem[]>();
	for (const c of categoryList) {
		const label = GROUP_LABELS[c.group] ?? c.group;
		if (!groups.has(label)) groups.set(label, []);
		groups.get(label)!.push({ id: c.id, label: c.label });
	}
	const [first, ...rest] = [...groups].map(([label, items]) => ({ label, items }));
	return [first, { label: 'Tools', items: PANEL_TABS }, ...rest];
})();

export const navItems: NavItem[] = navGroups.flatMap((g) => g.items);
