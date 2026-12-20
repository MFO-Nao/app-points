import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:path/path.dart' as p;

/// The three layers of ADR 0034, checked by this test like the ESLint rules of the web app: Supabase
/// only in lib/data, and lib/domain in pure Dart, without Flutter, Riverpod or lib/data.

/// The Dart files of lib/, as paths from lib/, with their source.
Map<String, String> sources() => {
  for (final entity in Directory('lib').listSync(recursive: true))
    if (entity is File && entity.path.endsWith('.dart'))
      p.posix.joinAll(p.split(p.relative(entity.path, from: 'lib'))): entity.readAsStringSync(),
};

final _directive = RegExp(r'''^\s*(import|export)\s+['"]([^'"]+)['"]''', multiLine: true);

/// Every import and export of [source], as a package, a `dart:` library or a path from lib/.
List<({String kind, String uri})> directives(String file, String source) => [
  for (final match in _directive.allMatches(source))
    (kind: match.group(1)!, uri: _resolve(file, match.group(2)!)),
];

String _resolve(String file, String uri) {
  if (uri.startsWith('package:eclo/')) return uri.substring('package:eclo/'.length);
  if (uri.startsWith('package:') || uri.startsWith('dart:')) return uri;
  return p.posix.normalize(p.posix.join(p.posix.dirname(file), uri));
}

final _supabase = RegExp(
  r'^package:(supabase|supabase_flutter|gotrue|postgrest|realtime_client|storage_client|functions_client)/',
);

/// The Dart libraries the domain may use: none of them draws or knows the phone.
const _pureDart = {'dart:core', 'dart:async', 'dart:collection', 'dart:convert', 'dart:math'};

bool _allowedInDomain(String uri) =>
    _pureDart.contains(uri) || uri.startsWith('domain/') || uri == 'config/game.dart';

void main() {
  final files = sources();
  final all = {for (final MapEntry(:key, :value) in files.entries) key: directives(key, value)};

  test('reads every layer, so the checks below cannot pass empty', () {
    expect(all['main.dart']!.map((d) => d.uri), contains('data/supabase.dart'));
    expect(all['data/supabase.dart']!.where((d) => _supabase.hasMatch(d.uri)), isNotEmpty);
    expect(files.keys.where((file) => file.startsWith('domain/')), isNotEmpty);
  });

  test('only lib/data imports Supabase', () {
    final wrong = [
      for (final MapEntry(key: file, value: list) in all.entries)
        if (!file.startsWith('data/'))
          for (final d in list.where((d) => _supabase.hasMatch(d.uri))) '$file → ${d.uri}',
    ];
    expect(wrong, isEmpty);
  });

  test('no file passes Supabase on with an export', () {
    final wrong = [
      for (final MapEntry(key: file, value: list) in all.entries)
        for (final d in list.where((d) => d.kind == 'export' && _supabase.hasMatch(d.uri)))
          '$file → ${d.uri}',
    ];
    expect(wrong, isEmpty);
  });

  test('only lib/data reaches the Supabase client', () {
    final wrong = [
      for (final MapEntry(key: file, value: source) in files.entries)
        if (!file.startsWith('data/') && source.contains('supabaseClientProvider')) file,
    ];
    expect(wrong, isEmpty);
  });

  test('lib/domain is pure Dart: no Flutter, dart:ui, Riverpod, data or interface', () {
    final wrong = [
      for (final MapEntry(key: file, value: list) in all.entries)
        if (file.startsWith('domain/'))
          for (final d in list.where((d) => !_allowedInDomain(d.uri))) '$file → ${d.uri}',
    ];
    expect(wrong, isEmpty);
  });

  test('the domain rule refuses what it must', () {
    for (final uri in ['dart:ui', 'dart:io', 'package:flutter/foundation.dart', 'data/x.dart']) {
      expect(_allowedInDomain(uri), isFalse, reason: uri);
    }
    expect(_allowedInDomain('dart:math'), isTrue);
  });
}
