import json, os
from PIL import Image, ImageDraw, ImageFont
F = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
FB = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
def font(sz, b=False): return ImageFont.truetype(FB if b else F, sz)
OUT = '/home/claude/suite/img'; os.makedirs(OUT, exist_ok=True)
suite = []
def save(name, im, items):
    im.save(f'{OUT}/{name}.png'); suite.append({'file': f'{name}.png', 'expected': items})
def C(day, start, end, subject, room=''): return {'kind': 'class', 'day': day, 'date': '', 'start': start, 'end': end, 'subject': subject, 'room': room}
def E(date, start, end, subject, room='', type_=''): return {'kind': 'exam', 'day': 1, 'date': date, 'start': start, 'end': end, 'subject': subject, 'room': room, 'type': type_}
DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']
def t12(h0, m0=0):  # 24h -> '7:00 AM'
    h, m = int(h0), int(round((h0 - int(h0)) * 60)) or m0
    ap = 'AM' if h < 12 else 'PM'; hh = h if h <= 12 else h - 12; hh = 12 if hh == 0 else hh
    return f'{hh}:{m:02d} {ap}'
def rng(a, b): return f'{t12(a)} – {t12(b)}'
def hhmm(h0, m0=0):
    h, m = int(h0), int(round((h0 - int(h0)) * 60)) or m0
    return f'{h:02d}:{m:02d}'

