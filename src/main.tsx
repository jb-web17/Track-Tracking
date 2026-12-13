// Punto de entrada: monta la app en <div id="app">.
import { render } from 'preact';
import { App } from './pantallas/App';
import './pantallas/estilos.css';

render(<App />, document.getElementById('app')!);
