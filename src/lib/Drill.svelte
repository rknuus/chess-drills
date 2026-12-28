<script lang="ts">
  import { onDestroy } from 'svelte';
  import Board from './Board.svelte';
  import { goodMoves, judge, sanOf, type Drill, type Opening, type TreeNode } from './content';
  import { chooseReply, movesTo, nextStart } from './drill';
  import { answer as count, record, restart, run, runView } from './progress.svelte';
  import RunBar from './RunBar.svelte';
  import RunEnd from './RunEnd.svelte';

  let { opening, drill, onclose }: { opening: Opening; drill: Drill; onclose: () => void } = $props();

  type Phase = 'think' | 'wrong' | 'wait' | 'done';
  /** Positions without an answer in this run. */
  let pending = new Set<string>();
  let node = $state.raw<TreeNode>(drill.root);
  let shown = $state.raw<TreeNode>(drill.root);
  let phase = $state<Phase>('wait');
  let failed = $state(false);
  let hint = $state(false);
  let answer = $state(false);
  let reset = $state(0);
  let message = $state('');
  let note = $state('');
  let timer: ReturnType<typeof setTimeout> | undefined;

  const total = drill.positions.length;
  const now = $derived(runView(drill.id, drill.positions.map(p => p.key)));
  const missed = $derived(drill.positions.filter(p => run(drill.id).wrong.includes(p.key)).map(p => goodMoves(p).map(movesTo).join(' or ')));
  const targets = $derived(node.children.filter(c => c.quality === 'good'));
  const shapes = $derived(answer && phase !== 'wait'
    ? targets.flatMap(t => t.squares ? [{ orig: t.squares[0] as 'a1', dest: t.squares[1] as 'a1', brush: 'green' }] : []) : []);

  const later = (ms: number, f: () => void) => { clearTimeout(timer); timer = setTimeout(f, ms); };
  onDestroy(() => clearTimeout(timer));

  function begin() {
    const { right, wrong } = run(drill.id);
    pending = new Set(drill.positions.map(p => p.key).filter(k => !right.includes(k) && !wrong.includes(k)));
    if (!pending.size) { startOver(); return; }
    startLine();
  }

  function startOver() {
    restart(drill.id);
    pending = new Set(drill.positions.map(p => p.key));
    failed = hint = answer = false;
    startLine();
  }

  /** Counts the first answer to the position. Everything after that is practice. */
  function score(right: boolean) {
    if (!pending.delete(node.key)) return;
    record(opening.id, node.key, right);
    count(drill.id, node.key, right);
  }

  function startLine() {
    const start = nextStart(drill, opening.side, pending);
    if (!start) { phase = 'done'; return; }
    message = ''; note = '';
    // Show the position before the opponent's last move, then play that move.
    phase = 'wait';
    shown = start.parent ?? start;
    later(start.parent ? 500 : 0, () => ask(start));
  }

  function ask(n: TreeNode) {
    node = shown = n;
    // Without a trained move here the line is over.
    if (!n.children.some(c => c.quality === 'good')) { later(1400, startLine); return; }
    failed = hint = answer = false;
    if (n.note) note = n.note;
    phase = 'think';
  }

  function move(from: string, to: string) {
    const san = sanOf(node.fen, from, to);
    const hit = targets.find(t => t.san === san);
    if (!san || !hit) {
      const j = judge(opening, node, san ?? '');
      note = j.note;
      if (j.quality === 'good' || j.quality === 'playable') {
        message = `${san} is playable too, but this drill trains another move.`;
        reset++;
        return;
      }
      score(false); failed = true;
      message = `${san ?? 'That'} is not the move.`;
      phase = 'wrong';
      return;
    }
    score(true);
    message = `✓ ${hit.san}`; note = hit.note;
    node = shown = hit;
    phase = 'wait';
    const reply = chooseReply(drill, opening.side, hit, pending);
    // Leave more time to read when the line ends here.
    if (reply) later(650, () => ask(reply));
    else later(hit.note ? 2600 : 1100, startLine);
  }

  function again() { reset++; message = ''; note = ''; phase = 'think'; }
  function help() { hint = true; score(false); }
  function show() { answer = true; if (phase === 'wrong') again(); }
  function key(e: KeyboardEvent) { if (phase === 'wrong' && e.key === 'Enter') { e.preventDefault(); again(); } }

  begin();
</script>

<svelte:window onkeydown={key} />

<header class="bar">
  <button class="quiet" onclick={onclose}>‹ Back</button>
  <strong>{drill.name}</strong>
  <span class="num">{now.right}/{total}</span>
</header>
<RunBar run={now} {total} />

<Board fen={shown.fen} side={opening.side} active={phase === 'think'} lastMove={shown.squares} {shapes} {reset} onmove={move} />
<p class="moves">{movesTo(shown) || 'Starting position'}</p>

<div class="panel" aria-live="polite">
  {#if phase === 'done'}
    <RunEnd run={now} {total} {missed} onrestart={startOver} {onclose} />
  {:else}
    {#if message}<p class={{ good: phase === 'wait', bad: phase === 'wrong' }}><strong>{message}</strong></p>{/if}
    {#if note}<p>{note}</p>{/if}
    {#if hint && phase !== 'wait'}<p class="hint">{#each targets as t, i}{#if t.hint && targets.findIndex(x => x.hint === t.hint) === i}<span>{t.hint} </span>{/if}{/each}</p>{/if}
    {#if phase === 'think' && !message && !note && !hint}<p class="dim">Your move.</p>{/if}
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
