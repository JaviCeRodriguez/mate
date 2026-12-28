export type SessionOptions = {
  writable: boolean;
  model: string | null;
  effort: string | null;
};

export function forAnotherSession(_previous: SessionOptions): SessionOptions {
  return { writable: false, model: null, effort: null };
}
