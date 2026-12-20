import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:http/http.dart' as http;
import 'package:supabase_flutter/supabase_flutter.dart';

import 'timeout_client.dart';

// The only door to Supabase (ADR 0034): nothing outside lib/data imports supabase_flutter.

/// The Supabase project, passed at build time (`--dart-define-from-file=env.json`): only the URL
/// and the public `anon` key, never a secret.
const _url = String.fromEnvironment('SUPABASE_URL');
const _anonKey = String.fromEnvironment('SUPABASE_ANON_KEY');

/// Whether the app was built with a Supabase project.
bool get supabaseConfigured => _url.isNotEmpty && _anonKey.isNotEmpty;

/// No silent retries: a read that fails says « Pas de connexion » within 15 s, and the parent
/// retries with « Réessayer ». PostgREST would otherwise try 4 times, a minute without an answer.
const postgrestOptions = PostgrestClientOptions(retryEnabled: false);

/// Opens the Supabase client once, before the app starts. The session is kept on the phone and
/// refreshed by itself; a request gives up after 15 s.
Future<void> initSupabase() async {
  if (!supabaseConfigured) return;
  await Supabase.initialize(
    url: _url,
    publishableKey: _anonKey,
    httpClient: TimeoutClient(http.Client()),
    postgrestOptions: postgrestOptions,
  );
}

/// The Supabase client, for the repositories of lib/data.
final supabaseClientProvider = Provider<SupabaseClient>((ref) => Supabase.instance.client);
