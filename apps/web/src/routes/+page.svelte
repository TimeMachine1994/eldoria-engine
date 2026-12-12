<!--
	Landing for signed-out visitors. Two choices only (Hick's law): play, or build. The night scene keeps
	the FE-ELDORIA title art; the primary action is the one bright button (Von Restorff).
-->
<script lang="ts">
	import { Button, NightScene } from '#lib/ui/index.ts';
</script>

<svelte:head><title>Eldoria: tactics with d20 dice</title></svelte:head>

<NightScene />
<main class="landing">
	<header class="logo">
		<h1 class="name">ELDORIA</h1>
		<p class="sub">Steel, dice and the walled city</p>
	</header>
	<nav class="actions" aria-label="Start">
		<Button variant="primary" size="lg" block href="/signup">
			Play Eldoria
			{#snippet sub()}A tactics RPG on D&amp;D 3.5e rules. Free.{/snippet}
		</Button>
		<Button size="lg" block href="/signup?gm=1">
			Make your own campaign
			{#snippet sub()}Maps, story and battles. No code needed.{/snippet}
		</Button>
		<p class="signin">Have an account? <a href="/login">Sign in</a></p>
	</nav>
	<footer class="foot">d20 rules from the 3.5e SRD</footer>
</main>

<style>
	.landing {
		position: relative;
		z-index: 1;
		min-height: 100dvh;
		width: min(440px, 100%);
		margin: 0 auto;
		padding: max(6vh, 24px) var(--sp-4) max(3vh, 12px);
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		gap: var(--sp-5);
	}
	.logo {
		text-align: center;
		margin-top: 4vh;
	}
	.name {
		font-family: var(--font-display);
		font-size: var(--fs-display);
		letter-spacing: 0.08em;
		line-height: 1;
		background: linear-gradient(180deg, #fff8dc 0%, var(--gold-bright) 48%, #c27a22 100%);
		-webkit-background-clip: text;
		background-clip: text;
		color: transparent;
		filter: drop-shadow(0 3px 0 #2a1406) drop-shadow(0 0 18px rgba(255, 190, 90, 0.35));
	}
	.sub {
		margin-top: 0.6em;
		color: #e9dcc0;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		text-shadow: 0 2px 6px #000;
	}
	.actions {
		display: flex;
		flex-direction: column;
		gap: var(--sp-3);
	}
	.signin {
		text-align: center;
		color: #e9dcc0;
	}
	.signin a {
		color: var(--gold-bright);
		font-weight: 600;
	}
	.foot {
		text-align: center;
		font-size: var(--fs-xs);
		color: rgba(230, 220, 200, 0.6);
	}
	@media (min-width: 900px) and (min-height: 600px) {
		.landing {
			justify-content: center;
		}
		.logo {
			margin-top: 0;
		}
	}
</style>
