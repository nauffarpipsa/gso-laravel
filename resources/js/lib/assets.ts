import { appBase } from './config';

export function publicAsset(path: string): string {
  const relative = path.replace(/^\/+/, '').replace(/^assets\//, '');

  return `${appBase()}/assets/${relative}`;
}
