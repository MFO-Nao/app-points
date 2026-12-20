import 'package:material_ui/material_ui.dart';

import '../../components/brand/egg_icon.dart';
import '../../config/theme.dart';

/// The first screen: the egg, the name and what the app is for. Sign-in comes with US-52.
class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const ExcludeSemantics(child: EggIcon(size: 160)),
                const SizedBox(height: 24),
                Semantics(
                  header: true,
                  child: Text(
                    appName,
                    style: text.displayMedium?.copyWith(fontWeight: FontWeight.w800),
                  ),
                ),
                const SizedBox(height: 12),
                Text(appDescription, textAlign: TextAlign.center, style: text.titleMedium),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
