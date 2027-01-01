import { Component } from 'react'
import { AlertCircle, RefreshCw } from 'lucide-react'

export class PageErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, errorMessage: '' }
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error instanceof Error ? error.message : 'Unable to load this page.',
    }
  }

  componentDidUpdate(prevProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: '' })
    }
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children
    }

    const isChunkError = /dynamically imported module|loading chunk|failed to fetch/i.test(
      this.state.errorMessage,
    )

    return (
      <section className="rounded-xl border border-line bg-surface p-6 text-center space-y-3">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg bg-bad-bg text-bad-ink">
          <AlertCircle className="h-5 w-5" />
        </div>
        <h2 className="text-base font-semibold text-ink">
          {isChunkError
            ? 'This page could not load because the connection dropped'
            : 'Something went wrong loading this page'}
        </h2>
        <p className="mx-auto max-w-md text-sm text-ink-muted">
          {isChunkError
            ? 'Check your internet connection and reload the page.'
            : this.state.errorMessage}
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-ink hover:bg-accent-hover transition cursor-pointer"
        >
          <RefreshCw className="h-4 w-4" />
          Reload page
        </button>
      </section>
    )
  }
}

export default PageErrorBoundary
