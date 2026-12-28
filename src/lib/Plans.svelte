<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import Board from './Board.svelte';
  import { goodMoves, judge, sanOf, type TreeNode } from './content';
  import { movesTo } from './drill';
  import type { Course } from './openings';
  import { planKey, type PlanOption, type PlanPosition } from './plans';
  import { isSolved, record } from './progress.svelte';

  let { opening, onclose }: { opening: Course; onclose: () => void } = $props();

  type Phase = 'choose' | 'think' | 'wrong' | 'wait' | 'card' | 'done';
  const plans = untrack(() => opening.plans);
  let queue: PlanPosition[] = [];
  let plan = $state.raw<PlanPosition>(plans[0]!);
  let options = $state.raw<PlanOption[]>([]);
  let tried = $state.raw<PlanOption[]>([]);
  let node = $state.raw<TreeNode>(plans[0]!.start);
  let phase = $state<Phase>('choose');
  let clean = $state(true);
  let hint = $state(false);
  let answer = $state(false);
  let failed = $state(false);
  let reset = $state(0);
  let message = $state('');
  let note = $state('');
  let timer: ReturnType<typeof setTimeout> | undefined;
  onDestroy(() => clearTimeout(timer));

  const solved = $derived(plans.filter(p => isSolved(opening.id, planKey(p))).length);
  const shapes = $derived(
    phase === 'card' ? plan.arrows.map(([a, b]) => ({ orig: a as 'a1', dest: b as 'a1', brush: 'green' }))
    : answer && phase === 'think' ? goodMoves(node).map(m => ({ orig: m.squares![0] as 'a1', dest: m.squares![1] as 'a1', brush: 'green' }))
    : []);

  function shuffle<T>(xs: T[]): T[] {
    const a = [...xs];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j]!, a[i]!];
    }
    return a;
  }

  function begin() {
    const open = plans.filter(p => !isSolved(opening.id, planKey(p)));
    queue = shuffle(open.length ? open : plans);
    next();
  }

  function next() {
    const p = queue.shift();
    if (!p) { phase = 'done'; return; }
    plan = p; node = p.start; options = shuffle(p.options); tried = [];
    clean = true; hint = answer = failed = false; message = note = '';
    phase = 'choose';
  }

  function choose(o: PlanOption) {
    tried = [...tried, o];
    if (o.right) phase = 'think';
    else clean = false;
  }

  function move(from: string, to: string) {
    const san = sanOf(node.fen, from, to) ?? 'That';
    const child = node.children.find(c => c.san === san);
    if (child?.quality !== 'good') {
      const j = child ? { quality: child.quality, note: child.note } : judge(opening, node, san);
      note = j.note;
      if (j.quality === 'good' || j.quality === 'playable') { message = `${san} is playable too, but look for a stronger move.`; reset++; return; }
      clean = false; failed = true; message = `${san} is not the move.`; phase = 'wrong';
      return;
    }
    message = `✓ ${san}`; note = child.note; node = child; hint = answer = failed = false; phase = 'wait';
    const reply = child.children[0];
    timer = setTimeout(() => {
      if (!reply) { finish(); return; }
      node = reply;
      if (goodMoves(reply).length) phase = 'think';
      else timer = setTimeout(finish, 900);
    }, 750);
  }

  function finish() {
    record(opening.id, planKey(plan), clean);
    // A plan that was not found at once comes back at the end of this round.
    if (!clean) queue.push(plan);
    phase = 'card';
  }

  function again() { reset++; message = note = ''; phase = 'think'; }
  function help() { hint = true; clean = false; }
  function show() { answer = true; clean = false; if (phase === 'wrong') again(); }
  function key(e: KeyboardEvent) {
    if (e.key !== 'Enter' || (phase !== 'wrong' && phase !== 'card')) return;
    e.preventDefault();
    if (phase === 'wrong') again(); else next();
  }

  begin();
</script>

<svelte:window onkeydown={key} />

<header class="bar">
  <button class="quiet" onclick={onclose}>‹ Back</button>
  <strong>Middlegame plans</strong>
  <span class="num">{solved}/{plans.length}</span>
</header>
<progress max={plans.length} value={solved} aria-label="Solved plans"></progress>

<Board fen={phase === 'card' ? plan.start.fen : node.fen} side={opening.side} active={phase === 'think'}
  lastMove={phase === 'card' ? null : node.squares} {shapes} {reset} onmove={move} />

<div class="panel" aria-live="polite">
  {#if phase === 'done'}
    <h2>All plans solved</h2>
    <p>You found every plan and its key moves at the first try.</p>
    <div class="row">
      <button class="main" onclick={onclose}>Back to the drills</button>
      <button onclick={begin}>Play them again</button>
    </div>
  {:else if phase === 'choose'}
    <h2 class="ask">What is your plan?</h2>
    <ul class="options">
      {#each options as o}
        <li>
          <button disabled={tried.includes(o)} onclick={() => choose(o)}>{o.text}</button>
          {#if tried.includes(o)}<p class="bad">{o.reason}</p>{/if}
        </li>
      {/each}
    </ul>
    <p class="moves">{movesTo(node)}</p>
  {:else if phase === 'card'}
    <h2 class="ask">{plan.title}</h2>
    <p>{plan.why}</p>
    <p class="moves">Key moves: {movesTo(node).slice(movesTo(plan.start).length).trim()}{plan.source ? `. ${plan.source}` : ''}</p>
    <div class="row"><button class="main" onclick={next}>Next position</button></div>
  {:else}
    {#if message}<p class={{ good: phase === 'wait', bad: phase === 'wrong' }}><strong>{message}</strong></p>{/if}
    {#if note}<p>{note}</p>{/if}
    {#if !message}<p><strong class="good">✓ {tried.at(-1)?.text}</strong><br />Now play it.</p>{/if}
    {#if hint && phase !== 'wait'}<p class="hint">{goodMoves(node)[0]?.hint}</p>{/if}
    <div class="row">
      {#if phase === 'wrong'}<button class="main" onclick={again}>Try again</button>{/if}
      {#if phase !== 'wait' && !hint}<button onclick={help}>Get a hint</button>{/if}
      {#if phase !== 'wait' && failed && !answer}<button onclick={show}>Show the move</button>{/if}
    </div>
  {/if}
</div>
