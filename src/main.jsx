import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';
import { appliquerStyle, styleEnregistre } from './components/ChoixStyle.jsx';

appliquerStyle(styleEnregistre());

createRoot(document.getElementById('root')).render(<App />);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js'));
}
