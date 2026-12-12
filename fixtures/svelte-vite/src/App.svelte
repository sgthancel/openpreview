<script>
  let count = $state(0);
</script>

<main>
  <section>
    <h1 id="op-marker">Svelte Vite fixture</h1>
    <button id="op-button" onclick={() => count++}>Increment</button>
    <p id="op-result">count: {count}</p>
  </section>
</main>

<style>
  main { min-height: 100vh; display: grid; place-items: center; }
  section { text-align: center; background: #fff; padding: 2rem 3rem; border-radius: 16px; }
  h1 { color: rgb(255, 62, 0); }
</style>
