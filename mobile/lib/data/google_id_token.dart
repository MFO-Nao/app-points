import 'package:flutter/foundation.dart';
import 'package:google_sign_in/google_sign_in.dart';

// The Google account of the phone, for « Se connecter avec Google » (ADR 0035). Only the ID token
// leaves this file: Supabase checks it and opens the session.

/// The OAuth client IDs from Google Cloud, passed at build time like the Supabase URL: public
/// values, never secrets. The web client ID is the one Supabase knows; iOS needs its own.
const _webClientId = String.fromEnvironment('GOOGLE_WEB_CLIENT_ID');
const _iosClientId = String.fromEnvironment('GOOGLE_IOS_CLIENT_ID');

/// Why no token came back.
enum GoogleTokenFailure { canceled, failed }

/// Asks the phone for a Google account and returns its ID token.
abstract interface class GoogleIdTokens {
  /// Whether this build can sign in with Google on this phone.
  bool get available;

  /// The ID token of the account the parent picks; throws a [GoogleTokenFailure].
  Future<String> idToken();

  /// Forgets the account picked, so the next sign-in asks again.
  Future<void> signOut();
}

class PhoneGoogleIdTokens implements GoogleIdTokens {
  Future<void>? _ready;

  @override
  bool get available => switch (defaultTargetPlatform) {
    TargetPlatform.android => _webClientId.isNotEmpty,
    TargetPlatform.iOS => _webClientId.isNotEmpty && _iosClientId.isNotEmpty,
    _ => false,
  };

  /// Once per run; a failed start is forgotten, so the next touch tries again.
  Future<void> _initialize() => _ready ??= GoogleSignIn.instance
      .initialize(
        clientId: defaultTargetPlatform == TargetPlatform.iOS ? _iosClientId : null,
        serverClientId: _webClientId,
      )
      .catchError((Object error) {
        _ready = null;
        throw error;
      });

  @override
  Future<String> idToken() async {
    try {
      await _initialize();
      final account = await GoogleSignIn.instance.authenticate();
      final token = account.authentication.idToken;
      if (token == null) throw GoogleTokenFailure.failed;
      return token;
    } on GoogleSignInException catch (error) {
      throw error.code == GoogleSignInExceptionCode.canceled
          ? GoogleTokenFailure.canceled
          : GoogleTokenFailure.failed;
    }
  }

  @override
  Future<void> signOut() async {
    // Also after a restart, when Google was not used yet in this run.
    if (!available) return;
    await _initialize();
    await GoogleSignIn.instance.signOut();
  }
}
