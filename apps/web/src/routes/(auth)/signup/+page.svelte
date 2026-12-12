<!-- Create an account: three fields, inline errors in plain words, one primary button. -->
<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import { Button, Panel, SocialButtons, TextField } from '#lib/ui/index.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let busy = $state(false);
	const next = $derived(page.url.searchParams.get('next') ?? (page.url.searchParams.get('gm') ? '/studio' : null));
	const nextQs = $derived(next ? `&next=${encodeURIComponent(next)}` : '');
	const errors = $derived((form?.errors ?? {}) as Record<string, string>);
</script>

<svelte:head><title>Create an account · Eldoria</title></svelte:head>

<Panel title="Create your account" width="sm">
	<div class="stack">
		<SocialButtons providers={data.providers} action="?/social{nextQs}" />
		<form
			method="POST"
			action="?/create{nextQs}"
			class="stack"
			use:enhance={() => {
				busy = true;
				return async ({ update }) => {
					await update({ reset: false });
					busy = false;
				};
			}}
		>
			<TextField label="Name" name="name" autocomplete="nickname" hint="Other players see this name." value={form?.name ?? ''} error={errors.name} />
			<TextField label="Email" name="email" type="email" autocomplete="email" value={form?.email ?? ''} error={errors.email} />
			<TextField label="Password" name="password" type="password" autocomplete="new-password" hint="At least 10 characters." error={errors.password} />
			{#if errors.form}<p class="error" role="alert">{errors.form}</p>{/if}
			<Button type="submit" variant="primary" block {busy}>Create account</Button>
		</form>
		<p class="dim center">Have an account? <a href="/login{next ? `?next=${encodeURIComponent(next)}` : ''}">Sign in</a></p>
	</div>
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
