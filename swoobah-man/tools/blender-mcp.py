"""blender-mcp.py -- talk to the Blender MCP addon socket (127.0.0.1:9876) directly from Claude Code.

    python tools/blender-mcp.py info                      # get_scene_info
    python tools/blender-mcp.py run <script.py>           # execute_code with the file's contents
    python tools/blender-mcp.py code "<python one-liner>"

Same wire protocol the Claude-app MCP server uses: one JSON object {type, params} per request,
one JSON object {status, result|message} back. The addon runs the code on Blender's main thread
inside Tim's OPEN Blender session, so anything built here appears live in his viewport.
Written 2026-09-05 (docs/BLENDER-3D-BRIEF.md).
"""
import sys, json, socket

HOST, PORT = '127.0.0.1', 9876


def send(cmd, params=None, timeout=120):
    s = socket.create_connection((HOST, PORT), timeout=timeout)
    s.sendall(json.dumps({'type': cmd, 'params': params or {}}).encode('utf-8'))
    buf = b''
    while True:
        chunk = s.recv(65536)
        if not chunk:
            break
        buf += chunk
        try:
            return json.loads(buf.decode('utf-8'))
        except json.JSONDecodeError:
            continue
    s.close()
    return json.loads(buf.decode('utf-8'))


def run_code(code):
    r = send('execute_code', {'code': code})
    if r.get('status') != 'success':
        print('ERROR:', r.get('message'), file=sys.stderr)
        sys.exit(1)
    res = r.get('result', {})
    out = res.get('result') if isinstance(res, dict) else res
    print(out if out is not None else json.dumps(res)[:4000])


if __name__ == '__main__':
    what = sys.argv[1]
    if what == 'info':
        print(json.dumps(send('get_scene_info'), indent=1)[:4000])
    elif what == 'run':
        run_code(open(sys.argv[2], encoding='utf-8').read())
    elif what == 'code':
        run_code(sys.argv[2])
