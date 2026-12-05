import 'dart:convert';

import 'package:http/http.dart' as http;
import 'package:socket_io_client/socket_io_client.dart' as io;

import 'geo.dart';

class LoginResult {
  const LoginResult({required this.token, required this.name, required this.email, required this.role});

  final String token;
  final String name;
  final String email;
  final String role;
}

Future<LoginResult> login({
  required String server,
  required String email,
  required String password,
}) async {
  final base = normalizeServer(server);
  late final http.Response response;
  try {
    response = await http
        .post(
          Uri.parse('$base/api/auth/login'),
          headers: {'Content-Type': 'application/json'},
          body: jsonEncode({'email': email.trim(), 'password': password}),
        )
        .timeout(const Duration(seconds: 20));
  } on Exception catch (error) {
    final text = error.toString();
    if (text.contains('TimeoutException') || text.contains('timed out')) {
      throw Exception(
        'No llegó respuesta de $base. Revisa que el celular esté en la misma red, '
        'que la API esté encendida y que el firewall de Windows permita el puerto 4000.',
      );
    }
    if (text.contains('SocketException') || text.contains('Failed host lookup') || text.contains('Connection refused')) {
      throw Exception(
        'No se pudo conectar a $base. Comprueba la IP del servidor y la Wi‑Fi.',
      );
    }
    rethrow;
  }

  Map<String, dynamic> body = {};
  try {
    final decoded = jsonDecode(response.body);
    if (decoded is Map) body = asJsonMap(decoded);
  } catch (_) {
    body = {};
  }

  if (response.statusCode == 403 && response.body.contains('Security Checkpoint')) {
    throw Exception(
      'Vercel bloqueó al cliente (Security Checkpoint). Desactiva Attack Challenge en la API.',
    );
  }
  if (response.statusCode < 200 || response.statusCode >= 300) {
    throw Exception(body['message']?.toString() ?? 'No se pudo entrar. Revisa correo y contraseña.');
  }

  final token = body['token']?.toString() ?? '';
  final user = asJsonMap(body['user']);
  if (token.isEmpty) throw Exception('El servidor no entregó una sesión.');
  return LoginResult(
    token: token,
    name: user['name']?.toString() ?? user['nombre']?.toString() ?? 'Dispositivo',
    email: user['email']?.toString() ?? email.trim(),
    role: user['role']?.toString() ?? user['rol']?.toString() ?? 'operador',
  );
}

class VigiaSocket {
  io.Socket? _socket;

  bool get connected => _socket?.connected == true;

  void connect({
    required String server,
    required String token,
    required void Function() onConnect,
    required void Function(String message) onError,
    required void Function(bool connected) onStatus,
    required void Function(TrackedDevice device) onUpdate,
    required void Function(List<TrackedDevice> devices) onSnapshot,
  }) {
    close();
    final base = normalizeServer(server);
    final isVercel = base.contains('vercel.app');
    final transports = isVercel ? const ['websocket'] : const ['websocket', 'polling'];

    final socket = io.io(
      base,
      io.OptionBuilder()
          .setTransports(transports)
          .setPath('/socket.io')
          .setAuth({'token': token})
          .enableForceNew()
          .enableReconnection()
          .setReconnectionDelay(1000)
          .setReconnectionDelayMax(8000)
          .build(),
    );
    _socket = socket;
    socket
      ..onConnect((_) {
        onStatus(true);
        onConnect();
      })
      ..onDisconnect((_) => onStatus(false))
      ..onConnectError((error) => onError(_message(error)))
      ..onError((error) => onError(_message(error)))
      ..on('devices:snapshot', (data) {
        final items = _asList(data).map((item) => TrackedDevice.fromJson(asJsonMap(item))).where((d) => d.deviceKey.isNotEmpty).toList();
        onSnapshot(items);
      })
      ..on('device:update', (data) {
        final device = TrackedDevice.fromJson(asJsonMap(data));
        if (device.deviceKey.isNotEmpty) onUpdate(device);
      })
      ..on('device:remove', (data) {
        final id = data?.toString() ?? '';
        if (id.isEmpty) return;
        onUpdate(TrackedDevice(deviceKey: id, name: id, lat: double.nan, lng: double.nan, removed: true));
      });
  }

  void publishLocation(Map<String, dynamic> payload, void Function(String? error) onAck) {
    final socket = _socket;
    if (socket == null || socket.connected != true) return;
    socket.emitWithAck('device:location', payload, ack: (response) {
      if (response == null) {
        onAck(null);
        return;
      }
      final body = asJsonMap(response);
      if (body['ok'] == false || body['error'] != null) {
        onAck(body['message']?.toString() ?? body['error']?.toString() ?? 'No se pudo publicar la posición');
      } else {
        onAck(null);
      }
    });
  }

  void renameDevice(Map<String, dynamic> payload, void Function(String? error) onAck) {
    final socket = _socket;
    if (socket == null || socket.connected != true) return;
    socket.emitWithAck('device:rename', payload, ack: (response) {
      if (response == null) {
        onAck(null);
        return;
      }
      final body = asJsonMap(response);
      if (body['ok'] == false || body['error'] != null) {
        onAck(body['message']?.toString() ?? body['error']?.toString() ?? 'No se pudo renombrar');
      } else {
        onAck(null);
      }
    });
  }

  void close() {
    _socket?.dispose();
    _socket = null;
  }
}

List<dynamic> _asList(dynamic data) {
  if (data is List) return data;
  final map = asJsonMap(data);
  if (map['items'] is List) return map['items'] as List;
  return const [];
}

String _message(dynamic error) {
  final text = error?.toString() ?? '';
  if (text.contains('No autenticado') || text.contains('Sesión') || text.contains('Unauthorized')) {
    return 'La sesión del socket no es válida. Vuelve a iniciar sesión.';
  }
  if (text.contains('websocket') || text.contains('WebSocket') || text.contains('xhr poll error')) {
    return 'No hay socket con el servidor. Revisa la URL y que la API esté en marcha.';
  }
  if (text.isEmpty) return 'No hay conexión con el socket.';
  return text;
}
