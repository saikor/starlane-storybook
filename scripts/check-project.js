const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const json = (file) => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const config = json('project.config.json');
assert.equal(config.compileType, 'miniprogram');
assert.equal(config.miniprogramRoot, 'miniprogram/');
const app = json('miniprogram/app.json');
assert.equal(app.window.pageOrientation, 'landscape');
assert.equal(app.pageOrientation, undefined, 'Orientation belongs inside app.window, not at the app root.');
const programRoot = path.join(root, config.miniprogramRoot);
function filesIn(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => entry.isDirectory() ? filesIn(path.join(directory, entry.name)) : [path.join(directory, entry.name)]);
}
const files = [...filesIn(programRoot), ...filesIn(path.join(root, 'scripts')), ...filesIn(path.join(root, 'tests'))];
for (const file of files) {
  if (file.endsWith('.json')) JSON.parse(fs.readFileSync(file, 'utf8'));
  if (file.endsWith('.js')) {
    const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
    assert.equal(result.status, 0, `${file}: ${result.stderr}`);
  }
}
for (const page of app.pages) {
  for (const extension of ['js', 'json', 'wxml', 'wxss']) assert.ok(fs.existsSync(path.join(programRoot, `${page}.${extension}`)), `${page}.${extension}`);
  const markup = fs.readFileSync(path.join(programRoot, `${page}.wxml`), 'utf8');
  const source = fs.readFileSync(path.join(programRoot, `${page}.js`), 'utf8');
  for (const match of markup.matchAll(/\b(?:bind|catch)[\w:]*="(\w+)"/g)) {
    assert.ok(new RegExp(`\\b${match[1]}\\s*\\(`).test(source), `Missing handler ${match[1]}`);
  }
}
const { materials } = require('../miniprogram/config/materials');
for (const material of materials) {
  const data = fs.readFileSync(path.join(programRoot, material.image));
  assert.equal(data.subarray(1, 4).toString(), 'PNG');
}
const wav = fs.readFileSync(path.join(programRoot, 'assets/audio/chime.wav'));
assert.equal(wav.subarray(0, 4).toString(), 'RIFF');
assert.equal(wav.length, wav.readUInt32LE(40) + 44);
const voice = fs.readFileSync(path.join(programRoot, 'assets/audio/welcome.wav'));
assert.equal(voice.subarray(0, 4).toString(), 'RIFF');
assert.equal(voice.subarray(8, 12).toString(), 'WAVE');
assert.ok(voice.length > 1000);
const { tasks, feedback } = require('../miniprogram/config/invitations');
for (const item of [...tasks, ...Object.values(feedback)]) {
  const data = fs.readFileSync(path.join(programRoot, item.audio));
  assert.equal(data.subarray(0, 4).toString(), 'RIFF');
  assert.equal(data.subarray(8, 12).toString(), 'WAVE');
  assert.ok(data.length > 1000, `Empty voice: ${item.audio}`);
}
console.log(`Local mini-program source/assets: ${filesIn(programRoot).reduce((sum, file) => sum + fs.statSync(file).size, 0)} bytes (not the upload package measurement).`);
console.log('PASS: JS syntax, JSON, page routes, event handler names and packaged assets.');
console.log('Not checked: WeChat WXML/WXSS compilation, simulator rendering or Android behavior.');
