import { Link } from "react-router-dom"
import { Button } from "~/components/ui/button"

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-3xl font-semibold">404</h1>
      <p className="text-sm text-muted-foreground">Page not found.</p>
      <Button asChild>
        <Link to="/">Back to Overview</Link>
      </Button>
    </div>
  )
}
