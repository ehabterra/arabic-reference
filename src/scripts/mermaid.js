/* Lazily render Mermaid diagrams only on pages that contain them. */
let mermaidImport = null;
let pendingRender = Promise.resolve();

async function renderMermaid(reset = false) {
  const allNodes = [...document.querySelectorAll('pre.mermaid')];
  if (!allNodes.length) return;
  const held = reset ? allNodes.filter((n) => n.getClientRects().length).map((n) => {
    const container = n.parentElement;
    const state = { node: n, container, height: container.style.height, visibility: n.style.visibility };
    container.style.height = `${container.getBoundingClientRect().height}px`;
    n.style.visibility = 'hidden';
    return state;
  }) : [];
  try {
    // Keep the source so a theme toggle can re-render from scratch. NB: must NOT
    // be `data-src` — Prism's file-highlight plugin (bundled with the playground)
    // treats any `<pre data-src>` as a file URL to fetch, which fails noisily
    // ("File does not exist or is empty") on the diagram text.
    allNodes.forEach((n) => {
      if (!n.dataset.mermaidSrc) n.dataset.mermaidSrc = n.textContent;
      if (reset) {
        n.removeAttribute('data-processed');
        n.textContent = n.dataset.mermaidSrc;
      }
    });
    const { default: mermaid } = await (mermaidImport ??= import('mermaid'));
    const light = document.documentElement.dataset.theme === 'light';
    mermaid.initialize({
      startOnLoad: false,
      // `base` in both themes so the themeVariables below are honoured as given
      // (the stock `dark` theme derives its own node fills and ignores them)
      theme: 'base',
      securityLevel: 'loose',
      // the page's own text face (--font-naskh), which is already loaded for the
      // prose in both scripts — so labels are measured and drawn in the same font
      fontFamily: '"Amiri", "Noto Naskh Arabic", Georgia, serif',
      themeVariables: light
        ? {
            // printed on the page: paper-toned boxes ruled in sepia ink
            // (values track --bk-paper / the paper tokens in book.css)
            primaryColor: '#faf4e4',
            primaryTextColor: '#231d15',
            primaryBorderColor: '#8a7656',
            lineColor: '#8a7656',
            secondaryColor: '#ede3cb',
            tertiaryColor: '#f5edda',
            fontSize: '15px',
          }
        : {
            // the same page under a lamp
            darkMode: true,
            background: '#26221c',
            primaryColor: '#322c23',
            primaryTextColor: '#e8dfcd',
            primaryBorderColor: '#9d8c6c',
            lineColor: '#9d8c6c',
            secondaryColor: '#3a342a',
            tertiaryColor: '#26221c',
            fontSize: '15px',
          },
    });
    // Mermaid sizes each box by measuring its label; measure only once the web
    // fonts are in, or the label is drawn wider than its box and gets clipped
    try { await document.fonts.ready; } catch (e) {}
    const nodes = allNodes.filter((n) => n.getClientRects().length && !n.hasAttribute('data-processed'));
    if (nodes.length) await mermaid.run({ nodes });
  } finally {
    held.forEach(({ node, container, height, visibility }) => {
      container.style.height = height;
      node.style.visibility = visibility;
    });
  }
}

function queueRender(reset = false) {
  pendingRender = pendingRender.catch(() => {}).then(() => renderMermaid(reset));
}

window.addEventListener('dp:theme', () => queueRender(true));
window.addEventListener('dp:lang', () => queueRender());

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => queueRender());
else queueRender();
