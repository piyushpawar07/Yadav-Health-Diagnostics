import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import './i18n'; // Must load before App so the saved language applies on the first render
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
