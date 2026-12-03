declare module "socket.io-client" {
  export interface Socket {
    on(event: string, listener: (...args: unknown[]) => void): this;
    emit(event: string, ...args: unknown[]): this;
    disconnect(): this;
  }
  export interface SocketOptions {
    transports?: string[];
    auth?: unknown;
    reconnection?: boolean;
    reconnectionAttempts?: number;
    reconnectionDelay?: number;
  }
  export function io(url: string, options?: SocketOptions): Socket;
}