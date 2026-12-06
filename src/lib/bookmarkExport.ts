import { CategorizedBookmark } from './aiService';

const escapeHtml = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** Netscape bookmark format is accepted by major browser bookmark managers. */
export function bookmarksToHtml(bookmarks: CategorizedBookmark[]): string {
  const folders = new Map<string, CategorizedBookmark[]>();
  for (const bookmark of bookmarks) {
    const category = bookmark.category.trim() || 'Other';
    folders.set(category, [...(folders.get(category) || []), bookmark]);
  }
  const lines = ['<!DOCTYPE NETSCAPE-Bookmark-file-1>', '<!-- This is an automatically generated file. -->', '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">', '<TITLE>Bookmarks</TITLE>', '<H1>Bookmarks</H1>', '<DL><p>'];
  for (const [category, entries] of folders) {
    lines.push(`    <DT><H3>${escapeHtml(category)}</H3>`, '    <DL><p>');
    for (const bookmark of entries) {
      const date = Number.isFinite(bookmark.addDate) && bookmark.addDate > 0 ? ` ADD_DATE="${Math.floor(bookmark.addDate / 1000)}"` : '';
      lines.push(`        <DT><A HREF="${escapeHtml(bookmark.url)}"${date}>${escapeHtml(bookmark.title)}</A>`);
    }
    lines.push('    </DL><p>');
  }
  lines.push('</DL><p>');
  return lines.join('\n');
}
