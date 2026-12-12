<!--
	Sign in. One email field serves both password sign-in (the primary button) and the magic link
	(a quieter second button), so there is one form to learn, not two (Hick, Occam).
-->
<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import { Button, Panel, SocialButtons, TextField } from '#lib/ui/index.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let busy = $state(false);
	const next = $derived(page.url.searchParams.get('next'));
	const qs = $derived(next ? `&next=${encodeURIComponent(next)}` : '');
</script>

<svelte:head><title>Sign in · Eldoria</title></svelte:head>

<Panel title="Sign in" width="sm">
	{#if form && 'sent' in form && form.sent}
		<div class="stack" role="status">
			<p><strong>Check your email.</strong></p>
			<p>We sent a sign-in link to {form.email}. It works once and expires in 5 minutes.</p>
		</div>
	{:else}
		<div class="stack">
			<SocialButtons providers={data.providers} action="?/social{qs}" />
			<form
				method="POST"
				action="?/password{qs}"
				class="stack"
				use:enhance={() => {
					busy = true;
					return async ({ update }) => {
						await update({ reset: false });
						busy = false;
					};
				}}
			>
				<TextField label="Email" name="email" type="email" autocomplete="email" required value={form?.email ?? ''} />
				<TextField label="Password" name="password" type="password" autocomplete="current-password" />
				{#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
				<Button type="submit" variant="primary" block {busy}>Sign in</Button>
				<Button type="submit" variant="ghost" block formaction="?/magic{qs}" {busy}>Email me a sign-in link</Button>
			</form>
			<p class="dim center">New here? <a href="/signup{next ? `?next=${encodeURIComponent(next)}` : ''}">Create an account</a></p>
		</div>
	{/if}
</Panel>

<style>
	.error {
		color: var(--bad);
		font-size: var(--fs-sm);
	}
	.center {
		text-align: center;
	}
</style>
