import { AlertTriangle, Home, RefreshCw } from "lucide-react"
import { Link, useNavigate } from "react-router-dom"
import { Button } from "~/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "~/components/ui/card"

export default function ReactErrorComponent({ type, err }: { type: "caught" | "uncaught"; err?: Error }) {
  const navigate = useNavigate()

  const [caughtTitle, caughtDetail] = type === "caught" && err ? err.message.split("//") : ["", ""]
  const title = caughtTitle?.trim() || "Something went wrong"
  const description = caughtDetail?.trim() || "An unexpected error occurred while rendering this view."

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-background p-6">
      <Card className="w-full max-w-md">
        <CardHeader className="items-center text-center">
          <div className="mb-2 flex size-11 items-center justify-center rounded-xl border border-destructive/30 bg-destructive/10 text-destructive">
            <AlertTriangle className="size-5" />
          </div>
          <CardTitle className="text-base">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>

        {type === "uncaught" && err?.message && (
          <CardContent>
            <pre className="max-h-32 overflow-auto rounded-md border bg-muted/40 p-3 font-mono text-[11px] text-muted-foreground">{err.message}</pre>
          </CardContent>
        )}

        <CardFooter className="justify-center gap-2">
          <Button type="button" onClick={() => navigate(0)}>
            <RefreshCw className="size-4" />
            Try again
          </Button>
          <Button type="button" variant="outline" asChild>
            <Link to="/">
              <Home className="size-4" />
              Overview
            </Link>
          </Button>
        </CardFooter>
      </Card>
    </div>
  )
}
