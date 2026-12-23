import 'dart:convert';

import 'package:crypto/crypto.dart';
import 'package:eclo/data/apple_id.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

/// The channel of sign_in_with_apple, answered by the tests instead of iOS.
const _channel = MethodChannel('com.aboutyou.dart_packages.sign_in_with_apple');

void main() {
  final messenger = TestWidgetsFlutterBinding.ensureInitialized().defaultBinaryMessenger;
  tearDown(() => messenger.setMockMethodCallHandler(_channel, null));

  test('only an iPhone signs in with Apple', () {
    addTearDown(() => debugDefaultTargetPlatformOverride = null);
    debugDefaultTargetPlatformOverride = TargetPlatform.iOS;
    expect(PhoneAppleIds().available, isTrue);
    debugDefaultTargetPlatformOverride = TargetPlatform.android;
    expect(PhoneAppleIds().available, isFalse);
  });

  test('asks for the address only, with the hash of a new word each time', () async {
    final asked = <Map<Object?, Object?>>[];
    messenger.setMockMethodCallHandler(_channel, (call) async {
      asked.add((call.arguments as List<Object?>).single! as Map<Object?, Object?>);
      return {'type': 'appleid', 'authorizationCode': 'code', 'identityToken': 'token'};
    });
    final first = await PhoneAppleIds().ask();
    final second = await PhoneAppleIds().ask();
    expect(first.idToken, 'token');
    expect(first.code, 'code');
    expect(asked.first['scopes'], ['email']);
    expect(asked.first['nonce'], sha256.convert(utf8.encode(first.nonce)).toString());
    expect(second.nonce, isNot(first.nonce));
  });

  test('a closed sheet is told from a failure', () async {
    Future<Object> thrownBy(Future<Object?> Function() answer) async {
      messenger.setMockMethodCallHandler(_channel, (_) => answer());
      try {
        await PhoneAppleIds().ask();
      } catch (error) {
        return error;
      }
      fail('nothing thrown');
    }

    expect(
      await thrownBy(() => throw PlatformException(code: 'authorization-error/canceled')),
      AppleFailure.canceled,
    );
    expect(
      await thrownBy(() => throw PlatformException(code: 'authorization-error/unknown')),
      AppleFailure.failed,
    );
    expect(await thrownBy(() => throw PlatformException(code: 'other')), AppleFailure.failed);
    expect(
      await thrownBy(() async => {'type': 'appleid', 'authorizationCode': 'code'}),
      AppleFailure.failed,
    );
  });
}
