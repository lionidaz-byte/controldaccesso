<script>
  import { onMount } from 'svelte';
  import { api } from './lib/api.js';
  import { session, setSession } from './lib/session.svelte.js';
  import Login from './lib/views/Login.svelte';
  import Shell from './lib/Shell.svelte';

  onMount(async () => {
    if (!session.token) {
      session.ready = true;
      return;
    }
    try {
      session.user = await api('/api/auth/me');
    } catch {
      setSession(null, null);
    } finally {
      session.ready = true;
    }
  });
</script>

{#if !session.ready}
  <div class="boot">
    <span class="mark" aria-hidden="true"></span>
    <p>Abriendo consola…</p>
  </div>
{:else if !session.user}
  <Login />
{:else}
  <Shell />
{/if}
