import test from 'node:test';
import assert from 'node:assert/strict';
import { parseGrid, parseLines, times } from '../src/lib/schedParse.ts';
test('times with and without AM/PM', () => { assert.deepEqual(times('8:00-9:30'), ['08:00', '09:30']); assert.deepEqual(times('1-2:30pm'), ['13:00', '14:30']); assert.deepEqual(times('11:00 - 1:00 PM'), ['11:00', '13:00']); });
test('list lines, day headings and exams', () => {
  const r = parseLines('Math MWF 8:00-9:00 Rm 204\nTuesday\nPhysics 1:00-2:30\nMidterm English Jan 12 9:00 AM', new Date(2026, 11, 30));
  assert.equal(r.filter(x => x.subject === 'Math').length, 3);
  assert.deepEqual([r[3].subject, r[3].day, r[3].start], ['Physics', 2, '13:00']);
  assert.deepEqual([r[4].kind, r[4].subject, r[4].date, r[4].type], ['exam', 'English', '2027-01-12', 'Midterm']);
});
test('table with day columns', () => {
  const w = (text, x, y) => ({ text, x, y });
  const r = parseGrid([w('Monday', 100, 10), w('Tuesday', 200, 10), w('Wednesday', 300, 10), w('8:00-9:00', 20, 50), w('Math', 102, 50), w('Art', 298, 52), w('10:00-11:00', 20, 90), w('PE', 200, 90)]);
  assert.deepEqual(r.map(x => [x.subject, x.day, x.start]).sort(), [['Art', 3, '08:00'], ['Math', 1, '08:00'], ['PE', 2, '10:00']]);
});
test('a lab room does not swallow the hour', () => {
  const r = parseLines('AP Lab 10:00 AM\nMath Rm 204 8:00-9:00', new Date(2026, 11, 30));
  assert.equal(r[0].start, '10:00');
  assert.deepEqual([r[1].room, r[1].start], ['Rm 204', '08:00']);
});
test('exam type is optional', () => {
  const r = parseLines('English Jan 12 9:00 AM', new Date(2026, 11, 30));
  assert.deepEqual([r[0].kind, r[0].subject, r[0].date, r[0].type], ['exam', 'English', '2027-01-12', '']);
});

import { parseTimetable } from '../src/lib/schedParse.ts';
// Mga linya ayon sa layout ng CpE timetable (araw sa kaliwa, oras sa itaas).
const L = (text, x0, x1, y) => ({ text, x0, x1, y });
test('timetable with days as rows and times as columns', () => {
  const lines = [
    L('Day', 60, 130, 190), L('7:00 – 10:30 AM', 190, 400, 190), L('10:00 – 11:30 AM', 630, 850, 190),
    L('Monday', 60, 140, 306), L('Tuesday', 55, 145, 464), L('Wednesday', 30, 170, 613), L('Thursday', 45, 155, 752), L('Friday', 50, 150, 895),
    // Monday
    L('CpE 03', 300, 400, 263), L('Object-Oriented Programming', 255, 545, 292), L('(7:00 AM – 10:00 AM)', 300, 500, 322), L('Lab-11', 350, 430, 351),
    L('PE 02', 720, 790, 263), L('PathFIT', 710, 780, 292), L('(10:00 AM – 12:00 PM)', 645, 840, 322), L('GYM/Audi', 700, 790, 351),
    L('EngMath 03', 1360, 1460, 263), L('Calculus 2', 1370, 1450, 292), L('(4:00 PM – 5:30 PM)', 1320, 1495, 322), L('CE-21', 1370, 1440, 351),
    // Tuesday
    L('EngMath 05', 240, 350, 411), L('Engineering', 240, 340, 440), L('Data Analysis', 235, 355, 466), L('(7:00 AM – 8:30 AM)', 200, 395, 493), L('CE-23', 260, 320, 520),
    L('EngPhys 01', 465, 570, 411), L('Physics for', 465, 565, 440), L('Engineers 1', 465, 565, 466), L('(8:30 AM – 10:00 AM)', 415, 600, 493), L('CSM-111 Lab', 470, 560, 520),
    L('CpE 04', 730, 800, 411), L('Discrete Mathematics', 680, 840, 440), L('(10:00 AM – 11:30 AM)', 650, 840, 480), L('CE-21', 725, 775, 510),
    L('GE 07', 1150, 1210, 411), L('Science, Technology', 1100, 1270, 438), L('and Society', 1130, 1240, 465), L('(3:00 PM – 5:00 PM)', 1100, 1270, 493), L('CE-23', 1160, 1220, 520),
    // Wednesday
    L('CpE 03', 300, 400, 572), L('Object-Oriented Programming', 255, 545, 600), L('(7:00 AM – 10:00 AM)', 300, 500, 630), L('Lab-11', 350, 430, 655),
    L('EngPhys 01', 790, 900, 572), L('Physics for Engineers 1', 740, 960, 600), L('(10:00 AM – 1:00 PM)', 740, 1000, 630), L('CSM-112', 800, 890, 655),
    // Thursday
    L('EngMath 05', 240, 350, 705), L('Engineering', 240, 340, 730), L('Data Analysis', 235, 355, 757), L('(7:00 AM – 8:30 AM)', 200, 395, 783), L('CE-23', 260, 320, 810),
    L('EngPhys 01', 465, 570, 705), L('Physics for', 465, 565, 730), L('Engineers 1', 465, 565, 757), L('(8:30 AM – 10:00 AM)', 415, 600, 783), L('CSM-111 Lab', 470, 560, 810),
    L('CpE 04', 730, 800, 716), L('Discrete Mathematics', 680, 840, 745), L('(10:00 AM – 11:30 AM)', 650, 840, 775), L('CE-21', 725, 775, 802),
    L('EngMath 03', 1360, 1460, 716), L('Calculus 2', 1370, 1450, 742), L('(4:00 PM – 5:30 PM)', 1320, 1495, 775), L('CE-21', 1370, 1440, 802),
    // Friday
    L('GE 07', 930, 1010, 850), L('Science, Technology', 880, 1050, 868), L('and Society', 910, 1020, 895), L('(1:00 PM – 2:00 PM)', 880, 1060, 920), L('VLE / ONLINE', 900, 1040, 940),
  ];
  const r = parseTimetable(lines);
  assert.equal(r.length, 14);
  const key = x => `${x.day}|${x.start}|${x.subject}`;
  assert.ok(r.some(x => key(x) === '1|07:00|CpE 03 Object-Oriented Programming' && x.end === '10:00' && x.room === 'Lab-11'));
  assert.ok(r.some(x => x.day === 2 && x.subject === 'EngPhys 01 Physics for Engineers 1' || (x.day === 2 && x.subject.startsWith('EngPhys 01 Physics for'))));
  assert.ok(r.some(x => x.day === 5 && x.subject.startsWith('GE 07') && x.start === '13:00' && x.room === 'VLE / ONLINE'));
  assert.ok(r.every(x => x.day >= 1 && x.day <= 5));
  assert.ok(!r.some(x => /^day$/i.test(x.subject)));
});
