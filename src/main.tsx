import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/base.css';
import './styles/components.css';
import './styles/docunest.css';
import './styles/themes.css';
import './styles/motion.css';

createRoot(document.getElementById('root')!).render(<App />);

const net = () => document.documentElement.toggleAttribute('data-offline', !navigator.onLine);
addEventListener('online', net);
addEventListener('offline', net);
net();
