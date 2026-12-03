import { hashRom, inspectRom, transformRom } from './patcher.js';

let rom;

self.onmessage = async ({ data }) => {
  try {
    if (data.file) {
      rom = new Uint8Array(await data.file.arrayBuffer());
      const inspection = inspectRom(rom);
      self.postMessage({ inspection, hashes: await hashRom(rom) });
      if (inspection.state === 'incompatible') rom = undefined;
      return;
    }
    const output = transformRom(rom, data.operation);
    const hashes = await hashRom(output);
    self.postMessage({ output: output.buffer, hashes }, [output.buffer]);
  } catch {
    self.postMessage({ error: data.file ? 'readError' : 'patchError' });
  }
};
