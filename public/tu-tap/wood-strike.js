const swingDuration = 88;
const reboundDuration = 152;

// Pose 0 is the resting position, and pose 1 puts the mallet head against the drum.
export function animateWoodStrike(setPose, onContact, signal) {
  if (signal.aborted) return Promise.resolve(false);
  return new Promise((resolve, reject) => {
    let frame;
    let start;
    let contact;
    const finish = (completed, error) => {
      cancelAnimationFrame(frame);
      signal.removeEventListener('abort', stop);
      setPose(0);
      if (error) reject(error);
      else resolve(completed);
    };
    const stop = () => finish(false);

    function tick(now) {
      start ??= now;
      if (contact !== undefined) {
        const progress = (now - contact) / reboundDuration;
        if (progress >= 1) return finish(true);
        setPose((1 - progress) ** 3);
      } else {
        const progress = Math.min(1, (now - start) / swingDuration);
        setPose(progress ** 2);
        if (progress === 1) {
          contact = now;
          try { onContact(); }
          catch (error) { return finish(false, error); }
        }
      }
      frame = requestAnimationFrame(tick);
    }

    signal.addEventListener('abort', stop, { once: true });
    frame = requestAnimationFrame(tick);
  });
}
