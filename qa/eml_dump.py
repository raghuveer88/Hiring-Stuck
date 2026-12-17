# Decodes an .eml draft the tool wrote: prints headers, the text part, and saves the HTML part.
import sys, email
sys.stdout.reconfigure(encoding="utf-8")
from email import policy
path = sys.argv[1]
with open(path, 'rb') as f:
    msg = email.message_from_binary_file(f, policy=policy.default)
for k, v in msg.items():
    print(f'{k}: {v}')
for part in msg.walk():
    ct = part.get_content_type()
    if ct == 'text/plain':
        print('--- text/plain ---')
        print(part.get_content())
    elif ct == 'text/html':
        out = (sys.argv[2] if len(sys.argv) > 2 else path + '.html')
        with open(out, 'w', encoding='utf-8') as g:
            g.write(part.get_content())
        print('--- text/html saved to', out)
