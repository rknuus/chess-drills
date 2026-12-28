<script lang="ts">
  import { onDestroy } from 'svelte';
  import Board from './Board.svelte';
  import { goodMoves, judge, sanOf, type Opening, type TreeNode } from './content';
  import { movesTo } from './drill';
  import { addSprint, best, id, progress, record, weight } from './progress.svelte';

  let { opening, scope, pool, onclose }: { opening: Opening; scope: string; pool: TreeNode[]; onclose: () => void } = $props();

  const SECONDS = 180, LIVES = 3;
  type Phase = 'ready' | 'play' | 'show' | 'over' | 'review';
  interface Miss { node: TreeNode; san: string; from: string; to: string }

  let phase = $state<Phase>('ready');
  let node = $state.raw<TreeNode>(pool[0]!);
  let score = $state(0);
  let misses = $state.raw<Miss[]>([]);
  let left = $state(SECONDS);
  let reset = $state(0);
  let message = $state('');
  let after = $state.raw<TreeNode | null>(null);
  let record0 = $state(0);
  let index = $state(0);
  let found = $state(false);
  let hint = $state(false);
  let end = 0;
  let recent: string[] = [];
  let tick: ReturnType<typeof setInterval> | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  onDestroy(() => { clearInterval(tick); clearTimeout(timer); });

  const miss = $derived(misses[index]);
  const arrows = (n: TreeNode) => goodMoves(n).flatMap(t => t.squares ? [{ orig: t.squares[0] as 'a1', dest: t.squares[1] as 'a1', brush: 'green' }] : []);
  const shapes = $derived(
    phase === 'show' ? arrows(node)
    : phase === 'review' && miss && !found ? [{ orig: miss.from as 'a1', dest: miss.to as 'a1', brush: 'red' }]
    : []);
  const clock = $derived(`${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`);

  function start() {
    score = 0; misses = []; recent = []; index = 0; message = '';
    record0 = best(scope);
    left = SECONDS;
    end = Date.now() + SECONDS * 1000;
    clearInterval(tick);
    tick = setInterval(() => {
      left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      if (left === 0) finish();
    }, 200);
    next();
  }

  function next() {
    after = null; message = '';
    const fresh = pool.filter(p => !recent.includes(p.key));
    const from = fresh.length ? fresh : pool;
    const weights = from.map(p => weight(progress.data.stats[id(opening.id, p.key)]));
    let r = Math.random() * weights.reduce((a, b) => a + b, 0);
    let i = 0;
    while (i < from.length - 1 && (r -= weights[i]!) > 0) i++;
    node = from[i]!;
    recent = [...recent, node.key].slice(-Math.min(12, Math.floor(pool.length / 2)));
    phase = 'play';
  }

  function finish() {
    clearInterval(tick); clearTimeout(timer);
    addSprint({ date: new Date().toISOString(), score, scope });
    phase = 'over';
  }

  function move(from: string, to: string) {
    const san = sanOf(node.fen, from, to) ?? '';
    const j = judge(opening, node, san);
    if (j.quality === 'playable') { message = `${san} is playable too. Find the trained move.`; reset++; return; }
    const good = j.quality === 'good';
    if (phase === 'review') {
      if (!good) { message = `${san} is not the move.`; reset++; return; }
      found = true;
      after = goodMoves(node).find(c => c.san === san) ?? null;
      message = `✓ ${san}`;
      return;
    }
    record(opening.id, node.key, good);
    phase = 'show';
    if (good) {
      score++;
      after = goodMoves(node).find(c => c.san === san) ?? null;
      message = `✓ ${san}`;
      timer = setTimeout(next, 250);
    } else {
      misses = [...misses, { node, san, from, to }];
      message = `${san} is not the move. Right: ${goodMoves(node).map(c => c.san).join(' or ')}`;
      reset++;
      timer = setTimeout(misses.length >= LIVES ? finish : next, 1500);
    }
  }

  function review(i: number) {
    index = i; node = misses[i]!.node; after = null; found = hint = false; message = ''; phase = 'review'; reset++;
  }
</script>

<header class="bar">
  <button class="quiet" onclick={onclose}>‹ Back</button>
  <strong>{phase === 'review' ? `Mistake ${index + 1} of ${misses.length}` : 'Sprint'}</strong>
  <span class="num">{phase === 'play' || phase === 'show' ? clock : ''}</span>
</header>

{#if phase === 'ready'}
  <div class="panel">
    <h2>{scope}</h2>
    <p>Three minutes, {pool.length} positions in random order. The third mistake ends the sprint. Positions you got wrong come up more often.</p>
    <p class="dim">Best result: {best(scope)}</p>
    <div class="row"><button class="main" onclick={start}>Start</button></div>
  </div>
{:else if phase === 'over'}
  <div class="panel">
    <h2>{score} right {score > record0 && score > 0 ? '– a new best' : ''}</h2>
    <p>{left === 0 ? 'Time is up.' : 'That was the third mistake.'} {misses.length ? '' : 'No mistakes.'} Best result: {best(scope)}</p>
    {#if misses.length}
      <ul class="misses">
        {#each misses as m, i}
          <li><button class="quiet" onclick={() => review(i)}>{movesTo(m.node)} <b class="bad">{m.san}?</b></button></li>
        {/each}
      </ul>
    {/if}
    <div class="row">
      {#if misses.length}<button class="main" onclick={() => review(0)}>Review the mistakes</button>{/if}
      <button class={{ main: !misses.length }} onclick={start}>New sprint</button>
    </div>
  </div>
{:else}
  {#if phase !== 'review'}
    <p class="score"><span>{score} right</span><span aria-label="{LIVES - misses.length} mistakes left">{'●'.repeat(LIVES - misses.length)}{'○'.repeat(misses.length)}</span></p>
  {/if}
  <Board fen={(after ?? node).fen} side={opening.side} active={phase === 'play' || (phase === 'review' && !found)}
    lastMove={(after ?? node).squares} {shapes} {reset} onmove={move} />
  <p class="moves">{movesTo(node)}</p>
  <div class="panel" aria-live="polite">
    {#if message}<p class={{ good: message.startsWith('✓') }}><strong>{message}</strong></p>{/if}
    {#if phase === 'review' && miss}
      {#if !found && !message}<p>You played {miss.san}. Find the right move.</p>{/if}
      {#if !found && judge(opening, node, miss.san).note}<p>{judge(opening, node, miss.san).note}</p>{/if}
      {#if found && after?.note}<p>{after.note}</p>{/if}
      {#if hint}<p class="hint">{goodMoves(node)[0]?.hint}</p>{/if}
      <div class="row">
        {#if index + 1 < misses.length}
          <button class={{ main: found }} onclick={() => review(index + 1)}>Next mistake</button>
        {:else}
          <button class={{ main: found }} onclick={() => (phase = 'over')}>Finish</button>
        {/if}
        {#if !found && !hint}<button onclick={() => (hint = true)}>Get a hint</button>{/if}
      </div>
    {/if}
  </div>
{/if}
