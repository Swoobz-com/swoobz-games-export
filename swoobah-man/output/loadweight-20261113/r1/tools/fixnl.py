p = 'apply_r1.py'
s = open(p, 'rb').read().decode('utf-8').replace('\r\n', '\n')
bs = chr(92)
s = s.replace(bs + 'r' + bs + 'n', bs + 'n')
s = s.replace(".replace('" + bs + "n', '" + bs + "n')", '')
s = s.replace('(CRLF kept)', '(files are LF)')
open(p, 'wb').write(s.encode('utf-8'))
