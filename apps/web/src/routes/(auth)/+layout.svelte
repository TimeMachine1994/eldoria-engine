<script lang="ts">
	import { NightScene } from '#lib/ui/index.ts';
	let { children } = $props();
</script>

<NightScene />
<main class="auth">
	<a class="brand" href="/">ELDORIA</a>
	{@render children()}
</main>

<style>
	.auth {
		position: relative;
		z-index: 1;
		min-height: 100dvh;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: var(--sp-4);
		padding: var(--sp-4);
	}
	.brand {
		font-family: var(--font-display);
		font-size: var(--fs-xl);
		letter-spacing: 0.12em;
		color: var(--gold-bright);
		text-decoration: none;
		text-shadow: 0 2px 0 #2a1406;
	}
</style>
