<script lang="ts">
	import '#lib/ui/base.css';
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<meta name="theme-color" content="#0f1236" />
	<title>Eldoria</title>
</svelte:head>

{@render children()}
