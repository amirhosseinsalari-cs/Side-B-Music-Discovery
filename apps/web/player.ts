export type State = {
  id: string;
  elapsed: number;
  playing: boolean;
  error?: string;
};
export class PreviewClock {
  state: State = { id: "", elapsed: 0, playing: false };
  toggle(id: string, ref: string | null) {
    if (!ref?.startsWith("clock:"))
      return (this.state = {
        id,
        elapsed: 0,
        playing: false,
        error: "Preview unavailable. Retry playback.",
      });
    const fresh = this.state.id !== id || this.state.elapsed >= 30;
    return (this.state = {
      id,
      elapsed: fresh ? 0 : this.state.elapsed,
      playing: fresh || !this.state.playing,
    });
  }
  tick() {
    if (!this.state.playing) return this.state;
    const elapsed = Math.min(30, this.state.elapsed + 1);
    return (this.state = { ...this.state, elapsed, playing: elapsed < 30 });
  }
}
