import { Component, type ErrorInfo, type ReactNode } from 'react'
import { api } from '../api'

/** Aísla los fallos: si un módulo se rompe, el resto del programa sigue funcionando. */
export class ErrorBoundary extends Component<{ name: string; children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error): { error: Error } {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    void api('app:logError', `[${this.props.name}] ${error.stack ?? error.message}\n${info.componentStack ?? ''}`).catch(() => {})
  }

  render(): ReactNode {
    if (!this.state.error) return this.props.children
    return (
      <div className="module-error">
        <b>El módulo «{this.props.name}» tuvo un problema.</b>
        <span className="muted">El resto del programa sigue funcionando. El error quedó guardado en el registro.</span>
        <pre>{this.state.error.message}</pre>
        <button onClick={() => this.setState({ error: null })}>Reintentar</button>
      </div>
    )
  }
}
