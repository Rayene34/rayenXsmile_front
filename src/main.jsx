import Connexion from './components/Connexion.jsx';
import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';
import './theme.css';

createRoot(document.getElementById('root')).render(<Connexion><App /></Connexion>);
