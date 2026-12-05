import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'login_screen.dart';
import 'map_screen.dart';
import 'src/session.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setSystemUIOverlayStyle(const SystemUiOverlayStyle(
    statusBarColor: Colors.transparent,
    statusBarIconBrightness: Brightness.light,
  ));
  runApp(const VigiaApp());
}

class VigiaColors {
  static const bg = Color(0xFF10150F);
  static const raise = Color(0xFF182017);
  static const text = Color(0xFFEDF3E6);
  static const muted = Color(0xFF93A18A);
  static const accent = Color(0xFFD6FF4A);
  static const ink = Color(0xFF17210B);
  static const bad = Color(0xFFFF8F78);
  static const ok = Color(0xFF8DFFA8);
}

class VigiaApp extends StatefulWidget {
  const VigiaApp({super.key});

  @override
  State<VigiaApp> createState() => _VigiaAppState();
}

class _VigiaAppState extends State<VigiaApp> {
  final store = SessionStore();
  Session? session;

  @override
  void initState() {
    super.initState();
    store.read().then((value) {
      if (mounted) setState(() => session = value);
    });
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Vigía',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        brightness: Brightness.dark,
        scaffoldBackgroundColor: VigiaColors.bg,
        colorScheme: const ColorScheme.dark(
          primary: VigiaColors.accent,
          onPrimary: VigiaColors.ink,
          surface: VigiaColors.raise,
          error: VigiaColors.bad,
        ),
        inputDecorationTheme: InputDecorationTheme(
          filled: true,
          fillColor: const Color(0xFF0C110B),
          labelStyle: const TextStyle(color: VigiaColors.muted),
          border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide.none),
        ),
        filledButtonTheme: FilledButtonThemeData(
          style: FilledButton.styleFrom(
            backgroundColor: VigiaColors.accent,
            foregroundColor: VigiaColors.ink,
            minimumSize: const Size.fromHeight(48),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          ),
        ),
      ),
      home: session == null
          ? const Scaffold(body: Center(child: CircularProgressIndicator(color: VigiaColors.accent)))
          : session!.signedIn
              ? MapScreen(
                  session: session!,
                  onSignedOut: (next) => setState(() => session = next),
                )
              : LoginScreen(
                  session: session!,
                  onSignedIn: (next) => setState(() => session = next),
                ),
    );
  }
}
