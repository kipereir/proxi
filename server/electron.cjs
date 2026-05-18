// Thin CJS bootstrap for Electron.
// "type": "module" in package.json causes Electron to choke on .js files that
// use require() internally. A .cjs entry point always loads as CommonJS,
// from which we can dynamic-import the ESM server normally.
const path = require('path')
const { pathToFileURL } = require('url')

import(pathToFileURL(path.join(__dirname, 'index.js'))).catch(err => {
  console.error('[electron] failed to load server:', err)
  process.exit(1)
})
