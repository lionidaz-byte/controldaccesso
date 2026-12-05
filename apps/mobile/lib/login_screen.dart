import 'package:flutter/material.dart';

import 'main.dart';
import 'src/api.dart';
import 'src/credentials.dart';
import 'src/session.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key, required this.session, required this.onSignedIn});

  final Session session;
  final ValueChanged<Session> onSignedIn;

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  // Siempre muestra el servidor actual de demo al entrar (evita IPs LAN viejas guardadas).
  late final server = TextEditingController(text: demoServer);
  final email = TextEditingController(text: demoEmail);
  final password = TextEditingController(text: demoPassword);
  final deviceName = TextEditingController();
  late final deviceKey = TextEditingController(text: widget.session.deviceKey);
  bool busy = false;
  String error = '';
  String status = '';

  @override
  void initState() {
    super.initState();
    deviceName.text = widget.session.deviceName.isEmpty ? 'Teléfono Miguel' : widget.session.deviceName;
  }

  @override
  void dispose() {
    server.dispose();
    email.dispose();
    password.dispose();
    deviceName.dispose();
    deviceKey.dispose();
    super.dispose();
  }

  Future<void> submit() async {
    setState(() {
      busy = true;
      error = '';
      status = 'Entrando…';
    });
    try {
      final result = await login(server: server.text, email: email.text, password: password.text);
      final name = deviceName.text.trim().isEmpty ? result.name : deviceName.text.trim();
      final key = deviceKey.text.trim().isEmpty ? widget.session.deviceKey : deviceKey.text.trim();
      await SessionStore().saveLogin(
        server: server.text,
        token: result.token,
        userName: result.name,
        deviceName: name,
        deviceKey: key,
      );
      final next = await SessionStore().read();
      if (!mounted) return;
      widget.onSignedIn(next);
    } catch (caught) {
      if (!mounted) return;
      setState(() {
        error = caught.toString().replaceFirst('Exception: ', '');
        status = '';
      });
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(24, 36, 24, 24),
          children: [
            const Text('Vigía', style: TextStyle(fontSize: 32, fontWeight: FontWeight.w700, color: VigiaColors.accent)),
            const SizedBox(height: 8),
            const Text(
              'Usa las mismas credenciales de la consola web. En la misma Wi‑Fi puedes poner http://IP-DE-TU-PC:4000.',
              style: TextStyle(color: VigiaColors.muted, height: 1.4),
            ),
            const SizedBox(height: 28),
            TextField(
              controller: server,
              decoration: const InputDecoration(
                labelText: 'Servidor',
                helperText: 'API pública o http://IP:4000 en tu red',
              ),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: email,
              keyboardType: TextInputType.emailAddress,
              decoration: const InputDecoration(labelText: 'Correo'),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: password,
              obscureText: true,
              decoration: const InputDecoration(labelText: 'Contraseña'),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: deviceName,
              decoration: const InputDecoration(labelText: 'Nombre de este teléfono'),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: deviceKey,
              decoration: const InputDecoration(
                labelText: 'Identificador (deviceKey)',
                helperText: 'Se genera solo; así te reconoce el mapa',
              ),
            ),
            const SizedBox(height: 14),
            if (busy || status.isNotEmpty)
              Text(status, style: const TextStyle(color: VigiaColors.muted, height: 1.35)),
            if (error.isNotEmpty) ...[
              const SizedBox(height: 10),
              Text(error, style: const TextStyle(color: VigiaColors.bad, height: 1.35)),
            ],
            const SizedBox(height: 20),
            FilledButton(
              onPressed: busy ? null : submit,
              child: Text(busy ? 'Entrando…' : 'Entrar'),
            ),
          ],
        ),
      ),
    );
  }
}
