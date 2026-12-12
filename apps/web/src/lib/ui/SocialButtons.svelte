<!-- One-tap sign-in buttons, shown first because most players already have one of these accounts (Jakob). -->
<script lang="ts">
	import { enhance } from '$app/forms';
	import Button from './Button.svelte';

	let { providers, action = '?/social' }: { providers: Array<'google' | 'discord'>; action?: string } = $props();
	const LABEL = { google: 'Continue with Google', discord: 'Continue with Discord' };
</script>

{#if providers.length}
	<div class="social">
		{#each providers as p (p)}
			<form method="POST" {action} use:enhance>
				<input type="hidden" name="provider" value={p} />
				<Button type="submit" block>{LABEL[p]}</Button>
			</form>
		{/each}
	</div>
	<p class="or"><span>or</span></p>
{/if}

<style>
	.social {
		display: flex;
		flex-direction: column;
		gap: var(--sp-2);
	}
	.or {
		display: flex;
		align-items: center;
		gap: var(--sp-2);
		color: var(--text-dim);
		font-size: var(--fs-sm);
	}
	.or::before,
	.or::after {
		content: '';
		flex: 1;
		border-top: 1px solid var(--edge);
	}
</style>
