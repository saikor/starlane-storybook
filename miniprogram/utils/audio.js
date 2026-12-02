function createAudio(api, onError) {
  let context;
  let muted = false;
  function stop() { if (context) context.stop(); }
  return {
    play(src) {
      if (muted) return;
      try {
        if (!context) {
          context = api.createInnerAudioContext();
          context.autoplay = false;
          context.volume = .5;
          context.onError(() => onError('声音暂时没播出来，可以继续布置。'));
        }
        stop();
        context.src = src;
        context.play();
      } catch (error) { onError('声音暂时没播出来，可以继续布置。'); }
    },
    setMuted(value) { muted = Boolean(value); if (muted) stop(); },
    stop,
    destroy() { if (context) { context.stop(); context.destroy(); context = null; } }
  };
}
module.exports = { createAudio };
