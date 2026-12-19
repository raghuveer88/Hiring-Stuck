# Show the headers and plain-text body of .eml drafts: python qa/round-2/eml_show.py file.eml [...]
import sys, email
from email import policy
for p in sys.argv[1:]:
    m = email.message_from_bytes(open(p,'rb').read(), policy=policy.default)
    print('=====', p)
    for k, v in m.items():
        print(f'{k}: {v}')
    parts = list(m.walk())
    print('-- parts:', [(x.get_content_type(), x.get_content_charset()) for x in parts])
    body = m.get_body(preferencelist=('plain',))
    if body is not None:
        print('-- plain body:')
        print(body.get_content())
