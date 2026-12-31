const escape = (x) =>
  String(x ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
export const emptyNoteDoc = () => ({ type: 'doc', content: [{ type: 'paragraph' }] });
export const safeNoteLink = (value) =>
  typeof value === 'string' &&
  (/^(https:\/\/|mailto:)/i.test(value) || /^crm-note:[\w-]{1,80}$/.test(value));
const nodes = new Set([
  'doc',
  'paragraph',
  'text',
  'heading',
  'bulletList',
  'orderedList',
  'listItem',
  'taskList',
  'taskItem',
  'blockquote',
  'codeBlock',
  'hardBreak',
  'horizontalRule',
  'table',
  'tableRow',
  'tableCell',
  'tableHeader',
  'image',
  'details',
  'detailsSummary',
  'detailsContent',
]);
const marks = new Set(['bold', 'italic', 'strike', 'code', 'underline', 'highlight', 'link']);
export function normalizeNoteDoc(doc) {
  if (!doc || doc.type !== 'doc' || JSON.stringify(doc).length > 600000)
    throw new Error('Нотатка завелика або має невідомий формат.');
  let count = 0;
  const visit = (node, depth = 0) => {
    if (++count > 15000 || depth > 30 || !nodes.has(node?.type))
      throw new Error('Непідтримуваний елемент нотатки.');
    const out = { type: node.type };
    if (node.type === 'text') {
      if (typeof node.text !== 'string') throw new Error('Некоректний текст.');
      out.text = node.text;
    }
    if (node.content) {
      if (!Array.isArray(node.content)) throw new Error('Некоректний вміст.');
      out.content = node.content.map((n) => visit(n, depth + 1));
    }
    const a = node.attrs || {};
    if (node.type === 'heading') out.attrs = { level: Math.min(6, Math.max(1, Number(a.level) || 1)) };
    if (node.type === 'orderedList') out.attrs = { start: Math.max(1, Number(a.start) || 1) };
    if (node.type === 'taskItem') out.attrs = { checked: a.checked === true };
    if (node.type === 'codeBlock') out.attrs = { language: String(a.language || '').slice(0, 40) };
    if (node.type === 'details') out.attrs = { open: a.open === true };
    if (['tableCell', 'tableHeader'].includes(node.type))
      out.attrs = {
        colspan: Math.min(20, Math.max(1, Number(a.colspan) || 1)),
        rowspan: Math.min(20, Math.max(1, Number(a.rowspan) || 1)),
        colwidth: null,
      };
    if (node.type === 'image') {
      if (!/^crm-note-file:[a-f0-9-]{36}$/.test(a.src || ''))
        throw new Error('Зображення має бути вкладенням CRM.');
      out.attrs = { src: a.src, alt: String(a.alt || '').slice(0, 200), title: null };
    }
    if (node.marks) {
      if (!Array.isArray(node.marks)) throw new Error('Некоректне форматування.');
      out.marks = node.marks.map((m) => {
        if (!marks.has(m.type)) throw new Error('Непідтримуване форматування.');
        if (m.type === 'link') {
          if (!safeNoteLink(m.attrs?.href))
            throw new Error('Дозволені HTTPS-посилання, пошта та посилання на нотатки.');
          return {
            type: 'link',
            attrs: { href: m.attrs.href, target: null, rel: 'noopener noreferrer' },
          };
        }
        return { type: m.type };
      });
    }
    return out;
  };
  return visit(doc);
}
export function noteText(doc) {
  const result = [];
  const visit = (n) => {
    if (n.type === 'text') result.push(n.text);
    else {
      (n.content || []).forEach(visit);
      if (
        [
          'paragraph',
          'heading',
          'listItem',
          'taskItem',
          'codeBlock',
          'tableRow',
          'detailsSummary',
        ].includes(n.type)
      )
        result.push('\n');
    }
  };
  visit(doc || emptyNoteDoc());
  return result.join('').trim();
}
export function noteTags(doc, explicit = []) {
  const text = noteText(doc),
    found = [...text.matchAll(/(?:^|\s)#([\p{L}\p{N}_-]+(?:\/[\p{L}\p{N}_-]+)*)/gu)].map((m) => m[1]);
  return [
    ...new Set(
      [...explicit, ...found]
        .map((t) => String(t).replace(/^#/, '').trim())
        .filter((t) => /^[\p{L}\p{N}_-]+(?:\/[\p{L}\p{N}_-]+)*$/u.test(t)),
    ),
  ].slice(0, 50);
}
export function noteLinks(doc) {
  const ids = [];
  const visit = (n) => {
    for (const mark of n.marks || [])
      if (mark.type === 'link' && mark.attrs.href.startsWith('crm-note:'))
        ids.push(mark.attrs.href.slice(9));
    (n.content || []).forEach(visit);
  };
  visit(doc || emptyNoteDoc());
  return [...new Set(ids)];
}
export function noteTasks(doc) {
  let done = 0,
    total = 0;
  const visit = (n) => {
    if (n.type === 'taskItem') {
      total++;
      if (n.attrs?.checked) done++;
    }
    (n.content || []).forEach(visit);
  };
  visit(doc || emptyNoteDoc());
  return { done, total };
}
export function noteHTML(doc, images = {}) {
  const render = (n) => {
    let text = n.type === 'text' ? escape(n.text) : (n.content || []).map(render).join('');
    for (const m of n.marks || []) {
      const tag = {
        bold: 'strong',
        italic: 'em',
        strike: 's',
        code: 'code',
        underline: 'u',
        highlight: 'mark',
      }[m.type];
      if (tag) text = `<${tag}>${text}</${tag}>`;
      else if (m.type === 'link' && safeNoteLink(m.attrs?.href))
        text = `<a href="${escape(m.attrs.href)}">${text}</a>`;
    }
    const tag = {
      paragraph: 'p',
      heading: 'h' + (n.attrs?.level || 1),
      bulletList: 'ul',
      orderedList: 'ol',
      listItem: 'li',
      taskList: 'ul',
      taskItem: 'li',
      blockquote: 'blockquote',
      table: 'table',
      tableRow: 'tr',
      tableCell: 'td',
      tableHeader: 'th',
      details: 'details',
      detailsSummary: 'summary',
      detailsContent: 'div',
    }[n.type];
    if (n.type === 'codeBlock') return `<pre><code>${text}</code></pre>`;
    if (n.type === 'hardBreak') return '<br>';
    if (n.type === 'horizontalRule') return '<hr>';
    if (n.type === 'image') {
      const src = images[n.attrs.src];
      return /^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/.test(src || '')
        ? `<img src="${src}" alt="${escape(n.attrs.alt)}">`
        : `<p>[Зображення: ${escape(n.attrs?.alt || 'вкладення')}]</p>`;
    }
    if (n.type === 'taskItem') text = (n.attrs?.checked ? '☑ ' : '☐ ') + text;
    return tag ? `<${tag}${n.type === 'details' ? ' open' : ''}>${text}</${tag}>` : text;
  };
  return render(normalizeNoteDoc(doc));
}
export const notePrintHTML = (note, images = {}) =>
  `<!doctype html><html lang="uk"><meta charset="utf-8"><title>${escape(note.title)}</title><style>body{font:14px -apple-system,Arial;line-height:1.65;margin:38px;color:#172e43}h1{font-size:25px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #cbd4de;padding:8px}pre{white-space:pre-wrap;background:#f4f6f8;padding:12px}blockquote{border-left:3px solid #7891ac;padding-left:15px}a{color:#1767b0}details>div{display:block}img{max-width:100%;height:auto}details{display:block}</style><h1>${escape(note.title)}</h1>${noteHTML(note.content, images)}</html>`;
