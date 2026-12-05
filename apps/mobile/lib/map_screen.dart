import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:geolocator/geolocator.dart';
import 'package:latlong2/latlong.dart';

import 'main.dart';
import 'src/api.dart';
import 'src/geo.dart';
import 'src/session.dart';

class MapScreen extends StatefulWidget {
  const MapScreen({super.key, required this.session, required this.onSignedOut});

  final Session session;
  final ValueChanged<Session> onSignedOut;

  @override
  State<MapScreen> createState() => _MapScreenState();
}

class _MapScreenState extends State<MapScreen> {
  final mapController = MapController();
  final live = VigiaSocket();
  final nameController = TextEditingController();
  final devices = <String, TrackedDevice>{};
  final track = <LatLng>[];

  StreamSubscription<Position>? gps;
  DateTime? lastSent;
  double? lastLat;
  double? lastLng;
  Position? here;
  bool socketOn = false;
  bool follow = true;
  bool centered = false;
  bool mapReady = false;
  String socketError = '';
  String gpsError = '';

  @override
  void initState() {
    super.initState();
    nameController.text = widget.session.deviceName.isEmpty ? widget.session.userName : widget.session.deviceName;
    live.connect(
      server: widget.session.server,
      token: widget.session.token,
      onConnect: publishLastFix,
      onStatus: (connected) {
        if (!mounted) return;
        setState(() => socketOn = connected);
      },
      onError: (message) {
        if (!mounted) return;
        setState(() => socketError = message);
      },
      onSnapshot: (items) {
        if (!mounted) return;
        setState(() {
          devices
            ..clear()
            ..addEntries(items.map((d) => MapEntry(d.deviceKey, d)));
        });
      },
      onUpdate: (device) {
        if (!mounted) return;
        setState(() {
          if (device.removed) {
            devices.removeWhere((_, value) => value.id == device.deviceKey || value.deviceKey == device.deviceKey);
            return;
          }
          devices[device.deviceKey] = device;
        });
      },
    );
    startGps();
  }

  Future<void> startGps() async {
    final enabled = await Geolocator.isLocationServiceEnabled();
    if (!enabled) {
      if (mounted) setState(() => gpsError = 'El GPS del teléfono está apagado.');
      return;
    }
    var permission = await Geolocator.checkPermission();
    if (permission == LocationPermission.denied) {
      permission = await Geolocator.requestPermission();
    }
    if (permission == LocationPermission.denied || permission == LocationPermission.deniedForever) {
      if (mounted) setState(() => gpsError = 'Sin permiso de ubicación no se puede ubicar este teléfono.');
      return;
    }
    await listenGps(foreground: true);
  }

  Future<void> listenGps({required bool foreground}) async {
    await gps?.cancel();
    final settings = AndroidSettings(
      accuracy: LocationAccuracy.best,
      distanceFilter: 5,
      intervalDuration: const Duration(seconds: 4),
      foregroundNotificationConfig: foreground
          ? const ForegroundNotificationConfig(
              notificationTitle: 'Vigía está ubicando',
              notificationText: 'El GPS se envía a la API por socket.',
              notificationChannelName: 'Ubicación',
              setOngoing: true,
              enableWakeLock: true,
            )
          : null,
    );
    try {
      gps = Geolocator.getPositionStream(locationSettings: settings).listen(onFix, onError: (error) async {
        if (foreground) {
          await listenGps(foreground: false);
          return;
        }
        if (mounted) setState(() => gpsError = 'No se pudo leer el GPS de este teléfono.');
      });
    } catch (_) {
      if (foreground) {
        await listenGps(foreground: false);
        return;
      }
      if (mounted) setState(() => gpsError = 'No se pudo leer el GPS de este teléfono.');
    }
  }

  void onFix(Position position) {
    if (!isRealFix(position.latitude, position.longitude)) {
      if (mounted) setState(() => gpsError = 'El GPS aún no entrega una ubicación real.');
      return;
    }
    final point = LatLng(position.latitude, position.longitude);
    if (track.isEmpty || metersBetween(track.last.latitude, track.last.longitude, point.latitude, point.longitude) > 2) {
      track.add(point);
    }
    here = position;
    gpsError = '';
    if (follow && mapReady) {
      final zoom = centered ? mapController.camera.zoom : 16.0;
      mapController.move(point, zoom);
      centered = true;
    }
    if (mounted) setState(() {});
    if (!shouldSendFix(
      lastSent: lastSent,
      lastLat: lastLat,
      lastLng: lastLng,
      lat: position.latitude,
      lng: position.longitude,
    )) {
      return;
    }
    lastSent = DateTime.now();
    lastLat = position.latitude;
    lastLng = position.longitude;
    publishLastFix();
  }

  void publishLastFix() {
    final position = here;
    if (position == null) return;
    live.publishLocation({
      'deviceKey': widget.session.deviceKey,
      'name': nameController.text.trim().isEmpty ? widget.session.userName : nameController.text.trim(),
      'lat': position.latitude,
      'lng': position.longitude,
      'accuracy': position.accuracy,
      'speed': position.speed >= 0 ? position.speed : 0,
      'heading': position.heading >= 0 ? position.heading : null,
      'source': 'movil',
    }, (error) {
      if (!mounted || error == null) return;
      setState(() => socketError = error);
    });
  }

