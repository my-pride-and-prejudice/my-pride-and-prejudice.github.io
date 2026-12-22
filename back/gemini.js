// AI 연결부. 다른 모델로 바꾸려면 같은 모양의 함수(prompt, count) => Promise<string[][]> 를(문단마다 후보 네 개) 만들어 server.js에 끼우면 된다.
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash';

export async function askGemini(prompt, count) {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    signal: AbortSignal.timeout(120_000),
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: { type: 'ARRAY', items: { type: 'ARRAY', items: { type: 'STRING' }, minItems: 4, maxItems: 4 }, minItems: count, maxItems: count },
      },
    }),
  });
  if (!res.ok) {
    const error = new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 300)}`);
    error.status = res.status;
    throw error;
  }
  const data = await res.json();
  return JSON.parse(data.candidates[0].content.parts.filter((p) => !p.thought).map((p) => p.text ?? '').join(''));
}
