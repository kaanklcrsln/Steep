import tr from './tr.json';
import { APP_NAME } from '../config';

type Dict = typeof tr;
type Leaves<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : T[K] extends object ? Leaves<T[K], `${P}${K}.`> : never;
}[keyof T & string];
export type TKey = Leaves<Dict>;

/** t('pomodoro.round', { n: 1, total: 4 }) */
export function t(key: TKey, params: Record<string, string | number> = {}): string {
  let v: unknown = tr;
  for (const part of key.split('.')) v = (v as Record<string, unknown>)[part];
  const s = typeof v === 'string' ? v : key;
  return s.replace(/\{(\w+)\}/g, (_, k: string) => (k === 'app' ? APP_NAME : String(params[k] ?? `{${k}}`)));
}
export const DAYS_SHORT: string[] = tr.days;
