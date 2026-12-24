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

/** Every category the registry lists, grouped in first-seen order, then the panel tools. */
export const navGroups: { label: string; items: NavItem[] }[] = (() => {
	const groups = new Map<string, NavItem[]>();
	for (const c of categoryList) {
		const label = GROUP_LABELS[c.group] ?? c.group;
		if (!groups.has(label)) groups.set(label, []);
		groups.get(label)!.push({ id: c.id, label: c.label });
	}
	groups.set('Tools', PANEL_TABS);
	return [...groups].map(([label, items]) => ({ label, items }));
})();

export const navItems: NavItem[] = navGroups.flatMap((g) => g.items);
