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
      errorMessage: error instanceof Error ? error.message : 'Gagal memuat halaman.',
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
      <section className="rounded-2xl border border-[#EAE3D9] bg-white p-6 text-center space-y-3">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#F5E1DA] text-[#8A422D]">
          <AlertCircle className="h-5 w-5" />
        </div>
        <h2 className="text-base font-semibold text-[#3B2F2F]">
          {isChunkError ? 'Halaman gagal dimuat karena koneksi terputus' : 'Terjadi kesalahan saat memuat halaman'}
        </h2>
        <p className="mx-auto max-w-md text-xs text-[#8C7A6B]">
          {isChunkError
            ? 'Periksa koneksi internet Anda lalu muat ulang halaman.'
            : this.state.errorMessage}
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex items-center gap-2 rounded-xl bg-[#7A5C46] px-4 py-2 text-xs font-semibold text-white hover:bg-[#674C39] transition cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Muat Ulang Halaman
        </button>
      </section>
    )
  }
}

export default PageErrorBoundary
