import { Component, type ErrorInfo, type ReactNode } from "react"

import { CrashNotice } from "@/components/CrashNotice"
import { errorReason } from "@/lib/toastError"

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  error: Error | null
}

/** If something inside crashes, only this area shows an error. The rest of the app keeps working. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return { error: error instanceof Error ? error : new Error(errorReason(error)) }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Area crashed", error, info.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children
    return <CrashNotice reason={this.state.error.message} onRetry={() => this.setState({ error: null })} />
  }
}
