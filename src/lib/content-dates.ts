export function getContentUpdatedDate(published: Date, updated?: Date): Date | undefined {
  return updated && updated >= published ? updated : undefined;
}

export const freshContentCache = 'public, no-cache, must-revalidate';
export const publicDocumentCache = 'public, max-age=60, s-maxage=300, stale-while-revalidate=1800';
