import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Ocurrió un error inesperado.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-adobe flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-salinas border border-piedra rounded-xl p-6">
            <h2 className="text-xl font-semibold text-obsidiana">No pudimos cargar esta vista</h2>
            <p className="mt-2 text-sm text-tierra">
              Verificá tu conexión o intentá recargar la página. Si el problema persiste, volvé a la vidriera principal.
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.hash = '';
                window.location.reload();
              }}
              className="mt-5 px-4 py-2 text-sm font-medium bg-terracota text-white rounded-lg hover:bg-terracota-dark transition-colors"
            >
              Recargar aplicación
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
