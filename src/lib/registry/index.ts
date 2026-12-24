import { categoryList } from './data.ts';
import type { Category, Unit, NonLinearUnit } from './types.ts';

export const categories: Record<string, Category> = Object.fromEntries(
	categoryList.map((c) => [c.id, c])
);
export { categoryList };
export type { Category, Unit };

function isNonLinear(u: Unit): u is NonLinearUnit {
	return typeof u.toBase === 'function';
}

function toBase(u: Unit, v: number): number {
	return isNonLinear(u) ? u.toBase(v) : v * u.toBase;
}
function fromBase(u: Unit, v: number): number {
	return isNonLinear(u) ? u.fromBase(v) : v / u.toBase;
}

export function getUnit(categoryId: string, unitId: string): Unit {
	const unit = categories[categoryId]?.units.find((x) => x.id === unitId);
	if (!unit) throw new Error(`Unknown unit "${unitId}" in category "${categoryId}"`);
	return unit;
}

export function convert(value: number, categoryId: string, fromId: string, toId: string): number {
	return fromBase(getUnit(categoryId, toId), toBase(getUnit(categoryId, fromId), value));
}

export interface UnitRef {
	category: Category;
	unit: Unit;
}

/**
 * Every exact match on id, symbol, name, or alias (case-insensitive), in
 * registry order, at most one per category. A token such as "pt" or "in" means
 * different units in different categories.
 */
export function findUnits(token: string): UnitRef[] {
	const q = token.trim().toLowerCase();
	if (!q) return [];
	const refs: UnitRef[] = [];
	for (const category of categoryList) {
		const unit = category.units.find(
			(u) =>
				u.id === q ||
				u.symbol.toLowerCase() === q ||
				u.name.toLowerCase() === q ||
				u.aliases.some((a) => a.toLowerCase() === q)
		);
		if (unit) refs.push({ category, unit });
	}
	return refs;
}

/** The first (primary) match for a token. */
export function findUnit(token: string): UnitRef | null {
	return findUnits(token)[0] ?? null;
}

/** The first reading of two tokens that puts both in the same category. */
export function findUnitPair(from: string, to: string): { from: UnitRef; to: UnitRef } | null {
	const targets = findUnits(to);
	for (const source of findUnits(from)) {
		const target = targets.find((t) => t.category === source.category);
		if (target) return { from: source, to: target };
	}
	return null;
}

/** Ranked substring search over names/symbols/aliases for the suggestions dropdown. */
export function searchUnits(query: string, limit = 5): UnitRef[] {
	const q = query.trim().toLowerCase();
	if (q.length < 2) return [];
	const scored: { ref: UnitRef; score: number }[] = [];
	for (const category of categoryList) {
		for (const unit of category.units) {
			const hay = [unit.name, unit.symbol, unit.id, ...unit.aliases].map((s) => s.toLowerCase());
			let score = 0;
			if (hay.includes(q)) score = 3;
			else if (hay.some((h) => h.startsWith(q))) score = 2;
			else if (hay.some((h) => h.includes(q))) score = 1;
			if (score) scored.push({ ref: { category, unit }, score });
		}
	}
	return scored
		.sort((a, b) => b.score - a.score)
		.slice(0, limit)
		.map((s) => s.ref);
}
