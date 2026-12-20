import 'dart:io';

/// Fails unless every line of every file of lib/domain is covered by the tests (ADR 0034), like the
/// web app's 100 % on src/domain. Reads coverage/lcov.info, written by `flutter test --coverage`.
/// A file no test loads is missing from that report: it fails too, and so does an empty lib/domain.
void main() {
  final lcov = File('coverage/lcov.info');
  if (!lcov.existsSync()) {
    _fail('coverage/lcov.info is missing: run flutter test --coverage first.');
  }

  final domain = {
    for (final entity in Directory('lib/domain').listSync(recursive: true))
      if (entity is File && entity.path.endsWith('.dart')) _key(entity.path),
  };
  if (domain.isEmpty) _fail('lib/domain has no Dart file: nothing to check.');

  final reported = <String>{};
  final missed = <String>[];
  String? file;
  for (final line in lcov.readAsLinesSync()) {
    if (line.startsWith('SF:')) {
      file = _key(line.substring(3));
      reported.add(file);
    } else if (line.startsWith('DA:') && file != null && domain.contains(file)) {
      final [number, hits, ...] = line.substring(3).split(',');
      if (hits == '0') missed.add('$file:$number');
    }
  }
  final untested = domain.difference(reported);
  if (untested.isNotEmpty) _fail('Files of lib/domain no test loads:\n${untested.join('\n')}');
  if (missed.isNotEmpty) {
    _fail('Lines of lib/domain not covered by the tests:\n${missed.join('\n')}');
  }
  stdout.writeln('lib/domain: every line of its ${domain.length} files covered.');
}

/// A path as `lib/…`, whatever the separators and the folder it is written from.
String _key(String path) {
  final normal = path.replaceAll(r'\', '/');
  return normal.substring(normal.lastIndexOf('lib/'));
}

Never _fail(String message) {
  stderr.writeln(message);
  exit(1);
}
