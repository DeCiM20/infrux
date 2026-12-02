/**
 * Shared utility functions for parsing and mapping data.
 */

export function asObject(value: unknown): Record<string, unknown> | null {
	if (!value || typeof value !== 'object' || Array.isArray(value)) return null
	return value as Record<string, unknown>
}

export function toBooleanMap(obj: unknown): Record<string, boolean> {
	if (!obj || typeof obj !== 'object') return {}
	const record = asObject(obj)
	if (!record) return {}

	const result: Record<string, boolean> = {}
	for (const [key, value] of Object.entries(record)) {
		result[key] = Boolean(value)
	}
	return result
}

export function asNumericMap<T extends string>(value: unknown, allowedKeys?: T[]): Partial<Record<T, number>> {
	const record = asObject(value)
	if (!record) return {}

	const result: Partial<Record<T, number>> = {}
	for (const [key, val] of Object.entries(record)) {
		if ((!allowedKeys || allowedKeys.includes(key as T)) && typeof val === 'number') {
			result[key as T] = val
		}
	}
	return result
}

/**
 * Simplifies complex recursive JSON types into a flat Record<string, unknown>.
 * This helps prevent 'Type instantiation is excessively deep' errors in the frontend.
 */
export function asJson<T = unknown>(value: unknown): Record<string, T> {
	return (value as Record<string, T>) ?? {}
}
