import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { TableKit } from '@tiptap/extension-table';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import Image from '@tiptap/extension-image';
import Placeholder from '@tiptap/extension-placeholder';
import { Markdown } from '@tiptap/markdown';
import { Details, DetailsContent, DetailsSummary } from '@tiptap/extension-details';
import Highlight from '@tiptap/extension-highlight';
const InlineImage = Image.extend({
  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement('img');
      dom.dataset.noteFile = node.attrs.src.slice(14);
      dom.alt = node.attrs.alt || 'Зображення';
      const cached = globalThis.noteImageCache?.get(node.attrs.src);
      if (cached) dom.src = cached;
      return { dom };
    };
  },
});
export function createNoteEditor(options) {
  return new Editor({
    element: options.element,
    content: options.content,
    editable: options.editable,
    extensions: [
      StarterKit.configure({
        link: {
          openOnClick: false,
          autolink: false,
          linkOnPaste: false,
          protocols: ['https', 'mailto', { scheme: 'crm-note', optionalSlashes: true }],
          isAllowedUri: (href) => /^(https:\/\/|mailto:|crm-note:[\w-]{1,80}$)/i.test(href),
        },
      }),
      TableKit.configure({ table: { resizable: false } }),
      TaskList,
      TaskItem.configure({ nested: true }),
      InlineImage,
      Placeholder.configure({ placeholder: 'Почніть писати…' }),
      Markdown,
      Highlight,
      Details.configure({ persist: true }),
      DetailsSummary,
      DetailsContent,
    ],
    editorProps: {
      attributes: { class: 'note-prose', spellcheck: 'true', 'aria-label': 'Текст нотатки' },
      transformPastedHTML: (html) => {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        doc.querySelectorAll('script,style,iframe,object,svg,video,audio').forEach((n) => n.remove());
        doc.querySelectorAll('img').forEach((n) => {
          if (!n.getAttribute('src')?.startsWith('crm-note-file:')) n.remove();
        });
        return doc.body.innerHTML;
      },
      handleDOMEvents: {
        click: (_view, event) => {
          const link = event.target.closest('a');
          if (link) {
            event.preventDefault();
            options.onLink?.(link.getAttribute('href'));
            return true;
          }
          return false;
        },
      },
    },
    onUpdate: ({ editor }) => options.onUpdate(editor.getJSON()),
    onSelectionUpdate: () => options.onSelection?.(),
    onTransaction: () => options.onSelection?.(),
  });
}
