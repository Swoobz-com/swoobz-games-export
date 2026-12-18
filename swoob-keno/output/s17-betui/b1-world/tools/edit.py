"""B1 exact-string editor that keeps the file's own line endings. from edit import edit; edit(path, [(old, new), ...])"""
def edit(p, pairs):
    s = open(p, encoding='utf8', newline='').read(); eol = '\r\n' if '\r\n' in s else '\n'
    for a, b in pairs:
        a2, b2 = a.replace('\n', eol), b.replace('\n', eol)
        assert s.count(a2) == 1, (p, a[:80], s.count(a2)); s = s.replace(a2, b2)
    open(p, 'w', encoding='utf8', newline='').write(s); print('ok', p)
