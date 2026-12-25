<script lang="ts">
  import { tick } from 'svelte';
  import type { Question } from '../data/trivia';
  let { questions }: { questions: Question[] } = $props();
  const shuffle = <T,>(list: T[]) => list.map((v) => [Math.random(), v] as const).sort((a, b) => a[0] - b[0]).map(([, v]) => v);
  const deal = () => shuffle(questions).slice(0, 10).map((q) => ({ ...q, order: shuffle(q.options.map((_, i) => i)) }));

  let round = $state(deal());
  let n = $state(0);
  let picked = $state<number | null>(null);
  let score = $state(0);
  let title = $state<HTMLHeadingElement>();
  const q = $derived(round[n]);
  const done = $derived(n >= round.length);

  function pick(i: number) { if (picked !== null) return; picked = i; if (i === q.answer) score++; }
  function next() { n++; picked = null; tick().then(() => title?.focus()); }
  function again() { round = deal(); n = 0; score = 0; picked = null; tick().then(() => title?.focus()); }
</script>

{#if done}
  <h2 bind:this={title} tabindex="-1">You got {score} out of {round.length}</h2>
  <p>{score >= 8 ? 'You could lead the tour.' : score >= 5 ? 'Not bad for a visitor.' : 'The downtown walk will help with the rest.'}</p>
  <div class="buttons"><button class="button" onclick={again}>Play again</button><a class="button plain" href="/walks/">See the walks</a></div>
{:else}
  <p class="quiet">Question {n + 1} of {round.length}. Score: {score}</p>
  <h2 bind:this={title} tabindex="-1">{q.q}</h2>
  <div class="options">
    {#each q.order as i (i)}
      <button class:right={picked !== null && i === q.answer} class:wrong={picked === i && i !== q.answer} aria-disabled={picked !== null} onclick={() => pick(i)}>
        {q.options[i]}{#if picked !== null && i === q.answer}<b>Correct answer</b>{:else if picked === i}<b>Your answer</b>{/if}
      </button>
    {/each}
  </div>
  <div role="status">
    {#if picked !== null}
      <p><strong>{picked === q.answer ? 'Right.' : 'Not this time.'}</strong> {q.why}</p>
      {#if q.link}<p><a href={q.link.href}>{q.link.label}</a></p>{/if}
    {/if}
  </div>
  {#if picked !== null}<button class="button wide" onclick={next}>{n + 1 === round.length ? 'See your score' : 'Next question'}</button>{/if}
{/if}

<style>
  h2 { margin: 0.25rem 0 1rem; } h2:focus { outline: none; }
  .options { display: grid; gap: 0.625rem; margin-bottom: 1rem; }
  .options button { min-height: 3.5rem; padding: 0.625rem 1rem; text-align: left; background: var(--card); border: 2px solid var(--line); border-radius: 4px; font-weight: 600; display: flex; justify-content: space-between; align-items: center; gap: 1rem; }
  .options button:hover { border-color: var(--bridge); } .options button[aria-disabled='true'] { cursor: default; }
  .options b { font-size: var(--small); flex: none; }
  .options .right { background: var(--park); border-color: var(--bridge); } .options .wrong { border-color: var(--brick); }
  .options .wrong b { color: var(--brick); }
  p { margin-bottom: 0.5rem; } a:not(.button) { display: inline-block; padding: 0.5rem 0; }
  .wide { width: 100%; margin-top: 0.5rem; } .buttons { display: grid; gap: 0.625rem; margin-top: 1rem; }
</style>
