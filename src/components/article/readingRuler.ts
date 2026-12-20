for (const summary of document.querySelectorAll<HTMLElement>('[data-reading-ruler]')) {
  function track(event: PointerEvent) {
    if (event.pointerType === 'touch') return;
    // Padding-free text box. CSS lh units keep the band aligned after reflow.
    const height = Number.parseFloat(getComputedStyle(summary).lineHeight);
    const box = summary.getBoundingClientRect();
    const line = Math.floor((event.clientY - box.top) / height);
    const row = Math.max(0, Math.min(line, Math.round(box.height / height) - 1));
    if (summary.dataset.row === String(row)) return;
    summary.style.setProperty('--row', String(row));
    summary.dataset.row = String(row);
  }
  summary.addEventListener('pointerenter', track);
  summary.addEventListener('pointermove', track);
  for (const event of ['pointerleave', 'pointercancel']) {
    summary.addEventListener(event, () => {
      delete summary.dataset.row;
    });
  }
}
