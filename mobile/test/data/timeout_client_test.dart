import 'dart:async';

import 'package:eclo/data/timeout_client.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

void main() {
  test('gives up on a request after 15 s', () {
    expect(requestTimeout, const Duration(seconds: 15));
  });

  test('a request that never answers fails with a timeout', () async {
    final never = Completer<http.Response>();
    final client = TimeoutClient(
      MockClient((_) => never.future),
      timeout: const Duration(milliseconds: 10),
    );
    await expectLater(
      client.get(Uri.parse('https://test.supabase.co')),
      throwsA(isA<TimeoutException>()),
    );
    client.close();
  });

  test('a request that answers in time goes through', () async {
    final client = TimeoutClient(MockClient((_) async => http.Response('ok', 200)));
    expect((await client.get(Uri.parse('https://test.supabase.co'))).body, 'ok');
  });
}
