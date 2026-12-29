# Mon€yPo$

App per seguire spese, entrate e budget dal telefono. Nessun account: i dati restano sul dispositivo. L'estratto conto (CSV, Excel, PDF) viene letto in locale.

- `docs/`: versione pubblicata con GitHub Pages (iPhone) e APK Android
- `src/`: codice dell'app
- `android/`: contenitore Android

Ricostruire: `npm install && node build.mjs`, poi copiare `dist/web` in `docs`. Test: `node --test test/lib.test.mjs`.
