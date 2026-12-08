type TimeoutId = ReturnType<typeof setTimeout>;
type IntervalId = ReturnType<typeof setInterval>;
type Handler = (...args: never[]) => void;
export declare function wallSetTimeout(handler: Handler, timeout?: number, ...args: unknown[]): TimeoutId;
export declare function wallClearTimeout(id: TimeoutId | null | undefined): void;
export declare function wallSetInterval(handler: Handler, timeout?: number, ...args: unknown[]): IntervalId;
export declare function wallClearInterval(id: IntervalId | null | undefined): void;
export {};
