import { expose } from '../../kit/worker-side';
import { runRegex, type RegexInput, type RegexOutput } from './logic';

expose<RegexInput, RegexOutput>((input) => runRegex(input));
