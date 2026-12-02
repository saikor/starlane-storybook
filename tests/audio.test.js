const test = require('node:test');
const assert = require('node:assert/strict');
const { createAudio } = require('../miniprogram/utils/audio');

test('replay stops the prior sound, mute and destroy stop playback', () => {
  const calls = [];
  const context = { onError(fn) { this.error = fn; }, stop() { calls.push('stop'); }, play() { calls.push('play'); }, destroy() { calls.push('destroy'); } };
  const audio = createAudio({ createInnerAudioContext() { calls.push('create'); return context; } }, () => {});
  audio.play('one.wav'); audio.play('two.wav'); audio.setMuted(true); audio.play('three.wav'); audio.destroy();
  assert.deepEqual(calls, ['create', 'stop', 'play', 'stop', 'play', 'stop', 'stop', 'destroy']);
  assert.equal(context.src, 'two.wav');
});

test('audio errors call a non-blocking fallback', () => {
  const errors = [];
  const audio = createAudio({ createInnerAudioContext() { throw new Error('unsupported'); } }, (message) => errors.push(message));
  audio.play('one.wav');
  assert.equal(errors.length, 1);
});
