<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import Board from './Board.svelte';
  import type { TreeNode } from './content';
  import { movesTo } from './drill';
  import type { Course } from './openings';
  import { phaseKey, type Walk } from './phases';
  import { isSolved, record } from './progress.svelte';

  let { opening, walk, onclose }: { opening: Course; walk: Walk; onclose: () => void } = $props();

  const phases = untrack(() => walk.phases);
  const seen = (i: number) => isSolved(opening.id, phaseKey(phases[i]!));
  const firstNew = phases.findIndex((_, i) => !seen(i));
  let index = $state(Math.max(0, firstNew));
  /** 0 = the goal of the phase, then one step per move. */
  let step = $state(0);
  let shown = $state.raw<TreeNode>(phases[Math.max(0, firstNew)]!.start);
  let timer: ReturnType<typeof setTimeout> | undefined;
  onDestroy(() => clearTimeout(timer));

  const phase = $derived(phases[index]!);
  const last = $derived(step === phase.steps.length);
  const end = $derived(last && index === phases.length - 1);
  const shapes = $derived(last && shown === phase.steps.at(-1)?.node
    ? phase.arrows.map(([a, b]) => ({ orig: a as 'a1', dest: b as 'a1', brush: 'green' })) : []);

  function go(i: number, s: number, animate = false) {
    clearTimeout(timer);
    index = i; step = s;
    const p = phases[i]!;
    const target = s ? p.steps[s - 1]! : null;
    const node = target?.node ?? p.start;
    if (animate && target?.reply) {
      shown = target.reply;
      timer = setTimeout(() => (shown = node), 700);
    } else shown = node;
    if (s === p.steps.length && !seen(i)) record(opening.id, phaseKey(p), true);
  }
  function next() {
    if (end) onclose();
    else if (last) go(index + 1, 0);
    else go(index, step + 1, true);
  }
  function back() {
    if (step) go(index, step - 1);
    else if (index) go(index - 1, phases[index - 1]!.steps.length);
  }
  function key(e: KeyboardEvent) {
    if (e.key === 'ArrowRight') next();
    else if (e.key === 'ArrowLeft') back();
    else return;
    e.preventDefault();
  }
</script>

<svelte:window onkeydown={key} />

<header class="bar">
  <button class="quiet" onclick={onclose}>‹ Back</button>
  <strong>{walk.title}</strong>
  <span class="num">{#if phases.length > 1}{index + 1}/{phases.length}{/if}</span>
</header>
{#if phases.length > 1}
<nav class="phases" aria-label="Phases">
  {#each phases as p, i}
    <button class:current={i === index} aria-current={i === index ? 'step' : undefined} aria-label={`${i + 1}. ${p.title}`} onclick={() => go(i, 0)}>
      {seen(i) && i !== index ? '✓' : i + 1}
    </button>
  {/each}
</nav>
{/if}

<Board fen={shown.fen} side={opening.side} active={false} lastMove={shown.squares} {shapes} onmove={() => {}} />

<div class="row steps">
  <button onclick={back} disabled={!index && !step} aria-label="Back one move">‹</button>
  <button class="main" onclick={next}>{end ? 'Finish' : last ? 'Next phase ›' : 'Next move ›'}</button>
</div>

<div class="panel" aria-live="polite">
  <h2 class="ask">{phase.title}</h2>
  {#if step === 0}
    <p>{phase.goal}</p>
  {:else}
    <p><strong>{movesTo(phase.steps[step - 1]!.node).split(' ').at(-1)}</strong> {phase.steps[step - 1]!.text}</p>
    {#if last && phase.done}<p class="hint"><strong>Phase done when:</strong> {phase.done}</p>{/if}
  {/if}
  <p class="moves">{movesTo(shown)}</p>
</div>
