type Handler = (payload?: any) => void;

export class ControlBus {
  private handlers = new Map<string, Set<Handler>>();

  on(event: string, handler: Handler): () => void {
    if (!this.handlers.has(event)) this.handlers.set(event, new Set());
    this.handlers.get(event)!.add(handler);
    return () => this.off(event, handler);
  }

  off(event: string, handler: Handler) {
    this.handlers.get(event)?.delete(handler);
  }

  emit(event: string, payload?: any) {
    this.handlers.get(event)?.forEach((h) => h(payload));
  }
}

export const bus = new ControlBus();
