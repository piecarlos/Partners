const copy = {
  en: {
    language: 'Language',
    patchName: 'Auto-Clean',
    lede: 'Clear the drawing at Star Shrine automatically and continue the scene without using the stylus.',
    console: 'Patch your ROM',
    compatibility: 'European release and compatible PT-BR translations',
    local: 'Runs locally',
    choose: 'Choose a .nds file',
    drop: 'or drop it here',
    footer: 'Your file stays on this device. No ROM is provided.',
    source: 'Source on GitHub',
    gameCode: 'Game code',
    gameTitle: 'Game title',
    input: 'Input',
    output: 'Output',
    download: 'Download again',
    apply: 'Apply patch',
    revert: 'Revert patch',
    busy: 'Checking ROM…',
    processing: 'Preparing download…',
    original: 'Ready to patch',
    patched: 'Already patched',
    incompatible: 'Incompatible',
    error: 'Could not complete',
    done: 'File ready',
    doneDetail: 'Your download was requested. Use the link below to download it again.',
    overlay: 'Both signatures matched once at the expected offsets in ARM9 overlay 0.',
    scan: 'Both signatures matched once in the full file scan, at the expected distance from each other.',
    variant: 'The game title or code differs from the European reference. Both byte signatures still have to match exactly.',
    extension: 'Select a .nds file.',
    multiple: 'Choose one ROM at a time.',
    header: 'The file lacks a recognizable Nintendo DS header.',
    ambiguous: 'One or more signatures appear multiple times or in both states. Editing is blocked.',
    mixed: 'The two blocks are in different patch states. Editing is blocked.',
    missing: 'Could not find both exact signatures in the original or patched state.',
    layout: 'Both signatures were found, but their distance is different from the expected layout.',
    readError: 'The ROM could not be read or checked. Choose the file again.',
    patchError: 'The edited file could not be prepared. You can try again.',
  },
  'pt-BR': {
    language: 'Idioma',
    patchName: 'Limpeza automática',
    lede: 'Limpe automaticamente o desenho no Star Shrine e continue a cena sem precisar da caneta.',
    console: 'Aplique o patch à sua ROM',
    compatibility: 'Versão europeia e traduções PT-BR compatíveis',
    local: 'Processamento local',
    choose: 'Escolher arquivo .nds',
    drop: 'ou arraste o arquivo para cá',
    footer: 'Seu arquivo fica neste dispositivo. Nenhuma ROM é fornecida.',
    source: 'Código no GitHub',
    gameCode: 'Código do jogo',
    gameTitle: 'Título do jogo',
    input: 'Entrada',
    output: 'Saída',
    download: 'Baixar novamente',
    apply: 'Aplicar patch',
    revert: 'Reverter patch',
    busy: 'Verificando ROM…',
    processing: 'Preparando download…',
    original: 'Pronta para aplicar',
    patched: 'Patch já aplicado',
    incompatible: 'Incompatível',
    error: 'Falha no processamento',
    done: 'Arquivo pronto',
    doneDetail: 'O download foi solicitado. Use o link abaixo para baixar novamente.',
    overlay: 'As duas assinaturas apareceram uma única vez, nos endereços esperados do overlay ARM9 0.',
    scan: 'A busca no arquivo inteiro encontrou as duas assinaturas uma única vez e à distância esperada entre elas.',
    variant: 'O título ou código difere da referência europeia. As duas assinaturas ainda precisam coincidir byte a byte.',
    extension: 'Selecione um arquivo .nds.',
    multiple: 'Selecione uma ROM por vez.',
    header: 'O arquivo não contém um cabeçalho reconhecível de Nintendo DS.',
    ambiguous: 'Há assinaturas repetidas ou nos dois estados do patch. A edição foi bloqueada.',
    mixed: 'Os dois blocos estão em estados diferentes. A edição foi bloqueada.',
    missing: 'As duas assinaturas exatas não foram encontradas no estado original nem no estado com patch.',
    layout: 'As duas assinaturas foram encontradas, mas a distância entre elas difere do esperado.',
    readError: 'Não foi possível ler ou verificar a ROM. Selecione o arquivo novamente.',
    patchError: 'Não foi possível preparar o arquivo editado. Você pode tentar novamente.',
  },
};

const el = (id) => document.getElementById(id);
const dropzone = el('dropzone');
const fileInput = el('file');
const transform = el('transform');
const download = el('download');
let language = 'en';
let file;
let worker;
let inspection;
let inputHashes;
let outputHashes;
let outputUrl;
let phase = 'idle';
let issue;
let dragDepth = 0;

