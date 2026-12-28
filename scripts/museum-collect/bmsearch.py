import sys, bm
out = open(sys.argv[1], 'w', encoding='utf8')
for q in sys.argv[2:]:
    out.write('== ' + q + '\n'); out.flush()
    try:
        for i, t in bm.search(q, 7): out.write(f'{i} | {t[:150]}\n')
    except Exception as e: out.write(f'ERR {e}\n')
    out.flush()
