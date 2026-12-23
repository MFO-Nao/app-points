/// True when a parent typed the word that confirms an action without return, in any case.
bool isConfirmedBy(String word, String input) => input.trim().toUpperCase() == word;
