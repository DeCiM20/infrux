import LandingPage from '~/pages/landing'

export function meta() {
  return [
    { title: 'Infrux - Self-Hosted VPS Manager & Local Docker Dashboard' },
    { name: 'description', content: 'One calm place for your VPS, containers, and deployments. Runs locally on your machine, connects straight to your servers over SSH, and costs nothing.' },
    { name: 'keywords', content: 'Infrux, VPS manager, Docker dashboard, self-hosted server management, SSH terminal, container management, Docker Compose deployments, automatic HTTPS' },
    { name: 'robots', content: 'index, follow' },
    { tagName: 'link', rel: 'canonical', href: 'https://infrux.pages.dev/' },

    // Open Graph
    { property: 'og:type', content: 'website' },
    { property: 'og:site_name', content: 'Infrux' },
    { property: 'og:url', content: 'https://infrux.pages.dev/' },
    { property: 'og:title', content: 'Infrux - Your servers. Your peace of mind.' },
    { property: 'og:description', content: 'One calm place for your VPS, containers, and deployments. Runs on your machine. Connects straight to your servers. Costs you nothing.' },

    // Twitter
    { name: 'twitter:card', content: 'summary' },
    { name: 'twitter:title', content: 'Infrux - Your servers. Your peace of mind.' },
    { name: 'twitter:description', content: 'One calm place for your VPS, containers, and deployments. Free, local-first, and in your control.' },
  ]
}

export default function HomeRoute() {
  return <LandingPage />
}
