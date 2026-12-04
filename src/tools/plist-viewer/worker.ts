import { expose } from '../../kit/worker-side';
import { parseAny, markUids } from './logic';

expose<Uint8Array, { value: unknown; format: 'binary' | 'xml' }>((bytes) => {
  const r = parseAny(bytes);
  return { value: markUids(r.value), format: r.format };
});
