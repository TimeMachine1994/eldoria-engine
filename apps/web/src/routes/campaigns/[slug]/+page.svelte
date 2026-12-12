<!-- A campaign page: what it is, who made it, Play (primary) and Make a copy; reporting sits out of the way. -->
<script lang="ts">
	import { enhance } from '$app/forms';
	import { Button, NightScene, Panel } from '#lib/ui/index.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const c = $derived(data.c);
	let reporting = $state(false);
</script>

<svelte:head>
	<title>{c.title} · Eldoria</title>
	<meta name="description" content={c.blurb} />
</svelte:head>

<NightScene />
<main class="wrap">
	<Panel title={c.title} width="md">
		<div class="stack">
			<p class="dim">by {c.author}{c.versions > 1 ? ` · version ${c.versions}` : ''}</p>
			<p>{c.blurb || 'No description yet.'}</p>
			<Button variant="primary" size="lg" block href="/runs/new?campaign={encodeURIComponent(c.versionId)}">Play</Button>
			<form method="POST" action="?/fork" use:enhance><Button type="submit" block>Make a copy in the Studio</Button></form>
			{#if c.mine && c.id}<a href="/studio/{c.id}">Edit in the Studio</a>{/if}
			<a href="/campaigns">All campaigns</a>
			{#if c.id && !c.mine}
				{#if form?.reported}
					<p class="dim" role="status">Thanks. A moderator will look at it.</p>
				{:else if reporting}
					<form method="POST" action="?/report" class="stack report" use:enhance>
						<label
							>Reason
							<select name="reason" required>
								<option value="">Pick one</option>
								<option value="offensive">Offensive or hateful</option>
								<option value="stolen">Uses someone else's work</option>
								<option value="broken">Broken or unplayable</option>
								<option value="other">Something else</option>
							</select></label
						>
						<label>Details (optional)<textarea name="note" rows="3" maxlength="1000"></textarea></label>
						{#if form?.reportError}<p class="err">{form.reportError}</p>{/if}
						<Button type="submit" variant="danger">Send report</Button>
					</form>
				{:else}
					<button class="link" onclick={() => (reporting = true)}>Report this campaign</button>
				{/if}
			{/if}
		</div>
	</Panel>
</main>

<style>
	.wrap {
		position: relative;
		z-index: 1;
		min-height: 100dvh;
		display: grid;
		place-items: center;
		padding: var(--sp-4);
	}
	.link {
		background: none;
		border: 0;
		color: var(--text-dim);
		text-decoration: underline;
		cursor: pointer;
		align-self: flex-start;
		min-height: 32px;
	}
	.report label {
		display: flex;
		flex-direction: column;
		gap: 4px;
		font-size: var(--fs-sm);
		font-weight: 600;
	}
	.report select,
	.report textarea {
		min-height: 40px;
		padding: var(--sp-2);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius-sm);
		font-weight: 400;
	}
	.err {
		color: var(--bad);
	}
</style>
