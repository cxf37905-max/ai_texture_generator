export interface TextureSubmissionOrigin {
  x: number;
  y: number;
}

export function animateTextureSubmission(origin?: TextureSubmissionOrigin) {
  if (
    !origin ||
    typeof document === 'undefined' ||
    document.fullscreenElement ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
    return;
  const target = [
    ...document.querySelectorAll<HTMLElement>('[data-my-textures-link]'),
  ].find((link) => link.getBoundingClientRect().width > 0);
  if (!target || typeof target.animate !== 'function') return;
  const destination = target.getBoundingClientRect();
  const dx = destination.right - 4 - origin.x;
  const dy = destination.top + 4 - origin.y;
  const token = document.createElement('span');
  token.className = 'texture-submission-flight';
  token.textContent = '+1';
  token.setAttribute('aria-hidden', 'true');
  token.style.left = `${origin.x}px`;
  token.style.top = `${origin.y}px`;
  document.body.append(token);
  const flight = token.animate(
    [
      { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
      {
        transform: `translate(calc(-50% + ${dx * 0.45}px), calc(-50% + ${dy * 0.6 - 50}px)) scale(0.9)`,
        opacity: 1,
        offset: 0.55,
      },
      {
        transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.45)`,
        opacity: 0.25,
      },
    ],
    { duration: 1100, easing: 'cubic-bezier(0.35, 0.1, 0.25, 1)' }
  );
  flight.onfinish = () => {
    token.remove();
    if (target.isConnected)
      target.animate(
        [
          { backgroundColor: 'var(--accent)' },
          { backgroundColor: 'var(--background)' },
        ],
        { duration: 220 }
      );
  };
  flight.oncancel = () => token.remove();
}
