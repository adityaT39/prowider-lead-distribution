type LogLevel = 'info' | 'warn' | 'error';
type LogContext = Record<string, unknown>;

function serialize(value: unknown): unknown {
  if (!(value instanceof Error)) return value;
  return { name: value.name, message: value.message, stack: value.stack };
}

function write(level: LogLevel, message: string, context: LogContext = {}): void {
  const details = Object.fromEntries(
    Object.entries(context).map(([key, value]) => [key, serialize(value)]),
  );
  const line = JSON.stringify({ ...details, level, message, time: new Date().toISOString() });
  // eslint-disable-next-line no-console -- the one place where logs reach the console
  console[level](line);
}

/** Writes one JSON object per line, so hosted logs can be searched by field. */
export const logger = {
  info: (message: string, context?: LogContext) => write('info', message, context),
  warn: (message: string, context?: LogContext) => write('warn', message, context),
  error: (message: string, context?: LogContext) => write('error', message, context),
};
