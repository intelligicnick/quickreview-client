// First, so Tailwind declares its cascade layers before component stylesheets.
import './index.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { AuthProvider } from './lib/auth';
import { installCounterSalePwaRefresh, installMerchantCustomerPwaRefresh } from './pwa-refresh';

if (import.meta.env.PROD) {
  const path = window.location.pathname;
  if (path.startsWith('/counter-sale')) installCounterSalePwaRefresh();
  else installMerchantCustomerPwaRefresh();
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
