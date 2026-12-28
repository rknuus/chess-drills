<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import Board from './Board.svelte';
  import { goodMoves, judge, sanOf, type TreeNode } from './content';
  import { movesTo } from './drill';
  import type { Course } from './openings';
  import { planKey, plansId, type PlanOption, type PlanPosition } from './plans';
  import { answer as count, record, restart, run, runView } from './progress.svelte';
  import RunBar from './RunBar.svelte';
  import RunEnd from './RunEnd.svelte';

  let { opening, onclose }: { opening: Course; onclose: () => void } = $props();

  type Phase = 'choose' | 'think' | 'wrong' | 'wait' | 'card' | 'done';
  const plans = untrack(() => opening.plans);
  let queue: PlanPosition[] = [];
  let plan = $state.raw<PlanPosition>(plans[0]!);
  let options = $state.raw<PlanOption[]>([]);
  let tried = $state.raw<PlanOption[]>([]);
  let node = $state.raw<TreeNode>(plans[0]!.start);
  let phase = $state<Phase>('choose');
  let hint = $state(false);
  let answer = $state(false);
  let failed = $state(false);
  let reset = $state(0);
  let message = $state('');
  let note = $state('');
  let timer: ReturnType<typeof setTimeout> | undefined;
  onDestroy(() => clearTimeout(timer));

  const id = untrack(() => plansId(opening.id));
  const now = $derived(runView(id, plans.map(planKey)));
  const missed = $derived(plans.filter(p => run(id).wrong.includes(planKey(p))).map(p => p.title));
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
    const { right, wrong } = run(id);
    queue = shuffle(plans.filter(p => !right.includes(planKey(p)) && !wrong.includes(planKey(p))));
    if (queue.length) next(); else startOver();
  }

  function startOver() {
    clearTimeout(timer);
    restart(id);
    queue = shuffle(plans);
    next();
  }

  /** Only the first answer counts: a wrong plan, a wrong move or a hint makes the position missed. */
  function score(right: boolean) {
    const key = planKey(plan), r = run(id);
    if (r.right.includes(key) || r.wrong.includes(key)) return;
    record(opening.id, key, right);
    count(id, key, right);
  }

  function next() {
    const p = queue.shift();
    if (!p) { phase = 'done'; return; }
    plan = p; node = p.start; options = shuffle(p.options); tried = [];
    hint = answer = failed = false; message = note = '';
    phase = 'choose';
  }

  function choose(o: PlanOption) {
    tried = [...tried, o];
    if (o.right) phase = 'think';
    else score(false);
  }

  function move(from: string, to: string) {
    const san = sanOf(node.fen, from, to) ?? 'That';
    const child = node.children.find(c => c.san === san);
    if (child?.quality !== 'good') {
      const j = child ? { quality: child.quality, note: child.note } : judge(opening, node, san);
      note = j.note;
      if (j.quality === 'good' || j.quality === 'playable') { message = `${san} is playable too, but look for a stronger move.`; reset++; return; }
      score(false); failed = true; message = `${san} is not the move.`; phase = 'wrong';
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
    score(true);
    phase = 'card';
  }

  function again() { reset++; message = note = ''; phase = 'think'; }
  function help() { hint = true; score(false); }
  function show() { answer = true; if (phase === 'wrong') again(); }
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
  <span class="num">{now.right}/{plans.length}</span>
</header>
<RunBar run={now} total={plans.length} />

<Board fen={phase === 'card' ? plan.start.fen : node.fen} side={opening.side} active={phase === 'think'}
  lastMove={phase === 'card' ? null : node.squares} {shapes} {reset} onmove={move} />

<div class="panel" aria-live="polite">
  {#if phase === 'done'}
    <RunEnd run={now} total={plans.length} {missed} onrestart={startOver} {onclose} />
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
{#if phase !== 'done' && now.right + now.wrong}
  <div class="runfoot">
    <span class="dim">{now.wrong ? `${now.wrong} missed. 100% is only possible in a new run.` : 'Nothing missed so far.'}</span>
    <button onclick={startOver}>Start again</button>
  </div>
{/if}
