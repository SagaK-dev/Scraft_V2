import { Game } from './core/Game';
import './style.css';

const root = document.querySelector<HTMLElement>('#app');
if (!root) throw new Error('Application root missing');
let game: Game | undefined;
try { game = new Game(root); }
catch (error) { console.error('Scraft V2 startup failed', error); }
// pagehide preserves the active instance for back-forward cache restoration.
window.addEventListener('pagehide', event => { if (!event.persisted) game?.dispose(); });
if (import.meta.hot) import.meta.hot.dispose(() => game?.dispose());
