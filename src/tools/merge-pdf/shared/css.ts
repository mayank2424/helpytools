/** Styles shared by the PDF tools, injected once. Only kit CSS variables, scoped with the pdfx- prefix. */

const CSS = `
.pdfx-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 12px; }
.pdfx-grid--small { grid-template-columns: repeat(auto-fill, minmax(118px, 1fr)); }
.pdfx-card { position: relative; display: flex; flex-direction: column; gap: 8px; padding: 8px; background: var(--card); border: 1.5px solid var(--rule); border-radius: 8px; min-width: 0; }
.pdfx-card.is-selected { border-color: var(--ink); box-shadow: 0 2px 0 var(--ink); }
.pdfx-card.is-dragging { opacity: 0.55; border-style: dashed; }
.pdfx-card.is-off .pdfx-sheet { opacity: 0.35; }
.pdfx-pick { all: unset; box-sizing: border-box; display: flex; flex-direction: column; gap: 6px; cursor: pointer; border-radius: 6px; min-height: 44px; }
.pdfx-pick:focus-visible { outline: 2px solid var(--focus); outline-offset: 3px; }
.pdfx-sheet { position: relative; display: grid; place-items: center; width: 100%; background: var(--paper-2); border-radius: 3px; overflow: hidden; }
.pdfx-sheet canvas { width: 100%; height: 100%; object-fit: contain; background: #fff; box-shadow: 0 1px 2px rgba(0,0,0,0.18); transition: transform 0.15s ease; }
.pdfx-sheet--blank::after { content: 'Blank'; font: 500 12px/1 var(--mono); color: #5C574C; position: absolute; }
.pdfx-sheet--blank { background: #fff; box-shadow: inset 0 0 0 1px var(--rule); }
.pdfx-label { display: flex; justify-content: space-between; align-items: center; gap: 6px; font: 400 12px/1.2 var(--mono); color: var(--muted); }
.pdfx-check { width: 22px; height: 22px; border: 1.5px solid var(--rule-strong); border-radius: 5px; display: inline-grid; place-items: center; background: var(--card); color: var(--on-ink); font: 700 13px/1 var(--mono); flex: none; }
.is-selected .pdfx-check { background: var(--ink); border-color: var(--ink); }
.pdfx-tools { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; }
.pdfx-tool { min-height: 44px; min-width: 0; padding: 0 4px; border: 1px solid var(--rule-strong); border-radius: 6px; background: var(--card); color: var(--ink); font: 600 15px/1 var(--mono); cursor: pointer; touch-action: manipulation; }
.pdfx-tool:hover { border-color: var(--ink); }
.pdfx-tool[disabled] { opacity: 0.4; cursor: not-allowed; }
.pdfx-handle { touch-action: none; cursor: grab; }
.pdfx-handle:active { cursor: grabbing; }
.pdfx-files { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
.pdfx-file { display: flex; flex-direction: column; gap: 10px; padding: 12px; background: var(--card); border: 1.5px solid var(--rule); border-radius: 8px; min-width: 0; }
.pdfx-file.is-dragging { opacity: 0.55; border-style: dashed; }
.pdfx-file__head { display: flex; align-items: center; gap: 10px; min-width: 0; flex-wrap: wrap; }
.pdfx-file__pos { font: 600 13px/1 var(--mono); color: var(--muted); min-width: 2ch; }
.pdfx-file__name { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; flex: 1 1 140px; }
.pdfx-file__meta { font: 400 13px/1.2 var(--mono); color: var(--muted); }
.pdfx-file__btns { display: flex; gap: 6px; margin-left: auto; }
.pdfx-file__btns .pdfx-tool { width: 44px; }
.pdfx-strip { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 4px; scrollbar-width: thin; }
.pdfx-strip .pdfx-sheet { flex: none; width: 64px; }
.pdfx-strip__more { flex: none; align-self: center; font: 400 12px/1.2 var(--mono); color: var(--muted); padding: 0 6px; }
.pdfx-stage { position: relative; margin: 0 auto; max-width: 100%; user-select: none; -webkit-user-select: none; }
.pdfx-stage canvas { display: block; width: 100%; height: auto; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,0.2); }
.pdfx-layer { position: absolute; inset: 0; touch-action: none; }
.pdfx-layer[data-draw='true'] { cursor: crosshair; }
.pdfx-box { position: absolute; border: 2px solid var(--amber); background: color-mix(in srgb, var(--amber) 14%, transparent); cursor: move; touch-action: none; }
.pdfx-box:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
.pdfx-box--redact { background: rgba(0,0,0,0.78); border-color: #000; }
.pdfx-box--crop { background: transparent; box-shadow: 0 0 0 9999px rgba(27,26,23,0.45); border-color: var(--amber); }
.pdfx-box img { width: 100%; height: 100%; object-fit: contain; pointer-events: none; display: block; }
.pdfx-box__grip { position: absolute; right: -11px; bottom: -11px; width: 22px; height: 22px; background: var(--amber); border: 2px solid var(--card); border-radius: 50%; cursor: nwse-resize; touch-action: none; }
.pdfx-box__x { position: absolute; top: -14px; right: -14px; width: 28px; height: 28px; border-radius: 50%; border: 1.5px solid var(--ink); background: var(--card); color: var(--ink); font: 700 14px/1 var(--mono); cursor: pointer; padding: 0; }
.pdfx-box__text { position: absolute; left: 0; right: 0; top: 100%; font: 500 11px/1.4 var(--mono); color: var(--ink); background: var(--card); padding: 0 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; pointer-events: none; }
.pdfx-pager { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.pdfx-pager__label { font: 500 14px/1 var(--mono); color: var(--ink-2); }
.pdfx-sigpad { position: relative; width: 100%; height: 180px; background: #fff; border: 1.5px dashed var(--rule-strong); border-radius: 8px; touch-action: none; cursor: crosshair; }
.pdfx-sigpad canvas { width: 100%; height: 100%; display: block; }
.pdfx-sigs { display: flex; flex-wrap: wrap; gap: 10px; }
.pdfx-sig { all: unset; box-sizing: border-box; display: grid; place-items: center; width: 150px; height: 70px; padding: 6px; background: #fff; border: 1.5px solid var(--rule); border-radius: 8px; cursor: pointer; }
.pdfx-sig img { max-width: 100%; max-height: 100%; }
.pdfx-sig.is-selected { border-color: var(--ink); box-shadow: 0 2px 0 var(--ink); }
.pdfx-sig:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
.pdfx-diff { font: 400 14px/1.65 var(--mono); white-space: pre-wrap; word-break: break-word; }
.pdfx-diff ins { background: var(--ok-soft); color: var(--ok); text-decoration: none; border-radius: 3px; padding: 0 1px; }
.pdfx-diff del { background: var(--err-soft); color: var(--err); text-decoration: line-through; border-radius: 3px; padding: 0 1px; }
.pdfx-page-h { font: 600 13px/1.2 var(--mono); letter-spacing: 0.06em; text-transform: uppercase; color: var(--muted); margin: 8px 0 4px; }
.pdfx-fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr)); gap: 14px; }
.pdfx-radio { display: flex; flex-wrap: wrap; gap: 4px 16px; }
.pdfx-sr { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
`;

export function ensurePdfCss() {
  if (typeof document === 'undefined' || document.getElementById('pdfx-css')) return;
  const s = document.createElement('style');
  s.id = 'pdfx-css';
  s.textContent = CSS;
  document.head.appendChild(s);
}
