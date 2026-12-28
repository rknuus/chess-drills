import '@lichess-org/chessground/assets/chessground.base.css';
import '@lichess-org/chessground/assets/chessground.brown.css';
import '@lichess-org/chessground/assets/chessground.cburnett.css';
import './app.css';
import { mount } from 'svelte';
import App from './App.svelte';

if (import.meta.env.MODE === 'web') {
  // Works offline after the first visit. Ask the browser not to delete drills and progress.
  void navigator.serviceWorker?.register('./sw.js');
  void navigator.storage?.persist?.();
}

mount(App, { target: document.getElementById('app')! });
