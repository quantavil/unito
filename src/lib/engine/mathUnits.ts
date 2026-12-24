/**
 * Registry units that mathjs lacks (or defines differently), registered so that
 * smart-bar expressions agree with the grid. Factors come from the registry, so
 * there is one source of truth.
 */
import { getUnit } from '../registry/index.ts';

/** category -> [mathjs SI unit, SI units per category base unit] */
const SI: Record<string, readonly [string, number]> = {
	length: ['m', 1],
	area: ['m^2', 1],
	mass: ['kg', 1],
	volume: ['L', 1],
	time: ['s', 1],
	energy: ['J', 1],
	speed: ['m/s', 1],
	force: ['N', 1],
	torque: ['N m', 1],
	flowRate: ['L/s', 1],
	typography: ['m', 0.0254 / 96]
};

/** [mathjs name, category, unit id, extra aliases] */
const EXTRA: readonly (readonly [string, string, string, (readonly string[])?])[] = [
	['gaj', 'length', 'gaj'],
	['hath', 'length', 'hath'],
	['nmi', 'length', 'nmi'],
	['bigha', 'area', 'bigha'],
	['biswa', 'area', 'biswa'],
	['kanal', 'area', 'kanal'],
	['marla', 'area', 'marla'],
	['guntha', 'area', 'guntha'],
	['ha', 'area', 'hectare'],
	['tola', 'mass', 'tola', ['tolas']],
	['masha', 'mass', 'masha'],
	['ratti', 'mass', 'ratti', ['rattis']],
	['maund', 'mass', 'maund'],
	['quintal', 'mass', 'quintal', ['quintals', 'qtl']],
	['carat', 'mass', 'carat', ['carats']],
	['st', 'mass', 'stone'],
	// mathjs "ton" is the 2000 lb short ton; the app's ton is the metric one
	['ton', 'mass', 'tonne', ['tons']],
	['tbsp', 'volume', 'tbsp'],
	['tsp', 'volume', 'tsp'],
	['cupm', 'volume', 'cupm', ['metriccup']],
	['ukgal', 'volume', 'galuk', ['impgal']],
	['ukpt', 'volume', 'ptuk', ['imppt']],
	['ukfloz', 'volume', 'flozuk'],
	['yr', 'time', 'year', ['yrs']],
	['cal', 'energy', 'cal'],
	['kcal', 'energy', 'kcal'],
	['knot', 'speed', 'knot', ['knots', 'kt', 'kn']],
	['kph', 'speed', 'kmh'],
	['fps', 'speed', 'fts'],
	['Nm', 'torque', 'newtonmeter'],
	['cumec', 'flowRate', 'cumec', ['cumecs']],
	['cusec', 'flowRate', 'cusec', ['cusecs', 'cfs']],
	['cfm', 'flowRate', 'cfm'],
	['gpm', 'flowRate', 'gpm'],
	['lpm', 'flowRate', 'lpm'],
	['lps', 'flowRate', 'lps'],
	['point', 'typography', 'point', ['points']],
	['px', 'typography', 'px', ['pixel', 'pixels']],
	['pc', 'typography', 'pica', ['pica', 'picas']],
	['rem', 'typography', 'rem'],
	['em', 'typography', 'em']
];

export interface MathUnit {
	name: string;
	definition: string;
	aliases: string[];
}

export function mathUnits(): MathUnit[] {
	return EXTRA.map(([name, categoryId, unitId, aliases = []]) => {
		const unit = getUnit(categoryId, unitId);
		const [siUnit, scale] = SI[categoryId];
		return {
			name,
			definition: `${(unit.toBase as number) * scale} ${siUnit}`,
			aliases: [...aliases]
		};
	});
}
