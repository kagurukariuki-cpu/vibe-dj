import { EchoEffect, ReverbEffect } from './effects';

export class MasterFx {
  input: GainNode;
  output: GainNode;
  echo: EchoEffect;
  reverb: ReverbEffect;

  constructor(ctx: AudioContext) {
    this.input = ctx.createGain();
    this.output = ctx.createGain();
    this.echo = new EchoEffect(ctx);
    this.reverb = new ReverbEffect(ctx);

    this.input.connect(this.echo.input);
    this.echo.output.connect(this.reverb.input);
    this.reverb.output.connect(this.output);
  }
}
