// Builds the block-extension catalog the browser loads (DHT, LCD, NeoPixel...), so no resource server (the one the
// Link app ran on port 20112) is needed:
//   static/resources/extensions/<locale>.json   the list the extension library shows
//   static/resources/extensions/<id>/...        each extension's blocks, generator, toolbox, live runtime and assets
//   static/resources/devices/<locale>.json      empty list (the devices are built into the GUI)
// Same data as openblock-resource/src/extension.js, written once at build time.
//   node scripts/build-extension-catalog.js
const fs = require('fs');
const path = require('path');
const formatMessage = require('../../openblock-vm/node_modules/format-message');

const source = path.join(__dirname, '..', '..', 'external-resources-v3', 'extensions');
const out = path.join(__dirname, '..', 'static', 'resources');
const LOCALES = ['en'];

fs.rmSync(path.join(out, 'extensions'), {recursive: true, force: true});
fs.mkdirSync(path.join(out, 'devices'), {recursive: true});

const ids = fs.readdirSync(source).filter(id => fs.existsSync(path.join(source, id, 'index.js')));
// Everything except the Arduino library sources (used by the compile service by id, never by the browser).
ids.forEach(id => fs.cpSync(path.join(source, id), path.join(out, 'extensions', id), {
    recursive: true,
    filter: file => path.basename(file) !== 'lib'
}));

LOCALES.forEach(locale => {
    const list = ids.map(id => {
        const dir = path.join(source, id);
        const translationsFile = path.join(dir, 'translations.js');
        const fm = formatMessage.namespace();
        fm.setup({locale});
        if (fs.existsSync(translationsFile)) {
            // eslint-disable-next-line global-require
            fm.setup({translations: require(translationsFile).getInterfaceTranslations()});
        }
        // eslint-disable-next-line global-require
        const content = require(path.join(dir, 'index.js'))(fm);
        const base = `extensions/${id}`;
        ['iconURL', 'blocks', 'generator', 'toolbox', 'translations', 'live', 'main'].forEach(key => {
            if (content[key]) content[key] = `${base}/${content[key]}`;
        });
        delete content.library; // an absolute path on the resource server; the compile service finds libraries by id
        return content;
    });
    fs.writeFileSync(path.join(out, 'extensions', `${locale}.json`), JSON.stringify(list));
    fs.writeFileSync(path.join(out, 'devices', `${locale}.json`), '[]');
});
process.stdout.write(`Wrote ${ids.length} extensions to ${out}\n`);
