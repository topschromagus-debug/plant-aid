import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import {BrowserRouter as Router} from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import { AuthProvider } from './pages/Auth/Service/AuthContext.jsx';
import { registerSW } from 'virtual:pwa-register';
import { ThemeProvider } from './context/ThemeContext.jsx';

// Installed PWAs stay alive in the background for days and never re-navigate, so the
// browser never re-checks for a new build and the old JS keeps running (e.g. old
// save behaviour). Check on resume and hourly; autoUpdate then swaps + reloads.
registerSW({
  immediate: true,
  onRegisteredSW(_url, registration) {
    if (!registration) return;
    const check = () => registration.update().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
    setInterval(check, 60 * 60 * 1000);
  },
});

createRoot(document.getElementById('root')).render(
<ThemeProvider>
<AuthProvider>
   <Router>
   <StrictMode>
      <App />
  </StrictMode>
 </Router>
</AuthProvider>
</ThemeProvider>
)
