import { Link } from 'react-router'

export default function ErrorPage() {
  return (
    <div className="bg-background text-foreground flex min-h-screen w-full items-center justify-center px-5">
      <div className="max-w-md text-center">
        <h1 className="text-primary text-6xl font-bold">Oops</h1>
        <p className="mt-4 text-xl font-semibold">Something went wrong</p>
        <p className="text-muted-foreground mt-2 text-sm">An unexpected error occurred. Please try refreshing or returning home.</p>
        <div className="mt-6 flex justify-center">
          <Link to="/" className="bg-primary text-primary-foreground inline-flex items-center rounded-md px-4 py-2 text-sm font-medium transition-opacity hover:opacity-90">
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  )
}
