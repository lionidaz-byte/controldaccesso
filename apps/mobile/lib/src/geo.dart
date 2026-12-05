import 'dart:math';

const defaultServer = 'https://vigia-api.vercel.app';

String normalizeServer(String value) {
  final trimmed = value.trim();
  if (trimmed.isEmpty) return defaultServer;
  return trimmed.replaceFirst(RegExp(r'/+$'), '');
}

double metersBetween(double fromLat, double fromLng, double lat, double lng) {
  const earth = 6371000.0;
  double toRad(double value) => value * pi / 180;
  final dLat = toRad(lat - fromLat);
  final dLng = toRad(lng - fromLng);
  final a = pow(sin(dLat / 2), 2) +
      cos(toRad(fromLat)) * cos(toRad(lat)) * pow(sin(dLng / 2), 2);
  return 2 * earth * asin(min(1, sqrt(a)));
}

bool shouldSendFix({
  required DateTime? lastSent,
  required double? lastLat,
  required double? lastLng,
  required double lat,
  required double lng,
  DateTime? now,
}) {
  final clock = now ?? DateTime.now();
  final far = lastLat == null || lastLng == null || metersBetween(lastLat, lastLng, lat, lng) > 15;
  if (!far && lastSent != null && clock.difference(lastSent) < const Duration(seconds: 8)) {
    return false;
  }
  return true;
}

bool isRealFix(double lat, double lng) {
  if (!lat.isFinite || !lng.isFinite) return false;
  if (lat.abs() > 90 || lng.abs() > 180) return false;
  return !(lat == 0 && lng == 0);
}

/// Cumple el patrón del API: 8–80 caracteres [A-Za-z0-9_-]
String newDeviceKey() {
  final random = Random.secure();
  final suffix = List.generate(12, (_) => random.nextInt(16).toRadixString(16)).join();
  return 'phone_$suffix';
}

class TrackedDevice {
  const TrackedDevice({
    required this.deviceKey,
    required this.name,
    required this.lat,
    required this.lng,
    this.accuracy,
    this.id,
    this.removed = false,
  });

  final String? id;
  final String deviceKey;
  final String name;
  final double lat;
  final double lng;
  final int? accuracy;
  final bool removed;

  factory TrackedDevice.fromJson(Map<String, dynamic> json) {
    return TrackedDevice(
      id: json['id']?.toString() ?? json['_id']?.toString(),
      deviceKey: json['deviceKey']?.toString() ?? json['identificador']?.toString() ?? '',
      name: (json['name']?.toString().trim().isNotEmpty ?? false)
          ? json['name'].toString()
          : ((json['nombre']?.toString().trim().isNotEmpty ?? false) ? json['nombre'].toString() : 'Dispositivo'),
      lat: (json['lat'] as num?)?.toDouble() ?? double.nan,
      lng: (json['lng'] as num?)?.toDouble() ?? double.nan,
      accuracy: (json['accuracy'] as num?)?.round(),
    );
  }
}

Map<String, dynamic> asJsonMap(dynamic value) {
  if (value is Map) {
    return value.map((key, item) => MapEntry(key.toString(), item));
  }
  return {};
}
