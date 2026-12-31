export function countNotes(notes) {
  return notes.length;
}

export function filterByTag(notes, tag) {
  return notes.filter((note) => note.tags.includes(tag));
}

export function toCsv(notes) {
  const rows = notes.map((note) => [note.id, note.text, note.place].join(","));
  return ["id,text,place", ...rows];
}

// Creation dates are DD.MM.YYYY. Months are returned newest first, as "MM.YYYY count".
export function monthlyStats(notes) {
  const counts = new Map();
  for (const note of notes) {
    const [, month, year] = note.created.split(".");
    const key = `${year}-${month}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.keys()]
    .sort()
    .reverse()
    .map((key) => {
      const [year, month] = key.split("-");
      return `${month}.${year} ${counts.get(key)}`;
    });
}
