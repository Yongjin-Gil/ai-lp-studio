'use strict';
// 턴테이블의 세 줄 가사: 시각 파일이 올바르고, 완성한 노래의 가사 줄과 맞는지
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname, '..');
const times = JSON.parse(fs.readFileSync(path.join(ROOT, 'showcase/lyric-times.json'), 'utf8'));

test('줄 시각은 앞에서 뒤로만 가고, 끝이 시작보다 늦다', () => {
  for (const [album, tracks] of Object.entries(times)) for (const [no, t] of Object.entries(tracks)) {
    assert.ok(t.takeId, `${album} ${no}`);
    t.lines.forEach(([start, end], i) => {
      assert.ok(start >= 0 && end > start, `${album} ${no} ${i}번째 줄`);
      if (i) assert.ok(start > t.lines[i - 1][0], `${album} ${no} ${i}번째 줄 순서`);
    });
  }
});

test('사이트에 싣는 노래는 모두 시각이 있고 고른 버전·가사 줄 수와 같다', t => {
  const dir = path.join(ROOT, 'site/data');
  if (!fs.existsSync(dir)) return t.skip('site/ 없음');
  for (const f of fs.readdirSync(dir).filter(x => /^a-.*\.json$/.test(x))) {
    const a = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    for (const s of a.tracks) {
      const timed = times[a.id]?.[s.no];
      assert.ok(timed, `${a.title} ${s.title}`);
      assert.equal(timed.takeId, s.pick, s.title);
      assert.equal(timed.lines.length, s.lyricsText.split('\n').filter(x => x.trim() && !/^\[[^\]]*\]$/.test(x.trim())).length, s.title);
      const len = a.finished.tracks.find(x => x.no === s.no).seconds;
      assert.ok(timed.lines.at(-1)[1] <= len + .1, s.title);
    }
  }
});
