import { getState } from './state';
import type { WorkflowData } from './state';

export function exportJSON() {
  const s = getState();
  const data: WorkflowData = { version: 2, groups: s.groups.map(g => ({...g})), cards: s.cards.map(c => ({...c})) };
  download(JSON.stringify(data, null, 2), 'workflow.json', 'application/json');
}

export function importJSON(file: File) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data: WorkflowData = JSON.parse(reader.result as string);
      if (data.version !== 2) alert('Not v2 format');
      // Restore state
      const s = getState();
      s.groups = data.groups;
      s.cards = data.cards;
      // Force re-render
      window.dispatchEvent(new CustomEvent('workflow:import', { detail: data }));
    } catch (err) { alert('Import failed: ' + (err as Error).message); }
  };
  reader.readAsText(file);
}

function sanitizeMd(s: string): string {
  return s.replace(/\n/g, ' ').replace(/\|/g, '\\|').trim();
}

export function exportMarkdown() {
  const s = getState();
  let md = '# Workflow Export\n\n';
  s.groups.forEach(g => {
    md += `## ${sanitizeMd(g.title)}\n\n`;
    const cols = g.colWidths.length;
    md += '| ' + Array(cols).fill('   ').join(' | ') + ' |\n';
    md += '| ' + Array(cols).fill('---').join(' | ') + ' |\n';
    for (let r = 1; r <= g.rows; r++) {
      md += '|';
      for (let c = 1; c <= cols; c++) {
        const cardsInCell = s.cards.filter(x => x.groupId === g.id && x.row === r && x.col === c);
        md += ' ' + cardsInCell.map(x => sanitizeMd(x.title)).join(', ') + ' |';
      }
      md += '\n';
    }
    md += '\n';
  });
  const buf = s.cards.filter(c => !c.groupId);
  if (buf.length) { md += '## Buffer\n\n'; buf.forEach(c => md += `- ${sanitizeMd(c.title)}\n`); }
  download(md, 'workflow.md', 'text/markdown');
}

function download(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click();
  URL.revokeObjectURL(a.href);
}
