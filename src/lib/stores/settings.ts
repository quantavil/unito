import { persisted } from './persisted.ts';
import { categoryList } from '../registry/index.ts';
import { NOTATIONS, type Notation } from '../format.ts';

export type Theme = 'auto' | 'light' | 'dark';

/** Tabs that render a dedicated panel instead of the unit grid. */
export const PANEL_TABS = [
	{ id: 'bases', label: 'Bases' },
	{ id: 'numerals', label: 'Numerals' },
	{ id: 'encode', label: 'Encode' },
	{ id: 'date', label: 'Date' },
	{ id: 'money', label: 'Money' },
	{ id: 'bmi', label: 'BMI' }
];

const TAB_IDS = new Set([...categoryList.map((c) => c.id), ...PANEL_TABS.map((t) => t.id)]);

const isStringArray = (v: unknown) => Array.isArray(v) && v.every((x) => typeof x === 'string');

export const activeCategory = persisted<string>(
	'unito.category.v1',
	'length',
	(v) => typeof v === 'string' && TAB_IDS.has(v),
	'almanac.category.v1'
);
export const notation = persisted<Notation>(
	'unito.notation.v1',
	'auto',
	(v) => NOTATIONS.some((n) => n.id === v),
	'almanac.notation.v1'
);
/** significant digits shown across grid, result card, and siblings */
export const precision = persisted<number>(
	'unito.precision.v1',
	6,
	(v) => typeof v === 'number' && v >= 2 && v <= 10,
	'almanac.precision.v1'
);
export const theme = persisted<Theme>(
	'unito.theme.v1',
	'auto',
	(v) => v === 'auto' || v === 'light' || v === 'dark',
	'almanac.theme.v1'
);
/** pinned unit ids per category, shown first in the grid */
export const pinned = persisted<Record<string, string[]>>(
	'unito.pinned.v1',
	{},
	(v) => !!v && typeof v === 'object' && !Array.isArray(v) && Object.values(v).every(isStringArray),
	'almanac.pinned.v1'
);
