<script lang="ts">
  import type { RunView } from './progress.svelte';
  let { run, total }: { run: RunView; total: number } = $props();
</script>

<div class="runbar" role="img" aria-label={`${run.right} right at the first try, ${run.wrong} missed, ${total} in all`}>
  <i style:width={`${(100 * run.right) / total}%`}></i><i class="miss" style:width={`${(100 * run.wrong) / total}%`}></i>
</div>
