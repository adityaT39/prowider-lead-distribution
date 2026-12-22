/** PostgreSQL cannot store the NUL character, so input that contains it is not valid. */
export const isStorableText = (text: string): boolean => !text.includes('\0');
