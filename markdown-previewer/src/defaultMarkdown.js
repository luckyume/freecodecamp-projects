// Text shown in the editor when the page loads. It demonstrates every element
// the project requires: h1, h2, link, inline code, code block, list item,
// blockquote, image and bold text (plus a few GitHub Flavored Markdown extras).
const DEFAULT_MARKDOWN = `# Welcome to my Markdown Previewer

## Write on the left, read the result on the right

This previewer understands **GitHub Flavored Markdown**. It is built with [React](https://react.dev/) and the [Marked](https://marked.js.org/) parser.
Single line breaks are kept exactly as you type them.

### Inline formatting

You can write **bold**, _italic_, ~~strikethrough~~ and inline code such as \`const total = price * quantity;\`.

### Code blocks

\`\`\`js
// Count the words in a piece of text
function countWords(text) {
  const words = text.trim().split(/\\s+/);
  return words[0] === '' ? 0 : words.length;
}
\`\`\`

### Lists

- Unordered lists start with a dash
- Items can be **nested**:
  - like this
  - and this

1. Ordered lists start with a number
2. The numbering takes care of itself

- [x] Task lists are supported
- [ ] Unchecked items too

### Quotes and tables

> Programs must be written for people to read, and only incidentally for machines to execute.
>
> — Harold Abelson

| Markdown | Result |
| --- | --- |
| \`**bold**\` | **bold** |
| \`_italic_\` | _italic_ |
| \`~~strike~~\` | ~~strike~~ |

---

![The Markdown mark](markdown-mark.svg)
`;

export default DEFAULT_MARKDOWN;
