import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const root = createRoot(document.getElementById('root')!);

// Com VITE_SUPABASE_ENABLED diferente de "true" (padrão), a app arranca
// exatamente como antes: só localStorage, sem login. O código de conta nem
// entra no bundle, porque o Vite remove este ramo no build.
if (import.meta.env.VITE_SUPABASE_ENABLED === 'true') {
  import('./components/cloud/CloudRoot')
    .then(({ CloudRoot }) => root.render(<CloudRoot />))
    .catch(() => root.render(<App />));
} else {
  root.render(<App />);
}
