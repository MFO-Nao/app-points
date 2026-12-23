import 'dart:async';

import 'package:eclo/data/auth_repository.dart';
import 'package:eclo/data/result.dart';

/// A sign-in without network, for the screens: the code is 123456, unless [next] says otherwise.
class FakeAuthRepository implements AuthRepository {
  FakeAuthRepository({
    this.googleAvailable = true,
    this.appleAvailable = false,
    SessionState initial = const SignedOut(),
  }) : _state = initial;

  @override
  final bool googleAvailable;

  @override
  final bool appleAvailable;

  SessionState _state;
  final _changes = StreamController<SessionState>.broadcast();

  /// The failure the next request returns, once.
  AuthFailure? next;

  /// Held until completed, to see the screen while it waits.
  Completer<void>? hold;

  final sent = <String>[];

  void _signIn(String email) {
    _state = SignedIn(email);
    _changes.add(_state);
  }

  Future<AuthResult> _answer(void Function() onSuccess) async {
    await hold?.future;
    final failure = next;
    next = null;
    if (failure != null) return Failed(failure);
    onSuccess();
    return const Ok(null);
  }

  @override
  Stream<SessionState> states() async* {
    yield _state;
    yield* _changes.stream;
  }

  @override
  Future<AuthResult> sendCode(String email) => _answer(() => sent.add(email));

  @override
  Future<AuthResult> verifyCode(String email, String code) {
    if (code.replaceAll(' ', '') != '123456') next ??= AuthFailure.invalidCode;
    return _answer(() => _signIn(email.trim().toLowerCase()));
  }

  @override
  Future<AuthResult> signInWithGoogle() => _answer(() => _signIn('parent@gmail.test'));

  @override
  Future<AuthResult> linkGoogle() => _answer(() {
    final SignedIn(:email, :apple) = _state as SignedIn;
    _state = SignedIn(email, google: true, apple: apple);
    _changes.add(_state);
  });

  @override
  Future<AuthResult> signInWithApple() => _answer(() => _signIn('parent@apple.test'));

  @override
  Future<AuthResult> linkApple() => _answer(() {
    final SignedIn(:email, :google) = _state as SignedIn;
    _state = SignedIn(email, google: google, apple: true);
    _changes.add(_state);
  });

  @override
  Future<void> signOut() async {
    _state = const SignedOut();
    _changes.add(_state);
  }

  @override
  Future<void> leaveDeletedAccount({bool appleLeft = false}) async {
    _state = SignedOut(accountDeleted: true, appleLeft: appleLeft);
    _changes.add(_state);
  }
}
