import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './index.css';
import App from './App.jsx';
import 'bootstrap/dist/css/bootstrap.min.css';
import { imagenesActivas } from './config/cloudinary.js'
import { iniciarSincronizacionImagenes } from './modules/imagenes/imagenesRepository.js'

// MÓDULO OPCIONAL: sube las fotos pendientes al abrir y al volver la red
if (imagenesActivas) iniciarSincronizacionImagenes()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>
);