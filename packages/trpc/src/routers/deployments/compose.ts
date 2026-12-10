import type { DeployNetworkInput, DeployServiceInput } from "./schema.js"

function quote(value: string): string {
  return `"${value.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`
}

function formatComposeMemory(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return ""
  if (/[a-z]$/i.test(trimmed)) return trimmed
  const gb = Number(trimmed)
  if (!Number.isFinite(gb) || gb <= 0) return trimmed
  return Number.isInteger(gb) ? `${gb}g` : `${Math.round(gb * 1024)}m`
}

function buildTraefikLabelLines(svc: DeployServiceInput): string[] {
  if (!svc.traefik.enabled) return []

  const isReplicated = svc.replication.enabled && svc.replication.replicas > 1
  const serviceName = (!isReplicated && svc.containerName.trim()) || svc.identifier.trim()
  const domain = svc.traefik.domain.trim()
  const port = svc.traefik.port.trim()
  const network = svc.traefik.network.trim()

  const lines: string[] = [
    `      - ${quote("traefik.enable=true")}`,
    `      - ${quote(`traefik.docker.network=${network}`)}`,
    "",
    "      # 🌍 HTTPS Router",
    `      - ${quote(`traefik.http.routers.${serviceName}.rule=Host(\`${domain}\`)`)}`,
    `      - ${quote(`traefik.http.routers.${serviceName}.entrypoints=websecure`)}`,
    `      - ${quote(`traefik.http.routers.${serviceName}.tls.certresolver=letsencrypt`)}`,
    `      - ${quote(`traefik.http.routers.${serviceName}.service=${serviceName}`)}`,
  ]

  if (svc.traefik.hsts) lines.push(`      - ${quote(`traefik.http.routers.${serviceName}.middlewares=hsts`)}`)

  if (svc.traefik.redirectHttp) {
    lines.push(
      "",
      "      # 🔁 HTTP Redirect Router",
      `      - ${quote(`traefik.http.routers.${serviceName}-http.rule=Host(\`${domain}\`)`)}`,
      `      - ${quote(`traefik.http.routers.${serviceName}-http.entrypoints=web`)}`,
      `      - ${quote(`traefik.http.routers.${serviceName}-http.middlewares=redirect-to-https`)}`,
      `      - ${quote(`traefik.http.routers.${serviceName}-http.service=${serviceName}`)}`,
    )
  }

  lines.push("", "      # 🔌 Service definition", `      - ${quote(`traefik.http.services.${serviceName}.loadbalancer.server.port=${port}`)}`)

  if (svc.traefik.hsts) {
    lines.push(
      "",
      "      # 🔐 HSTS Middleware",
      `      - ${quote("traefik.http.middlewares.hsts.headers.stsSeconds=31536000")}`,
      `      - ${quote("traefik.http.middlewares.hsts.headers.stsIncludeSubdomains=true")}`,
      `      - ${quote("traefik.http.middlewares.hsts.headers.stsPreload=true")}`,
    )
  }

  if (svc.traefik.redirectHttp) {
    lines.push("", "      # 🔁 Redirect Middleware", `      - ${quote("traefik.http.middlewares.redirect-to-https.redirectscheme.scheme=https")}`)
  }

  return lines
}

export function buildComposeYaml(networks: DeployNetworkInput[], services: DeployServiceInput[]): string {
  const lines: string[] = ["services:"]
  const serviceMap = new Map(services.map(s => [s.id, s]))

  for (const svc of services) {
    const key = svc.identifier.trim()
    const containerName = svc.containerName.trim()
    const registry = svc.registryUrl.trim().replace(/\/+$/, "")
    const imagePath = svc.imagePath.trim()
    const tag = svc.tag.trim()
    const fullImage = registry ? `${registry}/${imagePath}:${tag}` : `${imagePath}:${tag}`

    lines.push(`  ${key}:`)

    if (svc.source === "build") {
      lines.push("    build:")
      lines.push(`      context: ${svc.buildContext.trim() || "."}`)
      if (svc.dockerfile.trim()) lines.push(`      dockerfile: ${svc.dockerfile.trim()}`)
    }

    lines.push(`    image: ${fullImage}`)
    const isReplicated = svc.replication.enabled && svc.replication.replicas > 1
    if (containerName && !isReplicated) lines.push(`    container_name: ${containerName}`)
    lines.push(`    restart: ${svc.restart}`)

    if (svc.command.trim()) lines.push(`    command: ${svc.command.trim()}`)

    if (svc.envFile.trim()) {
      lines.push("    env_file:")
      lines.push(`      - ${svc.envFile.trim()}`)
    }

    if (svc.ports.length > 0) {
      lines.push("    ports:")
      for (const p of svc.ports) {
        const prefix = p.localhostOnly ? "127.0.0.1:" : ""
        const suffix = p.protocol === "udp" ? "/udp" : ""
        lines.push(`      - ${quote(`${prefix}${p.hostPort.trim()}:${p.containerPort.trim()}${suffix}`)}`)
      }
    }

    if (svc.volumes.length > 0) {
      lines.push("    volumes:")
      for (const v of svc.volumes) {
        lines.push(`      - ${v.source.trim()}:${v.target.trim()}:${v.permission}`)
      }
    }

    const validDeps = svc.dependsOn.filter(d => serviceMap.has(d.serviceId))
    if (validDeps.length > 0) {
      lines.push("    depends_on:")
      for (const d of validDeps) {
        const target = serviceMap.get(d.serviceId)
        if (!target) continue
        lines.push(`      ${target.identifier.trim()}:`)
        lines.push(`        condition: ${d.condition}`)
      }
    }

    if (svc.networks.length > 0) {
      lines.push("    networks:")
      for (const net of svc.networks) lines.push(`      - ${net}`)
    }

    if (svc.healthcheck.enabled && svc.healthcheck.test.trim()) {
      lines.push("    healthcheck:")
      lines.push(`      test: ["CMD-SHELL", ${quote(svc.healthcheck.test.trim())}]`)
      if (svc.healthcheck.interval.trim()) lines.push(`      interval: ${svc.healthcheck.interval.trim()}`)
      if (svc.healthcheck.timeout.trim()) lines.push(`      timeout: ${svc.healthcheck.timeout.trim()}`)
      if (svc.healthcheck.retries.trim()) lines.push(`      retries: ${svc.healthcheck.retries.trim()}`)
      if (svc.healthcheck.startPeriod.trim()) lines.push(`      start_period: ${svc.healthcheck.startPeriod.trim()}`)
    }

    const hasLimits = Boolean(svc.resources.cpus.trim() || svc.resources.memory.trim())
    const hasReservations = svc.replication.enabled && Boolean(svc.replication.reservations.cpus.trim() || svc.replication.reservations.memory.trim())
    if (svc.replication.enabled || hasLimits) {
      lines.push("    deploy:")
      if (svc.replication.enabled) {
        lines.push(`      replicas: ${svc.replication.replicas}`)
      }
      if (hasLimits || hasReservations) {
        lines.push("      resources:")
        if (hasLimits) {
          lines.push("        limits:")
          if (svc.resources.cpus.trim()) lines.push(`          cpus: ${quote(svc.resources.cpus.trim())}`)
          if (svc.resources.memory.trim()) lines.push(`          memory: ${formatComposeMemory(svc.resources.memory)}`)
        }
        if (hasReservations) {
          lines.push("        reservations:")
          if (svc.replication.reservations.cpus.trim()) lines.push(`          cpus: ${quote(svc.replication.reservations.cpus.trim())}`)
          if (svc.replication.reservations.memory.trim()) lines.push(`          memory: ${formatComposeMemory(svc.replication.reservations.memory)}`)
        }
      }
    }

    if (svc.logRotation) {
      lines.push("    logging:")
      lines.push('      driver: "json-file"')
      lines.push("      options:")
      lines.push('        max-size: "10m"')
      lines.push('        max-file: "3"')
    }

    const traefikLines = buildTraefikLabelLines(svc)
    const extraLabels = svc.customLabels.filter(l => l.key.trim()).map(l => `      - ${quote(`${l.key.trim()}=${l.value}`)}`)
    if (traefikLines.length > 0 || extraLabels.length > 0) {
      lines.push("    labels:")
      lines.push(...traefikLines)
      if (traefikLines.length > 0 && extraLabels.length > 0) lines.push("", "      # Custom labels")
      lines.push(...extraLabels)
    }
  }

  lines.push("")
  lines.push("networks:")
  for (const net of networks) {
    lines.push(`  ${net.name.trim()}:`)
    if (net.external) lines.push("    external: true")
  }

  return `${lines.join("\n")}\n`
}

export function collectEnvFiles(services: DeployServiceInput[]): Map<string, string> {
  const files = new Map<string, string[]>()

  for (const svc of services) {
    const vars = svc.envVars.filter(v => v.key.trim())
    if (vars.length === 0) continue

    const filename = svc.envFile.trim() || ".env"
    const existing = files.get(filename) ?? []
    for (const v of vars) existing.push(`${v.key.trim()}=${v.value}`)
    files.set(filename, existing)
  }

  const result = new Map<string, string>()
  for (const [filename, entries] of files) {
    result.set(filename, `${entries.join("\n")}\n`)
  }
  return result
}
