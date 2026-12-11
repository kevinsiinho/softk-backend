import {authenticate} from '@loopback/authentication';
import {
  HttpErrors,
  post,
  requestBody,
  response,
} from '@loopback/rest';
import {
  analizarCartera,
  AnalisisRequest,
  AnalisisResponse,
} from '../services/asistente.service';

@authenticate('jwt')
export class AsistenteController {
  constructor() {}

  @post('/asistente/analizar')
  @response(200, {
    description: 'Respuesta del asistente sobre el contexto de cartera',
    content: {
      'application/json': {
        schema: {
          type: 'object',
          properties: {
            respuesta: {type: 'string'},
          },
          required: ['respuesta'],
        },
      },
    },
  })
  async analizar(
    @requestBody({
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['pregunta', 'contexto'],
            properties: {
              pregunta: {
                type: 'string',
                description: 'Pregunta del usuario sobre su cartera',
              },
              contexto: {
                type: 'object',
                description:
                  'JSON con item, bolsillos, depósitos u otros datos de la tarjeta',
                additionalProperties: true,
              },
            },
          },
        },
      },
    })
    body: AnalisisRequest,
  ): Promise<AnalisisResponse> {
    try {
      return await analizarCartera(body);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Error al analizar la cartera';

      if (
        message.includes('obligatoria') ||
        message.includes('obligatorio') ||
        message.includes('no está configurada') ||
        message.includes('GEMINI_API_KEY')
      ) {
        throw new HttpErrors.BadRequest(message);
      }

      console.error('Error en /asistente/analizar:', error);
      throw new HttpErrors.InternalServerError(message);
    }
  }
}
