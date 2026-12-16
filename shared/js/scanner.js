/* Image-target scanner built on MindAR's Controller.
   It reuses the <video> that is already showing the camera as background,
   detects the target ONCE, then stops tracking completely.
   Frames are copied to a canvas first: that works on every browser, even where WebGL
   cannot read the <video> directly (the input would then be all black). */
(() => {
  const base = new URL('../vendor/mindar/', document.currentScript.src).href;

  window.RingScanner = {
    async start(video, targetUrl, onFound, onDebug){
      await import(base + 'mindar-image.prod.js' + '?v=20261216i');
      const { Controller } = window.MINDAR.IMAGE;
      const W = video.videoWidth, H = video.videoHeight;

      const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
      const ctx = canvas.getContext('2d', { willReadFrequently:false });
      let raf = 0, stopped = false, frames = 0;
      const draw = () => { if (stopped) return; ctx.drawImage(video, 0, 0, W, H); raf = requestAnimationFrame(draw); };
      draw();

      let found = false;
      const controller = new Controller({
        inputWidth: W, inputHeight: H, maxTrack: 1,
        warmupTolerance: 4,          // frames the target must be seen before it counts
        onUpdate: d => {
          if (d.type === 'processDone') frames++;
          if (found || d.type !== 'updateMatrix' || !d.worldMatrix) return;
          found = true; stop(); onFound(d.targetIndex);
        }
      });
      let dbgTimer = 0;
      function stop(){
        stopped = true; cancelAnimationFrame(raf); clearInterval(dbgTimer);
        try { controller.stopProcessVideo(); controller.dispose(); } catch (e) {}
      }
      await controller.addImageTargets(targetUrl);
      await controller.dummyRun(canvas);
      controller.processVideo(canvas);

      if (onDebug){                  // ?debug: report what the scanner actually sees
        let last = 0;
        dbgTimer = setInterval(() => {
          try {
            const t = controller.inputLoader.loadInput(canvas);
            const px = t.dataSync(); let sum = 0; for (let i = 0; i < px.length; i += 97) sum += px[i];
            const brightness = Math.round(sum / Math.ceil(px.length / 97));
            const features = controller.cropDetector.detect(t).featurePoints.length;
            t.dispose();
            onDebug({ size: W + 'x' + H, fps: frames - last, brightness, features });
            last = frames;
          } catch (e) { onDebug({ error: String(e) }); }
        }, 1000);
      }
      return { stop };
    }
  };
})();
