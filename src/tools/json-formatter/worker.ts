import { expose } from '../../kit/worker-side';
import { processJson, type ProcessInput, type ProcessResult } from './logic';

expose<ProcessInput, ProcessResult>((input) => processJson(input));
