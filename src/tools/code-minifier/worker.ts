import { expose } from '../../kit/worker-side';
import { minifyAny, type MinInput } from './logic';

expose<MinInput, string>((input) => minifyAny(input));
