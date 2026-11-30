interface StartupMessageProps {
  message: string
  error?: string
  onRetry?: () => void
}

export default function StartupMessage({
  message,
  error,
  onRetry,
}: StartupMessageProps) {
  return (
    <main className="app-startup">
      <p>{message}</p>
      {error && <p role="alert">{error}</p>}
      {onRetry && (
        <button className="primary-button" onClick={onRetry} type="button">
          重试
        </button>
      )}
    </main>
  )
}
