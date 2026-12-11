import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  message: string
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || '未知錯誤' }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ChargeSpace ErrorBoundary]', error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100dvh',
            display: 'grid',
            placeItems: 'center',
            padding: '1.5rem',
            background: '#050d20',
            color: '#f1f7ff',
            textAlign: 'center',
          }}
        >
          <div style={{ maxWidth: 420 }}>
            <h2 style={{ marginTop: 0 }}>畫面發生暫時性異常</h2>
            <p style={{ opacity: 0.8, fontSize: '0.92rem' }}>{this.state.message}</p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              style={{
                padding: '0.6rem 1.2rem',
                borderRadius: 999,
                border: '1px solid #ffd978',
                background: 'rgba(244,178,67,0.2)',
                color: '#fff',
                cursor: 'pointer',
              }}
            >
              重新恢復畫面
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
