/// What a request to the outside returns: its value, or why it failed, in terms a screen can
/// explain. No exception leaves lib/data (ADR 0034, as ADR 0024 for the web app).
sealed class Result<T, F> {
  const Result();
}

final class Ok<T, F> extends Result<T, F> {
  const Ok(this.value);
  final T value;
}

final class Failed<T, F> extends Result<T, F> {
  const Failed(this.failure);
  final F failure;
}
