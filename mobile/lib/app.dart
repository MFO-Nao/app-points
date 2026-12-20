import 'package:material_ui/material_ui.dart';

import 'config/theme.dart';
import 'features/home/home_screen.dart';

/// The app, in French, with Éclo's look.
class EcloApp extends StatelessWidget {
  const EcloApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: appName,
      theme: ecloTheme(),
      locale: const Locale('fr'),
      supportedLocales: const [Locale('fr')],
      localizationsDelegates: GlobalMaterialLocalizations.delegates,
      debugShowCheckedModeBanner: false,
      home: const HomeScreen(),
    );
  }
}
