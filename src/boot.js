import { isOffline } from './offline.js';

if (isOffline()) {
  document.body.classList.add('offline');
  const screen = document.getElementById('screen');
  screen.innerHTML = '<h1 class="offline-title">Windfall is offline</h1>'
    + '<p class="offline-note">The game is offline until January 6, our next day of school. See you then.</p>';
} else {
  import('./app.js');
}
