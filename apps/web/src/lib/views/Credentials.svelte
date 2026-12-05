<script>
  import { onMount } from 'svelte';
  import { api } from '../api.js';
  import { credentialStatus, credentialTypes } from '../labels.js';
  import { live } from '../live.svelte.js';
  import { dateInputValue, formatValidity, labelOf } from '../format.js';
  import Modal from '../components/Modal.svelte';

  let { canEdit = false } = $props();

  const empty = () => ({
    code: '',
    holderName: '',
    holderDocument: '',
    type: 'tarjeta',
    status: 'activa',
    validFrom: '',
    validUntil: '',
    notes: ''
  });

  let items = $state([]);
  let query = $state('');
  let error = $state('');
  let show = $state(false);
  let editing = $state(null);
  let form = $state(empty());
  let saving = $state(false);
  let visible = $derived(
    items.filter((item) => {
      const haystack = `${item.code} ${item.holderName} ${item.holderDocument || ''}`.toLowerCase();
      return haystack.includes(query.trim().toLowerCase());
    })
  );

  async function load() {
    const data = await api('/api/credentials');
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
      code: item.code,
      holderName: item.holderName,
      holderDocument: item.holderDocument || '',
      type: item.type,
      status: item.status,
      validFrom: dateInputValue(item.validFrom, live.zone),
      validUntil: dateInputValue(item.validUntil, live.zone),
      notes: item.notes || ''
    };
    error = '';
    show = true;
  }

  async function save(event) {
    event.preventDefault();
    saving = true;
    error = '';
    try {
      if (editing) {
        await api(`/api/credentials/${editing}`, { method: 'PATCH', body: form });
      } else {
        await api('/api/credentials', { method: 'POST', body: form });
      }
      show = false;
      await load();
    } catch (err) {
      error = err.message;
    } finally {
      saving = false;
    }
  }

  async function remove(item) {
    if (!confirm(`¿Eliminar la credencial ${item.code}?`)) return;
    error = '';
    try {
      await api(`/api/credentials/${item._id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      error = err.message;
    }
  }
</script>

<div class="page">
  <header class="page-head">
    <div>
      <h1>Credenciales</h1>
      <p>Personas o proveedores y el medio con el que solicitan el paso.</p>
    </div>
    {#if canEdit}
      <button type="button" class="primary" onclick={openNew}>Nueva credencial</button>
    {/if}
  </header>
  {#if error && !show}<p class="banner">{error}</p>{/if}
  <input class="search" placeholder="Buscar por nombre o código" bind:value={query} />
  <div class="table-wrap">
    <table>
      <thead>
        <tr>
          <th>Código</th>
          <th>Titular</th>
          <th>Tipo</th>
          <th>Estado</th>
          <th>Vigencia</th>
          {#if canEdit}<th></th>{/if}
        </tr>
      </thead>
      <tbody>
        {#each visible as item (item._id)}
          <tr>
            <td class="mono">{item.code}</td>
            <td>
              <strong>{item.holderName}</strong>
              {#if item.holderDocument}<span class="sub">{item.holderDocument}</span>{/if}
            </td>
            <td>{labelOf(credentialTypes, item.type)}</td>
            <td><span class="badge" data-tone={item.status}>{labelOf(credentialStatus, item.status)}</span></td>
            <td>{formatValidity(item.validFrom, item.validUntil, live.zone)}</td>
            {#if canEdit}
              <td class="actions">
                <button type="button" class="ghost" onclick={() => openEdit(item)}>Editar</button>
                <button type="button" class="danger" onclick={() => remove(item)}>Eliminar</button>
              </td>
            {/if}
          </tr>
        {:else}
          <tr><td colspan="6" class="empty">No hay credenciales para mostrar.</td></tr>
        {/each}
      </tbody>
    </table>
  </div>
</div>

{#if show}
  <Modal title={editing ? 'Editar credencial' : 'Nueva credencial'} onclose={() => (show = false)}>
    <form class="form-grid" onsubmit={save}>
      <label>
        <span>Código</span>
        <input class="code" bind:value={form.code} oninput={() => (form.code = form.code.toUpperCase())} required />
      </label>
      <label>
        <span>Tipo</span>
        <select bind:value={form.type}>
          {#each credentialTypes as type}<option value={type.id}>{type.label}</option>{/each}
        </select>
      </label>
      <label class="wide">
        <span>Titular</span>
        <input bind:value={form.holderName} required />
      </label>
      <label>
        <span>Documento</span>
        <input bind:value={form.holderDocument} />
      </label>
      <label>
        <span>Estado</span>
        <select bind:value={form.status}>
          {#each credentialStatus as status}<option value={status.id}>{status.label}</option>{/each}
        </select>
      </label>
      <label>
        <span>Vigente desde</span>
        <input type="date" bind:value={form.validFrom} />
      </label>
      <label>
        <span>Vigente hasta</span>
        <input type="date" bind:value={form.validUntil} />
      </label>
      <label class="wide">
        <span>Notas</span>
        <input bind:value={form.notes} maxlength="240" />
      </label>
      {#if error}<p class="banner wide">{error}</p>{/if}
      <footer class="modal-actions wide">
        <button type="button" class="ghost" onclick={() => (show = false)}>Cancelar</button>
        <button class="primary" type="submit" disabled={saving}>{saving ? 'Guardando…' : 'Guardar'}</button>
      </footer>
    </form>
  </Modal>
{/if}
