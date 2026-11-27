export function joinAsPascal(text, separators) {
  let joined = "";
  let startsWord = true;
  for (const character of text) {
    if (separators.includes(character)) {
      startsWord = true;
      continue;
    }
    joined += startsWord ? character.toUpperCase() : character;
    startsWord = false;
  }
  return joined;
}
