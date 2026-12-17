import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initPwaSupport } from './utils/pwa';

initPwaSupport();

createRoot(document.getElementById('root')!).render(<App />);
