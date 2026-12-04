// ai-agents batch engine assets, served from HelpyTools's own origin under /engines.
// token-counter (and context-packer, prompt-builder, text-chunker when you pick a real tokenizer) load these
// tokenizer files with @huggingface/transformers. Only tokenizer.json and tokenizer_config.json are needed.
// Xenova/gpt-4o (MIT, o200k_base from openai/tiktoken): 9.7 MB.
// Xenova/gpt-4 (cl100k_base from openai/tiktoken, MIT): 4.2 MB.
// Xenova/claude-tokenizer (MIT, Anthropic's older tokenizer from anthropic-sdk-python): 1.8 MB.
const MODELS = ['Xenova/gpt-4o', 'Xenova/gpt-4', 'Xenova/claude-tokenizer'];
const FILES = ['tokenizer.json', 'tokenizer_config.json'];

export default MODELS.flatMap((m) => FILES.map((f) => ({ url: `https://huggingface.co/${m}/resolve/main/${f}`, to: `models/${m}/${f}` })));
