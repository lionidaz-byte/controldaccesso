<script>
  import { onMount } from 'svelte';
  import { api } from '../api.js';
  import { session } from '../session.svelte.js';
  import { roles } from '../labels.js';
  import { labelOf } from '../format.js';
  import Modal from '../components/Modal.svelte';

  const empty = () => ({
    name: '',
    email: '',
    password: '',
    role: 'operador',
    active: true
  });

  let items = $state([]);
  let error = $state('');
  let show = $state(false);
  let editing = $state(null);
  let form = $state(empty());
  let saving = $state(false);

  async function load() {
    const data = await api('/api/users');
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
    form = { name: item.name, email: item.email, password: '', role: item.role, active: item.active };
    error = '';
    show = true;
  }

  async function save(event) {
    event.preventDefault();
    saving = true;
    error = '';
    try {
      if (editing) {
        await api(`/api/users/${editing}`, {
          method: 'PATCH',
          body: { name: form.name, role: form.role, active: form.active }
        });
      } else {
        await api('/api/users', {
          method: 'POST',
          body: { name: form.name, email: form.email, password: form.password, role: form.role }
        });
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
    if (!confirm(`¿Eliminar la cuenta de ${item.name}?`)) return;
    error = '';
    try {
      await api(`/api/users/${item._id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      error = err.message;
    }
  }
</script>

<div class="page">
  <header class="page-head">
    <div>
      <h1>Operadores</h1>
      <p>Cuentas que entran a esta consola. El administrador gestiona el catálogo; el operador valida accesos.</p>
    </div>
    <button type="button" class="primary" onclick={openNew}>Nueva cuenta</button>
  </header>
  {#if error && !show}<p class="banner">{error}</p>{/if}
  <div class="table-wrap">
    <table>
      <thead>
        <tr>
          <th>Nombre</th>
          <th>Correo</th>
          <th>Rol</th>
          <th>Estado</th>
          <th></th>
        </tr>
      </thead>
      <tbody>
        {#each items as item (item._id)}
          <tr>
            <td><strong>{item.name}</strong></td>
            <td class="mono">{item.email}</td>
            <td>{labelOf(roles, item.role)}</td>
            <td>
              <span class="badge" data-tone={item.active ? 'activa' : 'revocada'}>
                {item.active ? 'Activa' : 'Inactiva'}
              </span>
            </td>
            <td class="actions">
              {#if item._id !== session.user._id}
                <button type="button" class="ghost" onclick={() => openEdit(item)}>Editar</button>
                <button type="button" class="danger" onclick={() => remove(item)}>Eliminar</button>
              {:else}
                <span class="sub">Tu sesión</span>
              {/if}
            </td>
          </tr>
        {:else}
          <tr><td colspan="5" class="empty">No hay cuentas.</td></tr>
        {/each}
      </tbody>
    </table>
  </div>
</div>

{#if show}
  <Modal title={editing ? 'Editar cuenta' : 'Nueva cuenta'} onclose={() => (show = false)}>
    <form class="form-grid" onsubmit={save}>
      <label class="wide">
        <span>Nombre</span>
        <input bind:value={form.name} required />
      </label>
      <label class="wide">
        <span>Correo</span>
        <input type="email" bind:value={form.email} required disabled={!!editing} />
      </label>
      {#if !editing}
        <label class="wide">
          <span>Contraseña</span>
          <input type="password" bind:value={form.password} minlength="8" required />
        </label>
      {/if}
      <label>
        <span>Rol</span>
        <select bind:value={form.role}>
          {#each roles as role}<option value={role.id}>{role.label}</option>{/each}
        </select>
      </label>
      {#if editing}
        <label class="check">
          <input type="checkbox" bind:checked={form.active} />
          <span>Cuenta activa</span>
        </label>
      {/if}
      {#if error}<p class="banner wide">{error}</p>{/if}
      <footer class="modal-actions wide">
        <button type="button" class="ghost" onclick={() => (show = false)}>Cancelar</button>
        <button class="primary" type="submit" disabled={saving}>{saving ? 'Guardando…' : 'Guardar'}</button>
      </footer>
    </form>
  </Modal>
{/if}
