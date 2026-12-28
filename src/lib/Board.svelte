<script lang="ts">
  import { Chessground } from '@lichess-org/chessground';
  import type { Api } from '@lichess-org/chessground/api';
  import type { DrawShape } from '@lichess-org/chessground/draw';
  import type { Key } from '@lichess-org/chessground/types';
  import { chessgroundDests } from 'chessops/compat';
  import { onMount } from 'svelte';
  import { positionOf, type Side } from './content';

  interface Props {
    fen: string;
    side: Side;
    active: boolean;
    lastMove?: [string, string] | null;
    shapes?: DrawShape[];
    /** Change this to put the pieces back after a rejected move. */
    reset?: number;
    onmove: (from: string, to: string) => void;
  }
  let { fen, side, active, lastMove = null, shapes = [], reset = 0, onmove }: Props = $props();
  let element: HTMLDivElement;
  let board = $state.raw<Api>();

  onMount(() => {
    const api = Chessground(element, {
      animation: { duration: 220 },
      premovable: { enabled: false },
      drawable: { enabled: false },
      movable: { free: false, showDests: true, events: { after: (a, b) => onmove(a, b) } },
    });
    board = api;
    return () => api.destroy();
  });

  $effect(() => {
    void reset;
    const pos = positionOf(fen);
    board?.set({
      fen,
      orientation: side,
      turnColor: pos.turn,
      check: pos.isCheck(),
      lastMove: (lastMove ?? undefined) as Key[] | undefined,
      movable: { color: active ? side : undefined, dests: active ? (chessgroundDests(pos) as Map<Key, Key[]>) : new Map() },
    });
  });
  $effect(() => board?.setAutoShapes(shapes));
</script>

<div class="board" bind:this={element}></div>

<style>
  .board { width: 100%; aspect-ratio: 1; }
</style>
