// For the single-file demo only: puts the image-reading engine (Tesseract) in demo-public/ocr so CV photos are read in the browser, with no outside service.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
const lib = new URL('../node_modules/', import.meta.url), out = new URL('../demo-public/ocr/', import.meta.url)
mkdirSync(out, { recursive: true })
copyFileSync(new URL('../public/favicon.png', import.meta.url), new URL('../favicon.png', out))
// The library passes the language data where it means the language code, so custom data never loads. Correct that one spot.
const worker = readFileSync(new URL('tesseract.js/dist/worker.min.js', lib), 'utf8'), bug = '?t:t.data})).join("+")'
if (!worker.includes(bug)) console.warn('copy-ocr: tesseract.js has changed. Check that CV photos still load.')
writeFileSync(new URL('worker.js', out), worker.replace(bug, '?t:t.code})).join("+")'))
copyFileSync(new URL('tesseract.js-core/tesseract-core-simd-lstm.wasm.js', lib), new URL('core.js', out))
writeFileSync(new URL('eng.txt', out), readFileSync(new URL('@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', lib)).toString('base64'))
