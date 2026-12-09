export function ThemeInitScript() {
  const script = `
    (function() {
      try {
        var t = localStorage.getItem('gt-theme') || 'deep-purple';
        document.documentElement.setAttribute('data-theme', t);
      } catch(e) {}
    })();
  `
  return <script dangerouslySetInnerHTML={{ __html: script }} />
}
