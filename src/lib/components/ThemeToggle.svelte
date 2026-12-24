<script lang="ts">
	import { theme, type Theme } from '#lib/stores/settings.ts';
	import { withTransition } from '#lib/ui/transition.ts';
	import Icon from '#lib/ui/Icon.svelte';

	const order: Theme[] = ['auto', 'light', 'dark'];
	const icon: Record<Theme, string> = { auto: 'auto', light: 'sun', dark: 'moon' };
	const names: Record<Theme, string> = { auto: 'system', light: 'light', dark: 'dark' };

	function cycle() {
		withTransition(() => theme.update((t) => order[(order.indexOf(t) + 1) % order.length]));
	}
</script>

<button
	class="btn ghost icon theme-toggle"
	onclick={cycle}
	title="Theme: {names[$theme]}"
	aria-label="Theme: {names[$theme]}. Click to change."
>
	<Icon name={icon[$theme]} size={20} />
</button>
