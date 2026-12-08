export interface Notifier {
  permission(): Promise<'granted' | 'denied' | 'unknown'>;
  request(): Promise<'granted' | 'denied'>;
  /** Aynı id ile tekrar çağrılırsa öncekini iptal eder. */
  schedule(id: string, at: number, title: string, body: string): Promise<void>;
  cancel(id: string): Promise<void>;
}
