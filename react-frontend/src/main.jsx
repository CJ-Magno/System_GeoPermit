import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { GoogleOAuthProvider } from '@react-oauth/google'
import queryClient from './api/queryClient'
import { ToastProvider } from './components/ui/Toast'
import './index.css'
import App from './App.jsx'

const GOOGLE_CLIENT_ID = '607298352623-n4acmn4lgra6kgfisguecm1ov5jue5o9.apps.googleusercontent.com'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <App />
        </ToastProvider>
      </QueryClientProvider>
    </GoogleOAuthProvider>
  </StrictMode>,
)
