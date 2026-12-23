import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../domain/auth.dart';
import 'apple_id.dart';
import 'google_id_token.dart';
import 'result.dart';
import 'supabase.dart';

// Signing in (ADR 0035): with Apple on an iPhone, with Google, or with a 6-digit code sent by
// e-mail, as on the web app (ADR 0006). Supabase keeps the session on the phone and refreshes it.

/// Where the parent stands.
sealed class SessionState {
  const SessionState();
}

final class SessionLoading extends SessionState {
  const SessionLoading();
}

final class SignedOut extends SessionState {
  const SignedOut({this.accountDeleted = false, this.appleLeft = false});

  /// The parent has just deleted their account on this phone, and is told so.
  final bool accountDeleted;

  /// That account was linked to Apple, and Éclo could not be withdrawn from there (ADR 0038): the
  /// parent is told how to do it.
  final bool appleLeft;

  @override
  bool operator ==(Object other) =>
      other is SignedOut && other.accountDeleted == accountDeleted && other.appleLeft == appleLeft;

  @override
  int get hashCode => Object.hash(accountDeleted, appleLeft);
}

final class SignedIn extends SessionState {
  const SignedIn(this.email, {this.google = false, this.apple = false});

  /// The parent's address; empty when the account has none to show.
  final String email;

  /// Whether a Google account opens this account too (ADR 0035).
  final bool google;

  /// Whether an Apple account opens this account too.
  final bool apple;

  @override
  bool operator ==(Object other) =>
      other is SignedIn && other.email == email && other.google == google && other.apple == apple;

  @override
  int get hashCode => Object.hash(email, google, apple);
}

/// The app was built without a Supabase project.
final class SignInUnavailable extends SessionState {
  const SignInUnavailable();
}

/// What can go wrong, in terms the screen can explain. [canceled]: the parent closed the
/// window of Apple or Google, nothing to say. [alreadyLinked]: that account already opens another
/// one.
enum AuthFailure {
  invalidEmail,
  invalidCode,
  rateLimited,
  canceled,
  alreadyLinked,
  network,
  unknown,
}

typedef AuthResult = Result<void, AuthFailure>;

abstract interface class AuthRepository {
  /// The state now, then every change.
  Stream<SessionState> states();

  /// Whether « Se connecter avec Google » can work on this phone.
  bool get googleAvailable;

  /// Whether « Se connecter avec Apple » can work on this phone.
  bool get appleAvailable;

  Future<AuthResult> sendCode(String email);
  Future<AuthResult> verifyCode(String email, String code);
  Future<AuthResult> signInWithGoogle();

  /// Links the phone's Google account to the signed-in account, so it opens it too.
  Future<AuthResult> linkGoogle();

  Future<AuthResult> signInWithApple();

  /// Links the iPhone's Apple account to the signed-in account, so it opens it too.
  Future<AuthResult> linkApple();

  /// Signs out on this phone, even without network.
  Future<void> signOut();

  /// Signs out on this phone after the account was deleted: the server no longer knows the
  /// session. The sign-in screen then says the account is deleted and, with [appleLeft], how to withdraw
  /// Éclo from the Apple account.
  Future<void> leaveDeletedAccount({bool appleLeft = false});
}

/// [error] in terms of [AuthFailure], like the web app's authRepository.
AuthFailure failureOf(Object error) {
  if (error is! AuthException) return AuthFailure.network;
  if (error.code == 'identity_already_exists') return AuthFailure.alreadyLinked;
  final status = error.statusCode;
  if (status == '429' || (error.code?.contains('rate_limit') ?? false)) {
    return AuthFailure.rateLimited;
  }
  if (error.code == 'otp_expired' || status == '401' || status == '403') {
    return AuthFailure.invalidCode;
  }
  // Without a status, the request never got an answer.
  if (status == null || status == '0') return AuthFailure.network;
  return AuthFailure.unknown;
}

class SupabaseAuthRepository implements AuthRepository {
  SupabaseAuthRepository(this._auth, this._google, this._apple);

  final GoTrueClient _auth;
  final GoogleIdTokens _google;
  final AppleIds _apple;

  // Set when the account was deleted here, until someone signs in again.
  var _deleted = false;
  var _appleLeft = false;

  SessionState _stateOf(Session? session) {
    if (session == null) {
      return SignedOut(accountDeleted: _deleted, appleLeft: _appleLeft);
    }
    _deleted = false;
    _appleLeft = false;
    final user = session.user;
    final providers = user.identities?.map((identity) => identity.provider) ?? const [];
    return SignedIn(
      user.email ?? '',
      google: providers.contains('google'),
      apple: providers.contains('apple'),
    );
  }

  @override
  Stream<SessionState> states() async* {
    yield _stateOf(_auth.currentSession);
    yield* _auth.onAuthStateChange.map((change) => _stateOf(change.session));
  }

  @override
  bool get googleAvailable => _google.available;

  @override
  bool get appleAvailable => _apple.available;

