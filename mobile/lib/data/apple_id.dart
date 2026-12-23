import 'dart:convert';
import 'dart:math';

import 'package:crypto/crypto.dart';
import 'package:flutter/foundation.dart';
import 'package:sign_in_with_apple/sign_in_with_apple.dart';

// The Apple account of the iPhone, for « Se connecter avec Apple » (ADR 0035, 0038). Supabase checks
// the ID token and opens the session.

/// Why Apple gave nothing back.
enum AppleFailure { canceled, failed }

/// What Apple gives once the parent has agreed.
class AppleProof {
  const AppleProof({required this.idToken, required this.nonce, required this.code});

  /// Says who the parent is, for Supabase.
  final String idToken;

  /// The word this ID token was asked with: a stolen one cannot be used without it.
  final String nonce;

  /// Good once, for five minutes: withdraws Éclo from the Apple account (ADR 0038).
  final String code;
}

/// Asks the iPhone for the parent's Apple account.
abstract interface class AppleIds {
  /// Whether this phone can sign in with Apple: an iPhone or an iPad.
  bool get available;

  /// Opens Apple's sheet; throws an [AppleFailure].
  Future<AppleProof> ask();
}

class PhoneAppleIds implements AppleIds {
  static final _random = Random.secure();

  @override
  bool get available => defaultTargetPlatform == TargetPlatform.iOS;

  @override
  Future<AppleProof> ask() async {
    final nonce = base64Url.encode([for (var i = 0; i < 32; i++) _random.nextInt(256)]);
    try {
      final credential = await SignInWithApple.getAppleIDCredential(
        // Only the address: Éclo never shows the parent's name.
        scopes: [AppleIDAuthorizationScopes.email],
        // Apple only sees the hash; Supabase compares it with the word itself.
        nonce: sha256.convert(utf8.encode(nonce)).toString(),
      );
      final idToken = credential.identityToken;
      if (idToken == null) throw AppleFailure.failed;
      return AppleProof(idToken: idToken, nonce: nonce, code: credential.authorizationCode);
    } on SignInWithAppleAuthorizationException catch (error) {
      throw error.code == AuthorizationErrorCode.canceled
          ? AppleFailure.canceled
          : AppleFailure.failed;
    } on AppleFailure {
      rethrow;
    } catch (_) {
      throw AppleFailure.failed;
    }
  }
}
