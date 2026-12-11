import * as dotenv from 'dotenv';
import * as https from 'https';
import {URL} from 'url';

dotenv.config({quiet: true});

export type AnalisisRequest = {
  pregunta: string;
  contexto: Record<string, unknown>;
};

export type AnalisisResponse = {
  respuesta: string;
};

type GeminiPart = {text?: string};
type GeminiCandidate = {
  content?: {parts?: GeminiPart[]};
};
type GeminiResponse = {
  candidates?: GeminiCandidate[];
  error?: {message?: string};
};

const GEMINI_MODEL = process.env.GEMINI_MODEL?.trim() || 'gemini-2.0-flash';

function postJson(
  urlString: string,
  body: object,
): Promise<{status: number; data: GeminiResponse}> {
  const url = new URL(urlString);
  const payload = JSON.stringify(body);

  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        protocol: url.protocol,
        hostname: url.hostname,
        path: `${url.pathname}${url.search}`,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload),
        },
      },
      res => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          const raw = Buffer.concat(chunks).toString('utf8');
          try {
            resolve({
              status: res.statusCode ?? 500,
              data: JSON.parse(raw) as GeminiResponse,
            });
          } catch (error) {
            reject(
              new Error(
                `Respuesta inválida de Gemini: ${raw.slice(0, 200)}`,
              ),
            );
          }
        });
      },
    );

    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

/**
 * Envía el JSON de la tarjeta/bolsillos + la pregunta del usuario
 * a Gemini (Google AI). SoftK no guarda el historial de chat.
 */
export async function analizarCartera(
  request: AnalisisRequest,
): Promise<AnalisisResponse> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY no está configurada. Defínela en el archivo .env',
    );
  }

  const pregunta = request.pregunta?.trim();
  if (!pregunta) {
    throw new Error('La pregunta es obligatoria');
  }

  if (!request.contexto || typeof request.contexto !== 'object') {
    throw new Error('El contexto (JSON de la cartera) es obligatorio');
  }

  const prompt = [
    'Eres un asistente de cartera personal (SoftK).',
    'Usa SOLO el JSON de contexto que te paso. No inventes cifras ni datos.',
    'Responde en español, claro y breve. Si faltan datos, dilo explícitamente.',
    '',
    'CONTEXTO (JSON):',
    JSON.stringify(request.contexto, null, 2),
    '',
    'PREGUNTA DEL USUARIO:',
    pregunta,
  ].join('\n');

  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/` +
    `${encodeURIComponent(GEMINI_MODEL)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const {status, data} = await postJson(url, {
    contents: [
      {
        role: 'user',
        parts: [{text: prompt}],
      },
    ],
    generationConfig: {
      temperature: 0.3,
    },
  });

  if (status < 200 || status >= 300) {
    throw new Error(
      data.error?.message || `Gemini respondió con error HTTP ${status}`,
    );
  }

  const respuesta = data.candidates?.[0]?.content?.parts
    ?.map(part => part.text ?? '')
    .join('')
    .trim();

  if (!respuesta) {
    throw new Error('El asistente no devolvió una respuesta');
  }

  return {respuesta};
}
