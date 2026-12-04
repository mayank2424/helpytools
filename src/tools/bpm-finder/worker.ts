import { expose } from '../../kit/worker-side';
import { estimateBpm, type BpmResult } from './logic';

expose<{ mono: Float32Array; sampleRate: number }, BpmResult | null>(({ mono, sampleRate }, progress) => {
  progress(0.5, 'Finding the beat');
  return estimateBpm(mono, sampleRate);
});
