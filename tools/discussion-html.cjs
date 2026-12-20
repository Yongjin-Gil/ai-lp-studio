#!/usr/bin/env node
'use strict';
// docs/discussion.md → showcase/discussion.html ("만든 방법" 창에 넣는 조각). 문서를 고친 뒤 실행한다. build-showcase.cjs도 부른다.
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname, '..');
const inline = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
const cells = l => l.split('|').slice(1, -1).map(c => inline(c.trim()));
function block(text) {
  const rows = text.split('\n');
  if (rows[0].startsWith('|')) {
    const [head, , ...body] = rows.map(cells);
    // 세 칸짜리 표는 좁은 창에서 읽기 어려워 목록으로 바꾼다
    if (head.length === 3) return `<ol class="steps">${body.map(c => `<li><b>${c[0]}</b><br>${c[1]}<br>→ ${c[2]}</li>`).join('')}</ol>`;
    return `<table class="spec"><tr>${head.map(c => `<th>${c}</th>`).join('')}</tr>${body.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>`;
  }
  if (/^(- |\d+\. )/.test(rows[0])) return `<ul>${rows.map(r => `<li>${inline(r.replace(/^(- |\d+\. )/, ''))}</li>`).join('')}</ul>`;
  return `<p>${inline(rows.join(' '))}</p>`;
}
function convert(md) {
  const [, ...parts] = md.trim().split(/^## /m);
  return parts.map(p => {
    const [title, ...rest] = p.split('\n');
    const html = rest.join('\n').trim().split(/\n{2,}/).map(block).join('\n');
    return title === '요약' ? html : `<details><summary>${inline(title)}</summary>${html}</details>`;
  }).join('\n');
}
function write() { fs.writeFileSync(path.join(ROOT, 'showcase/discussion.html'), convert(fs.readFileSync(path.join(ROOT, 'docs/discussion.md'), 'utf8')) + '\n'); }
module.exports = {write};
if (require.main === module) write();
