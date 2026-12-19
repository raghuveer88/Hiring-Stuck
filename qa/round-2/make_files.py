# Makes the QA round 2 test files from the sample, into out/qa-2/files/.
#   python qa/round-2/make_files.py
# Each file is small and named for what it tests. Made-up names and addresses only.
import csv, io, os, random

SRC = 'samples/discovered-sample.csv'
OUT = 'out/qa-2/files'
os.makedirs(OUT, exist_ok=True)
raw = open(SRC, encoding='utf-8').read()
rows = list(csv.reader(io.StringIO(raw)))
HEAD, DATA = rows[0], rows[1:]


def write(name, head, data, enc='utf-8', nl='\n', delim=',', bom=False, trailing_nl=True):
    buf = io.StringIO()
    w = csv.writer(buf, delimiter=delim, lineterminator=nl)
    if head is not None:
        w.writerow(head)
    w.writerows(data)
    text = buf.getvalue()
    if not trailing_nl:
        text = text[:-len(nl)]
    data_bytes = text.encode(enc)
    if bom:
        data_bytes = '\ufeff'.encode(enc) + data_bytes if enc.startswith('utf-16') else b'\xef\xbb\xbf' + data_bytes
    open(os.path.join(OUT, name), 'wb').write(data_bytes)


def row(name, email, job, mgr, status, date, score=''):
    return [name, email, job, mgr, status, date, score]


# --- R3: a colleague's second export the same morning --------------------------
second = [r[:] for r in DATA]
second[0][4], second[0][5] = 'Offer Sent', '2026-11-30'         # Kai Lopez moved on (Dana)
second.append(row('Zoe Park', 'zoe.park@example.com', 'Office Assistant', 'Dana Wu', 'New candidate', '2026-11-20'))
write('second-export-same-morning.csv', HEAD, second)
# the same data, only the row order changed (a re-export sorted differently)
reordered = DATA[::-1]
write('same-data-reordered.csv', HEAD, reordered)
# byte-for-byte the same, another name
import shutil; shutil.copyfile(SRC, os.path.join(OUT, 'discovered-sample (1).csv'))
# the same rows with Windows line endings
write('sample-crlf.csv', HEAD, DATA, nl='\r\n')
# second export where only Mike's candidates changed
mike = [r[:] for r in DATA]
mike[1][5] = '2026-11-29'  # Lena Lee (Mike) now has a date
write('second-export-mike-only.csv', HEAD, mike)

# --- week 2 and week 3 -------------------------------------------------------------
def shift(d, days):
    import datetime as dt, re
    m = re.fullmatch(r'(\d{4})-(\d{2})-(\d{2})', d)
    if not m:
        return d
    x = dt.date(int(m[1]), int(m[2]), int(m[3])) + dt.timedelta(days=days)
    return x.isoformat()

week2 = [row(r[0], r[1], r[2], r[3], r[4], shift(r[5], 7), r[6]) for r in DATA if r[5][:4] == '2026' and '-' in r[5]]
write('week2-export.csv', HEAD, week2)
week3 = [r[:] for r in week2]
week3.append(row('Omar Haddad', 'omar.haddad@example.com', 'Roofer', 'Lee Chang', 'New candidate', '2026-12-01'))
week3.append(row('Ines Ruiz', 'ines.ruiz@example.com', 'Roofer', 'Lee Chang', 'Phone Screen', '2026-12-10'))
write('week3-new-manager-new-status.csv', HEAD, week3)

print('wrote', len(os.listdir(OUT)), 'files to', OUT)

# --- R3a: a second export where Dana has three new stuck candidates ---------------
more = [r[:] for r in DATA]
more += [row('Yara Bell', 'yara.bell@example.com', 'Office Assistant', 'Dana Wu', 'Offer Sent', '2026-11-12'),
         row('Xavi Cole', 'xavi.cole@example.com', 'Customer Service Rep', 'Dana Wu', 'Interview Scheduled', '2026-11-13'),
         row('Wren Diaz', 'wren.diaz@example.com', 'Office Assistant', 'Dana Wu', 'Assessment Completed', '2026-11-14')]
write('second-export-3-new-for-dana.csv', HEAD, more)
print('wrote R3a file')
