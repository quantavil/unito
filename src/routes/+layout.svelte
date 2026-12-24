<script lang="ts">
	import '../app.css';
	import { theme } from '#lib/stores/settings.ts';

	let { children } = $props();

	// 'auto' follows the OS (no attribute); light/dark force it.
	$effect(() => {
		const el = document.documentElement;
		if ($theme === 'auto') el.removeAttribute('data-theme');
		else el.setAttribute('data-theme', $theme);

		// keep the browser chrome in step with a forced theme
		for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
			const scheme = $theme === 'auto' ? meta.dataset.scheme : $theme;
			meta.content = scheme === 'dark' ? '#181b20' : '#fbfcfd';
		}
	});
</script>

{@render children()}
