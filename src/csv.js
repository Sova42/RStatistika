export function parseCSV(text) {
  const first = text.split(/\r?\n/)[0] || '';
  const sep = [';', '\t', ','].reduce((a, b) => first.split(b).length > first.split(a).length ? b : a);
  return text.split(/\r?\n/).filter(l => l.trim()).map(l => l.split(sep));
}
