import { escapePrintHtml, printHtmlDocument } from './printHelper';

/**
 * High-level declarative document builder over printHtmlDocument.
 * Eliminates manual HTML string concatenation & ad-hoc escaping across UI components.
 */

export type PrintBlock =
  | { kind: 'note'; label: string; text: string }
  | { kind: 'card'; text: string }
  | { kind: 'steps'; items: string[] }
  | { kind: 'tip'; label: string; text: string };

export function renderPrintBlocks(blocks: PrintBlock[]): string {
  return blocks
    .map((block) => {
      switch (block.kind) {
        case 'note':
          return `<div class="print-note"><strong>${escapePrintHtml(block.label)}:</strong> ${escapePrintHtml(block.text)}</div>`;
        case 'card':
          return `<div class="print-card"><p style="margin:0;font-size:14px;">${escapePrintHtml(block.text)}</p></div>`;
        case 'steps':
          return `<ol class="print-steps">${block.items
            .map(
              (step, idx) =>
                `<li><span class="print-step-num">${idx + 1}</span><span>${escapePrintHtml(step)}</span></li>`
            )
            .join('')}</ol>`;
        case 'tip':
          return `<div class="print-tip"><strong>${escapePrintHtml(block.label)}:</strong> ${escapePrintHtml(block.text)}</div>`;
      }
    })
    .join('');
}

export function printStructuredDocument(params: {
  title: string;
  subtitle: string;
  blocks: PrintBlock[];
  strictPrintOnly?: boolean;
}): void {
  printHtmlDocument({
    title: params.title,
    subtitle: params.subtitle,
    bodyHtml: renderPrintBlocks(params.blocks),
    strictPrintOnly: params.strictPrintOnly ?? true,
  });
}
