import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'local-ai-models',
  added: '2026-12-02',
  name: 'Local AI models on Mac',
  category: 'ai',
  summary: 'Where Ollama, LM Studio and Hugging Face keep models on a Mac, how to measure them, and whether a model will fit your disk and memory.',
  keywords: ['ollama', 'lm studio', 'hugging face', 'llm', 'gguf', 'quantization', 'model size', 'vram', 'unified memory', 'will it run', 'disk space'],
  wave: 3,
  related: 'cleaner',
  steps: [
    'Copy the measure command to see how much space your models take.',
    'Enter a model\'s size, quantisation and the context you plan to use.',
    'Read the estimate for disk and memory, with the formula shown.',
  ],
  faq: [
    { q: 'Why does the same model take space twice?', a: 'Ollama, LM Studio and Hugging Face each keep their own copy in their own folder, and they do not share downloads.' },
    { q: 'How accurate is the memory estimate?', a: 'It counts the weights and the context (KV) cache, which are the two big parts. Apps add their own overhead and macOS may not give the GPU all of your memory, so a narrow fit is likely a no.' },
    { q: 'Where do the bits per weight come from?', a: 'From the block layouts in llama.cpp. Q4_0, for example, stores 32 weights in 18 bytes, which is 4.5 bits per weight.' },
  ],
};
