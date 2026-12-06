import re, json, sys, collections
base = '/home/claude/madaqesh'
LETTERS = list('أبتثجحخدذرزسشصضطظعغفقكلمنهوي')
DIAC = re.compile('[ً-ْٰـ]')
def first(a):
    a = DIAC.sub('', a).strip()
    if a.startswith('ال') and len(a) > 3: a = a[2:]
    c = a[0]
    return 'أ' if c in 'أإآا' else c
bank = collections.OrderedDict((l, []) for l in LETTERS)
cur = None; bad = []
for n in range(1, 5):
    for ln, line in enumerate(open(f'{base}/bank/q{n}.txt', encoding='utf-8'), 1):
        line = line.strip()
        if not line: continue
        if line.startswith('##'):
            cur = line[2:].strip(); assert cur in bank, cur; continue
        parts = [p.strip() for p in line.split('|')]
        if len(parts) != 2 or not parts[0] or not parts[1]:
            bad.append((n, ln, 'format', line)); continue
        q, a = parts
        if first(a) != cur: bad.append((n, ln, 'letter '+cur, line)); continue
        if '...' in q and ' لا' in q: bad.append((n, ln, 'junk', line)); continue
        bank[cur].append([q, a])
for l in LETTERS:
    seen = collections.Counter(DIAC.sub('', a) for q, a in bank[l])
    d = [k for k, v in seen.items() if v > 1]
    if d: print('dup answers', l, d)
    qs = collections.Counter(q for q, a in bank[l])
    d = [k for k, v in qs.items() if v > 1]
    if d: print('dup questions', l, d)
for b in bad: print('BAD', b)
total = sum(len(v) for v in bank.values())
print('total', total, ' '.join(f'{l}:{len(bank[l])}' for l in LETTERS))
js = 'window.MDQ_BANK=' + json.dumps(bank, ensure_ascii=False, separators=(',', ':')) + ';\n'
open(f'{base}/questions.js', 'w', encoding='utf-8').write(js)
print('bytes', len(js.encode('utf-8')))
