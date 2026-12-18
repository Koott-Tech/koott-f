/**
 * A role's `description` (markdown-ish text from the careers editor) as
 * ArticleBody blocks (story 6.3; the rules CareerDetail drew it by): a line
 * starting "## " is a heading, "1. " lines a numbered list, "- " lines a
 * bulleted one, any other line a paragraph; blank lines end a list. Text only.
 */
export function jobBlocks(text) {
  const blocks = [];
  let list = null;
  const flush = () => {
    if (list?.items.length) blocks.push(list);
    list = null;
  };
  for (const raw of String(text || '').split('\n')) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    const num = line.match(/^(\d+)\.\s+(.*)$/);
    if (num || line.startsWith('- ')) {
      const type = num ? 'ol' : 'ul';
      if (list && list.type !== type) flush();
      list = list || { type, items: [] };
      list.items.push(num ? num[2] : line.slice(2));
      continue;
    }
    flush();
    if (line.startsWith('## ')) blocks.push({ type: 'h2', text: line.slice(3) });
    else blocks.push({ type: 'p', text: line });
  }
  flush();
  return blocks;
}