# 1) Kopya ng CpE timetable (dayRows, merged cells, oras sa loob ng cell)
def dayrows_copy(name, slots, grid):
    W, H = 1500, 1000; im = Image.new('RGB', (W, H), 'white'); d = ImageDraw.Draw(im)
    d.rectangle([20, 20, W - 20, 130], fill=(20, 45, 85)); d.text((50, 45), 'CpE – Computer Engineering', font=font(42, True), fill='white'); d.text((50, 100), 'Weekly Class Timetable', font=font(24), fill='white')
    x0, y0, cw, rh = 160, 170, 220, 150
    d.rectangle([20, y0, x0, y0 + 60], fill=(20, 45, 85)); d.text((50, y0 + 18), 'Day', font=font(24, True), fill='white')
    for i, (a, b) in enumerate(slots):
        d.rectangle([x0 + i * cw, y0, x0 + (i + 1) * cw, y0 + 60], fill=(20, 45, 85)); d.text((x0 + i * cw + 10, y0 + 18), rng(a, b), font=font(20, True), fill='white')
    items = []
    for r, day in enumerate(DAYS):
        top = y0 + 60 + r * rh
        d.rectangle([20, top, x0, top + rh], fill=(240, 242, 246), outline=(120, 130, 150)); d.text((40, top + rh // 2 - 14), day, font=font(22, True), fill=(20, 30, 50))
        for (c0, c1, subj, (sa, sb), room) in grid.get(r, []):
            X0, X1 = x0 + c0 * cw, x0 + (c1 + 1) * cw
            d.rectangle([X0, top, X1, top + rh], fill=(220, 235, 255), outline=(120, 130, 150), width=2)
            cx = (X0 + X1) // 2
            lines = subj.split('\n') + [f'({rng(sa, sb)})'] + ([room] if room else [])
            yy = top + rh // 2 - len(lines) * 16
            for ln in lines:
                f = font(20, True) if ln == subj.split('\n')[0] else font(18)
                w = d.textlength(ln, font=f); d.text((cx - w / 2, yy), ln, font=f, fill=(20, 30, 50)); yy += 30
            items.append(C(r + 1, hhmm(sa), hhmm(sb), subj.replace('\n', ' '), room))
        for c in range(len(slots)):
            if not any(g[0] <= c <= g[1] for g in grid.get(r, [])):
                d.rectangle([x0 + c * cw, top, x0 + (c + 1) * cw, top + rh], outline=(120, 130, 150), width=2)
    save(name, im, items)

dayrows_copy('01_copy_cpe_merged_a', [(7, 8.5), (8.5, 10), (10, 11.5), (13, 15), (15, 17)], {
    0: [(0, 0, 'CpE 101\nProgramming', (7, 8.5), ''), (1, 1, 'CpE 101\nProgramming', (8.5, 10), ''), (2, 2, 'PE 02\nPathFit', (10, 11.5), ''), (4, 4, 'Calculus 1', (15, 17), '')],
    1: [(0, 0, 'EngMath 1', (7, 8.5), ''), (1, 1, 'Physics 1 Lab', (8.5, 10), ''), (2, 2, 'Discrete Math', (10, 11.5), ''), (4, 4, 'GE 07', (15, 17), '')],
    2: [(0, 0, 'Object-Oriented Programming', (7, 10), 'Lab-11')],
    3: [(0, 0, 'Physics 1', (10, 13), 'CSM-112')],
    4: [(3, 3, 'GE 07\nScience, Technology and Society', (13, 14), 'ONLINE')],
})

# 2) Kopya ng CpE timetable, ibang subjects at oras (dayRows, merged + single)
dayrows_copy('02_copy_cpe_merged_b', [(7, 9), (9, 10.5), (10.5, 12), (13, 14), (15, 17)], {
    0: [(0, 1, 'CpE 201\nData Structures', (7, 10), 'Lab-2'), (2, 2, 'PE 04\nPathFit', (10.5, 12), 'GYM')],
    1: [(0, 0, 'EngMath 2', (7, 9), 'CE-31'), (1, 1, 'Physics 2', (9, 10.5), 'CSM-201'), (2, 2, 'Networks', (10.5, 12), 'CE-31')],
    2: [(0, 1, 'CpE 201\nData Structures', (7, 10), 'Lab-2')],
    3: [(0, 0, 'EngMath 2', (7, 9), 'CE-31'), (4, 4, 'Thesis 1', (15, 17), 'CE-40')],
    4: [(3, 3, 'GE 09\nEthics', (13, 14), 'ONLINE')],
})

# 3) Grid na day columns, time rows (parang sample 02)
def daycols(name, times, grid, title):
    W, H = 1400, 900; im = Image.new('RGB', (W, H), 'white'); d = ImageDraw.Draw(im)
    d.rectangle([20, 20, W - 20, 120], fill=(20, 45, 85)); d.text((50, 40), title, font=font(40, True), fill='white')
    x0, y0, cw, rh = 240, 150, 220, 120
    d.rectangle([20, y0, x0, y0 + 50], fill=(20, 45, 85)); d.text((40, y0 + 12), 'Time', font=font(22, True), fill='white')
    for i, dn in enumerate(DAYS):
        d.rectangle([x0 + i * cw, y0, x0 + (i + 1) * cw, y0 + 50], fill=(20, 45, 85)); d.text((x0 + i * cw + 12, y0 + 12), dn, font=font(22, True), fill='white')
    items = []
    for r, (a, b) in enumerate(times):
        top = y0 + 50 + r * rh
        d.rectangle([20, top, x0, top + rh], fill=(240, 242, 246), outline=(120, 130, 150)); d.text((30, top + rh // 2 - 12), rng(a, b), font=font(20, True), fill=(20, 30, 50))
        for c in range(5):
            d.rectangle([x0 + c * cw, top, x0 + (c + 1) * cw, top + rh], outline=(120, 130, 150), width=2)
        for c, subj, room in grid.get(r, []):
            cx = x0 + c * cw + cw // 2
            lines = subj.split('\n') + ([room] if room else [])
            yy = top + rh // 2 - len(lines) * 15
            for ln in lines:
                f = font(20, True) if ln == subj.split('\n')[0] else font(18)
                w = d.textlength(ln, font=f); d.text((cx - w / 2, yy), ln, font=f, fill=(20, 30, 50)); yy += 28
            items.append(C(c + 1, hhmm(a), hhmm(b), subj.replace('\n', ' '), room))
    save(name, im, items)
daycols('03_daycols_a', [(7, 9), (9, 11), (11, 13), (13, 15), (15, 17)], {
    0: [(0, 'Math 101', ''), (1, 'CS 101', ''), (2, 'Chemistry', ''), (3, 'Programming', '')],
    1: [(0, 'Physics 1', 'R201'), (1, 'Math 102', 'R202'), (2, 'English 1', 'R203'), (3, 'Lab 1', 'LAB-1'), (4, 'GE 07', 'ONLINE')],
    2: [(0, 'Math 101', ''), (1, 'Physics 1', ''), (2, 'Chemistry', '')],
    3: [(0, 'Chemistry', ''), (1, 'CS 101', ''), (3, 'Lab 1', 'LAB-1'), (4, 'GE 07', 'ONLINE')],
    4: [(0, 'PE 01', ''), (1, 'NSTP', '')],
}, 'Weekly Schedule')

# 4) Plain list, iba-ibang format ng room
def plainlist(name, rows, title):
    W = 1400; H = 140 + 100 * len(rows); im = Image.new('RGB', (W, H), 'white'); d = ImageDraw.Draw(im)
    d.rectangle([20, 20, W - 20, 120], fill=(20, 45, 85)); d.text((50, 45), title, font=font(40, True), fill='white')
    items = []
    for i, (dn, a, b, subj, room, txt) in enumerate(rows):
        top = 150 + i * 100
        d.rounded_rectangle([40, top, W - 40, top + 80], radius=14, outline=(120, 130, 150), width=2)
        d.text((70, top + 25), f'{i + 1}.  {txt}', font=font(24), fill=(20, 30, 50))
        items.append(C(dn, hhmm(a), hhmm(b), subj, room))
    save(name, im, items)
plainlist('04_list_rooms', [
    (1, 7, 9.5, 'Calculus 1', 'CE-21', 'MONDAY | 7:00 AM – 9:30 AM | Calculus 1 | Room CE-21'),
    (1, 10, 12, 'Physics 1', 'CSM-111', 'MONDAY | 10:00 AM – 12:00 PM | Physics 1 | CSM-111'),
    (2, 8.5, 10, 'Data Structures', 'Lab 2', 'TUE | 8:30–10:00 | Data Structures | Lab 2'),
    (4, 13, 15, 'Discrete Mathematics', 'CE-23', 'THU | 1:00 PM to 3:00 PM | Discrete Mathematics | CE-23'),
    (5, 7, 9, 'Object-Oriented Programming', 'Lab-11', 'WEDNESDAY | 7:00–9:00 AM | Object-Oriented Programming | Lab-11'),
    (6, 13, 15, 'Science, Technology and Society', 'ONLINE', 'FRI | 1:00 PM – 3:00 PM | Science, Technology and Society | ONLINE'),
], 'Class Schedule')

# 5) Exam table
def examtable(name, rows, title):
    W = 1400; H = 200 + 110 * len(rows); im = Image.new('RGB', (W, H), 'white'); d = ImageDraw.Draw(im)
    d.rectangle([20, 20, W - 20, 120], fill=(20, 45, 85)); d.text((50, 45), title, font=font(40, True), fill='white')
    heads = ['Exam Date', 'Time', 'Subject', 'Exam Type', 'Room']; xs = [40, 330, 560, 960, 1180, 1370]
    for i, h in enumerate(heads):
        d.rectangle([xs[i], 140, xs[i + 1], 200], fill=(20, 45, 85), outline='white'); d.text((xs[i] + 10, 155), h, font=font(22, True), fill='white')
    items = []
    for r, (dt, dtxt, a, b, timetxt, subj, typ, room) in enumerate(rows):
        top = 200 + r * 110
        vals = [dtxt, timetxt, subj, typ, room]
        for i, v in enumerate(vals):
            d.rectangle([xs[i], top, xs[i + 1], top + 110], outline=(120, 130, 150), width=2); d.text((xs[i] + 12, top + 40), v, font=font(22), fill=(20, 30, 50))
        items.append(E(dt, hhmm(a), hhmm(b), subj, room, typ))
    save(name, im, items)
examtable('05_exam_table_a', [
    ('2027-01-12', 'Jan 12, 2027', 8, 10, '8:00–10:00 AM', 'Calculus 1', 'Midterm', 'CE-21'),
    ('2027-01-14', 'January 14, 2027', 13, 15, '1:00 PM - 3:00 PM', 'Physics for Engineers', 'Prelim', 'CSM-111'),
    ('2027-01-18', '01/18/2027', 7, 9, '0700-0900', 'Discrete Mathematics', 'Quiz 2', 'CE-23'),
    ('2027-01-20', 'Jan. 20, 2027', 13, 15, '13:00-15:00', 'Programming 1', 'Finals', 'Lab-11'),
], 'Examination Schedule')
examtable('06_exam_table_b', [
    ('2027-02-03', 'Feb 3, 2027', 9, 11, '9:00–11:00 AM', 'Statistics', 'Midterm', 'R101'),
    ('2027-02-05', 'February 5, 2027', 14, 16, '2:00 PM to 4:00 PM', 'Ethics', 'Quiz 1', 'R102'),
    ('2027-02-09', '02/09/2027', 7.5, 9, '0730-0900', 'Networks', 'Final Exam', 'CE-31'),
], 'Exams - Term 2')

# 6) Mobile cards
def cards(name, rows, title):
    W = 1200; H = 160 + 120 * len(rows); im = Image.new('RGB', (W, H), 'white'); d = ImageDraw.Draw(im)
    d.rectangle([20, 20, W - 20, 120], fill=(20, 45, 85)); d.text((50, 45), title, font=font(40, True), fill='white')
    items = []
    for i, (dn, a, b, subj, room) in enumerate(rows):
        top = 150 + i * 118
        d.rounded_rectangle([40, top, W - 40, top + 100], radius=18, outline=(170, 180, 200), width=2)
        d.rounded_rectangle([60, top + 22, 200, top + 78], radius=12, fill=(220, 235, 255)); d.text((90, top + 36), dn[:3].upper(), font=font(22, True), fill=(20, 30, 50))
        d.text((230, top + 20), subj, font=font(24, True), fill=(20, 30, 50))
        d.text((230, top + 58), f'{hhmm(a)}–{hhmm(b)}  •  {room}', font=font(20), fill=(70, 80, 100))
        items.append(C(dn_idx(dn), hhmm(a), hhmm(b), subj, room))
    save(name, im, items)
def dn_idx(abbr): return ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].index(abbr.lower()[:3])
cards('07_cards_a', [
    ('MON', 7, 9, 'Calculus 1', 'CE-21'), ('TUE', 9, 11, 'Physics 1', 'CSM-111'), ('TUE', 13, 15, 'Discrete Mathematics', 'CE-23'),
    ('WED', 7, 10, 'Object-Oriented Programming', 'Lab-11'), ('THU', 10, 11.5, 'Engineering Data Analysis', 'CE-22'), ('FRI', 13, 15, 'Science, Technology and Society', 'ONLINE'),
], 'My Class Schedule')

# 7) Spreadsheet na dated
def sheet(name, rows, title):
    W = 1400; H = 200 + 110 * len(rows); im = Image.new('RGB', (W, H), 'white'); d = ImageDraw.Draw(im)
    d.rectangle([20, 20, W - 20, 120], fill=(20, 45, 85)); d.text((50, 45), title, font=font(40, True), fill='white')
    heads = ['Date', 'Day', 'Subject', 'Time', 'Room']; xs = [40, 290, 400, 760, 1080, 1370]
    for i, h in enumerate(heads):
        d.rectangle([xs[i], 140, xs[i + 1], 200], fill=(20, 45, 85), outline='white'); d.text((xs[i] + 10, 155), h, font=font(22, True), fill='white')
    items = []
    for r, (dt, dtxt, dn, subj, a, b, timetxt, room) in enumerate(rows):
        top = 200 + r * 110
        for i, v in enumerate([dtxt, dn, subj, timetxt, room]):
            d.rectangle([xs[i], top, xs[i + 1], top + 110], outline=(120, 130, 150), width=2); d.text((xs[i] + 12, top + 40), v, font=font(22), fill=(20, 30, 50))
        items.append(E(dt, hhmm(a), hhmm(b), subj, room) if dt else C(dn_idx(dn), hhmm(a), hhmm(b), subj, room))
    save(name, im, items)
sheet('08_sheet_dated', [
    ('2027-01-11', '01/11/27', 'Mon', 'Math 101', 7, 9, '7–9 AM', 'R101'),
    ('2027-01-11', '01/11/27', 'Mon', 'CS 101', 13, 15, '1–3 PM', 'R102'),
    ('2027-01-12', '01/12/27', 'Tue', 'Physics', 9, 11, '0900–1100', 'R103'),
    ('2027-01-13', '01/13/27', 'Wed', 'Chemistry', 13, 15, '13:00–15:00', 'Lab 1'),
    ('2027-01-15', '01/15/27', 'Fri', 'GE 07', 7, 9, '7 to 9 AM', 'ONLINE'),
], 'Compact Spreadsheet Export')

# 8) Filipino abbreviations
def plainlist_fil(name, rows, title):
    W = 1400; H = 200 + 105 * len(rows); im = Image.new('RGB', (W, H), 'white'); d = ImageDraw.Draw(im)
    d.rectangle([20, 20, W - 20, 120], fill=(20, 45, 85)); d.text((50, 45), title, font=font(40, True), fill='white')
    heads = ['Araw / Day', 'Oras / Time', 'Asignatura / Subject', 'Silid / Room']; xs = [40, 330, 620, 1080, 1370]
    for i, h in enumerate(heads):
        d.rectangle([xs[i], 140, xs[i + 1], 195], fill=(20, 45, 85), outline='white'); d.text((xs[i] + 10, 155), h, font=font(20, True), fill='white')
    items = []
    for r, (dnames, dayl, oras, subj, room, a, b) in enumerate(rows):
        top = 195 + r * 105
        for i, v in enumerate([dnames, oras, subj, room]):
            d.rectangle([xs[i], top, xs[i + 1], top + 105], outline=(120, 130, 150), width=2); d.text((xs[i] + 12, top + 38), v, font=font(20), fill=(20, 30, 50))
        for dd in dayl: items.append(C(dd, hhmm(a), hhmm(b), subj, room))
    save(name, im, items)
plainlist_fil('09_fil_a', [
    ('Lunes', [1], '7:00–9:30 AM', 'Matematika', 'A101', 7, 9.5),
    ('Martes', [2], '0700–0930', 'Pisika', 'A102', 7, 9.5),
    ('Miyerkules', [3], '1 to 3 PM', 'Kimika', 'B201', 13, 15),
    ('Huwebes', [4], '13:00–15:00', 'Informatics', 'B202', 13, 15),
    ('Lunes, Miyerkules, Biyernes', [1, 3, 5], '8:30–10:00 AM', 'Programming', 'Lab-1', 8.5, 10),
    ('Martes, Huwebes', [2, 4], '3:00–5:00 PM', 'Discrete Math', 'CE-23', 15, 17),
], 'Iskedyul ng Klase')

# 9) Irregular merged list (oras sa loob ng cell)
def merged(name, rows, title):
    W = 1400; H = 200 + 120 * len(rows); im = Image.new('RGB', (W, H), 'white'); d = ImageDraw.Draw(im)
    d.rectangle([20, 20, W - 20, 120], fill=(20, 45, 85)); d.text((50, 45), title, font=font(40, True), fill='white')
    items = []
    for r, (dn, a, b, subj, room, x0, x1) in enumerate(rows):
        top = 150 + r * 120
        d.rectangle([x0, top, x1, top + 105], fill=(220, 235, 255), outline=(120, 130, 150), width=2)
        d.text((x0 + 18, top + 18), subj, font=font(22, True), fill=(20, 30, 50))
        d.text((x0 + 18, top + 55), f'{t12(a)}–{t12(b)}' + (f'  •  {room}' if room else ''), font=font(20), fill=(20, 30, 50))
        items.append(C(dn, hhmm(a), hhmm(b), subj, room))
    save(name, im, items)
merged('10_merged_irregular_a', [
    (1, 7, 12, 'Computer Engineering', '', 40, 900), (1, 13, 15, 'Physics', '', 920, 1360),
    (2, 7, 10, 'Math 101', '', 40, 560), (2, 10, 17, 'Programming Lab', '', 580, 1360),
    (3, 7, 17, 'Research Methods', '', 40, 1360),
], 'Department Timetable')

json.dump(suite, open('/home/claude/suite/suite.json', 'w'), indent=1, ensure_ascii=False)
print('images', len(suite), 'items', sum(len(s['expected']) for s in suite))
