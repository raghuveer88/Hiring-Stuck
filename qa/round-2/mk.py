# Build a steps.json from a small Python list, with the helper JS snippets inlined.
# usage: python qa/round-2/mk.py out.json "<python expression giving a list>"
import json, sys
CONTROLS = open('qa/round-2/controls.js').read()
SETUP = [{"do":"type","selector":"#setup-name","value":"Pat Office"},
         {"do":"type","selector":"#setup-email","value":"pat@acme-homes.test"},
         {"do":"type","selector":"#setup-company","value":"Acme Home Services"},
         {"do":"click","selector":"[data-action=setup-save]"}]
DATE30 = [{"do":"click","selector":"button.link[data-action=date-edit]"},
          {"do":"type","selector":"#as-of-input","value":"2026-11-30"},
          {"do":"click","selector":"[data-action=date-use]"},{"do":"wait","ms":300}]
def DATE(iso):
    return [{"do":"click","selector":"button.link[data-action=date-edit]"},
            {"do":"eval","js":"(()=>{const i=document.querySelector('#as-of-input'); i.value=%s; i.dispatchEvent(new Event('input',{bubbles:true})); i.dispatchEvent(new Event('change',{bubbles:true})); return i.value})()" % json.dumps(iso)},
            {"do":"click","selector":"[data-action=date-use]"},{"do":"wait","ms":300}]
EMAILS = [{"do":"type","selector":"#list-email-0","value":"dana.wu@acme-homes.test"},
          {"do":"type","selector":"#list-email-1","value":"mike.torres@acme-homes.test"},
          {"do":"click","selector":"[data-action=check-save-emails]"},{"do":"wait","ms":300}]
def SET(sel, val):
    return {"do":"eval","js":"(()=>{const i=document.querySelector(%s); if(!i) return 'NO FIELD %s'; i.focus(); i.value=%s; i.dispatchEvent(new Event('input',{bubbles:true})); i.dispatchEvent(new Event('change',{bubbles:true})); i.blur(); return i.value})()" % (json.dumps(sel), sel.replace("'",""), json.dumps(val))}
def TICK(sel, on):
    return {"do":"eval","js":"(()=>{const i=document.querySelector(%s); if(!i) return 'NO BOX'; if(i.checked!==%s){i.click()} return i.checked})()" % (json.dumps(sel), 'true' if on else 'false')}
SAVE = [{"do":"click","selector":"[data-action=settings-save]"},{"do":"wait","ms":400},
        {"do":"eval","js":"(document.body.innerText.match(/(These settings weren.t saved[^]*?)(\\n\\n|$)/)||['saved?'])[0].slice(0,300)"}]
TOSET = [{"do":"click","selector":"[data-screen=settings]"},{"do":"wait","ms":300}]
TOADV = [{"do":"click","selector":"[data-screen=settings]"},{"do":"wait","ms":200},{"do":"click","selector":"[data-screen=advanced]"},{"do":"wait","ms":300}]
LEAVE = [{"do":"click","selector":"[data-action=leave-settings]"},{"do":"wait","ms":300}]
def RUN(path, iso="2026-11-30"):
    return [{"do":"file","path":path},{"do":"wait","ms":600}] + DATE(iso) + [{"do":"click","selector":"[data-action=check-next]"},{"do":"wait","ms":500},{"do":"click","selector":"[data-action=download-spreadsheet]"},{"do":"wait","ms":1200}]
def TEXT(sel='main', a=0, b=6000):
    return {"do":"eval","js":"(document.querySelector(%s)||{innerText:'(none)'}).innerText.slice(%d,%d)" % (json.dumps(sel), a, b)}
def TEXTALL(sel='main', size=6000, parts=6):
    return [TEXT(sel, i*size, (i+1)*size) for i in range(parts)]
steps = eval(sys.argv[2])
json.dump(steps, open(sys.argv[1],'w'), indent=1)
