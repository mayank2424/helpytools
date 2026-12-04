/// <reference lib="webworker" />
/** Worker-side half of runJob. Import only from worker files. */

export type Progress = (p: number, label?: string) => void;

export function expose<I, O>(fn: (input: I, progress: Progress) => Promise<O> | O, transferOf?: (out: O) => Transferable[]) {
  const scope = self as unknown as DedicatedWorkerGlobalScope;
  scope.onmessage = async (ev: MessageEvent<I>) => {
    const progress: Progress = (p, label) => scope.postMessage({ type: 'progress', p, label });
    try {
      const result = await fn(ev.data, progress);
      scope.postMessage({ type: 'done', result }, transferOf ? transferOf(result) : []);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      scope.postMessage({ type: 'error', message });
    }
  };
}
