<script>
  import { onMount } from 'svelte';
  import L from 'leaflet';
  import 'leaflet/dist/leaflet.css';
  import { live, upsertGeofence } from '../live.svelte.js';
  import { session } from '../session.svelte.js';
  import { formatWhen, labelOf } from '../format.js';
  import { getDeviceKey, getDeviceName, setDeviceName } from '../device.js';
  import { renameRemoteDevice } from '../socket.js';
  import { api } from '../api.js';
  import { fenceColors, geofenceTypes } from '../labels.js';

  const ownKey = getDeviceKey();
  let host;
  let map;
  let ready = $state(false);
  let fitted = false;
  let label = $state(getDeviceName());
  let now = $state(Date.now());
  let removing = $state('');
  let panel = $state('devices');
  let mode = $state('view');
  let draft = $state(null);
  let selectedId = $state('');
  let formError = $state('');
  let saving = $state(false);
  let preview;

  const markers = new Map();
  const fenceLayers = new Map();

  const canEdit = $derived(session.user?.role === 'admin');
  const recentFenceEvents = $derived(live.geofenceEvents.slice(0, 10));
  const selected = $derived(live.geofences.find((item) => item._id === selectedId) || null);

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (char) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[char]));
  }

  function presence(device) {
    const age = now - new Date(device.lastSeen).getTime();
    if (age < 45000) return { id: 'activa', label: 'En línea' };
    if (age < 10 * 60 * 1000) return { id: 'suspendida', label: 'Reciente' };
    return { id: 'revocada', label: 'Sin señal' };
  }

  function insideNames(device) {
    const ids = new Set((device.insideGeofences || []).map(String));
    return live.geofences.filter((fence) => ids.has(String(fence._id))).map((fence) => fence.name);
  }

  function clearPreview() {
    preview?.remove();
    preview = null;
  }

  function drawPreview() {
    if (!map || !draft) {
      clearPreview();
      return;
    }
    const lat = Number(draft.lat);
    const lng = Number(draft.lng);
    const radius = Number(draft.radiusM);
    if (!preview) {
      preview = L.circle([lat, lng], {
        radius,
        color: draft.color,
        weight: 2,
        dashArray: '6 6',
        fillColor: draft.color,
        fillOpacity: 0.16
      }).addTo(map);
    } else {
      preview.setLatLng([lat, lng]);
      preview.setRadius(radius);
      preview.setStyle({ color: draft.color, fillColor: draft.color });
    }
  }

  function drawDevices(devices) {
    const seen = new Set();
    const bounds = [];
    for (const device of devices) {
      if (!Number.isFinite(device.lat) || !Number.isFinite(device.lng)) continue;
      seen.add(device.deviceKey);
      bounds.push([device.lat, device.lng]);
      const mine = device.deviceKey === ownKey;
      const color = mine ? '#d6ff4a' : '#8dffa8';
      let entry = markers.get(device.deviceKey);
      if (!entry) {
        const accuracy = L.circle([device.lat, device.lng], {
          radius: Math.min(device.accuracy || 25, 800),
          color,
          weight: 1,
          fillColor: color,
          fillOpacity: 0.14
        }).addTo(map);
        const marker = L.circleMarker([device.lat, device.lng], {
          radius: mine ? 10 : 8,
          color: '#10150f',
          weight: 2,
          fillColor: color,
          fillOpacity: 1
        }).addTo(map);
        marker.bindPopup('');
        entry = { accuracy, marker };
        markers.set(device.deviceKey, entry);
      }
      entry.accuracy.setLatLng([device.lat, device.lng]);
      entry.accuracy.setRadius(Math.min(device.accuracy || 25, 800));
      entry.marker.setLatLng([device.lat, device.lng]);
      const zones = insideNames(device);
      entry.marker.setPopupContent(
        `<strong>${escapeHtml(device.name)}</strong><br>${escapeHtml(device.userName)}<br>${escapeHtml(formatWhen(device.lastSeen, live.zone))}${
          zones.length ? `<br>Dentro: ${escapeHtml(zones.join(', '))}` : ''
        }`
      );
    }
    for (const [key, entry] of markers) {
      if (seen.has(key)) continue;
      entry.accuracy.remove();
      entry.marker.remove();
      markers.delete(key);
    }
    return bounds;
  }

  function drawFences(fences) {
    const seen = new Set();
    const bounds = [];
    for (const fence of fences) {
      seen.add(fence._id);
      bounds.push([fence.lat, fence.lng]);
      let layer = fenceLayers.get(fence._id);
      if (!layer) {
        layer = L.circle([fence.lat, fence.lng], {
          radius: fence.radiusM,
          color: fence.color || '#d6ff4a',
          weight: fence.active ? 2 : 1,
          dashArray: fence.active ? null : '4 6',
          fillColor: fence.color || '#d6ff4a',
          fillOpacity: fence.active ? 0.12 : 0.05,
          className: 'geofence-layer'
        }).addTo(map);
        layer.on('click', (event) => {
          L.DomEvent.stopPropagation(event);
          if (mode === 'draw') return;
          selectFence(fence._id);
        });
        layer.bindTooltip(fence.name, { sticky: true, direction: 'top', opacity: 0.9 });
        fenceLayers.set(fence._id, layer);
      }
      layer.setLatLng([fence.lat, fence.lng]);
      layer.setRadius(fence.radiusM);
      layer.setStyle({
        color: fence.color || '#d6ff4a',
        fillColor: fence.color || '#d6ff4a',
        weight: fence.active ? 2 : 1,
        dashArray: fence.active ? null : '4 6',
        fillOpacity: fence.active ? 0.12 : 0.05
      });
      layer.setTooltipContent(fence.name);
    }
    for (const [id, layer] of fenceLayers) {
      if (seen.has(id)) continue;
      layer.remove();
      fenceLayers.delete(id);
    }
    return bounds;
  }

  function fitOnce(bounds) {
    if (fitted || !bounds.length) return;
    map.fitBounds(bounds, { padding: [48, 48], maxZoom: 16 });
    fitted = true;
  }

  $effect(() => {
    if (!ready) return;
    const deviceBounds = drawDevices(live.devices);
    const fenceBounds = drawFences(live.geofences);
    fitOnce([...deviceBounds, ...fenceBounds]);
  });

  $effect(() => {
    if (!ready) return;
    drawPreview();
  });

  onMount(() => {
    // Vista amplia hasta que llegue GPS real; no hay recorrido simulado.
    map = L.map(host, { zoomControl: true, worldCopyJump: true }).setView([23.63, -102.55], 5);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      subdomains: ['a', 'b', 'c'],
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(map);

    map.on('click', (event) => {
      if (!canEdit || mode !== 'draw' || !draft) return;
      draft = {
        ...draft,
        lat: Number(event.latlng.lat.toFixed(6)),
        lng: Number(event.latlng.lng.toFixed(6))
      };
    });

    ready = true;
    const clock = setInterval(() => {
      now = Date.now();
    }, 15000);
    requestAnimationFrame(() => map.invalidateSize());
    return () => {
      clearInterval(clock);
      ready = false;
      clearPreview();
      map.remove();
      markers.clear();
      fenceLayers.clear();
    };
  });

  function focus(device) {
    map?.flyTo([device.lat, device.lng], Math.max(map.getZoom(), 16), { duration: 0.6 });
    markers.get(device.deviceKey)?.marker.openPopup();
  }

  function focusFence(fence) {
    map?.flyTo([fence.lat, fence.lng], Math.max(map.getZoom(), 15), { duration: 0.6 });
    selectFence(fence._id);
  }

  function selectFence(id) {
    selectedId = id;
    panel = 'fences';
    mode = 'view';
    draft = null;
    clearPreview();
    formError = '';
  }

  function startCreate() {
    if (!canEdit) return;
    const center = map?.getCenter() || L.latLng(19.4326, -99.1332);
    selectedId = '';
    panel = 'fences';
    mode = 'draw';
    formError = '';
    draft = {
      name: '',
      lat: Number(center.lat.toFixed(6)),
      lng: Number(center.lng.toFixed(6)),
      radiusM: 150,
      color: '#d6ff4a',
      active: true,
      description: ''
    };
  }

  function startEdit(fence) {
    if (!canEdit || !fence) return;
    selectedId = fence._id;
    panel = 'fences';
    mode = 'edit';
    formError = '';
    draft = {
      name: fence.name,
      lat: fence.lat,
      lng: fence.lng,
      radiusM: fence.radiusM,
      color: fence.color || '#d6ff4a',
      active: fence.active !== false,
      description: fence.description || ''
    };
  }

  function cancelDraft() {
    mode = 'view';
    draft = null;
    clearPreview();
    formError = '';
  }

  async function saveFence() {
    if (!draft) return;
    saving = true;
    formError = '';
    try {
      const payload = {
        name: draft.name.trim(),
        lat: Number(draft.lat),
        lng: Number(draft.lng),
        radiusM: Number(draft.radiusM),
        color: draft.color,
        active: Boolean(draft.active),
        description: draft.description.trim()
      };
      const item =
        mode === 'edit' && selectedId
          ? await api(`/api/geofences/${selectedId}`, { method: 'PATCH', body: payload })
          : await api('/api/geofences', { method: 'POST', body: payload });
      upsertGeofence(item);
      selectedId = item._id;
      mode = 'view';
      draft = null;
      clearPreview();
    } catch (error) {
      formError = error.message;
    } finally {
      saving = false;
    }
  }

  async function removeFence(fence) {
    if (!canEdit || !fence) return;
    if (!confirm(`¿Eliminar la geocerca ${fence.name}?`)) return;
    removing = fence._id;
    try {
      await api(`/api/geofences/${fence._id}`, { method: 'DELETE' });
      live.geofences = live.geofences.filter((item) => item._id !== fence._id);
      if (selectedId === fence._id) selectedId = '';
      cancelDraft();
    } catch (error) {
      formError = error.message;
    } finally {
      removing = '';
    }
  }

  function rename() {
    setDeviceName(label.trim());
    renameRemoteDevice(ownKey, label.trim());
  }

  async function forget(device) {
    if (!confirm(`¿Quitar ${device.name} del mapa?`)) return;
    removing = device._id;
    try {
      await api(`/api/devices/${device._id}`, { method: 'DELETE' });
      live.devices = live.devices.filter((item) => item._id !== device._id);
    } catch (error) {
      live.locationError = error.message;
    } finally {
      removing = '';
    }
  }
