<p align="center">
  <img src="repo-cover.jpg" alt="Partners cover illustration" width="1000">
</p>

# Partners

**Toadbert’s Drawing Auto-Clean** is a reversible browser patch for *Mario & Luigi: Partners in Time* on Nintendo DS. It clears the drawing at Star Shrine when the rubbing starts. The game detects completion through its usual routine and continues the scene without touch input.

**[Open the patcher · Abrir o patcher](https://piecarlos.github.io/Partners/)**

## Use the patcher

1. Drop your own `.nds` file into the patcher or choose it with the file picker.
2. Check the ROM status and hashes. Select **Apply patch** to download `_autoclean.nds`, or **Revert patch** to download `_restored.nds` from a matching patched ROM.
3. Use the downloaded file in your emulator and keep your original as a backup.

The patcher runs in memory on your device. **No ROM is uploaded or provided.**

### Optional Brazilian Portuguese translation

1. Choose the verified European ROM, clean or already patched with this site’s Auto-Clean.
2. Under **Optional PT-BR translation**, select **Choose PT-BR patch (.xdelta)** and pick your copy of the **SBraz Gamer 1.0.1.c (EUR)** .xdelta file.
3. Select **Apply PT-BR + Auto-Clean**. The result ends in _ptbr_autoclean.nds. Set the Nintendo DS language to **Spanish** to play in Portuguese.

The translation was released by SBraz Gamer. [Original forum post](https://www.romhacking.net.br/index.php?topic=1797). The site uses your local copy of the translation patch. It checks the European base and verifies the translated output before applying Auto-Clean. On a ROM with both patches, **Revert patch** removes Auto-Clean and preserves PT-BR.
## Compatibility

Verified with the clean European release (game code `ARMP`) and the SBraz Gamer PT-BR translation 1.0.1.c. Other variants can work if both byte signatures match exactly and uniquely. A different game code is shown as a warning. Missing, duplicate, mixed, or displaced signatures block editing.

The patch replaces two blocks totaling 124 bytes. It checks their expected positions in ARM9 overlay 0 using the NDS overlay and allocation tables. A full-ROM scan confirms uniqueness and can find the same pair when the tables or overlay have moved. Reverting restores both blocks and preserves other edits.

| Verified ROM | CRC32 before | CRC32 after | SHA-1 after |
| --- | --- | --- | --- |
| Europe (clean) | `3184FBC4` | `320CBE45` | `7522d68e70f2a0470ecc23526b6c87d1575deaba` |
| SBraz Gamer PT-BR 1.0.1.c | `F4478EBD` | `F7CFCB3C` | `a1954a5aa67a07ee96d12e984ba1ddd4082c43a1` |

## Run locally

Serve the repository folder with `python -m http.server 8000 --bind 127.0.0.1`, then open [localhost:8000](http://127.0.0.1:8000/). The site uses plain HTML, CSS and JavaScript with no external libraries.

Run the synthetic checks with Node.js using `npm test`. To verify your local ROMs in memory, pass either or both files to the same suite.

```sh
node tests/verify.mjs --eur "europe.nds" --pt-br "pt-br.nds"
```

## Português (Brasil)

Selecione **PT-BR** no topo do site. O patch limpa o desenho do Toadbert automaticamente no Star Shrine e deixa a cena seguir pelo fluxo normal do jogo. Funciona na edição europeia e foi validado na tradução PT-BR do SBraz Gamer 1.0.1.c. Selecione a sua ROM e use **Aplicar patch**. Para desfazer a alteração, abra o arquivo patcheado e use **Reverter patch**. Para combinar a tradução com a limpeza, clique em **Escolher patch PT-BR (.xdelta)** abaixo do seletor de ROM e escolha a sua cópia do .xdelta do SBraz Gamer 1.0.1.c (EUR) e selecione **Aplicar PT-BR + Auto-Clean**. No emulador, configure o idioma do Nintendo DS como **Espanhol**. Nenhuma ROM é fornecida.

The patcher code is [MIT-licensed](LICENSE). This is an independent fan utility.
