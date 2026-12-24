<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from '#lib/ui/Icon.svelte';

	// Chromium-only; elsewhere the event never fires and no button appears
	interface InstallPromptEvent extends Event {
		prompt(): Promise<void>;
		userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
	}

	let prompt = $state<InstallPromptEvent | null>(null);

	onMount(() => {
		const offer = (e: Event) => {
			e.preventDefault();
			prompt = e as InstallPromptEvent;
		};
		const done = () => (prompt = null);
		window.addEventListener('beforeinstallprompt', offer);
		window.addEventListener('appinstalled', done);
		return () => {
			window.removeEventListener('beforeinstallprompt', offer);
			window.removeEventListener('appinstalled', done);
		};
	});

	async function install() {
		const event = prompt;
		// a prompt event can only be used once
		prompt = null;
		await event?.prompt();
	}
</script>

{#if prompt}
	<button class="btn install" onclick={install} aria-label="Install Unito as an app">
		<Icon name="install" size={16} />
		<span>Install</span>
	</button>
{/if}

<style>
	@media (width < 40rem) {
		.install {
			width: var(--control);
			padding: 0;
		}
		span {
			display: none;
		}
	}
</style>
