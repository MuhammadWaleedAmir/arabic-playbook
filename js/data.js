// Loads the JSON files. All paths are relative so the app also works under /repo-name/.
const FILES = ["words", "dialogues", "speeches", "vocab_groups", "units", "grammar"];

export async function loadData() {
  const parts = await Promise.all(FILES.map(async (name) => {
    const res = await fetch(`data/${name}.json`);
    if (!res.ok) throw new Error(`Could not load data/${name}.json (${res.status})`);
    return res.json();
  }));
  const data = Object.fromEntries(FILES.map((name, i) => [name, parts[i]]));
  data.units = data.units.units;   // units.json wraps the list in an object
  // Vocabulary groups in unit order. Array sort is stable, so groups in the same unit keep their order.
  data.vocab_groups = [...data.vocab_groups].sort((a, b) => Number(a.unit) - Number(b.unit));
  data.wordById = new Map(data.words.map((w) => [w.id, w]));
  return data;
}
