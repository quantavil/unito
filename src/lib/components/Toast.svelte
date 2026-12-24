<script lang="ts">
	import { toast } from '#lib/stores/toast.ts';
	import Icon from '#lib/ui/Icon.svelte';
</script>

<!-- the live region stays mounted so screen readers hear the first message too -->
<div class="region" role="status">
	{#if $toast}
		<div class="toast">
			<Icon name={$toast.startsWith('Failed') ? 'alert' : 'check'} />
			{$toast}
		</div>
	{/if}
</div>

<style>
	.region {
		position: fixed;
		inset-inline: var(--s-4);
		bottom: calc(var(--s-5) + env(safe-area-inset-bottom));
		z-index: 100;
		display: flex;
		justify-content: center;
		pointer-events: none;
	}
	.toast {
		display: flex;
		align-items: center;
		gap: var(--s-2);
		padding: var(--s-3) var(--s-4);
		border-radius: var(--r-2);
		background: var(--ink);
		color: var(--bg);
		box-shadow: var(--lift);
		font-size: var(--text-s);
		font-weight: 550;
		transition:
			opacity 180ms var(--ease),
			translate 180ms var(--ease);
		@starting-style {
			opacity: 0;
			translate: 0 8px;
		}
	}
</style>
