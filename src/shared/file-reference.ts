/** How requests name a file kept by Vertikal, in any field that takes the address of a photo, logo or music. */
export const fileReference = (id: string) => `vertikal:file/${id}`;

/** The id inside a reference, or undefined when the text is not one. */
export const fileIdOf = (value: string): string | undefined =>
  /^vertikal:file\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/.exec(value)?.[1];

export const isFileReference = (value: string) => value.startsWith('vertikal:');
