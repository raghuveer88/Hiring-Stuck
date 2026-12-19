# Print the visible text of a downloaded report: python qa/round-2/report_text.py report.html
import sys, re, html
s = open(sys.argv[1], encoding='utf-8').read()
t = re.sub(r'<style.*?</style>', '', s, flags=re.S)
t = re.sub(r'<script.*?</script>', '[SCRIPT]', t, flags=re.S)
t = re.sub(r'<(br|/p|/div|/h\d|/tr|/li|/caption)[^>]*>', '\n', t)
t = re.sub(r'<[^>]+>', ' ', t)
t = html.unescape(t)
t = re.sub(r'[ \t]+', ' ', t)
print(re.sub(r'\n\s*\n+', '\n', t))
