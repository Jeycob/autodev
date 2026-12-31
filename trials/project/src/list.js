export function listNotes(notes) {
  return notes.map((note) => `${note.id}  ${note.text}`);
}
