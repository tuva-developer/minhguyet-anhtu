import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './fonts.css';
import './styles.css';
import './cinematic.css';
import './soi-duyen.css';
import './typography.css';
import './families.css';
import './opening.css';
import './mobile.css';
import './guestbook.css';
import './cursor.css';

createRoot(document.getElementById('root')).render(
  <React.StrictMode><App /></React.StrictMode>
);
