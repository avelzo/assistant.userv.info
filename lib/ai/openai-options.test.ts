import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { completeJsonObject } from '@/lib/ai/complete-json';
import { generateLetterContent } from '@/lib/ai/generate-letter';

const fetchMock = vi.fn<typeof fetch>();

const callers = [
  {
    name: 'analyse et opérations sur les dossiers',
    call: () => completeJsonObject({ system: 'Réponds en JSON.', user: 'Cas fictif.', mockContent: '{}' }),
  },
  {
    name: 'génération historique de courrier',
    call: () => generateLetterContent({
      category: 'Administration',
      tone: 'poli',
      fullName: 'Service de test',
      recipient: 'Organisme de test',
      subject: 'Relance fictive',
      details: 'Demande de réponse.',
      attachments: '',
    }),
  },
];

describe('configuration des appels OpenAI', () => {
  beforeEach(() => {
    vi.stubEnv('MOCK_AI', 'false');
    vi.stubEnv('OPENAI_API_KEY', 'test-key');
    vi.stubEnv('OPENAPI_URL', 'https://api.openai.com/v1/chat/completions');
    vi.stubEnv('OPENAI_MODEL', 'gpt-6-luna');
    vi.stubEnv('OPENAI_REASONING_EFFORT', '');
    fetchMock.mockReset();
    fetchMock.mockImplementation(async () => new Response(JSON.stringify({
      model: process.env.OPENAI_MODEL,
      choices: [{ message: { content: JSON.stringify({ letter: 'Courrier fictif.', emailVersion: 'Email fictif.' }) } }],
      usage: {
        prompt_tokens: 1000,
        completion_tokens: 500,
        completion_tokens_details: { reasoning_tokens: 100 },
      },
    }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it.each(callers)('demande un effort bas et le JSON pour $name', async ({ call }) => {
    const result = await call();
    const request = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(request).toMatchObject({
      model: 'gpt-6-luna',
      reasoning_effort: 'low',
      response_format: { type: 'json_object' },
    });
    expect(result.model).toBe('gpt-6-luna');
    expect(result.estimatedCost).toBe(350_000);
    expect(result.outputTokens).toBe(500);
  });

  it.each(callers)('permet de régler explicitement l’effort pour $name', async ({ call }) => {
    vi.stubEnv('OPENAI_REASONING_EFFORT', 'medium');
    await call();
    const request = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(request.reasoning_effort).toBe('medium');
  });

  it.each(callers)('préserve les modèles sans raisonnement pour $name', async ({ call }) => {
    vi.stubEnv('OPENAI_MODEL', 'gpt-4o-mini');
    await call();
    const request = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(request).not.toHaveProperty('reasoning_effort');
  });

  it('refuse un effort mal saisi avant l’appel facturable', async () => {
    vi.stubEnv('OPENAI_REASONING_EFFORT', 'bas');
    await expect(callers[0].call()).rejects.toThrow('OPENAI_REASONING_EFFORT');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
