import { expose } from '../../kit/worker-side';
import { encodeBytes, decodeToBytes } from './logic';

export type B64Job =
  | { op: 'encode'; bytes: Uint8Array; urlSafe: boolean; wrap: boolean }
  | { op: 'decode'; text: string };

expose<B64Job, string | Uint8Array>((job) => (job.op === 'encode'
  ? encodeBytes(job.bytes, { urlSafe: job.urlSafe, wrap: job.wrap })
  : decodeToBytes(job.text)));
