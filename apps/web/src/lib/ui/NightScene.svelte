<!-- The title night scene from FE-ELDORIA (CSS only: sky, moon, the walled city, embers). Decorative. -->
<script lang="ts">
	const embers = Array.from({ length: 22 }, (_, i) => ({
		x: (i * 37 + 11) % 100,
		delay: ((i * 7) % 13) * 0.9,
		dur: 9 + ((i * 5) % 7),
		size: 2 + (i % 3),
		drift: ((i * 23) % 41) - 20
	}));
</script>

<div class="title-screen" aria-hidden="true">
	<div class="ts-sky"><div class="ts-stars"></div><div class="ts-stars far"></div><div class="ts-moon"></div></div>
	<div class="ts-city">
		<div class="ts-hills"></div>
		<div class="ts-spire sp1"></div>
		<div class="ts-spire sp2"></div>
		<div class="ts-spire sp3"></div>
		<div class="ts-roofs"></div>
		<div class="ts-tower tw1"><span class="roof"></span><span class="win-light" style="--i:0"></span><span class="win-light" style="--i:1"></span></div>
		<div class="ts-tower tw2"><span class="roof"></span><span class="win-light" style="--i:0"></span><span class="win-light" style="--i:1"></span></div>
		<div class="ts-tower tw3"><span class="roof"></span><span class="win-light" style="--i:0"></span></div>
		<div class="ts-tower tw4"><span class="roof"></span><span class="win-light" style="--i:0"></span></div>
		<div class="ts-wall"><span class="ts-gate"></span><span class="ts-torch left"></span><span class="ts-torch right"></span></div>
		<div class="ts-ground"></div>
	</div>
	<div class="ts-embers">
		{#each embers as e, i (i)}
			<span class="ember" style="--x:{e.x}%;--delay:-{e.delay}s;--dur:{e.dur}s;--size:{e.size}px;--drift:{e.drift}px"></span>
		{/each}
	</div>
</div>

<style>
	.title-screen {
	  position: absolute; inset: 0; overflow: hidden; display: flex; justify-content: center;
	  background: linear-gradient(180deg, #050716 0%, #0f1236 30%, #2a1a4d 55%, #5b2547 74%, #9a4630 88%, #3a1a17 100%);
	  --sil: #0a0912; --sil2: #15112a; --sil3: #221a3c;
	}
	.ts-sky { position: absolute; inset: 0; }
	.ts-stars {
	  position: absolute; inset: 0 0 35% 0; opacity: .9;
	  background-image:
	    radial-gradient(1.5px 1.5px at 12% 18%, #fff, transparent 60%), radial-gradient(1px 1px at 27% 8%, #dfe8ff, transparent 60%),
	    radial-gradient(1.5px 1.5px at 44% 26%, #fff, transparent 60%), radial-gradient(1px 1px at 63% 12%, #fff6d8, transparent 60%),
	    radial-gradient(2px 2px at 78% 33%, #fff, transparent 60%), radial-gradient(1px 1px at 91% 6%, #dfe8ff, transparent 60%),
	    radial-gradient(1px 1px at 6% 44%, #fff, transparent 60%), radial-gradient(1.5px 1.5px at 35% 48%, #fff6d8, transparent 60%),
	    radial-gradient(1px 1px at 55% 40%, #fff, transparent 60%), radial-gradient(1px 1px at 85% 52%, #fff, transparent 60%);
	  background-size: 340px 300px;
	  animation: ts-twinkle 6s ease-in-out infinite alternate;
	}
	.ts-stars.far { opacity: .45; background-size: 190px 170px; background-position: 40px 60px; animation-duration: 9s; animation-delay: -3s; }
	@keyframes ts-twinkle { from { opacity: .95; } to { opacity: .55; } }
	.ts-moon {
	  position: absolute; top: 3%; right: 5%; width: clamp(48px, 9vmin, 96px); aspect-ratio: 1; border-radius: 50%;
	  background: radial-gradient(circle at 38% 38%, #fffaf0, #f2e6c4 55%, #d9c79a);
	  box-shadow: 0 0 40px 10px rgba(255, 240, 200, .25), 0 0 120px 40px rgba(255, 210, 160, .12);
	}
	.ts-moon::after { content: ''; position: absolute; width: 22%; aspect-ratio: 1; border-radius: 50%; left: 55%; top: 50%; background: rgba(160, 140, 110, .35); box-shadow: -22px -14px 0 -2px rgba(160, 140, 110, .25); }
	
	/* The city in silhouette, built from boxes and clip-paths. */
	.ts-city { position: absolute; left: 0; right: 0; bottom: 0; height: 42%; pointer-events: none; }
	.ts-hills { position: absolute; left: -10%; right: -10%; bottom: 20%; height: 55%; background: radial-gradient(60% 100% at 25% 100%, var(--sil3) 98%, transparent 100%), radial-gradient(55% 90% at 80% 100%, var(--sil3) 98%, transparent 100%); opacity: .9; }
	.ts-spire { position: absolute; bottom: 30%; background: var(--sil2); clip-path: polygon(50% 0, 100% 18%, 100% 100%, 0 100%, 0 18%); }
	.ts-spire.sp1 { left: 22%; width: 26px; height: 78%; }
	.ts-spire.sp2 { left: 52%; width: 34px; height: 92%; }
	.ts-spire.sp3 { left: 71%; width: 22px; height: 70%; }
	.ts-roofs { position: absolute; left: 0; right: 0; bottom: 30%; height: 34%; background: var(--sil2);
	  clip-path: polygon(0 60%, 6% 30%, 12% 60%, 15% 45%, 22% 20%, 29% 45%, 34% 35%, 40% 55%, 46% 25%, 52% 50%, 58% 40%, 63% 15%, 69% 45%, 76% 30%, 82% 55%, 88% 25%, 95% 50%, 100% 40%, 100% 100%, 0 100%); }
	.ts-tower { position: absolute; bottom: 8%; background: var(--sil); }
	.ts-tower::before { content: ''; position: absolute; left: -4px; right: -4px; top: -10px; height: 10px; background: repeating-linear-gradient(90deg, var(--sil) 0 8px, transparent 8px 14px); }
	.ts-tower .roof { position: absolute; left: -6px; right: -6px; bottom: calc(100% + 9px); height: 46px; background: var(--sil); clip-path: polygon(50% 0, 100% 100%, 0 100%); }
	.ts-tower.tw1 { left: 6%; width: clamp(40px, 8vw, 96px); height: 62%; }
	.ts-tower.tw2 { right: 6%; width: clamp(40px, 8vw, 96px); height: 62%; }
	.ts-tower.tw3 { left: 31%; width: clamp(30px, 5vw, 64px); height: 50%; }
	.ts-tower.tw4 { right: 31%; width: clamp(30px, 5vw, 64px); height: 50%; }
	.ts-tower.tw3 .roof, .ts-tower.tw4 .roof { display: none; }
	.win-light { position: absolute; left: 50%; width: 7px; height: 11px; margin-left: -3.5px; top: calc(22% + var(--i) * 26%); border-radius: 4px 4px 0 0; background: #ffc86b; box-shadow: 0 0 8px 2px rgba(255, 170, 60, .55); animation: ts-flicker 4s ease-in-out infinite alternate; animation-delay: calc(var(--i) * -1.3s); }
	.ts-wall { position: absolute; left: 0; right: 0; bottom: 8%; height: 30%; background: var(--sil); }
	.ts-wall::before { content: ''; position: absolute; left: 0; right: 0; top: -12px; height: 12px; background: repeating-linear-gradient(90deg, var(--sil) 0 16px, transparent 16px 28px); }
	.ts-gate { position: absolute; left: 50%; bottom: 0; width: clamp(54px, 7vw, 90px); height: 70%; transform: translateX(-50%); border-radius: 999px 999px 0 0; background: linear-gradient(180deg, #ffcf7a, #e0782c 55%, #6b2410); box-shadow: 0 0 30px 6px rgba(255, 140, 40, .35); }
	.ts-gate::after { content: ''; position: absolute; inset: 0; border-radius: inherit; background: repeating-linear-gradient(90deg, transparent 0 9px, rgba(10, 9, 18, .85) 9px 12px); }
	.ts-torch { position: absolute; bottom: 62%; width: 8px; height: 8px; border-radius: 50%; background: #ffd27a; box-shadow: 0 0 14px 6px rgba(255, 150, 40, .6); animation: ts-flicker 1.6s ease-in-out infinite alternate; }
	.ts-torch.left { left: calc(50% - clamp(54px, 7vw, 90px) / 2 - 22px); }
	.ts-torch.right { left: calc(50% + clamp(54px, 7vw, 90px) / 2 + 14px); animation-delay: -.7s; }
	@keyframes ts-flicker { 0% { opacity: 1; } 40% { opacity: .7; } 70% { opacity: .95; } 100% { opacity: .6; } }
	.ts-ground { position: absolute; left: 0; right: 0; bottom: 0; height: 8.5%; background: linear-gradient(#0a0912, #050409); }
	
	/* Embers drift up from the gate fires. */
	.ts-embers { position: absolute; inset: 0; pointer-events: none; overflow: hidden; }
	.ember { position: absolute; bottom: 4%; left: var(--x); width: var(--size); height: var(--size); border-radius: 50%; background: #ffb347; box-shadow: 0 0 6px 2px rgba(255, 120, 30, .7); opacity: 0; animation: ts-rise var(--dur) linear infinite; animation-delay: var(--delay); }
	@keyframes ts-rise {
	  0% { transform: translate(0, 0); opacity: 0; }
	  10% { opacity: .9; }
	  60% { opacity: .6; }
	  100% { transform: translate(var(--drift), -62vh); opacity: 0; }
	}
	.title-screen { position: fixed; z-index: 0; }
</style>
