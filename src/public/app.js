/* global document */
(function () {
  const counters = document.querySelectorAll('[data-counter-target]');
  for (const field of counters) {
    const targetId = field.getAttribute('data-counter-target');
    const maxLength = Number(field.getAttribute('maxlength'));
    const output = targetId ? document.getElementById(targetId) : null;
    if (!output || !Number.isFinite(maxLength) || maxLength <= 0) continue;

    const renderCount = () => {
      const len = field.value.length;
      output.textContent = `${len} / ${maxLength}`;
      output.classList.toggle('field-counter--warn', len >= maxLength * 0.9);
    };

    renderCount();
    field.addEventListener('input', renderCount);
  }

  const forms = document.querySelectorAll('form[data-enhance-submit]');
  for (const form of forms) {
    form.addEventListener('submit', () => {
      const submitBtn = form.querySelector('button[type="submit"][data-loading-text]');
      if (!submitBtn) return;
      submitBtn.disabled = true;
      submitBtn.setAttribute('aria-busy', 'true');
      submitBtn.textContent = submitBtn.getAttribute('data-loading-text') || submitBtn.textContent;
    });
  }
})();
