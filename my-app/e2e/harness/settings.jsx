// Test-only: real SettingsMenu inside the real ThemeProvider. No Firebase.
import '../../src/index.css';
import { createRoot } from 'react-dom/client';
import { ThemeProvider } from '../../src/context/ThemeContext.jsx';
import SettingsMenu from '../../src/pages/Setting/components/SettingsMenu.jsx';

createRoot(document.getElementById('root')).render(
  <ThemeProvider>
    <div className="px-4 py-6 bg-[#fbf8ff] min-h-screen"><SettingsMenu onOpen={() => {}} autoSave={true} /></div>
  </ThemeProvider>,
);
