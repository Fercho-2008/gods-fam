---
name: gods-fam-project
description: Normas permanentes del proyecto GOD'S FAM (software de proyección para iglesias, Electron + React + SQLite, Windows x64, offline). Úsala SIEMPRE antes de cualquier trabajo en este repositorio, sea planificar, programar, diseñar, probar, documentar o publicar, y cuando el usuario pida algo que pueda chocar con el roadmap, las preferencias visuales o la protección de datos.
---

# GOD'S FAM — normas permanentes

Esta skill no repite la documentación: dice **qué leer y qué no romper nunca**. La fuente de verdad es:

| Documento | Para qué |
|---|---|
| `CLAUDE.md` | Memoria: preferencias del usuario, estado, **PUNTO DE CONTINUACIÓN**. Leer entero primero. |
| `ROADMAP.md` | **Máster vigente**: fases 0 / 1 / 1.5 / 2 / 3, prioridades y funciones aplazadas. |
| `ARCHITECTURE.md` | Decisiones técnicas, seguridad, datos y §8 «Preparación para fases futuras». |
| `docs/VERSIONES-Y-ACTUALIZACIONES.md` | Versionado, publicación y actualizaciones sin perder datos. |
| `TODO.md` · `CHANGELOG.md` | Estado real de cada función y novedades por versión. |

Si dos documentos se contradicen, manda el más específico del usuario: `CLAUDE.md` (preferencias) > `ROADMAP.md` > el resto.
Avisa de la contradicción y corrige el documento desfasado.

## Flujo de trabajo obligatorio

1. `git pull` al empezar (el usuario trabaja desde varios PCs). En Windows, si `git` no está en el PATH:
   `$env:Path = "C:\Users\82sev\tools\mingit\cmd;$env:Path"`.
2. Leer `CLAUDE.md` entero y el punto de continuación. Hablar siempre en **español**.
3. Trabajar en la fase actual del máster. **No** empezar funciones de fases posteriores ni aplazadas por iniciativa propia.
4. Probar de verdad (skill `gods-fam-qa`) y revisar (skill `gods-fam-review`) antes de dar algo por hecho.
5. Actualizar `CLAUDE.md`, `TODO.md`, `CHANGELOG.md` y, si cambia la planificación, `ROADMAP.md`.
6. Commit y `git push` directo a `main`, **sin pull requests**.

## Autonomía y herramientas

El usuario quiere que Claude **trabaje solo**: decidir lo que ya responden `CLAUDE.md` y el máster sin preguntar,
y preguntar solo decisiones reales del usuario (alcance, aspecto visual nuevo, prioridades) o acciones que exigen permiso
(instalar algo externo, borrar datos, publicar fuera del repositorio).

| Momento | Herramienta |
|---|---|
| Función nueva grande (pestaña, editor, módulo) | `/feature-dev` (oficial): explorar → diseñar → programar → revisar. En este proyecto sus fases de preguntas se limitan a lo que no esté ya decidido. |
| Entender código existente | agente `code-explorer` (solo lectura) |
| Diseñar la arquitectura de una función | agente `code-architect` (solo lectura), siempre dentro de `ARCHITECTURE.md` |
| Pantalla nueva o cambio visual pedido | skill `frontend-design` (oficial), subordinada a la identidad visual de abajo |
| Antes de dar algo por hecho | skill `gods-fam-qa` |
| Antes de cada commit importante | skill `gods-fam-review` + agente `code-reviewer`; `/security-review` si toca seguridad |
| Simplificar código ya escrito | `/simplify` (integrada) |

## Reglas que no se rompen

- **Windows 10/11 de 64 bits**, ordenadores modestos (GeForce 940M): nada de efectos pesados.
- **Offline real**: ninguna función esencial depende de Internet. Sin suscripciones ni servicios online obligatorios.
  Lo opcional que use red (actualizaciones) va en el proceso principal, con tiempo límite y sin bloquear la interfaz.
- **Arquitectura modular y desacoplada**: un módulo por carpeta, IPC por lista cerrada (`src/shared/channels.ts`) con
  validación zod, todo el SQL en `src/database/`. Un fallo de un módulo no debe tumbar la app.
- **Datos del usuario intocables**: viven en `%APPDATA%\GodsFam`, separados de la instalación. Migraciones nuevas
  siempre añadidas (nunca editar una publicada), con copia previa. Nunca borrar datos sin copia.
- **Compatibilidad**: los datos y servicios de versiones anteriores deben seguir abriéndose.
- **No romper lo que funciona**: pruebas unitarias y e2e en verde antes y después de cada cambio.
- **Sin dependencias innecesarias**: justificar cualquier paquete nuevo (licencia, tamaño, si funciona offline).
- **Honestidad**: estados ✅ probada · 🟡 parcial · ⏳ pendiente · 🔌 requiere hardware · 📜 requiere licencia · ❔ no probada.
  Nunca decir que algo funciona si no se ha probado; decir qué no se pudo probar y por qué.
- **Repositorio público**: jamás subir Biblias `.ewb`, datos personales, copias de seguridad ni ZIPs/instaladores.
- **Aplazado expresamente** (Fase 3): JARVIS, subtítulos y traducción en directo. No preparar nada para ellos.
  (El control por red local se adelantó el 22-12-2026 por decisión del usuario como **GOD'S FAM SUNDAY**.)

## Identidad visual (decisión del usuario, por encima de cualquier skill de diseño)

- Interfaz parecida a EasyWorship en distribución, con identidad propia; textos claros, sin jerga.
- Tema **gris carbón, no negro** (`--bg #1f2228`, paneles `#272b32`), variables en `src/renderer/styles/global.css`.
- **Arial** en la interfaz; **Tahoma** por defecto en lo proyectado (canciones y versículos).
- **Logotipo oficial del usuario** (corona de espinas + corazón, rojo `#B30D0C`) **siempre con borde blanco redondeado**.
  Nunca inventar otro logo. No copiar código, recursos ni marca de EasyWorship.
- La interfaz actual es **provisional pero no se rediseña** sin petición expresa. La skill `frontend-design` se usa para
  pantallas nuevas o cuando el usuario pida rediseñar, y siempre dentro de estas reglas: aquí el brief del usuario manda.
