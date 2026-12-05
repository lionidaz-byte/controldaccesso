<script>
  import { api } from '../api.js';
  import { live } from '../live.svelte.js';
  import { formatWhen, labelOf } from '../format.js';
  import { geofenceTypes, sources } from '../labels.js';

  let tab = $state('access');
  let filter = $state('todos');
  let fenceFilter = $state('todos');
  let error = $state('');
  let loading = $state(false);

  const visible = $derived(
    filter === 'todos' ? live.events : live.events.filter((event) => event.result === filter)
  );
  const visibleFences = $derived(
    fenceFilter === 'todos'
      ? live.geofenceEvents
      : live.geofenceEvents.filter((event) => event.type === fenceFilter)
  );

  async function reload() {
    loading = true;
    error = '';
    try {
      const [access, fences] = await Promise.all([
        api('/api/events?limit=80'),
        api('/api/geofence-events?limit=80')
      ]);
      live.events = access.items;
      live.geofenceEvents = fences.items;
    } catch (err) {
      error = err.message;
    } finally {
      loading = false;
    }
  }
</script>

<div class="page">
  <header class="page-head">
    <div>
      <h1>Bitácora</h1>
      <p>Historial de credenciales y de entradas/salidas por geocerca.</p>
    </div>
    <button type="button" class="ghost" onclick={reload} disabled={loading}>
      {loading ? 'Actualizando…' : 'Recargar'}
    </button>
  </header>

  <div class="filters">
    <button type="button" class:on={tab === 'access'} onclick={() => (tab = 'access')}>Credenciales</button>
    <button type="button" class:on={tab === 'fences'} onclick={() => (tab = 'fences')}>Geocercas</button>
  </div>

  {#if tab === 'access'}
    <div class="filters">
      {#each [['todos', 'Todos'], ['concedido', 'Concedidos'], ['denegado', 'Denegados']] as [id, label]}
        <button type="button" class:on={filter === id} onclick={() => (filter = id)}>{label}</button>
      {/each}
    </div>
  {:else}
    <div class="filters">
      {#each [['todos', 'Todos'], ['enter', 'Entradas'], ['exit', 'Salidas']] as [id, label]}
        <button type="button" class:on={fenceFilter === id} onclick={() => (fenceFilter = id)}>{label}</button>
      {/each}
    </div>
  {/if}

  {#if error}<p class="banner">{error}</p>{/if}

  {#if tab === 'access'}
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Cuándo</th>
            <th>Persona</th>
            <th>Punto</th>
            <th>Resultado</th>
            <th>Origen</th>
            <th>Operador</th>
          </tr>
        </thead>
        <tbody>
          {#each visible as event (event._id)}
            <tr>
              <td>{formatWhen(event.createdAt, live.zone)}</td>
              <td>
                <strong>{event.holderName}</strong>
                <span class="sub mono">{event.credentialCode}</span>
              </td>
              <td>{event.accessPointName}</td>
              <td>
                <span class="badge" data-tone={event.result}>{event.result === 'concedido' ? 'Concedido' : 'Denegado'}</span>
                <span class="sub">{event.reason}</span>
              </td>
              <td>{labelOf(sources, event.source)}</td>
              <td>{event.operatorName || '—'}</td>
            </tr>
          {:else}
            <tr><td colspan="6" class="empty">No hay eventos en esta vista.</td></tr>
          {/each}
        </tbody>
      </table>
    </div>
  {:else}
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Cuándo</th>
            <th>Dispositivo</th>
            <th>Usuario</th>
            <th>Geocerca</th>
            <th>Evento</th>
            <th>Origen</th>
          </tr>
        </thead>
        <tbody>
          {#each visibleFences as event (event._id)}
            <tr>
              <td>{formatWhen(event.createdAt, live.zone)}</td>
              <td>
                <strong>{event.deviceName}</strong>
                <span class="sub mono">{event.deviceKey}</span>
              </td>
              <td>{event.userName || '—'}</td>
              <td>{event.geofenceName}</td>
              <td>
                <span class="badge" data-tone={event.type === 'enter' ? 'concedido' : 'denegado'}>
                  {labelOf(geofenceTypes, event.type)}
                </span>
                <span class="sub">{event.lat.toFixed(5)}, {event.lng.toFixed(5)}</span>
              </td>
              <td>{labelOf(sources, event.source)}</td>
            </tr>
          {:else}
            <tr><td colspan="6" class="empty">No hay cruces de geocerca en esta vista.</td></tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
</div>
