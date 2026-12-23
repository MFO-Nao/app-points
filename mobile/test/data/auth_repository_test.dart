import 'dart:async';
import 'dart:convert';

import 'package:eclo/data/apple_id.dart';
import 'package:eclo/data/auth_repository.dart';
import 'package:eclo/data/google_id_token.dart';
import 'package:eclo/data/result.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../support/fake_apple.dart';

/// A Supabase Auth server, answering [answer] to each request it records.
class FakeServer {
  FakeServer(this.answer);

  http.Response Function(http.Request request) answer;
  final requests = <http.Request>[];

  late final client = MockClient((request) async {
    requests.add(request);
    return answer(request);
  });

  Map<String, Object?> body(int index) => jsonDecode(requests[index].body) as Map<String, Object?>;
}

class FakeGoogle implements GoogleIdTokens {
  FakeGoogle({this.failure});

  GoogleTokenFailure? failure;
  var signedOut = false;
  var signOutFails = false;

  @override
  bool get available => true;

  @override
  Future<String> idToken() async {
    if (failure != null) throw failure!;
    return 'google-id-token';
  }

  @override
  Future<void> signOut() async {
    if (signOutFails) throw StateError('Google is not reachable');
    signedOut = true;
  }
}

http.Response json(int status, Object body) =>
    http.Response(jsonEncode(body), status, headers: {'content-type': 'application/json'});

/// What Supabase answers when a session opens.
Map<String, Object> session(String email) => {
  'access_token': 'access',
  'token_type': 'bearer',
  'expires_in': 3600,
  'expires_at': DateTime.now().add(const Duration(hours: 1)).millisecondsSinceEpoch ~/ 1000,
  'refresh_token': 'refresh',
  'user': {
    'id': '00000000-0000-0000-0000-000000000001',
    'aud': 'authenticated',
    'email': email,
    'app_metadata': <String, Object>{},
    'user_metadata': <String, Object>{},
    'created_at': '2026-12-20T00:00:00Z',
  },
};

({SupabaseAuthRepository repository, FakeServer server, FakeGoogle google}) setUp_({
  http.Response Function(http.Request request)? answer,
  GoogleTokenFailure? googleFailure,
  FakeApple? apple,
}) {
  final server = FakeServer(answer ?? (_) => json(200, <String, Object>{}));
  final google = FakeGoogle(failure: googleFailure);
  final auth = GoTrueClient(
    url: 'https://test.supabase.co/auth/v1',
    httpClient: server.client,
    autoRefreshToken: false,
    flowType: AuthFlowType.implicit,
  );
  return (
    repository: SupabaseAuthRepository(auth, google, apple ?? FakeApple()),
    server: server,
    google: google,
  );
}

