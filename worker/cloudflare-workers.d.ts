// The parts of Cloudflare's Workers runtime that the live rooms use (worker/room.ts): Durable
// Objects with hibernating WebSockets and alarms. Declared here, small, rather than pulling the
// whole @cloudflare/workers-types into the project's types.

interface RoomSocket {
  send(message: string): void;
  close(code?: number, reason?: string): void;
  serializeAttachment(value: unknown): void;
  deserializeAttachment(): unknown;
}

declare class WebSocketPair {
  0: RoomSocket & WebSocket;
  1: RoomSocket;
}

interface DurableObjectStorageLike {
  get<T>(key: string): Promise<T | undefined>;
  put(key: string, value: unknown): Promise<void>;
  deleteAll(): Promise<void>;
  setAlarm(at: number): Promise<void>;
  deleteAlarm(): Promise<void>;
}

interface DurableObjectStateLike {
  storage: DurableObjectStorageLike;
  acceptWebSocket(socket: RoomSocket, tags?: string[]): void;
  getWebSockets(tag?: string): RoomSocket[];
  getTags(socket: RoomSocket): string[];
  blockConcurrencyWhile<T>(fn: () => Promise<T>): Promise<T>;
}

declare module "cloudflare:workers" {
  export class DurableObject<E = unknown> {
    constructor(ctx: DurableObjectStateLike, env: E);
    protected ctx: DurableObjectStateLike;
    protected env: E;
  }
}

interface ResponseInit {
  webSocket?: unknown;
}
