import { readScore } from './score';

export async function readProductionFile(file: File) {
  const raw = await file.text();
  if (!/\.html?$/i.test(file.name) && file.type !== 'text/html')
    return readScore(raw);
  // Template content stays inert. Only the serialized score enters the studio.
  const template = document.createElement('template');
  template.innerHTML = raw;
  const scores = template.content.querySelectorAll(
    'script[type="application/json"]#k-embedded-score',
  );
  if (scores.length !== 1 || !scores[0].textContent)
    throw Error('Choose an OmniVyx playable HTML show or a score JSON file.');
  return readScore(scores[0].textContent);
}
