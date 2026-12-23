/**
 * Permisos del modo avanzado: el cerebro puede equivocarse al traducir lo que oye. Lo delicado (proyectar, cambiar la
 * pantalla, quitar del servicio, desactivarse, fondos, avisos) solo se hace directo si las PALABRAS del usuario lo piden;
 * si no, se pregunta «¿Quiere que…?» y solo se hace con un «sí» (intención 'maybe' del ejecutor de siempre).
 * Las órdenes del modo clásico no pasan por aquí: ya son exactas.
 */
import { norm, type Intent } from './interpret'

const SAID = {
  project: /\b(proyect\w*|pantalla|directo|saca\w*|lanza\w*|manda\w*|envia\w*|al aire)\b/,
  screen: /\b(negro|negra|blanco|blanca|logo|limpia\w*|quita\w*|borra\w*|apaga\w*|oscur\w*|pantalla)\b/,
  remove: /\b(quita\w*|borra\w*|elimina\w*|saca\w*)\b/,
  disable: /\b(desactiva\w*|apaga\w*|calla\w*|deja de escuchar|silencio)\b/,
  background: /\b(fondo\w*)\b/,
  alert: /\b(aviso\w*|alerta\w*|mensaje\w*|anuncio\w*|avisa\w*)\b/,
  remember: /\b(recuerd\w*|acuerd\w*|apunt\w*|anot\w*|memoria)\b/,
  forget: /\b(olvid\w*|borra\w*)\b/
}

const SCREEN_Q: Record<string, string> = { black: '¿Pongo la pantalla en negro?', white: '¿Pongo la pantalla en blanco?', logo: '¿Pongo el logo?', clear: '¿Limpio la pantalla?' }

export function guardBrainIntent(i: Intent, said: string): Intent {
  const t = norm(said)
  const ask = (question: string, intent: Intent = i): Intent => ({ kind: 'maybe', intent, question })
  switch (i.kind) {
    case 'bible':
    case 'named':
      // nunca a la pantalla sin pedirlo: se queda en Preparado (y el ejecutor ya pregunta «¿Lo proyecto?»)
      return i.project && !SAID.project.test(t) ? { ...i, project: false } : i
    case 'project':
      return SAID.project.test(t) ? i : ask('¿Lo proyecto?')
    case 'screen':
      return SAID.screen.test(t) ? i : ask(SCREEN_Q[i.mode])
    case 'serviceRemove':
      return SAID.remove.test(t) ? i : ask('¿Lo quito del servicio?')
    case 'disable':
      return SAID.disable.test(t) ? i : ask('¿Quiere que me desactive?')
    case 'background':
      return SAID.background.test(t) ? i : ask(i.query ? `¿Cambio el fondo a ${i.query}?` : '¿Quito el fondo?')
    case 'alert':
      return SAID.alert.test(t) ? i : ask(i.text ? '¿Pongo ese aviso en pantalla?' : '¿Quito el aviso?')
    case 'memAdd':
      // lo que el cerebro note por su cuenta se pregunta antes de guardarlo
      return SAID.remember.test(t) ? i : ask(`¿Quiere que recuerde que ${i.text}?`)
    case 'memForget':
      return SAID.forget.test(t) ? i : ask('¿Lo borro de mi memoria?')
    default:
      return i
  }
}
