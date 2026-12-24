<script lang="ts">
	import { updated } from '$app/state';
	import Icon from '#lib/ui/Icon.svelte';

	let dismissed = $state(false);
</script>

<!-- SvelteKit polls for a new deployment and flips updated.current -->
<div role="status">
	{#if updated.current && !dismissed}
		<div class="update">
			<p><strong>A new version of Unito is ready.</strong> Your history and pins stay.</p>
			<button class="btn solid" onclick={() => location.reload()}>
				<Icon name="refresh" size={16} />
				Reload
			</button>
			<button class="btn ghost" onclick={() => (dismissed = true)}>Later</button>
		</div>
	{/if}
</div>

<style>
	.update {
		position: fixed;
		inset-inline: var(--s-3);
		bottom: calc(var(--s-3) + env(safe-area-inset-bottom));
		z-index: 90;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: flex-end;
		gap: var(--s-2);
		max-width: 34rem;
		margin-inline: auto;
		padding: var(--s-3) var(--s-3) var(--s-3) var(--s-4);
		border: 1px solid var(--line-strong);
		border-radius: var(--r-3);
		background: var(--surface);
		box-shadow: var(--lift);
		font-size: var(--text-s);
		transition:
			opacity 250ms var(--ease),
			translate 250ms var(--ease);
		@starting-style {
			opacity: 0;
			translate: 0 12px;
		}
	}
	p {
		flex: 1;
		min-width: 14rem;
	}
</style>
