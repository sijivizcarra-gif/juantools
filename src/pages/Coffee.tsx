import { useMemo, useState, type FormEvent } from 'react';
import TiredJuan from '../components/TiredJuan';
import { qrMatrix } from '../lib/qr';
import { MAX_AMOUNT, MY_QR, PAYEE, withAmount } from '../lib/qrph';

const path = (grid: boolean[][]) => grid.map((row, y) => row.map((dark, x) => (dark ? `M${x + 4} ${y + 4}h1v1h-1z` : '')).join('')).join('');

/** A PNG with a white border, the amount and the name, ready for the GCash scanner. */
function save(grid: boolean[][], label: string) {
  const unit = 12, side = (grid.length + 8) * unit;
  const canvas = document.createElement('canvas');
  canvas.width = side; canvas.height = side + 90;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#fff'; c.fillRect(0, 0, canvas.width, canvas.height);
  c.fillStyle = '#000';
  grid.forEach((row, y) => row.forEach((dark, x) => { if (dark) c.fillRect((x + 4) * unit, (y + 4) * unit, unit, unit); }));
  c.font = '700 34px sans-serif'; c.textAlign = 'center';
  c.fillText(label, side / 2, side + 30);
  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png'); link.download = 'juantools-coffee-qr.png';
  link.click();
}

const Back = ({ go }: { go: () => void }) => <button type="button" aria-label="Back" style={{ alignSelf: "flex-start", background: "none", border: 0, borderRadius: 0, boxShadow: "none", color: "inherit", width: 44, minWidth: 44, minHeight: 44, padding: 0 }} onClick={go}><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7" /></svg></button>;
const leave = () => { if (history.length > 1) history.back(); else location.hash = ''; };

export default function Coffee() {
  const [amount, setAmount] = useState('50');
  const [shown, setShown] = useState(false);
  const [plain, setPlain] = useState(false);
  const value = Number(amount);
  const valid = value >= 1 && value <= MAX_AMOUNT;
  const grid = useMemo(() => (shown && valid ? qrMatrix(plain ? MY_QR : withAmount(value)) : null), [shown, valid, plain, value]);
  const show = (e: FormEvent) => { e.preventDefault(); if (valid) { setPlain(false); setShown(true); } };

  if (grid) return <section className="card coffee">
    <Back go={() => setShown(false)} />
    <h2>Scan with GCash</h2>
    <b className="coffee-sum">₱{value.toLocaleString('en-PH')}</b>
    <svg className="coffee-qr" viewBox={`0 0 ${grid.length + 8} ${grid.length + 8}`} shapeRendering="crispEdges" role="img" aria-label="GCash QR code"><rect width="100%" height="100%" fill="#fff" /><path d={path(grid)} fill="#000" /></svg>
    <b>{PAYEE}</b>
    <p>{plain ? `This QR has no amount. Type ₱${value} in GCash.` : 'Check the amount and name in GCash before you pay.'} Transfer fees may apply.</p>
    <p>One phone only? Save the QR, then upload it in the GCash scanner from your gallery.</p>
    <button type="button" className="main" onClick={() => save(grid, `${plain ? 'Type ' : ''}₱${value} to ${PAYEE}`)}>Save QR image</button>
    <button type="button" onClick={() => setShown(false)}>Change amount</button>
    <button type="button" className="coffee-link" onClick={() => setPlain(!plain)}>{plain ? 'Show the QR with amount' : 'QR not working? Use one without amount'}</button>
  </section>;

  return <form className="card coffee" onSubmit={show}>
    <Back go={leave} />
    <TiredJuan />
    <h2>Juan is out of energy…</h2>
    <p>Ubos na ang kape niya. JuanTools is free, and a coffee helps keep it running.</p>
    <div className="coffee-chips">{['20', '50', '100'].map(v => <button key={v} type="button" aria-pressed={amount === v} onClick={() => setAmount(v)}>₱{v}</button>)}</div>
    <label>Or type any amount<input inputMode="numeric" value={amount} onChange={e => setAmount(e.target.value.replace(/\D/g, '').slice(0, 5))} /></label>
    {amount !== '' && !valid && <p role="alert">Enter ₱1 to ₱{MAX_AMOUNT.toLocaleString('en-PH')}.</p>}
    <button type="submit" className="main" disabled={!valid}>Show GCash QR</button>
    <p>Optional. All tools stay free.</p>
  </form>;
}
