import { renderToString } from 'react-dom/server';
import { renderRouteElement } from './router';

export function renderPath(pathname = '/') {
  return renderToString(renderRouteElement(pathname));
}

export function renderHome() {
  return renderPath('/');
}
