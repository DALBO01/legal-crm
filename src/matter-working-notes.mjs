export const MATTER_NOTES_MAX = 60000;
export function validateMatterWorkingNotes(value) {
  if (value === undefined) return;
  if (typeof value !== 'string' || value.length > MATTER_NOTES_MAX || value.includes('\u0000'))
    throw new Error('Нотатки справи мають бути текстом до 60 000 символів.');
}
// Older clients may send a complete base record without this newer optional field.
export function preserveMatterWorkingNotes(previous, incoming) {
  if (previous && Object.hasOwn(previous, 'workingNotes') && !Object.hasOwn(incoming, 'workingNotes'))
    incoming.workingNotes = previous.workingNotes;
}
