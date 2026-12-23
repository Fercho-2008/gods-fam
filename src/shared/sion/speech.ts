/**
 * Texto que se va a decir en voz alta. Las voces de Windows leen «16:16» como una HORA («las cuatro y dieciséis»…), así que
 * SION decía otra cita distinta de la que proyectaba. Las citas se dicen con palabras: «Juan 16, versículo 16».
 */
export function speakable(text: string): string {
  return text
    .replace(/(\d+):(\d+)\s*[-–]\s*(\d+)/g, '$1, versículos $2 al $3')
    .replace(/(\d+):(\d+)/g, '$1, versículo $2')
}