void main() {
  group('failureOf', () {
    test('reads what Supabase Auth says', () {
      expect(failureOf(const AuthException('', statusCode: '429')), AuthFailure.rateLimited);
      expect(
        failureOf(const AuthException('', statusCode: '400', code: 'over_email_send_rate_limit')),
        AuthFailure.rateLimited,
      );
      expect(
        failureOf(const AuthException('', statusCode: '400', code: 'otp_expired')),
        AuthFailure.invalidCode,
      );
      expect(failureOf(const AuthException('', statusCode: '401')), AuthFailure.invalidCode);
      expect(failureOf(const AuthException('', statusCode: '403')), AuthFailure.invalidCode);
      expect(failureOf(const AuthException('')), AuthFailure.network);
      expect(failureOf(const AuthException('', statusCode: '0')), AuthFailure.network);
      expect(failureOf(const AuthException('', statusCode: '500')), AuthFailure.unknown);
      expect(
        failureOf(const AuthException('', statusCode: '422', code: 'identity_already_exists')),
        AuthFailure.alreadyLinked,
      );
    });

    test('anything else never got an answer', () {
      expect(failureOf(TimeoutException('late')), AuthFailure.network);
      expect(failureOf(http.ClientException('offline')), AuthFailure.network);
    });
  });

  test('sends a code to the address, trimmed and lowercased', () async {
    final (:repository, :server, google: _) = setUp_();
    final result = await repository.sendCode('  Parent@Example.COM ');
    expect(result, isA<Ok<void, AuthFailure>>());
    expect(server.requests.single.url.path, '/auth/v1/otp');
    expect(server.body(0)['email'], 'parent@example.com');
    expect(server.body(0)['create_user'], isTrue);
  });

  test('refuses a wrong address or code before any request', () async {
    final (:repository, :server, google: _) = setUp_();
    expect((await repository.sendCode('parent') as Failed).failure, AuthFailure.invalidEmail);
    expect(
      (await repository.verifyCode('parent', '123456') as Failed).failure,
      AuthFailure.invalidEmail,
    );
    expect(
      (await repository.verifyCode('parent@example.com', '12345') as Failed).failure,
      AuthFailure.invalidCode,
    );
    expect(server.requests, isEmpty);
  });

  test('a right code opens the session, and signing out closes it', () async {
    final (:repository, :server, :google) = setUp_(
      answer: (request) => request.url.path.endsWith('/verify')
          ? json(200, session('parent@example.com'))
          : json(204, <String, Object>{}),
    );
    final states = <SessionState>[];
    final listening = repository.states().listen(states.add);

    final result = await repository.verifyCode('Parent@example.com', '123 456');
    expect(result, isA<Ok<void, AuthFailure>>());
    expect(server.body(0), containsPair('token', '123456'));
    expect(server.body(0), containsPair('email', 'parent@example.com'));

    await repository.signOut();
    await pumpEventQueue();
    expect(google.signedOut, isTrue);
    expect(states, [const SignedOut(), const SignedIn('parent@example.com'), const SignedOut()]);
    await listening.cancel();
  });

  test('signing out works even when Google fails to forget the account', () async {
    final (:repository, server: _, :google) = setUp_(
      answer: (request) => request.url.path.endsWith('/verify')
          ? json(200, session('parent@example.com'))
          : throw http.ClientException('offline'),
    );
    google.signOutFails = true;
    await repository.verifyCode('parent@example.com', '123456');
    final states = <SessionState>[];
    final listening = repository.states().listen(states.add);
    await repository.signOut();
    await pumpEventQueue();
    expect(states.last, const SignedOut());
    await listening.cancel();
  });

  test('a wrong or expired code, or too many requests, are told apart', () async {
    final (:repository, :server, google: _) = setUp_(
      answer: (_) => json(403, {'code': 'otp_expired', 'msg': 'Token has expired or is invalid'}),
    );
    expect(
      (await repository.verifyCode('parent@example.com', '123456') as Failed).failure,
      AuthFailure.invalidCode,
    );
    server.answer = (_) => json(429, {'code': 'over_email_send_rate_limit', 'msg': 'Too many'});
    expect(
      (await repository.sendCode('parent@example.com') as Failed).failure,
      AuthFailure.rateLimited,
    );
  });

  test('no network is a network failure', () async {
    final (:repository, :server, google: _) = setUp_(
      answer: (_) => throw http.ClientException('offline'),
    );
    expect(
      (await repository.sendCode('parent@example.com') as Failed).failure,
      AuthFailure.network,
    );
    expect(server.requests, hasLength(1));
  });

  test('Google gives an ID token, which Supabase turns into a session', () async {
    final (:repository, :server, google: _) = setUp_(
      answer: (_) => json(200, session('parent@gmail.test')),
    );
    final result = await repository.signInWithGoogle();
    expect(result, isA<Ok<void, AuthFailure>>());
    final request = server.requests.single;
    expect(request.url.path, '/auth/v1/token');
    expect(request.url.queryParameters['grant_type'], 'id_token');
    expect(server.body(0), containsPair('id_token', 'google-id-token'));
    expect(server.body(0), containsPair('provider', 'google'));
  });

  test(
    'linking Google sends its ID token for the signed-in account, which Google then opens',
    () async {
      final (:repository, :server, google: _) = setUp_(
        answer: (request) => json(200, {
          ...session('parent@example.com'),
          'user': {
            ...(session('parent@example.com')['user']! as Map<String, Object>),
            'identities': [
              for (final provider in ['email', 'google'])
                {
                  'id': provider,
                  'identity_id': '$provider-identity',
                  'user_id': '00000000-0000-0000-0000-000000000001',
                  'provider': provider,
                  'identity_data': <String, Object>{},
                },
            ],
          },
        }),
      );
      await repository.verifyCode('parent@example.com', '123456');
      final states = <SessionState>[];
      final listening = repository.states().listen(states.add);

      expect(await repository.linkGoogle(), isA<Ok<void, AuthFailure>>());
      final request = server.requests.last;
      expect(request.url.queryParameters['grant_type'], 'id_token');
      expect(request.headers['Authorization'], 'Bearer access');
      expect(server.body(1), containsPair('link_identity', true));
      expect(server.body(1), containsPair('id_token', 'google-id-token'));
      await pumpEventQueue();
      expect(states.last, const SignedIn('parent@example.com', google: true));
      await listening.cancel();
    },
  );

  test('a Google account that opens another account cannot be linked', () async {
    final (:repository, :server, google: _) = setUp_(
      answer: (_) =>
          json(422, {'error_code': 'identity_already_exists', 'msg': 'Identity is already linked'}),
    );
    expect((await repository.linkGoogle() as Failed).failure, AuthFailure.alreadyLinked);
    expect(server.requests, hasLength(1));
  });

  test('closing the Google window, or Google failing, sends nothing', () async {
    final (:repository, :server, :google) = setUp_(googleFailure: GoogleTokenFailure.canceled);
    expect((await repository.signInWithGoogle() as Failed).failure, AuthFailure.canceled);
    google.failure = GoogleTokenFailure.failed;
    expect((await repository.signInWithGoogle() as Failed).failure, AuthFailure.unknown);
    expect(server.requests, isEmpty);
  });

  test('Apple gives an ID token and its word, which Supabase turns into a session', () async {
    final (:repository, :server, google: _) = setUp_(
      answer: (_) => json(200, session('relay@privaterelay.test')),
    );
    expect(repository.appleAvailable, isTrue);
    expect(await repository.signInWithApple(), isA<Ok<void, AuthFailure>>());
    expect(server.requests.single.url.queryParameters['grant_type'], 'id_token');
    expect(server.body(0), containsPair('provider', 'apple'));
    expect(server.body(0), containsPair('id_token', 'apple-id-token'));
    expect(server.body(0), containsPair('nonce', 'word'));
    expect(server.body(0), isNot(contains('link_identity')));
  });

  test('linking Apple keeps the signed-in account, which Apple then opens', () async {
    final (:repository, :server, google: _) = setUp_(
      answer: (request) => json(200, {
        ...session('parent@example.com'),
        'user': {
          ...(session('parent@example.com')['user']! as Map<String, Object>),
          'identities': [
            {
              'id': 'apple',
              'identity_id': 'apple-identity',
              'user_id': '00000000-0000-0000-0000-000000000001',
              'provider': 'apple',
              'identity_data': <String, Object>{},
            },
          ],
        },
      }),
    );
    await repository.verifyCode('parent@example.com', '123456');
    expect(await repository.linkApple(), isA<Ok<void, AuthFailure>>());
    expect(server.requests.last.headers['Authorization'], 'Bearer access');
    expect(server.body(1), containsPair('provider', 'apple'));
    expect(server.body(1), containsPair('nonce', 'word'));
    expect(server.body(1), containsPair('link_identity', true));
    expect(await repository.states().first, const SignedIn('parent@example.com', apple: true));
  });

  test("closing Apple's sheet, or Apple failing, sends nothing", () async {
    final apple = FakeApple(failure: AppleFailure.canceled);
    final (:repository, :server, google: _) = setUp_(apple: apple);
    expect((await repository.signInWithApple() as Failed).failure, AuthFailure.canceled);
    apple.failure = AppleFailure.failed;
    expect((await repository.linkApple() as Failed).failure, AuthFailure.unknown);
    expect(server.requests, isEmpty);
  });

  test('a deleted account is forgotten here, even offline, and said so until the next sign-in', () async {
    var verified = 0;
    final (:repository, :server, :google) = setUp_(
      answer: (request) {
        if (request.url.path.endsWith('/verify')) {
          verified++;
          return json(200, session('parent@example.com'));
        }
        throw http.ClientException('offline');
      },
    );
    google.signOutFails = true;
    await repository.verifyCode('parent@example.com', '123456');
    final states = <SessionState>[];
    final listening = repository.states().listen(states.add);
    await repository.leaveDeletedAccount(appleLeft: true);
    await pumpEventQueue();
    // Forgotten on this phone though the server, which no longer knows the session, is not reached.
    expect(server.requests.last.url.path, endsWith('/logout'));
    expect(states.last, const SignedOut(accountDeleted: true, appleLeft: true));
    expect(states.last, isNot(const SignedOut(accountDeleted: true)));
    expect(const SignedOut(accountDeleted: true), isNot(const SignedOut()));
    expect(const SignedOut(accountDeleted: true).hashCode, isNot(const SignedOut().hashCode));

    // Signed in again: the notice is gone, and a later sign-out is a plain one.
    await repository.verifyCode('parent@example.com', '123456');
    await pumpEventQueue();
    expect(verified, 2);
    expect(states.last, const SignedIn('parent@example.com'));
    await repository.signOut();
    await pumpEventQueue();
    expect(states.last, const SignedOut());
    await listening.cancel();
  });

  test('without a server, sign-in is unavailable', () async {
    const repository = UnavailableAuthRepository();
    expect(await repository.states().first, const SignInUnavailable());
    expect(repository.googleAvailable, isFalse);
    expect(repository.appleAvailable, isFalse);
    expect(await repository.sendCode('parent@example.com'), isA<Failed<void, AuthFailure>>());
    expect(await repository.verifyCode('a@b.c', '123456'), isA<Failed<void, AuthFailure>>());
    expect(await repository.signInWithGoogle(), isA<Failed<void, AuthFailure>>());
    expect(await repository.linkGoogle(), isA<Failed<void, AuthFailure>>());
    expect(await repository.signInWithApple(), isA<Failed<void, AuthFailure>>());
    expect(await repository.linkApple(), isA<Failed<void, AuthFailure>>());
    await repository.signOut();
    await repository.leaveDeletedAccount();
  });
}
