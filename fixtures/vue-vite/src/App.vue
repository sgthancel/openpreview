<template>
  <main class="shell">
    <nav><RouterLink to="/">Home</RouterLink> · <RouterLink to="/about">About</RouterLink></nav>
    <RouterView />
  </main>
</template>

<style>
body { margin: 0; font-family: system-ui, sans-serif; background: #ecfdf5; }
.shell { min-height: 100vh; display: grid; place-items: center; align-content: center; gap: 1rem; }
.card { text-align: center; background: #fff; padding: 2rem 3rem; border-radius: 16px; }
</style>
