<script lang="ts">
  import type { Drill as DrillData, TreeNode } from './lib/content';
  import Phases from './lib/Phases.svelte';
  import { phaseKey, type Walk } from './lib/phases';
  import Plans from './lib/Plans.svelte';
  import { planKey, plansId } from './lib/plans';
  import Drill from './lib/Drill.svelte';
  import type { Course } from './lib/openings';
  import { builtIn, courses, isPack, loadPack, packJson } from './lib/library.svelte';
  import { best, exportJson, importJson, isSolved, percent, runView } from './lib/progress.svelte';
  import Sprint from './lib/Sprint.svelte';

  type Screen =
    | { name: 'home' }
    | { name: 'opening'; opening: Course }
    | { name: 'drill'; opening: Course; drill: DrillData }
    | { name: 'walk'; opening: Course; walk: Walk }
    | { name: 'plans'; opening: Course }
    | { name: 'sprint'; opening: Course; scope: string; pool: TreeNode[] };
  let screen = $state.raw<Screen>({ name: 'home' });
  let status = $state('');
  // Every screen starts at the top, also when it was opened from a scrolled list.
  $effect(() => { void screen; scrollTo(0, 0); });
  const home = () => (screen = { name: 'home' });
  const show = (o: Course) => (screen = { name: 'opening', opening: o });
  /** Best single run of every drill of an opening. */
  const drillBest = (d: DrillData) => runView(d.id, d.positions.map(p => p.key)).best;
  const plansBest = (o: Course) => runView(plansId(o.id), o.plans.map(planKey)).best;
  const results = (o: Course) => [
    ...o.drills.map(d => ({ best: drillBest(d), total: d.positions.length })),
    ...(o.plans.length ? [{ best: plansBest(o), total: o.plans.length }] : []),
  ];
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  const phasesSeen = (o: Course, w: Walk) => w.phases.filter(p => isSolved(o.id, phaseKey(p))).length;
  const label = (done: number, all: number) => (done === all ? '✓ 100%' : `${percent(done, all)}%`);

  const installed = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

  /** On the iPhone the share sheet is the reliable way to save a file. */
  async function save(name: string, text: string) {
    const file = new File([text], name, { type: 'application/json' });
    if (installed && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] }).catch(() => {});
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  }

  /** Accepts a drill file or a progress file. */
  async function load(e: Event & { currentTarget: HTMLInputElement }) {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    const text = await file.text();
    if (isPack(text)) status = builtIn ? 'The Mac version reads its drills from the content folder. Load this file on the iPhone.' : loadPack(text);
    else if (confirm('Replace the progress on this device with the file?'))
      status = importJson(text) ? 'Progress loaded.' : 'This is neither a drill file nor a progress file. Nothing was changed.';
    input.value = '';
  }
</script>

<main>
  {#if screen.name === 'drill'}
    {const o = $derived(screen.opening)}
    <Drill opening={o} drill={screen.drill} onclose={() => show(o)} />
  {:else if screen.name === 'walk'}
    {const o = $derived(screen.opening)}
    <Phases opening={o} walk={screen.walk} onclose={() => show(o)} />
  {:else if screen.name === 'plans'}
    {const o = $derived(screen.opening)}
    <Plans opening={o} onclose={() => show(o)} />
  {:else if screen.name === 'sprint'}
    {const o = $derived(screen.opening)}
    <Sprint opening={o} scope={screen.scope} pool={screen.pool} onclose={() => show(o)} />
  {:else if screen.name === 'opening'}
    {const o = $derived(screen.opening)}
    <header class="bar"><button class="quiet" onclick={home}>‹ All openings</button></header>
    <h1>{o.name}</h1>
    <p class="dim">You play {o.side}. {results(o).filter(r => r.best === r.total).length} of {results(o).length} drills at 100%.</p>
    <button class="main wide" onclick={() => (screen = { name: 'sprint', opening: o, scope: o.name, pool: o.positions })}>
      Sprint <small>3 minutes, best {best(o.name)}</small>
    </button>
    {#if o.walks.length}
      <h2 class="group">Walkthroughs</h2>
      <ul class="drills">
        {#each o.walks as w (w.title)}
          <li>
            <button onclick={() => (screen = { name: 'walk', opening: o, walk: w })}>
              <span>{w.title}</span>
              <span class="num">{w.phases.length > 1 ? `${phasesSeen(o, w)}/${w.phases.length}` : phasesSeen(o, w) ? '✓' : ''}</span>
              <progress max={w.phases.length} value={phasesSeen(o, w)} aria-label="Seen"></progress>
            </button>
          </li>
        {/each}
      </ul>
    {/if}
    <h2 class="group">Opening drills</h2>
    <ul class="drills">
      {#each o.drills as d (d.id)}
        <li>
          <button onclick={() => (screen = { name: 'drill', opening: o, drill: d })}>
            <span>{d.name}</span>
            <span class="num">{label(drillBest(d), d.positions.length)}</span>
            <progress max={d.positions.length} value={drillBest(d)} aria-label="Best run"></progress>
          </button>
        </li>
      {/each}
    </ul>
    {#if o.plans.length}
      <h2 class="group">Middlegame</h2>
      <ul class="drills">
        <li>
          <button onclick={() => (screen = { name: 'plans', opening: o })}>
            <span>Find the plan and play it</span>
            <span class="num">{label(plansBest(o), o.plans.length)}</span>
            <progress max={o.plans.length} value={plansBest(o)} aria-label="Best run"></progress>
          </button>
        </li>
      </ul>
    {/if}
  {:else}
    <h1>Chess Drills</h1>
    {#if !courses().length}
      {#if installed}
        <p class="intro">There are no drills on this device yet. Load the drill file that you made in the Mac version.</p>
      {:else}
        <p class="intro">To install: open this page in Safari on the iPhone, tap Share, then "Add to Home Screen". Open the app from the home screen and load your drill file there.</p>
        <p class="dim">The app on the home screen does not share its data with Safari, so load the file only after installing.</p>
      {/if}
      <label class="main wide">Load a drill file<input type="file" accept="application/json,.json" onchange={load} /></label>
    {:else}
      <h2 class="group">Openings</h2>
    {/if}
    <ul class="drills">
      {#each courses() as o (o.id)}
        {const done = $derived(sum(results(o).map(r => r.best)))}
        {const all = $derived(sum(results(o).map(r => r.total)))}
        <li>
          <button onclick={() => show(o)}>
            <span>{o.name} <small class="dim">({o.side})</small></span>
            <span class="num">{label(done, all)}</span>
            <progress max={all} value={done} aria-label="Best runs"></progress>
          </button>
        </li>
      {/each}
    </ul>
    <footer>
      {#if builtIn}<button class="quiet" onclick={() => save('chess-drills-content.json', packJson())}>Save drills for the iPhone</button>{/if}
      {#if courses().length}
        <button class="quiet" onclick={() => save('chess-drills-progress.json', exportJson())}>Save progress</button>
        <label class="quiet">{builtIn ? 'Load progress' : 'Load drills or progress'}<input type="file" accept="application/json,.json" onchange={load} /></label>
      {/if}
      {#if status}<p role="status">{status}</p>{/if}
      {#if !builtIn}<p class="dim"><small>Free software (GPL). <a href="https://github.com/rknuus/chess-drills">Source code</a></small></p>{/if}
    </footer>
  {/if}
</main>
