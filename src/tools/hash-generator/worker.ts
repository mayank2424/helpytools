import { expose } from '../../kit/worker-side';
import { hashBlobs } from './logic';
import type { Algo, FileHashes } from './algos';

expose<{ files: File[]; algos: Algo[] }, FileHashes[]>(async ({ files, algos }, progress) =>
  hashBlobs(files.map((f) => ({ name: f.name, blob: f })), algos, progress));
