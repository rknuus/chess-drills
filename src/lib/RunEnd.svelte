<script lang="ts">
  import { percent, type RunView } from './progress.svelte';
  let { run, total, missed, onrestart, onclose }:
    { run: RunView; total: number; missed: string[]; onrestart: () => void; onclose: () => void } = $props();
  const perfect = $derived(run.right === total);
</script>

<h2>{perfect ? '✓ ' : ''}{percent(run.right, total)}%</h2>
{#if perfect}
  <p>Everything right at the first try.</p>
{:else}
  <p>{run.right} of {total} right at the first try.{run.best > run.right ? ` Your best: ${percent(run.best, total)}%.` : ''}</p>
  <p class="missed"><strong>Missed:</strong></p>
  <ul class="missed">{#each missed as m}<li>{m}</li>{/each}</ul>
{/if}
<div class="row">
  <button class={{ main: !perfect }} onclick={onrestart}>Start again</button>
  <button class={{ main: perfect }} onclick={onclose}>Back to the drills</button>
</div>
