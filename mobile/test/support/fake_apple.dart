import 'package:eclo/data/apple_id.dart';

/// An iPhone's Apple account without Apple; [failure] makes the next requests fail.
class FakeApple implements AppleIds {
  FakeApple({this.failure});

  AppleFailure? failure;

  @override
  bool get available => true;

  @override
  Future<AppleProof> ask() async {
    if (failure case final failure?) throw failure;
    return const AppleProof(idToken: 'apple-id-token', nonce: 'word', code: 'apple-code');
  }
}
