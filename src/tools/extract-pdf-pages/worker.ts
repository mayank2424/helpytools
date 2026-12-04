import { expose } from '../../kit/worker-side';
import { assemble, type AssembleInput } from '../merge-pdf/shared/assemble';
import { outBuffer } from '../merge-pdf/shared/load';

expose<AssembleInput, ArrayBuffer>(async (input, progress) => outBuffer(await assemble(input, progress)), (b) => [b]);
