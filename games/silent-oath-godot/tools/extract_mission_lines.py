#!/usr/bin/env python3
"""Pull every spoken line of missions 1-19 out of the browser build's missions.ts, in order, grouped by
mission and by scene (cutscene id or the nearest say() block), and match each to its ElevenLabs voice
file id in data/voice_lines.json. Writes data/mission_lines.json. Run from games/silent-oath-godot/."""
import json, re, os
SRC = '../silent-oath/src/missions.ts'
src = open(SRC, encoding='utf-8').read()
lines = json.load(open('data/voice_lines.json'))
by_text = {}
def norm(t): return re.sub(r'[\s\u2014\u2013\-—–…\.\,\!\?\'"’“”]+', ' ', t.lower()).strip()
for l in lines: by_text.setdefault(norm(l['text']), l['id'])
# split by mission method
mids = re.findall(r"\{ id: '(\w+)', title: ['\"]", src)
order = mids[:19]
out = {}
STR = r"""('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`)"""
def unq(s):
    s = s[1:-1]
    return s.replace("\\'", "'").replace('\\"', '"')
for mid in order:
    m = re.search(r'\n  (?:private )?%s\(ev: [^)]*\) \{' % mid, src)
    if not m: continue
    start = m.end()
    nxt = re.search(r'\n  (?:private )?\w+\(ev', src[start:])
    body = src[start: start + (nxt.start() if nxt else len(src))]
    scenes = []
    cur = {'scene': mid + '_lines', 'lines': []}
    pos = 0
    toks = []
    for mm in re.finditer(r"id: '(%s_\w+|\w+_(?:intro|outro|finale|reunion|arrival|debtor|ko))'" % mid[:6], body):
        toks.append((mm.start(), 'scene', mm.group(1)))
    for mm in re.finditer(r"who: %s,\s*text: %s" % (STR, STR), body):
        toks.append((mm.start(), 'line', unq(mm.group(1)), unq(mm.group(2))))
    for mm in re.finditer(r"\[%s,\s*%s\]" % (STR, STR), body):
        w, t = unq(mm.group(1)), unq(mm.group(2))
        if len(t) > 12 and ' ' in t and len(w) < 30:
            toks.append((mm.start(), 'line', w, t))
    toks.sort()
    for t in toks:
        if t[1] == 'scene':
            if cur['lines']: scenes.append(cur)
            cur = {'scene': t[2], 'lines': []}
        else:
            vid = by_text.get(norm(t[3]))
            cur['lines'].append({'who': t[2], 'text': t[3], 'voice': vid})
    if cur['lines']: scenes.append(cur)
    out[mid] = scenes
json.dump(out, open('data/mission_lines.json', 'w'), indent=1, ensure_ascii=False)
tot = sum(len(s['lines']) for v in out.values() for s in v)
voiced = sum(1 for v in out.values() for s in v for l in s['lines'] if l['voice'])
print('missions', len(out), 'lines', tot, 'voiced', voiced)
for k, v in out.items(): print(k, [(s['scene'], len(s['lines'])) for s in v])
