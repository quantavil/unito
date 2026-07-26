import { persisted } from './persisted';
import { categoryList } from '../registry';
import { NOTATIONS, type Notation } from '../format';

export type Theme = 'auto' | 'light' | 'dark';

/** Tabs that render a dedicated panel instead of the unit grid. */
export const PANEL_TABS = [
	{ id: 'bases', label: 'Bases' },
	{ id: 'numerals', label: 'Numerals' },
	{ id: 'encode', label: 'Encode' },
	{ id: 'date', label: 'Date' }
];

const TAB_IDS = new Set([...categoryList.map((c) => c.id), ...PANEL_TABS.map((t) => t.id)]);

const isStringArray = (v: unknown) => Array.isArray(v) && v.every((x) => typeof x === 'string');

export const activeCategory = persisted<string>(
	'almanac.category.v1',
	'length',
	(v) => typeof v === 'string' && TAB_IDS.has(v)
);
export const notation = persisted<Notation>('almanac.notation.v1', 'auto', (v) =>
	NOTATIONS.some((n) => n.id === v)
);
/** significant digits shown across grid, result card, and siblings */
export const precision = persisted<number>(
	'almanac.precision.v1',
	6,
	(v) => typeof v === 'number' && v >= 2 && v <= 10
);
export const theme = persisted<Theme>(
	'almanac.theme.v1',
	'auto',
	(v) => v === 'auto' || v === 'light' || v === 'dark'
);
/** pinned unit ids per category, shown first in the grid */
export const pinned = persisted<Record<string, string[]>>(
	'almanac.pinned.v1',
	{},
	(v) => !!v && typeof v === 'object' && !Array.isArray(v) && Object.values(v).every(isStringArray)
);
