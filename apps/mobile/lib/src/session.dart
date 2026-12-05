import 'package:shared_preferences/shared_preferences.dart';

import 'geo.dart';

class Session {
  const Session({
    required this.server,
    required this.token,
    required this.userName,
    required this.deviceKey,
    required this.deviceName,
  });

  final String server;
  final String token;
  final String userName;
  final String deviceKey;
  final String deviceName;

  bool get signedIn => token.isNotEmpty;
}

class SessionStore {
  static const _server = 'vigia_server';
  static const _token = 'vigia_token';
  static const _user = 'vigia_user_name';
  static const _key = 'vigia_device_key';
  static const _name = 'vigia_device_name';

  Future<Session> read() async {
    final prefs = await SharedPreferences.getInstance();
    final storedKey = prefs.getString(_key);
    final deviceKey = (storedKey == null || storedKey.trim().length < 8) ? newDeviceKey() : storedKey.trim();
    if (storedKey != deviceKey) await prefs.setString(_key, deviceKey);
    return Session(
      server: prefs.getString(_server) ?? defaultServer,
      token: prefs.getString(_token) ?? '',
      userName: prefs.getString(_user) ?? '',
      deviceKey: deviceKey,
      deviceName: prefs.getString(_name) ?? '',
    );
  }

  Future<void> saveLogin({
    required String server,
    required String token,
    required String userName,
    required String deviceName,
    required String deviceKey,
  }) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_server, normalizeServer(server));
    await prefs.setString(_token, token);
    await prefs.setString(_user, userName);
    await prefs.setString(_key, deviceKey.trim());
    if (deviceName.trim().isNotEmpty) await prefs.setString(_name, deviceName.trim());
  }

  Future<void> saveDeviceName(String name) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_name, name.trim());
  }

  Future<void> clearLogin() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_token);
    await prefs.remove(_user);
  }
}
