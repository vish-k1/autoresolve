import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { AuthProvider } from './contexts/AuthContext'
import { AppRoutes } from './App'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
        <Toaster 
          position="bottom-right"
          toastOptions={{
            duration: 4000,
            style: {
              background: '#101828',
              color: '#fff',
              borderRadius: '10px',
              padding: '10px 14px',
              fontSize: '14px',
              boxShadow: '0 12px 32px -8px rgba(16,24,40,.35)',
            },
            success: { iconTheme: { primary: '#32d583', secondary: '#101828' } },
            error: { iconTheme: { primary: '#f97066', secondary: '#101828' } },
          }}
        />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
