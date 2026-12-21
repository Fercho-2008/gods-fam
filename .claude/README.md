# Entorno de Claude Code para GOD'S FAM

Claude Code carga automáticamente lo que hay en `.claude/` al abrir una sesión en el repositorio.
Cómo se usa cada pieza: skill `gods-fam-project`, apartado «Autonomía y herramientas».

## Skills (`.claude/skills/`)

| Skill | Origen | Para qué |
|---|---|---|
| `gods-fam-project` | Propia | Normas permanentes; remite a CLAUDE.md, ROADMAP.md (máster) y ARCHITECTURE.md. |
| `gods-fam-qa` | Propia | Cómo probar cada área y cómo informar del resultado. |
| `gods-fam-review` | Propia | Lista de revisión de código, arquitectura y seguridad de Electron/IPC/datos. |
| `frontend-design` | **Oficial de Anthropic**, sin cambios, de `github.com/anthropics/skills` (`skills/frontend-design`, commit `41bbe19d`), Apache 2.0 (`LICENSE.txt`). Solo texto. | Diseño de interfaces nuevas, subordinado a la identidad visual del proyecto. |

## Comando y agentes (`.claude/commands/`, `.claude/agents/`)

Plugin **oficial de Anthropic `feature-dev`** (v1.0.1), copiado sin cambios de `github.com/anthropics/claude-plugins-official`
(`plugins/feature-dev`, commit `30202c76`), Apache 2.0 (`.claude/licenses/feature-dev-LICENSE.txt`). Solo texto, sin scripts.

* `/feature-dev` — flujo guiado para crear funciones grandes.
* Agentes `code-explorer`, `code-architect`, `code-reviewer` — solo lectura (no pueden editar archivos).

## Revisado y no instalado (motivo)

| Origen oficial | Motivo |
|---|---|
| `webapp-testing` | Usa Python y servidores web; GOD'S FAM se prueba con Electron desde Node (`tests/e2e`). |
| `security-guidance` | ~2 MB de ganchos en Python que se ejecutan en cada acción, instalan un SDK y llaman a un modelo: demasiado pesado. Cubierto por `/security-review` + `gods-fam-review`. |
| `code-simplifier` | Impone un estilo distinto al del proyecto y reescribe código por iniciativa propia (riesgo de regresiones). Cubierto por `/simplify`. |
| `theme-factory`, `brand-guidelines`, `canvas-design`, `web-artifacts-builder` | Para documentos, carteles, marca de Anthropic o artefactos web de claude.ai, no para una app Electron; `brand-guidelines` contradiría la identidad de GOD'S FAM. |

Integradas en Claude Code (no hay que instalar nada): `/code-review`, `/security-review`, `/simplify`.

Para actualizar algo oficial: volver a descargarlo del mismo repositorio, revisar el contenido y anotar aquí el commit.
