// Loads the JSON files. All paths are relative so the app also works under /repo-name/.
const FILES = ["words", "dialogues", "speeches", "vocab_groups"];

export async function loadData() {
  const parts = await Promise.all(FILES.map(async (name) => {
    const res = await fetch(`data/${name}.json`);
    if (!res.ok) throw new Error(`Could not load data/${name}.json (${res.status})`);
    return res.json();
  }));
  const data = Object.fromEntries(FILES.map((name, i) => [name, parts[i]]));
  data.wordById = new Map(data.words.map((w) => [w.id, w]));
  return data;
}
