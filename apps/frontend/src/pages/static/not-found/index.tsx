import { ArrowLeft, Compass, Home } from "lucide-react"
import { Link, useNavigate } from "react-router-dom"
import { Button } from "~/components/ui/button"
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "~/components/ui/card"

export default function NotFoundPage() {
  const navigate = useNavigate()

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-background p-6">
      <Card className="w-full max-w-md">
        <CardHeader className="items-center text-center">
          <div className="mb-2 flex size-11 items-center justify-center rounded-xl border bg-muted text-muted-foreground">
            <Compass className="size-5" />
          </div>
          <span className="mb-1 inline-flex items-center rounded-md border border-primary/30 bg-primary/10 px-2 py-0.5 font-mono text-[11px] font-medium text-primary">
            404
          </span>
          <CardTitle className="text-base">Page not found</CardTitle>
          <CardDescription>The page you requested doesn&apos;t exist or may have been moved.</CardDescription>
        </CardHeader>

        <CardFooter className="justify-center gap-2">
          <Button type="button" variant="outline" onClick={() => navigate(-1)}>
            <ArrowLeft className="size-4" />
            Go back
          </Button>
          <Button type="button" asChild>
            <Link to="/">
              <Home className="size-4" />
              Back to Overview
            </Link>
          </Button>
        </CardFooter>
      </Card>
    </div>
  )
}
