
export const logger = {
    warn: (...args: unknown[]) => {
        return console.warn(new Date().toISOString(), 'WARN', ...args);
    },
    error: (...args: unknown[]) => {
        return console.error(new Date().toISOString(), 'ERROR', ...args);
    },
    info :(...args: unknown[]) => {
        return console.log(new Date().toISOString(), 'INFO', ...args);
    }
}

export const describeError = (error: unknown): string => {
    let current = error
    let deepest: Error | undefined
    while (current instanceof Error) {
        deepest = current
        current = current.cause
    }
    return (deepest && 'code' in deepest) ? `${deepest.code}: ${deepest.message}` : deepest?.message ?? String(error)
}