import 'dart:async';

import 'package:http/http.dart' as http;

/// How long a request to Supabase may take before the app gives up and says « Pas de connexion »
/// (ADR 0006): a phone coming back from sleep may hold a request forever.
const requestTimeout = Duration(seconds: 15);

/// An HTTP client whose requests give up after [timeout], with a [TimeoutException].
class TimeoutClient extends http.BaseClient {
  TimeoutClient(this._inner, {this.timeout = requestTimeout});

  final http.Client _inner;
  final Duration timeout;

  @override
  Future<http.StreamedResponse> send(http.BaseRequest request) =>
      _inner.send(request).timeout(timeout);

  @override
  void close() => _inner.close();
}
