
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