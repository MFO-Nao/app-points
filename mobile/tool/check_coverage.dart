import 'dart:io';

/// Fails unless every line of lib/domain is covered by the tests (ADR 0034), like the web app's
/// 100 % on src/domain. Reads coverage/lcov.info, written by `flutter test --coverage`.
void main() {
  final lcov = File('coverage/lcov.info');
  if (!lcov.existsSync()) {
    stderr.writeln('coverage/lcov.info is missing: run flutter test --coverage first.');
    exit(1);
  }
  final missed = <String>[];
  String? file;
  for (final line in lcov.readAsLinesSync()) {
    if (line.startsWith('SF:')) {
      file = line.substring(3).replaceAll(r'\', '/');
    } else if (line.startsWith('DA:') && file != null && file.contains('lib/domain/')) {
      final [number, hits] = line.substring(3).split(',').take(2).toList();
      if (hits == '0') missed.add('$file:$number');
    }
  }
  if (missed.isNotEmpty) {
    stderr.writeln('Lines of lib/domain not covered by the tests:\n${missed.join('\n')}');
    exit(1);
  }
  stdout.writeln('lib/domain: every line covered.');
}
