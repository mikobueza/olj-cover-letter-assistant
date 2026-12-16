import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';

export async function copyTextToClipboard(text: string): Promise<void> {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.left = '-9999px';
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand('copy');
  document.body.removeChild(textarea);
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function sanitizeFilename(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'cover-letter'
  );
}

export function downloadTxtFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  triggerDownload(blob, filename.endsWith('.txt') ? filename : `${filename}.txt`);
}

export function downloadJsonFile(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  triggerDownload(blob, filename.endsWith('.json') ? filename : `${filename}.json`);
}

export async function downloadDocxFile(params: {
  filename: string;
  jobTitle: string;
  companyName: string;
  candidateName: string;
  coverLetter: string;
}): Promise<void> {
  const paragraphs = params.coverLetter
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const doc = new Document({
    sections: [
      {
        properties: {},
        children: [
          new Paragraph({
            text: params.candidateName || 'Cover Letter',
            heading: HeadingLevel.HEADING_2,
            spacing: { after: 80 },
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: `Application: ${params.jobTitle}${
                  params.companyName && params.companyName !== 'Not specified'
                    ? ` — ${params.companyName}`
                    : ''
                }`,
                italics: true,
                color: '475569',
                size: 20,
              }),
            ],
            spacing: { after: 240 },
          }),
          ...paragraphs.map(
            (para) =>
              new Paragraph({
                children: [
                  new TextRun({
                    text: para,
                    size: 22,
                  }),
                ],
                spacing: { after: 180, line: 276 },
              })
          ),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const safeName = params.filename.endsWith('.docx')
    ? params.filename
    : `${params.filename}.docx`;
  triggerDownload(blob, safeName);
}
