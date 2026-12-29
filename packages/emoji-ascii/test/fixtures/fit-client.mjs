import { createElement } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { App } from './fit-app.mjs';

hydrateRoot(document.getElementById('root'), createElement(App, window.DATA));
