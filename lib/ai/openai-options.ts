type ReasoningEffort = 'low' | 'medium' | 'high' | 'xhigh' | 'max';

const REASONING_EFFORTS: readonly string[] = ['low', 'medium', 'high', 'xhigh', 'max'];

export function openAiReasoningOptions(model: string): { reasoning_effort?: ReasoningEffort } {
  if (!/^gpt-(5|6)(?:[.-]|$)/.test(model) || model.includes('-chat')) {
    return {};
  }

  const effort = process.env.OPENAI_REASONING_EFFORT?.trim() || 'low';
  if (!REASONING_EFFORTS.includes(effort)) {
    throw new Error('OPENAI_REASONING_EFFORT doit valoir low, medium, high, xhigh ou max.');
  }

  return { reasoning_effort: effort as ReasoningEffort };
}
