type GuardResult<T> = [T | null, Error | null]

export async function guard<T>(fn: () => Promise<T> | T): Promise<GuardResult<T>> {
    try {
        const data = await fn()
        return [data, null]
    } catch (err) {
        return [null, err instanceof Error ? err : new Error(String(err))]
    }
}
