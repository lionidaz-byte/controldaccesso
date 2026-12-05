<script>
  import { onMount } from 'svelte';

  let { title, onclose, children } = $props();

  onMount(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onclose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
</script>

<div class="backdrop" onclick={onclose} onkeydown={(event) => event.key === 'Escape' && onclose()} role="presentation">
  <div
    class="modal"
    role="dialog"
    tabindex="-1"
    aria-modal="true"
    aria-label={title}
    onclick={(event) => event.stopPropagation()}
    onkeydown={(event) => event.stopPropagation()}
  >
    <header class="modal-head">
      <h2>{title}</h2>
      <button type="button" class="ghost" onclick={onclose}>Cerrar</button>
    </header>
    {@render children()}
  </div>
</div>