function render() {
  const words = copy[language];
  const operation = inspection?.state === 'patched' ? 'revert' : 'apply';
  const editable = inspection && ['original', 'patched'].includes(inspection.state);
  const status = phase === 'checked' ? inspection.state : phase;
  const method = inspection?.method ? words[inspection.method] : '';
  const message = words[issue ?? inspection?.reason] ?? (phase === 'done' ? words.doneDetail : '');
  document.documentElement.lang = language;
  for (const node of document.querySelectorAll('[data-text]')) node.textContent = words[node.dataset.text];
  for (const node of document.querySelectorAll('[data-aria]')) node.setAttribute('aria-label', words[node.dataset.aria]);
  for (const button of document.querySelectorAll('[data-lang]')) button.setAttribute('aria-pressed', String(button.dataset.lang === language));
  el('result').hidden = phase === 'idle';
  el('file-name').textContent = file?.name ?? '';
  el('status').textContent = words[status] ?? '';
  el('status').dataset.state = status === 'processing' ? 'busy' : status;
  el('detail').textContent = [message, method].filter(Boolean).join(' ');
  el('detail').hidden = !message && !method;
  el('warning').hidden = !inspection?.warning;
  el('warning').textContent = words.variant;
  el('rom-meta').hidden = !inspection?.header;
  el('game-code').textContent = inspection?.header?.gameCode ?? '';
  el('game-title').textContent = inspection?.header?.title ?? '';
  el('hashes').hidden = !inputHashes;
  el('output-hashes').hidden = !outputHashes;
  el('in-crc').textContent = inputHashes?.crc32 ?? '';
  el('in-sha').textContent = inputHashes?.sha1 ?? '';
  el('out-crc').textContent = outputHashes?.crc32 ?? '';
  el('out-sha').textContent = outputHashes?.sha1 ?? '';
  el('actions').hidden = !editable;
  transform.hidden = phase === 'done';
  transform.disabled = phase === 'processing';
  transform.textContent = words[operation];
  download.hidden = !outputUrl;
}

function update() {
  render();
  el('announcer').textContent = [el('status').textContent, el('detail').textContent].filter(Boolean).join(' ');
}

function releaseOutput() {
  if (outputUrl) URL.revokeObjectURL(outputUrl);
  outputUrl = undefined;
  outputHashes = undefined;
  download.removeAttribute('href');
}

function fail(error) {
  phase = 'error';
  issue = error;
  update();
}

function select(files) {
  if (!files.length) return;
  worker?.terminate();
  releaseOutput();
  inspection = undefined;
  inputHashes = undefined;
  issue = undefined;
  file = files.length === 1 ? files[0] : undefined;
  if (!file) return fail('multiple');
  if (!/\.nds$/i.test(file.name)) return fail('extension');

  phase = 'busy';
  update();
  try {
    worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    worker.onerror = () => {
      const checking = phase === 'busy';
      inspection = undefined;
      fail(checking ? 'readError' : 'patchError');
    };
    worker.onmessage = ({ data }) => {
      if (data.error) return fail(data.error);
      if (data.inspection) {
        inspection = data.inspection;
        inputHashes = data.hashes;
        phase = 'checked';
        update();
        return;
      }
      const suffix = inspection.state === 'patched' ? '_restored' : '_autoclean';
      outputUrl = URL.createObjectURL(new Blob([data.output], { type: 'application/octet-stream' }));
      outputHashes = data.hashes;
      download.href = outputUrl;
      download.download = file.name.replace(/\.nds$/i, '') + suffix + '.nds';
      phase = 'done';
      update();
      download.focus();
      download.click();
    };
    worker.postMessage({ file });
  } catch {
    fail('readError');
  }
}

for (const button of document.querySelectorAll('[data-lang]')) {
  button.addEventListener('click', () => {
    language = button.dataset.lang;
    update();
  });
}

el('choose').addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', () => {
  select(fileInput.files);
  fileInput.value = '';
});

const draggingFiles = (event) => event.dataTransfer.types.includes('Files');
window.addEventListener('dragover', (event) => {
  if (draggingFiles(event)) event.preventDefault();
});
window.addEventListener('drop', (event) => {
  if (draggingFiles(event)) event.preventDefault();
});
dropzone.addEventListener('dragenter', (event) => {
  if (!draggingFiles(event)) return;
  dragDepth++;
  dropzone.classList.add('is-over');
});
dropzone.addEventListener('dragover', (event) => {
  if (!draggingFiles(event)) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = 'copy';
});
dropzone.addEventListener('dragleave', () => {
  dragDepth = Math.max(0, dragDepth - 1);
  if (!dragDepth) dropzone.classList.remove('is-over');
});
dropzone.addEventListener('drop', (event) => {
  if (!draggingFiles(event)) return;
  event.preventDefault();
  dragDepth = 0;
  dropzone.classList.remove('is-over');
  select(event.dataTransfer.files);
});

transform.addEventListener('click', () => {
  phase = 'processing';
  issue = undefined;
  update();
  worker.postMessage({ operation: inspection.state === 'patched' ? 'revert' : 'apply' });
});

render();
