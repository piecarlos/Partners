const copy = {
  en: {
    language: 'Language',
    patchName: 'Auto-Clean',
    translation: 'Optional PT-BR translation',
    translationHelp: 'Use the SBraz Gamer 1.0.1.c (EUR) .xdelta file. Set the DS language to Spanish to play in Portuguese.',
    translationChoose: 'Choose PT-BR patch (.xdelta)',
    translationSource: 'Original SBraz Gamer forum post',
    translationClear: 'Remove',
    translationApply: 'Apply PT-BR + Auto-Clean',
    translationBase: 'This ROM is not the expected base for the translation.',
    referenceRom: 'Use Mario & Luigi - Partners in Time (Europe) (En,Fr,De,Es,It).nds, game code ARMP. CRC32: 3184FBC4 (clean) or 320CBE45 (with Auto-Clean).',
    translationFormat: 'Choose the SBraz Gamer .xdelta file, up to 1 MiB.',
    translationError: 'The patch did not produce the verified SBraz Gamer translation. Check the .xdelta file and try again.',
    translated: 'Your PT-BR + Auto-Clean ROM is ready. Set the DS language to Spanish to play in Portuguese.',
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
    translation: 'Tradução PT-BR opcional',
    translationHelp: 'Use o arquivo .xdelta do SBraz Gamer 1.0.1.c (EUR). Para jogar em português, selecione Espanhol no idioma do Nintendo DS.',
    translationChoose: 'Escolher patch PT-BR (.xdelta)',
    translationSource: 'Tópico original do SBraz Gamer',
    translationClear: 'Remover',
    translationApply: 'Aplicar PT-BR + Auto-Clean',
    translationBase: 'Esta ROM não é a base esperada para a tradução.',
    referenceRom: 'Use Mario & Luigi - Partners in Time (Europe) (En,Fr,De,Es,It).nds, código ARMP. CRC32: 3184FBC4 (limpa) ou 320CBE45 (com Auto-Clean).',
    translationFormat: 'Selecione o arquivo .xdelta do SBraz Gamer, de até 1 MiB.',
    translationError: 'O patch não gerou a tradução verificada do SBraz Gamer. Confira o arquivo .xdelta e tente novamente.',
    translated: 'Sua ROM com PT-BR e Auto-Clean está pronta. Para jogar em português, selecione Espanhol no idioma do Nintendo DS.',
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
const translationInput = el('translation-file');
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
let translationFile;
let translationIssue;
let translationEligible = false;
let translated = false;

function render() {
  const words = copy[language];
  const operation = inspection?.state === 'patched' ? 'revert' : 'apply';
  const editable = inspection && ['original', 'patched'].includes(inspection.state);
  const translationWarning = translationIssue ?? (translationFile && inputHashes && !translationEligible ? 'translationBase' : undefined);
  const status = phase === 'checked' ? inspection.state : phase;
  const method = inspection?.method ? words[inspection.method] : '';
  const message = words[issue ?? inspection?.reason] ?? (phase === 'done' ? (translated ? words.translated : words.doneDetail) : '');
  document.documentElement.lang = language;
  for (const node of document.querySelectorAll('[data-text]')) {
    const label = words[node.dataset.text];
    if (typeof label === 'string') node.textContent = label;
  }
  for (const node of document.querySelectorAll('[data-aria]')) node.setAttribute('aria-label', words[node.dataset.aria]);
  for (const button of document.querySelectorAll('[data-lang]')) button.setAttribute('aria-pressed', String(button.dataset.lang === language));
  el('result').hidden = phase === 'idle';
  el('file-name').textContent = file?.name ?? '';
  el('status').textContent = words[status] ?? '';
  el('status').dataset.state = status === 'processing' ? 'busy' : status;
  const reference = status === 'incompatible' && translationWarning !== 'translationBase' ? words.referenceRom : '';
  el('detail').textContent = [message, method, reference].filter(Boolean).join(' ');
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
  transform.disabled = phase === 'processing' || Boolean(translationWarning);
  el('translation-choose').disabled = phase === 'processing';
  el('translation-clear').disabled = phase === 'processing';
  el('translation-clear').hidden = !translationFile;
  el('translation-name').textContent = translationFile?.name ?? '';
  el('translation-warning').textContent = translationWarning === 'translationBase'
    ? [words.translationBase, words.referenceRom].join(' ')
    : words[translationWarning] ?? '';
  el('translation-warning').hidden = !translationWarning;
  transform.textContent = translationFile ? words.translationApply : words[operation];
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
  translated = false;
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
  translationEligible = false;
  issue = undefined;
  file = files.length === 1 ? files[0] : undefined;
  if (!file) return fail('multiple');
  if (!/\.nds$/i.test(file.name)) return fail('extension');

  phase = 'busy';
  update();
  try {
    worker = new Worker(new URL('./worker.js?v=2', import.meta.url), { type: 'module' });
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
        translationEligible = data.translationEligible;
        phase = 'checked';
        update();
        return;
      }
      translated = data.translated;
      const suffix = translated ? '_ptbr_autoclean' : inspection.state === 'patched' ? '_restored' : '_autoclean';
      outputUrl = URL.createObjectURL(new Blob([data.output], { type: 'application/octet-stream' }));
      outputHashes = data.hashes;
      download.href = outputUrl;
      const name = file.name.replace(/\.nds$/i, '');
      download.download = (translated ? name.replace(/_autoclean$/i, '') : name) + suffix + '.nds';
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

function chooseTranslation(file) {
  releaseOutput();
  translationIssue = file && (!/\.xdelta$/i.test(file.name) || file.size > 1024 * 1024)
    ? 'translationFormat'
    : undefined;
  translationFile = file;
  if (inspection && phase !== 'busy') {
    phase = 'checked';
    issue = undefined;
  }
  update();
}

el('translation-choose').addEventListener('click', () => translationInput.click());
translationInput.addEventListener('change', () => {
  if (translationInput.files.length) chooseTranslation(translationInput.files[0]);
  translationInput.value = '';
});
el('translation-clear').addEventListener('click', () => {
  chooseTranslation(undefined);
  el('translation-choose').focus();
});
transform.addEventListener('click', () => {
  phase = 'processing';
  issue = undefined;
  update();
  worker.postMessage({ operation: inspection.state === 'patched' ? 'revert' : 'apply', translation: translationFile });
});

render();