</script>

<div class="page">
  <header class="page-head">
    <div>
      <h1>Mapa</h1>
      <p>OpenStreetMap + Leaflet. Solo posiciones GPS reales publicadas por sockets (consola o móvil).</p>
    </div>
    {#if canEdit}
      <button type="button" class="primary" onclick={startCreate} disabled={mode === 'draw'}>
        Nueva geocerca
      </button>
    {/if}
  </header>
  {#if live.locationError}<p class="banner">{live.locationError}</p>{/if}
  {#if mode === 'draw'}
    <p class="hint map-hint">Haz clic en el mapa para colocar el centro. Ajusta el radio en el panel y guarda.</p>
  {/if}
  <section class="map-layout">
    <div class="map-canvas" class:drawing={mode === 'draw'} bind:this={host}></div>
    <aside class="card device-panel">
      <div class="panel-tabs">
        <button type="button" class:on={panel === 'devices'} onclick={() => (panel = 'devices')}>Dispositivos</button>
        <button type="button" class:on={panel === 'fences'} onclick={() => (panel = 'fences')}>Geocercas</button>
        <button type="button" class:on={panel === 'events'} onclick={() => (panel = 'events')}>Entradas</button>
      </div>

      {#if panel === 'devices'}
        <header class="card-head">
          <h2>Dispositivos</h2>
          <span>{live.devices.length}</span>
        </header>
        <label>
          <span>Este navegador</span>
          <input bind:value={label} placeholder="Nombre del dispositivo" onchange={rename} />
        </label>
        <ul class="point-list">
          {#each live.devices as device (device.deviceKey)}
            {@const state = presence(device)}
            {@const zones = insideNames(device)}
            <li>
              <button type="button" class="device-jump" onclick={() => focus(device)}>
                <strong>{device.name}{device.deviceKey === ownKey ? ' · tú' : ''}</strong>
                <span>{device.userName} · {formatWhen(device.lastSeen, live.zone)}</span>
                {#if zones.length}<span class="zone-chip">Dentro: {zones.join(', ')}</span>{/if}
              </button>
              <span class="badge" data-tone={state.id}>{state.label}</span>
              {#if session.user?.role === 'admin'}
                <button
                  type="button"
                  class="danger device-forget"
                  disabled={removing === device._id}
                  onclick={() => forget(device)}
                >
                  Quitar
                </button>
              {/if}
            </li>
          {:else}
            <li class="empty">Todavía no llega una posición real. Permite la ubicación en este navegador.</li>
          {/each}
        </ul>
      {:else if panel === 'fences'}
        <header class="card-head">
          <h2>Geocercas</h2>
          <span>{live.geofences.length}</span>
        </header>

        {#if draft}
          <form
            class="fence-form"
            onsubmit={(event) => {
              event.preventDefault();
              saveFence();
            }}
          >
            <label>
              <span>Nombre</span>
              <input bind:value={draft.name} required maxlength="80" placeholder="Campus, patio, almacén…" />
            </label>
            <div class="form-grid compact">
              <label>
                <span>Lat</span>
                <input type="number" step="0.000001" bind:value={draft.lat} required />
              </label>
              <label>
                <span>Lng</span>
                <input type="number" step="0.000001" bind:value={draft.lng} required />
              </label>
            </div>
            <label>
              <span>Radio (m)</span>
              <input type="range" min="20" max="2000" step="10" bind:value={draft.radiusM} />
              <em class="range-value">{draft.radiusM} m</em>
            </label>
            <label>
              <span>Color</span>
              <select bind:value={draft.color}>
                {#each fenceColors as color}
                  <option value={color.id}>{color.label}</option>
                {/each}
              </select>
            </label>
            <label class="check">
              <input type="checkbox" bind:checked={draft.active} />
              <span>Activa para detectar entradas y salidas</span>
            </label>
            <label>
              <span>Notas</span>
              <input bind:value={draft.description} maxlength="240" placeholder="Opcional" />
            </label>
            {#if formError}<p class="banner">{formError}</p>{/if}
            <div class="modal-actions">
              <button type="button" class="ghost" onclick={cancelDraft}>Cancelar</button>
              <button type="submit" class="primary" disabled={saving}>{saving ? 'Guardando…' : 'Guardar'}</button>
            </div>
          </form>
        {:else}
          <ul class="point-list">
            {#each live.geofences as fence (fence._id)}
              <li class:selected={selectedId === fence._id}>
                <button type="button" class="device-jump" onclick={() => focusFence(fence)}>
                  <strong>{fence.name}</strong>
                  <span>{fence.radiusM} m · {fence.active ? 'Activa' : 'Pausada'}</span>
                </button>
                <span class="swatch" style={`background:${fence.color || '#d6ff4a'}`}></span>
                {#if canEdit}
                  <button type="button" class="ghost device-forget" onclick={() => startEdit(fence)}>Editar</button>
                  <button
                    type="button"
                    class="danger device-forget"
                    disabled={removing === fence._id}
                    onclick={() => removeFence(fence)}
                  >
                    Borrar
                  </button>
                {/if}
              </li>
            {:else}
              <li class="empty">
                {canEdit ? 'Aún no hay geocercas. Crea una con el botón de arriba.' : 'No hay geocercas registradas.'}
              </li>
            {/each}
          </ul>
          {#if selected}
            <p class="hint">
              {selected.description || 'Sin notas.'}
              Centro {selected.lat}, {selected.lng}.
            </p>
          {/if}
        {/if}
      {:else}
        <header class="card-head">
          <h2>Entradas / salidas</h2>
          <span>{recentFenceEvents.length}</span>
        </header>
        <ul class="feed fence-feed">
          {#each recentFenceEvents as event (event._id)}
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
          {:else}
            <li class="empty">Cuando un dispositivo cruce una geocerca activa aparecerá aquí.</li>
          {/each}
        </ul>
      {/if}
    </aside>
  </section>
</div>
