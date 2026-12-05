import Button from './ui/button'

export default function NotFoundPage() {
  return (
    <div className="bg-background text-foreground flex min-h-screen w-full items-center justify-center px-5">
      <div className="max-w-md text-center">
        <h1 className="text-primary text-7xl font-bold">404</h1>
        <p className="mt-4 text-2xl font-bold">Page Not Found</p>
        <p className="text-muted-foreground mt-2 text-sm">The page you are looking for does not exist or has been moved.</p>
        <div className="mt-6 flex justify-center">
          <Button to="/" showArrow>
            Return Home
          </Button>
        </div>
      </div>
    </div>
  )
}
