export type SourceKind = 'file' | 'capture' | 'stream';

export interface DeckSource {
  kind: SourceKind;
  supportsSeek: boolean;
  supportsPersistence: boolean;
  supportsExport: boolean;
  supportsAnalysis: 'full' | 'realtime' | 'none';
  duration: number;
  connect(destination: AudioNode): void;
  disconnect(): void;
  play(): void;
  pause(): void;
  seek(time: number): void;
  dispose(): void;
  getPosition?(): number;
  setLoop?(start: number, end: number): void;
  setLoopEnabled?(enabled: boolean): void;
  setPlaybackRate?(rate: number): void;
}
