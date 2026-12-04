import { expose } from '../../kit/worker-side';
import { outBuffer } from '../merge-pdf/shared/load';
import { addTextLayer } from './core';
import type { OcrPage } from './logic';

export interface Input { name: string; bytes: ArrayBuffer; pages: OcrPage[] }

expose<Input, ArrayBuffer>(async (input, progress) => outBuffer(await addTextLayer(input.bytes, input.name, input.pages, progress)), (o) => [o]);
