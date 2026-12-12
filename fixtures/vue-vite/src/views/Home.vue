<script setup>
import { ref } from "vue";
const count = ref(0);
</script>

<template>
  <section class="card">
    <img src="/leaf.svg" alt="" width="48" height="48" />
    <h1 id="op-marker">Vue Vite fixture</h1>
    <button id="op-button" @click="count++">Increment</button>
    <p id="op-result">count: {{ count }}</p>
  </section>
</template>

<style scoped>
h1 { color: rgb(66, 184, 131); }
</style>
