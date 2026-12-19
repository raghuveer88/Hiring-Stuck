# Build a steps.json from a small Python list, with the helper JS snippets inlined.
# usage: python qa/round-2/mk.py out.json "<python expression giving a list>"
import json, sys
CONTROLS = open('out/qa-2/controls.js').read()
SETUP = [{"do":"type","selector":"#setup-name","value":"Pat Office"},
         {"do":"type","selector":"#setup-email","value":"pat@acme-homes.test"},
         {"do":"type","selector":"#setup-company","value":"Acme Home Services"},
         {"do":"click","selector":"[data-action=setup-save]"}]
def TEXT(sel='main', a=0, b=6000):
    return {"do":"eval","js":"(document.querySelector(%s)||{innerText:'(none)'}).innerText.slice(%d,%d)" % (json.dumps(sel), a, b)}
def TEXTALL(sel='main', size=6000, parts=6):
    return [TEXT(sel, i*size, (i+1)*size) for i in range(parts)]
steps = eval(sys.argv[2])
json.dump(steps, open(sys.argv[1],'w'), indent=1)
