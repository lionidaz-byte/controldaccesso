import 'package:flutter_test/flutter_test.dart';
import 'package:vigia_movil/src/geo.dart';

void main() {
  test('no publica un punto fijo si no se movió ni pasaron 8 segundos', () {
    final sent = DateTime.utc(2026, 11, 19, 18);
    expect(
      shouldSendFix(lastSent: sent, lastLat: 28.6, lastLng: -106.0, lat: 28.60001, lng: -106.00001, now: sent.add(const Duration(seconds: 3))),
      isFalse,
    );
    expect(
      shouldSendFix(lastSent: sent, lastLat: 28.6, lastLng: -106.0, lat: 28.60001, lng: -106.00001, now: sent.add(const Duration(seconds: 9))),
      isTrue,
    );
  });

  test('rechaza el punto 0,0', () {
    expect(isRealFix(0, 0), isFalse);
    expect(isRealFix(28.63, -106.08), isTrue);
  });

  test('la clave del teléfono cumple el formato del backend', () {
    expect(RegExp(r'^[A-Za-z0-9_-]{8,80}$').hasMatch(newDeviceKey()), isTrue);
  });
}
