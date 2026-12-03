import { hashRom, inspectRom, sha1, transformRom } from './patcher.js';
import { TRANSLATION, translateRom } from './translation.js';

const patchedEurope = '7522d68e70f2a0470ecc23526b6c87d1575deaba';
let rom;
let inputSha;

self.onmessage = async ({ data }) => {
  try {
    if (data.file) {
      rom = new Uint8Array(await data.file.arrayBuffer());
      const inspection = inspectRom(rom);
      const hashes = await hashRom(rom);
      inputSha = hashes.sha1;
      const translationEligible = inputSha === TRANSLATION.source || inputSha === patchedEurope;
      self.postMessage({ inspection, hashes, translationEligible });
      if (inspection.state === 'incompatible') rom = undefined;
      return;
    }
    let output;
    if (data.translation) {
      try {
        if (data.translation.size > 1024 * 1024) throw new Error('Translation patch is too large');
        const patch = new Uint8Array(await data.translation.arrayBuffer());
        const base = inputSha === patchedEurope ? transformRom(rom, 'revert') : rom;
        const baseSha = inputSha === patchedEurope ? await sha1(base) : inputSha;
        output = transformRom(await translateRom(base, patch, baseSha), 'apply');
      } catch {
        self.postMessage({ error: 'translationError' });
        return;
      }
    } else {
      output = transformRom(rom, data.operation);
    }
    const hashes = await hashRom(output);
    self.postMessage({ output: output.buffer, hashes, translated: Boolean(data.translation) }, [output.buffer]);
  } catch {
    self.postMessage({ error: data.file ? 'readError' : 'patchError' });
  }
};