  Future<AuthResult> _attempt(Future<void> Function() request) async {
    try {
      await request();
      return const Ok(null);
    } catch (error) {
      return Failed(failureOf(error));
    }
  }

  @override
  Future<AuthResult> sendCode(String email) async {
    if (!isEmail(email)) return const Failed(AuthFailure.invalidEmail);
    return _attempt(
      () => _auth.signInWithOtp(email: normalizeEmail(email), shouldCreateUser: true),
    );
  }

  @override
  Future<AuthResult> verifyCode(String email, String code) async {
    if (!isEmail(email)) return const Failed(AuthFailure.invalidEmail);
    if (!isSixDigitCode(code)) return const Failed(AuthFailure.invalidCode);
    return _attempt(
      () => _auth.verifyOTP(
        email: normalizeEmail(email),
        token: normalizeCode(code),
        type: OtpType.email,
      ),
    );
  }

  /// Asks the phone for a Google ID token, then hands it to [send].
  Future<AuthResult> _withGoogle(Future<void> Function(String token) send) async {
    final String token;
    try {
      token = await _google.idToken();
    } on GoogleTokenFailure catch (failure) {
      return Failed(
        failure == GoogleTokenFailure.canceled ? AuthFailure.canceled : AuthFailure.unknown,
      );
    }
    return _attempt(() => send(token));
  }

  @override
  Future<AuthResult> signInWithGoogle() => _withGoogle(
    (token) => _auth.signInWithIdToken(provider: OAuthProvider.google, idToken: token),
  );

  @override
  Future<AuthResult> linkGoogle() => _withGoogle(
    (token) => _auth.linkIdentityWithIdToken(provider: OAuthProvider.google, idToken: token),
  );

  /// Opens Apple's sheet, then hands what it gives to [send].
  Future<AuthResult> _withApple(Future<void> Function(AppleProof proof) send) async {
    final AppleProof proof;
    try {
      proof = await _apple.ask();
    } on AppleFailure catch (failure) {
      return Failed(failure == AppleFailure.canceled ? AuthFailure.canceled : AuthFailure.unknown);
    }
    return _attempt(() => send(proof));
  }

  @override
  Future<AuthResult> signInWithApple() => _withApple(
    (proof) => _auth.signInWithIdToken(
      provider: OAuthProvider.apple,
      idToken: proof.idToken,
      nonce: proof.nonce,
    ),
  );

  @override
  Future<AuthResult> linkApple() => _withApple(
    (proof) => _auth.linkIdentityWithIdToken(
      provider: OAuthProvider.apple,
      idToken: proof.idToken,
      nonce: proof.nonce,
    ),
  );

  @override
  Future<void> signOut() async {
    // Supabase first: it forgets the session on this phone before calling the server.
    try {
      await _auth.signOut();
    } catch (_) {
      // Signed out on this phone even if the network call fails.
    }
    // Then the Google account, so the next sign-in asks which one; never blocks signing out.
    try {
      await _google.signOut();
    } catch (_) {}
  }

  @override
  Future<void> leaveDeletedAccount({bool appleLeft = false}) async {
    _deleted = true;
    _appleLeft = appleLeft;
    // "local" forgets the session before any network call: the server no longer knows it.
    try {
      await _auth.signOut(scope: SignOutScope.local);
    } catch (_) {
      // The session is already forgotten.
    }
    try {
      await _google.signOut();
    } catch (_) {}
  }
}

/// Without a Supabase project, nothing to sign in to: the screen says so.
class UnavailableAuthRepository implements AuthRepository {
  const UnavailableAuthRepository();

  @override
  Stream<SessionState> states() => Stream.value(const SignInUnavailable());

  @override
  bool get googleAvailable => false;

  @override
  bool get appleAvailable => false;

  @override
  Future<AuthResult> sendCode(String email) async => const Failed(AuthFailure.unknown);

  @override
  Future<AuthResult> verifyCode(String email, String code) async =>
      const Failed(AuthFailure.unknown);

  @override
  Future<AuthResult> signInWithGoogle() async => const Failed(AuthFailure.unknown);

  @override
  Future<AuthResult> linkGoogle() async => const Failed(AuthFailure.unknown);

  @override
  Future<AuthResult> signInWithApple() async => const Failed(AuthFailure.unknown);

  @override
  Future<AuthResult> linkApple() async => const Failed(AuthFailure.unknown);

  @override
  Future<void> signOut() async {}

  @override
  Future<void> leaveDeletedAccount({bool appleLeft = false}) async {}
}

final authRepositoryProvider = Provider<AuthRepository>(
  (ref) => supabaseConfigured
      ? SupabaseAuthRepository(
          ref.watch(supabaseClientProvider).auth,
          PhoneGoogleIdTokens(),
          PhoneAppleIds(),
        )
      : const UnavailableAuthRepository(),
);

/// The parent's session, for the screens.
final sessionProvider = StreamProvider<SessionState>(
  (ref) => ref.watch(authRepositoryProvider).states(),
);
