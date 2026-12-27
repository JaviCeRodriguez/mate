// Motion is decorative; content stays visible with JavaScript disabled or reduced motion.
if (!matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
  const elements = [...document.querySelectorAll('.reveal')];
  if (elements.length) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.05 });
    document.documentElement.classList.add('reveal-ready');
    for (const element of elements) observer.observe(element);
  }
}
for (const menu of document.querySelectorAll('details.mobile-nav, details.doc-mobile')) {
  menu.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.open) {
      menu.open = false;
      menu.querySelector('summary')?.focus();
    }
  });
}
