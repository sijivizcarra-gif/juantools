import { useEffect, useState } from 'react';
import HappyJuan from '../components/HappyJuan';
import { canInstall, install, isApple, isInstalled } from '../lib/pwa';

const reasons = [['One tap to open', 'JuanTools sits on your home screen.'], ['More room', 'It opens without the browser bars.'], ['Easy to come back', 'No need to type the link again.']];

export default function Install() {
  const [done, setDone] = useState(isInstalled);
  const [help, setHelp] = useState(false);
  useEffect(() => {
    const finished = () => setDone(true);
    addEventListener('appinstalled', finished);
    return () => removeEventListener('appinstalled', finished);
  }, []);

  return <section className="card coffee getapp">
    <HappyJuan />
    <h2>{done ? 'Yehey, installed na!' : 'Isama mo si Juan!'}</h2>
    <p>{done ? 'Open JuanTools from your home screen.' : 'Put JuanTools on your home screen. It is free.'}</p>
    {done ? <a className="getapp-back" href="#home">Back to Home</a> : <>
      <ul>{reasons.map(([title, text]) => <li key={title}><b>{title}</b><span>{text}</span></li>)}</ul>
      <button type="button" className="main" onClick={() => { if (canInstall()) void install(); else setHelp(true); }}>Install JuanTools</button>
      {help && <p role="status">{isApple()
        ? <>In Safari, tap the <b>Share</b> button, then <b>Add to Home Screen</b>.</>
        : <>Open your browser menu, then select <b>Install app</b> or <b>Add to Home screen</b>. Already installed? Open it from your home screen.</>}</p>}
    </>}
  </section>;
}
