import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { KioskProvider } from '@/kiosk/KioskProvider';
import './index.css';

// A kiosk has no business showing a browser context menu.
window.addEventListener('contextmenu', (event) => event.preventDefault());

const container = document.getElementById('root');
if (container === null) throw new Error('#root is missing from index.html');

createRoot(container).render(
  <StrictMode>
    <KioskProvider>
      <App />
    </KioskProvider>
  </StrictMode>,
);
