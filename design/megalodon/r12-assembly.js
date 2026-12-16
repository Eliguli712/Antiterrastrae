(() => {
  const section = document.getElementById('r12-assembly');
  const video = document.getElementById('r12-film');
  if (!section || !video) return;
  const steps = section.querySelector('.r12-steps');
  const chapters = Array.from(steps.querySelectorAll('[data-seek]'));
  const fallback = section.querySelector('.r12-error');
  const reflectTime = () => {
    const now = video.currentTime;
    chapters.forEach((button, i) => {
      const next = chapters[i + 1];
      const active = now >= Number(button.dataset.seek) &&
        (!next || now < Number(next.dataset.seek));
      if (active) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
  };
  const showFallback = () => {
    fallback.hidden = false;
    steps.hidden = true;
  };
  if (video.error) return showFallback();
  video.addEventListener('error', showFallback);
  video.addEventListener('timeupdate', reflectTime);
  video.addEventListener('seeked', reflectTime);
  steps.addEventListener('click', event => {
    const button = event.target.closest('button[data-seek]');
    if (!button) return;
    // A seek before metadata sets the start position on the first user gesture.
    video.currentTime = Number(button.dataset.seek);
    video.play().catch(error => {
      if (error.name === 'NotSupportedError' || video.error) showFallback();
    });
  });
  steps.hidden = false;
})();
