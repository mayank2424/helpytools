/// <reference lib="webworker" />
import { expose } from '../../kit/worker-side';
import { samplePixels, kmeans, type Swatch } from './logic';

expose<{ data: Uint8ClampedArray; k: number }, Swatch[]>(({ data, k }, progress) => {
  progress(0.2, 'Sampling colours');
  const px = samplePixels(data);
  if (!px.length) throw new Error('The image is fully transparent, so it has no colours to pick.');
  progress(0.5, 'Grouping colours');
  return kmeans(px, k);
});