  Future<void> saveName() async {
    final name = nameController.text.trim();
    if (name.isEmpty) return;
    await SessionStore().saveDeviceName(name);
    live.renameDevice({
      'deviceKey': widget.session.deviceKey,
      'name': name,
    }, (error) {
      if (!mounted || error == null) return;
      setState(() => socketError = error);
    });
    publishLastFix();
  }

  Future<void> signOut() async {
    await gps?.cancel();
    live.close();
    await SessionStore().clearLogin();
    final next = await SessionStore().read();
    if (!mounted) return;
    widget.onSignedOut(next);
  }

  @override
  void dispose() {
    gps?.cancel();
    live.close();
    nameController.dispose();
    mapController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final mine = here == null ? null : LatLng(here!.latitude, here!.longitude);
    final markers = <Marker>[
      for (final device in devices.values)
        if (device.deviceKey != widget.session.deviceKey && isRealFix(device.lat, device.lng))
          Marker(
            key: ValueKey(device.deviceKey),
            point: LatLng(device.lat, device.lng),
            width: 28,
            height: 28,
            child: const DecoratedBox(
              decoration: BoxDecoration(color: VigiaColors.text, shape: BoxShape.circle),
            ),
          ),
      if (mine != null)
        Marker(
          point: mine,
          width: 22,
          height: 22,
          child: Container(
            decoration: BoxDecoration(
              color: VigiaColors.accent,
              shape: BoxShape.circle,
              border: Border.all(color: VigiaColors.ink, width: 2),
            ),
          ),
        ),
    ];

    return Scaffold(
      body: Column(
        children: [
          Expanded(
            child: Stack(
              children: [
                FlutterMap(
                  mapController: mapController,
                  options: MapOptions(
                    initialCenter: const LatLng(23.63, -102.55),
                    initialZoom: 5,
                    onMapReady: () {
                      mapReady = true;
                      final position = here;
                      if (position != null && follow) {
                        mapController.move(LatLng(position.latitude, position.longitude), 16);
                        centered = true;
                      }
                    },
                  ),
                  children: [
                    TileLayer(
                      urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                      userAgentPackageName: 'com.vigia.vigia_movil',
                    ),
                    if (track.length > 1)
                      PolylineLayer(
                        polylines: [
                          Polyline(points: track, color: VigiaColors.accent, strokeWidth: 4),
                        ],
                      ),
                    MarkerLayer(markers: markers),
                    const Align(
                      alignment: Alignment.bottomLeft,
                      child: Padding(
                        padding: EdgeInsets.all(8),
                        child: Text('© OpenStreetMap', style: TextStyle(color: VigiaColors.text, fontSize: 11)),
                      ),
                    ),
                  ],
                ),
                SafeArea(
                  child: Padding(
                    padding: const EdgeInsets.all(12),
                    child: Row(
                      children: [
                        _Chip(text: socketOn ? 'Socket conectado' : 'Socket sin conexión', color: socketOn ? VigiaColors.ok : VigiaColors.bad),
                        const Spacer(),
                        IconButton.filled(
                          style: IconButton.styleFrom(backgroundColor: VigiaColors.raise, foregroundColor: VigiaColors.accent),
                          onPressed: () {
                            setState(() => follow = !follow);
                            if (follow && mine != null) mapController.move(mine, 16);
                          },
                          icon: Icon(follow ? Icons.my_location : Icons.location_searching),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
          Material(
            color: VigiaColors.raise,
            child: SafeArea(
              top: false,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      here == null
                          ? 'Esperando el GPS del teléfono'
                          : '${here!.latitude.toStringAsFixed(5)}, ${here!.longitude.toStringAsFixed(5)} · ±${here!.accuracy.round()} m',
                      style: const TextStyle(color: VigiaColors.text, fontWeight: FontWeight.w600),
                    ),
                    Text(
                      'ID: ${widget.session.deviceKey}',
                      style: const TextStyle(color: VigiaColors.muted, fontSize: 13),
                    ),
                    if (gpsError.isNotEmpty) Text(gpsError, style: const TextStyle(color: VigiaColors.bad)),
                    if (socketError.isNotEmpty) Text(socketError, style: const TextStyle(color: VigiaColors.bad)),
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        Expanded(
                          child: TextField(
                            controller: nameController,
                            decoration: const InputDecoration(labelText: 'Nombre en el mapa', isDense: true),
                            onSubmitted: (_) => saveName(),
                          ),
                        ),
                        const SizedBox(width: 8),
                        IconButton(onPressed: saveName, icon: const Icon(Icons.check, color: VigiaColors.accent)),
                        IconButton(onPressed: signOut, icon: const Icon(Icons.logout, color: VigiaColors.muted)),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'Evento socket: device:location · puntos del recorrido: ${track.length}',
                      style: const TextStyle(color: VigiaColors.muted, fontSize: 13),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _Chip extends StatelessWidget {
  const _Chip({required this.text, required this.color});

  final String text;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(color: VigiaColors.raise, borderRadius: BorderRadius.circular(20)),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        child: Text(text, style: TextStyle(color: color, fontWeight: FontWeight.w600)),
      ),
    );
  }
}
