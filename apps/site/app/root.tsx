import '~/index.css'
import { isRouteErrorResponse, Links, Meta, Outlet, Scripts, ScrollRestoration } from 'react-router'
import Navbar from '~/components/custom/navbar'
import Footer from '~/components/custom/footer'
import ErrorPage from '~/components/error'
import NotFoundPage from '~/components/not-found'

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark scroll-smooth">
      <head>
        <meta charSet="UTF-8" />
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <meta name="theme-color" content="#0a0c0a" />

        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet" />

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'SoftwareApplication',
              name: 'Infrux',
              url: 'https://infrux.pages.dev/',
              applicationCategory: 'DeveloperApplication',
              operatingSystem: 'Linux, macOS, Windows, Docker',
              description: 'Self-hosted VPS manager and local Docker dashboard. Connects directly to your servers over SSH with no background agent.',
              offers: {
                '@type': 'Offer',
                price: '0',
                priceCurrency: 'USD',
              },
            }),
          }}
        />

        <Meta />
        <Links />
      </head>
      <body className="min-h-screen w-full overflow-x-hidden bg-[#0a0c0a] font-sans text-[#eef3ec] antialiased">
        <Navbar />
        {children}
        <Footer />
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  )
}

export default function App() {
  return <Outlet />
}

export function ErrorBoundary({ error }: { error: unknown }) {
  let message = 'Oops!'

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? '404' : 'Error'
  }

  return message === '404' ? <NotFoundPage /> : <ErrorPage />
}
