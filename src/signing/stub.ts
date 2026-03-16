import type { Signer } from './signer.js';

export class StubSigner implements Signer {
  async sign(_urlPath: string, _params: Record<string, string>): Promise<string> {
    process.stderr.write('WARNING: mtgsig signing is a stub — requests may fail without valid signature\n');
    return '';
  }
}
