<script>
  import { api } from '../api.js';
  import { live } from '../live.svelte.js';
  import { formatWhen, labelOf } from '../format.js';
  import { geofenceTypes, pointStatus } from '../labels.js';

  let summary = $state({ today: 0, granted: 0, denied: 0, pointsOnline: 0, pointsTotal: 0 });
  let fenceSummary = $state({ today: 0, enters: 0, exits: 0, activeFences: 0 });
  let points = $state([]);
  let error = $state('');
  let seen = 0;
  const recent = $derived(live.events.slice(0, 6));
  const recentFences = $derived(live.geofenceEvents.slice(0, 6));

  async function load() {
    try {
      const [sum, fenceSum, pts] = await Promise.all([
        api('/api/events/summary'),
        api('/api/geofence-events/summary'),
        api('/api/access-points')
      ]);
      summary = sum;
      fenceSummary = fenceSum;
      points = pts.items;
      error = '';
    } catch (err) {
      error = err.message;
    }
  }

  $effect(() => {
    const tick = live.tick;
    if (tick === seen && seen !== 0) return;
    seen = tick;
    load();
  });
</script>

<div class="page">
  <header class="page-head">
    <div>
      <h1>Panel</h1>
      <p>Accesos de credencial y movimiento por geocercas en tiempo real.</p>
    </div>
  </header>
  {#if error}<p class="banner">{error}</p>{/if}
  <section class="stats">
    <article>
      <span>Accesos hoy</span>
      <b>{summary.today}</b>
    </article>
    <article>
      <span>Concedidos</span>
      <b class="ok">{summary.granted}</b>
    </article>
    <article>
      <span>Entradas geocerca</span>
      <b class="ok">{fenceSummary.enters}</b>
    </article>
    <article>
      <span>Salidas geocerca</span>
      <b class="bad">{fenceSummary.exits}</b>
    </article>
  </section>

  <section class="split triple">
    <div class="card">
      <header class="card-head">
        <h2>Geocercas en vivo</h2>
        <span>{live.connected ? 'Escuchando sockets' : 'Sin enlace'}</span>
      </header>
      {#if recentFences.length === 0}
        <p class="empty">Aún no hay cruces de geocerca. Publica GPS desde el mapa o un móvil.</p>
      {:else}
        <ul class="feed">
          {#each recentFences as event (event._id)}
            <li data-result={event.type === 'enter' ? 'concedido' : 'denegado'}>
              <div>
                <strong>{event.deviceName}</strong>
                <span>{labelOf(geofenceTypes, event.type)} · {event.geofenceName}</span>
              </div>
              <div class="feed-meta">
                <em>{event.userName}</em>
                <time>{formatWhen(event.createdAt, live.zone)}</time>
              </div>
            </li>
          {/each}
        </ul>
      {/if}
    </div>

    <div class="card">
      <header class="card-head">
        <h2>Credenciales</h2>
        <span>{summary.today} hoy</span>
      </header>
      {#if recent.length === 0}
        <p class="empty">Aún no hay lecturas de credencial.</p>
      {:else}
        <ul class="feed">
          {#each recent as event (event._id)}
            <li data-result={event.result}>
              <div>
                <strong>{event.holderName}</strong>
                <span>{event.credentialCode} · {event.accessPointName}</span>
              </div>
              <div class="feed-meta">
                <em>{event.reason}</em>
                <time>{formatWhen(event.createdAt, live.zone)}</time>
              </div>
            </li>
          {/each}
        </ul>
      {/if}
    </div>

    <div class="card">
      <header class="card-head">
        <h2>Puntos</h2>
        <span>{fenceSummary.activeFences} geocercas activas</span>
      </header>
      <ul class="point-list">
        {#each points as point (point._id)}
          <li>
            <div>
              <strong>{point.name}</strong>
              <span>{point.location}</span>
            </div>
            <span class="badge" data-tone={point.status}>{labelOf(pointStatus, point.status)}</span>
          </li>
        {:else}
          <li class="empty">No hay puntos registrados.</li>
        {/each}
      </ul>
    </div>
  </section>
</div>
