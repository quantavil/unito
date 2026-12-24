<!-- the Unito mark: two scales that read equal, joined by the cursor hairline -->
<svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
	<rect class="tile" width="32" height="32" rx="7.5" />
	<path class="scale" d="M6 12.25h20M6 19.75h20" />
	<path class="cursor" d="M20 5.5v21" />
</svg>

<style>
	svg {
		display: block;
	}
	.tile {
		fill: var(--ink);
	}
	.scale {
		stroke: var(--bg);
		stroke-width: 3;
		stroke-linecap: round;
	}
	.cursor {
		stroke: var(--signal);
		stroke-width: 2.5;
		stroke-linecap: round;
	}
</style>
