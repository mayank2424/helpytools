import { expose } from '../../kit/worker-side';

expose<string[], string[]>(async (texts, progress) => {
  const out: string[] = [];
  for (let i = 0; i < texts.length; i++) {
    if (texts[i].includes('FAIL_PLEASE')) throw new Error('The demo worker was asked to fail.');
    if (texts[i].includes('SLOW_PLEASE')) await new Promise((r) => setTimeout(r, 4000));
    out.push(texts[i].toUpperCase());
    progress((i + 1) / texts.length);
  }
  return out;
});
