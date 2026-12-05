<script>
  import { onMount } from 'svelte';
  import { api } from '../api.js';
  import { pointStatus, pointTypes } from '../labels.js';
  import { labelOf } from '../format.js';
  import Modal from '../components/Modal.svelte';

  let { canEdit = false } = $props();

  const empty = () => ({
    name: '',
    location: '',
    type: 'puerta',
    status: 'en_linea',
    description: ''
  });

  let items = $state([]);
  let error = $state('');
  let show = $state(false);
  let editing = $state(null);
  let form = $state(empty());
  let saving = $state(false);

  async function load() {
    const data = await api('/api/access-points');
    items = data.items;
  }

  onMount(async () => {
    try {
      await load();
    } catch (err) {
      error = err.message;
    }
  });

  function openNew() {
    editing = null;
    form = empty();
    error = '';
    show = true;
  }

  function openEdit(item) {
    editing = item._id;
    form = {
      name: item.name,
      location: item.location,
      type: item.type,
      status: item.status,
      description: item.description || ''
    };
    error = '';
    show = true;
  }

  async function save(event) {
    event.preventDefault();
    saving = true;
    error = '';
    try {
      if (editing) await api(`/api/access-points/${editing}`, { method: 'PATCH', body: form });
      else await api('/api/access-points', { method: 'POST', body: form });
      show = false;
      await load();
    } catch (err) {
      error = err.message;
    } finally {
      saving = false;
    }
  }

  async function remove(item) {
    if (!confirm(`¿Eliminar ${item.name}? También se borran sus permisos.`)) return;
    error = '';
    try {
      await api(`/api/access-points/${item._id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      error = err.message;
    }
  }
</script>

<div class="page">
  <header class="page-head">
    <div>
      <h1>Puntos de acceso</h1>
      <p>Puertas, torniquetes y barreras que pueden conceder o negar el paso.</p>
    </div>
    {#if canEdit}
      <button type="button" class="primary" onclick={openNew}>Nuevo punto</button>
    {/if}
  </header>
  {#if error && !show}<p class="banner">{error}</p>{/if}
  <div class="table-wrap">
    <table>
      <thead>
        <tr>
          <th>Nombre</th>
          <th>Ubicación</th>
          <th>Tipo</th>
          <th>Estado</th>
          {#if canEdit}<th></th>{/if}
        </tr>
      </thead>
      <tbody>
        {#each items as item (item._id)}
          <tr>
            <td>
              <strong>{item.name}</strong>
              {#if item.description}<span class="sub">{item.description}</span>{/if}
            </td>
            <td>{item.location}</td>
            <td>{labelOf(pointTypes, item.type)}</td>
            <td><span class="badge" data-tone={item.status}>{labelOf(pointStatus, item.status)}</span></td>
            {#if canEdit}
              <td class="actions">
                <button type="button" class="ghost" onclick={() => openEdit(item)}>Editar</button>
                <button type="button" class="danger" onclick={() => remove(item)}>Eliminar</button>
              </td>
            {/if}
          </tr>
        {:else}
          <tr><td colspan="5" class="empty">No hay puntos de acceso.</td></tr>
        {/each}
      </tbody>
    </table>
  </div>
</div>

{#if show}
  <Modal title={editing ? 'Editar punto' : 'Nuevo punto'} onclose={() => (show = false)}>
    <form class="form-grid" onsubmit={save}>
      <label>
        <span>Nombre</span>
        <input bind:value={form.name} required />
      </label>
      <label>
        <span>Ubicación</span>
        <input bind:value={form.location} required />
      </label>
      <label>
        <span>Tipo</span>
        <select bind:value={form.type}>
          {#each pointTypes as type}<option value={type.id}>{type.label}</option>{/each}
        </select>
      </label>
      <label>
        <span>Estado</span>
        <select bind:value={form.status}>
          {#each pointStatus as status}<option value={status.id}>{status.label}</option>{/each}
        </select>
      </label>
      <label class="wide">
        <span>Descripción</span>
        <input bind:value={form.description} maxlength="240" />
      </label>
      {#if error}<p class="banner wide">{error}</p>{/if}
      <footer class="modal-actions wide">
        <button type="button" class="ghost" onclick={() => (show = false)}>Cancelar</button>
        <button class="primary" type="submit" disabled={saving}>{saving ? 'Guardando…' : 'Guardar'}</button>
      </footer>
    </form>
  </Modal>
{/if}
