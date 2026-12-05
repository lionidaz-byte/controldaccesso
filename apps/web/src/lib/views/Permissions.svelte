<script>
  import { onMount } from 'svelte';
  import { api } from '../api.js';
  import { dayOptions, formatDays } from '../format.js';
  import Modal from '../components/Modal.svelte';

  let { canEdit = false } = $props();

  const empty = () => ({
    credentialId: '',
    accessPointId: '',
    days: [1, 2, 3, 4, 5],
    startTime: '08:00',
    endTime: '18:00',
    active: true
  });

  let items = $state([]);
  let credentials = $state([]);
  let points = $state([]);
  let error = $state('');
  let show = $state(false);
  let editing = $state(null);
  let form = $state(empty());
  let saving = $state(false);

  async function load() {
    const [permissions, creds, pts] = await Promise.all([
      api('/api/permissions'),
      api('/api/credentials'),
      api('/api/access-points')
    ]);
    items = permissions.items;
    credentials = creds.items;
    points = pts.items;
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
    form = {
      ...empty(),
      credentialId: credentials[0]?._id || '',
      accessPointId: points[0]?._id || ''
    };
    error = '';
    show = true;
  }

  function openEdit(item) {
    editing = item._id;
    form = {
      credentialId: item.credential?._id || '',
      accessPointId: item.accessPoint?._id || '',
      days: [...item.days],
      startTime: item.startTime,
      endTime: item.endTime,
      active: item.active
    };
    error = '';
    show = true;
  }

  function toggleDay(day) {
    form.days = form.days.includes(day) ? form.days.filter((item) => item !== day) : [...form.days, day];
  }

  async function save(event) {
    event.preventDefault();
    if (form.days.length === 0) {
      error = 'Selecciona al menos un día';
      return;
    }
    saving = true;
    error = '';
    try {
      if (editing) await api(`/api/permissions/${editing}`, { method: 'PATCH', body: form });
      else await api('/api/permissions', { method: 'POST', body: form });
      show = false;
      await load();
    } catch (err) {
      error = err.message;
    } finally {
      saving = false;
    }
  }

  async function remove(item) {
    const who = item.credential?.holderName || 'este permiso';
    if (!confirm(`¿Eliminar el permiso de ${who}?`)) return;
    error = '';
    try {
      await api(`/api/permissions/${item._id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      error = err.message;
    }
  }
</script>

<div class="page">
  <header class="page-head">
    <div>
      <h1>Permisos</h1>
      <p>Qué credencial puede cruzar qué punto, en qué días y a qué hora.</p>
    </div>
    {#if canEdit}
      <button type="button" class="primary" onclick={openNew} disabled={!credentials.length || !points.length}>
        Nuevo permiso
      </button>
    {/if}
  </header>
  {#if error && !show}<p class="banner">{error}</p>{/if}
  <div class="table-wrap">
    <table>
      <thead>
        <tr>
          <th>Credencial</th>
          <th>Punto</th>
          <th>Horario</th>
          <th>Estado</th>
          {#if canEdit}<th></th>{/if}
        </tr>
      </thead>
      <tbody>
        {#each items as item (item._id)}
          <tr>
            <td>
              <strong>{item.credential?.holderName || 'Credencial eliminada'}</strong>
              <span class="sub mono">{item.credential?.code || '—'}</span>
            </td>
            <td>
              <strong>{item.accessPoint?.name || 'Punto eliminado'}</strong>
              <span class="sub">{item.accessPoint?.location || ''}</span>
            </td>
            <td>
              {formatDays(item.days)}
              <span class="sub">{item.startTime} – {item.endTime}</span>
            </td>
            <td>
              <span class="badge" data-tone={item.active ? 'activa' : 'revocada'}>
                {item.active ? 'Activo' : 'Inactivo'}
              </span>
            </td>
            {#if canEdit}
              <td class="actions">
                <button type="button" class="ghost" onclick={() => openEdit(item)}>Editar</button>
                <button type="button" class="danger" onclick={() => remove(item)}>Eliminar</button>
              </td>
            {/if}
          </tr>
        {:else}
          <tr><td colspan="5" class="empty">No hay permisos.</td></tr>
        {/each}
      </tbody>
    </table>
  </div>
</div>

{#if show}
  <Modal title={editing ? 'Editar permiso' : 'Nuevo permiso'} onclose={() => (show = false)}>
    <form class="form-grid" onsubmit={save}>
      <label class="wide">
        <span>Credencial</span>
        <select bind:value={form.credentialId}>
          {#each credentials as item}
            <option value={item._id}>{item.code} — {item.holderName}</option>
          {/each}
        </select>
      </label>
      <label class="wide">
        <span>Punto de acceso</span>
        <select bind:value={form.accessPointId}>
          {#each points as item}
            <option value={item._id}>{item.name}</option>
          {/each}
        </select>
      </label>
      <div class="wide">
        <span class="field-label">Días</span>
        <div class="days">
          {#each dayOptions as day}
            <button
              type="button"
              class:on={form.days.includes(day.id)}
              onclick={() => toggleDay(day.id)}
            >
              {day.short}
            </button>
          {/each}
        </div>
      </div>
      <label>
        <span>Desde</span>
        <input type="time" bind:value={form.startTime} required />
      </label>
      <label>
        <span>Hasta</span>
        <input type="time" bind:value={form.endTime} required />
      </label>
      <label class="check wide">
        <input type="checkbox" bind:checked={form.active} />
        <span>Permiso activo</span>
      </label>
      {#if error}<p class="banner wide">{error}</p>{/if}
      <footer class="modal-actions wide">
        <button type="button" class="ghost" onclick={() => (show = false)}>Cancelar</button>
        <button class="primary" type="submit" disabled={saving}>{saving ? 'Guardando…' : 'Guardar'}</button>
      </footer>
    </form>
  </Modal>
{/if}
