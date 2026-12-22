import logo from '../../assets/logo-256.png'
import { Dialog } from '../../components/Dialog'
import { useApp } from '../../state/AppState'
import { bytes } from '../../utils/format'

export const SHORTCUTS: [string, string][] = [
  ['Ctrl+N', 'Nuevo servicio'],
  ['Ctrl+O', 'Abrir servicio guardado'],
  ['F2', 'Renombrar servicio'],
  ['Ctrl+Shift+N', 'Nueva canción'],
  ['Ctrl+F', 'Buscar en la biblioteca'],
  ['Ctrl+Espacio', 'Buscar en todo (canciones, Biblia, medios, presentaciones…)'],
  ['Ctrl+Z  /  Ctrl+Y', 'Deshacer / rehacer cambios del servicio'],
  ['Ctrl+D', 'Duplicar elemento del servicio'],
  ['Supr', 'Quitar elemento del servicio'],
  ['Ctrl+Shift+B', 'Crear copia de seguridad'],
  ['Ctrl+,', 'Configuración'],
  ['F11', 'Pantalla completa'],
  ['F1', 'Esta ayuda'],
  ['F5', 'Encender o apagar la proyección'],
  ['F9', 'EMERGENCIA: negro al instante, sin vídeo ni alerta'],
  ['Mayús+F9', 'Mensaje de emergencia en la pantalla'],
  ['Intro', 'Enviar lo preparado a directo'],
  ['→  ↓  Espacio  AvPág', 'Diapositiva siguiente'],
  ['←  ↑  RePág', 'Diapositiva anterior'],
  ['B', 'Pantalla en negro'],
  ['W', 'Pantalla en blanco'],
  ['L', 'Logotipo'],
  ['C', 'Limpiar: quitar el texto y dejar el fondo'],
  ['Letras y números en la pestaña Biblia', 'Empiezan una cita nueva (Juan 3:16); allí B, W, L y C se escriben y no hacen su atajo']
]

export function ShortcutsDialog(): JSX.Element {
  const { setDialog } = useApp()
  return (
    <Dialog title="Atajos de teclado" onClose={() => setDialog(null)}>
      <dl className="kv">
        {SHORTCUTS.map(([k, v]) => (
          <div key={k} style={{ display: 'contents' }}>
            <dt><kbd>{k}</kbd></dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </Dialog>
  )
}

export function AboutDialog(): JSX.Element {
  const { setDialog, info, db } = useApp()
  return (
    <Dialog title="Acerca de GOD'S FAM" onClose={() => setDialog(null)}>
      <div className="about-hero">
        <img src={logo} alt="Logotipo de GOD'S FAM" />
        <div>
          <h2>GOD'S FAM</h2>
          <div className="muted">One family. One purpose. One worship.</div>
          <div style={{ marginTop: 6 }}>Versión {info?.version} · Iglesia Maranatha</div>
        </div>
      </div>
      {info && (
        <dl className="kv">
          <dt>Carpeta de datos</dt><dd>{info.dataDir}</dd>
          <dt>Base de datos</dt><dd>{db ? `esquema v${db.schemaVersion} · ${bytes(db.sizeBytes)} · integridad ${db.integrity}` : '…'}</dd>
          <dt>Motor</dt><dd>Electron {info.electron} · Chromium {info.chrome} · Node {info.node} · SQLite {info.sqlite}</dd>
          <dt>Sistema</dt><dd>{info.platform} {info.arch}{info.isPackaged ? '' : ' · modo desarrollo'}</dd>
        </dl>
      )}
    </Dialog>
  )
}
