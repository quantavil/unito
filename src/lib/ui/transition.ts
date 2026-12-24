import { tick } from 'svelte';

/** Cross-fade a state change where view transitions exist and motion is welcome. */
export function withTransition(change: () => void): void {
	if (
		typeof document.startViewTransition !== 'function' ||
		matchMedia('(prefers-reduced-motion: reduce)').matches
	) {
		change();
		return;
	}
	const transition = document.startViewTransition(async () => {
		change();
		await tick();
	});
	// a skipped transition (hidden tab, rapid re-trigger) still applies the change
	transition.ready.catch(() => {});
}
