/* Lazily render Mermaid diagrams only on pages that contain them. */
let mermaidImport = null;

async function renderMermaid() {
  const nodes = document.querySelectorAll('pre.mermaid');
  if (!nodes.length) return;
  // Keep the source so a theme toggle can re-render from scratch. NB: must NOT
  // be `data-src` — Prism's file-highlight plugin (bundled with the playground)
  // treats any `<pre data-src>` as a file URL to fetch, which fails noisily
  // ("File does not exist or is empty") on the diagram text.
  nodes.forEach((n) => {
    if (!n.dataset.mermaidSrc) n.dataset.mermaidSrc = n.textContent;
  });
  const { default: mermaid } = await (mermaidImport ??= import('mermaid'));
  const light = document.documentElement.dataset.theme === 'light';
  mermaid.initialize({
    startOnLoad: false,
    theme: light ? 'base' : 'dark',
    securityLevel: 'loose',
    fontFamily: '"Noto Naskh Arabic", "Amiri", Georgia, serif',
    themeVariables: light
      ? {
          // the paper leaf: parchment boxes ruled in lapis, gold connectors
          primaryColor: '#f7eed8',
          primaryTextColor: '#2a1b0f',
          primaryBorderColor: '#23408a',
          lineColor: '#a27722',
          secondaryColor: '#e9d9b6',
          tertiaryColor: '#f2e6cb',
          fontSize: '15px',
        }
      : {
          // the leather binding: dark leaf boxes ruled in gold
          primaryColor: '#34231a',
          primaryTextColor: '#ecdfc4',
          primaryBorderColor: '#d4aa55',
          lineColor: '#d4aa55',
          secondaryColor: '#43301f',
          tertiaryColor: '#2a1b12',
          fontSize: '15px',
        },
  });
  await mermaid.run({ nodes });
}

// theme toggled: restore each diagram's source and render in the new palette
window.addEventListener('dp:theme', () => {
  const nodes = document.querySelectorAll('pre.mermaid');
  if (!nodes.length) return;
  nodes.forEach((n) => {
    if (n.dataset.mermaidSrc) {
      n.removeAttribute('data-processed');
      n.textContent = n.dataset.mermaidSrc;
    }
  });
  renderMermaid();
});

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', renderMermaid);
else renderMermaid();
