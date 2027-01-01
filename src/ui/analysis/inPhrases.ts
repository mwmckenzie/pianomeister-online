/** The same words for practice without a loop, whose times through are phrases. */
export function inPhrases(text: string, phrases: boolean): string {
  return phrases
    ? text
        .replace(/\btimes? through\b/g, (t) => (t.startsWith('times') ? 'phrases' : 'phrase'))
        .replace(/\bloop(s?)\b/g, 'phrase$1')
        .replace(/\bLoop(s?)\b/g, 'Phrase$1')
    : text
}
