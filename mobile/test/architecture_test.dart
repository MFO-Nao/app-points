import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:path/path.dart' as p;

/// The three layers of ADR 0034, like the ESLint rules of the web app: Supabase only in lib/data,
/// and lib/domain in pure Dart, without Flutter, Riverpod or lib/data.

/// Every import of every Dart file of lib/, as a package or as a path from lib/.
Map<String, List<String>> importsByFile() {
  final pattern = RegExp(r'''^\s*(?:import|export)\s+['"]([^'"]+)['"]''', multiLine: true);
  final result = <String, List<String>>{};
  for (final entity in Directory('lib').listSync(recursive: true)) {
    if (entity is! File || !entity.path.endsWith('.dart')) continue;
    final file = p.posix.joinAll(p.split(p.relative(entity.path, from: 'lib')));
    result[file] = [
      for (final match in pattern.allMatches(entity.readAsStringSync()))
        _resolve(file, match.group(1)!),
    ];
  }
  return result;
}

String _resolve(String file, String uri) {
  if (uri.startsWith('package:eclo/')) return uri.substring('package:eclo/'.length);
  if (uri.startsWith('package:') || uri.startsWith('dart:')) return uri;
  return p.posix.normalize(p.posix.join(p.posix.dirname(file), uri));
}

bool _isSupabase(String uri) => RegExp(
  r'^package:(supabase|supabase_flutter|gotrue|postgrest|realtime_client|storage_client|functions_client)/',
).hasMatch(uri);

void main() {
  final imports = importsByFile();

  test('reads the imports of every file, so the checks below cannot pass empty', () {
    expect(imports['main.dart'], contains('data/supabase.dart'));
    expect(imports['data/supabase.dart']!.where(_isSupabase), isNotEmpty);
  });

  test('only lib/data imports Supabase', () {
    final wrong = [
      for (final MapEntry(key: file, value: uris) in imports.entries)
        if (!file.startsWith('data/'))
          for (final uri in uris.where(_isSupabase)) '$file → $uri',
    ];
    expect(wrong, isEmpty);
  });

  test('lib/domain is pure Dart: no Flutter, Riverpod, data or interface', () {
    bool allowed(String uri) =>
        uri.startsWith('dart:') || uri.startsWith('domain/') || uri == 'config/game.dart';
    final wrong = [
      for (final MapEntry(key: file, value: uris) in imports.entries)
        if (file.startsWith('domain/'))
          for (final uri in uris.where((uri) => !allowed(uri))) '$file → $uri',
    ];
    expect(wrong, isEmpty);
  });
}
