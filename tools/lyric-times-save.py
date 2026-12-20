# tools/lyric-times.py의 결과 → showcase/lyric-times.json (턴테이블이 읽는 줄별 [시작, 끝] 초)
#   python3 tools/lyric-times-save.py times.json [times2.json …]
import json, os, sys
from statistics import median

# 첫 글자에는 앞의 쉬는 구간이 붙어 길어진다. 길면 글자가 끝나는 때에서 거꾸로 센다.
head = lambda t: t[1] if t[2] - t[1] <= .8 else t[2] - .4

def times(run):
    lines = [[t for t in x[3]] for x in run if not x[0].startswith('[')]
    starts, ends, guessed = [], [], 0
    for tokens in lines:
        text = [t for t in tokens if t[0].strip()]
        # 긴 전주 뒤의 첫 줄은 앞 글자들이 0초에 뭉친다. 제대로 잡힌 첫 글자에서 글자당 0.35초씩 거꾸로 센다.
        stuck = sum(len(t[0].strip()) for t in tokens if t[2] == 0)
        live = next((t for t in text if t[2] > 0), None)
        if stuck: guessed += 1
        starts.append(None if not live else head(live) - .35 * stuck if stuck else head(text[0]))
        ends.append(None if not live else min(text[-1][2], text[-1][1] + 4))
    gap = median(b - a for a, b in zip(starts, starts[1:]) if a is not None and b is not None)
    for i in reversed(range(len(starts) - 1)):  # 통째로 뭉친 줄은 다음 줄에서 보통 줄 간격만큼 앞
        if starts[i] is None and starts[i + 1] is not None: starts[i], ends[i] = starts[i + 1] - gap, starts[i + 1] - .3
    return starts, ends, guessed

out, skipped, total = {}, [], 0
for f in sys.argv[1:]:
    for r in json.load(open(f)):
        total += 1
        (a, e, guessed), (b, _, _) = times(r['runs'][0]), times(r['runs'][-1])
        name = r['title'][:16]
        # 순서가 뒤엉키거나, 첫 줄이 너무 늦거나, 줄이 한곳에 뭉치면 믿을 수 없다. 저장하지 않으면 화면은 가사만 보여 준다.
        if None in a or a[0] < 0 or a[0] > r['seconds'] * .35 or any(y - x < .4 for x, y in zip(a, a[1:])): skipped.append(name); continue
        far = [(i + 1, round(x, 1), round(y, 1)) for i, (x, y) in enumerate(zip(a, b)) if y is None or abs(x - y) > .6]
        print(f"{name:18} {len(a):3}줄 첫 줄 {a[0]:5.1f}초" + (f' (앞 {guessed}줄 추정)' if guessed else '') + (f' 두 번 잰 값이 다른 줄 {far}' if far else ''))
        out.setdefault(r['album'], {})[str(r['no'])] = {'takeId': r['takeId'], 'lines': [[round(x, 2), round(max(x + .3, y), 2)] for x, y in zip(a, e)]}
p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'showcase', 'lyric-times.json')
json.dump(out, open(p, 'w'), ensure_ascii=False, separators=(',', ':'))
print(f'저장 {total - len(skipped)}/{total}곡 · 가사만 보일 곡:', skipped or '없음')
