// Chat attachments. The tutor backend takes a question as text, so only files that are text
// (code, notes) can be sent: their content rides along with the question.

export type Attachment = { id: string; name: string; text: string };

const TEXT_EXT = /\.(txt|md|csv|json|c|h|cc|cpp|cxx|hpp|py|java|js|mjs|ts|tsx|jsx|go|rs|rb|kt|cs|sql|html|css|xml|ya?ml)$/i;
const MAX_BYTES = 200_000;
/** Characters of each file passed to the tutor; the rest is cut with a marker. */
const MAX_CHARS = 8_000;

export const ACCEPT = {
  file: ".txt,.md,.csv,.json,.c,.h,.cc,.cpp,.cxx,.hpp,.py,.java,.js,.mjs,.ts,.tsx,.jsx,.go,.rs,.rb,.kt,.cs,.sql,.html,.css,.xml,.yaml,.yml,text/*",
  image: "image/*",
  pdf: "application/pdf,.pdf",
} as const;
export type AttachKind = keyof typeof ACCEPT;

/** Reads the files that can be sent; `rejected` says, per file, why the others cannot. */
export async function readAttachments(list: Iterable<File>): Promise<{ added: Attachment[]; rejected: string[] }> {
  const added: Attachment[] = [];
  const rejected: string[] = [];
  for (const f of list) {
    const isText = f.type.startsWith("text/") || TEXT_EXT.test(f.name);
    if (!isText) {
      rejected.push(`${f.name}: the tutor reads text only, so images and PDFs cannot be sent yet. Attach a code or text file, or paste the text.`);
      continue;
    }
    if (f.size > MAX_BYTES) { rejected.push(`${f.name}: larger than ${MAX_BYTES / 1000} kB.`); continue; }
    try {
      added.push({ id: `${f.name}-${f.size}-${f.lastModified}`, name: f.name, text: await f.text() });
    } catch {
      rejected.push(`${f.name}: could not be read.`);
    }
  }
  return { added, rejected };
}

/** The block appended to the question for the backend. */
export function attachmentText(list: Attachment[]): string {
  return list
    .map(a => {
      const body = a.text.length > MAX_CHARS ? `${a.text.slice(0, MAX_CHARS)}\n[cut after ${MAX_CHARS} characters]` : a.text;
      return `Attached file ${a.name}:\n${body}`;
    })
    .join("\n\n");
}
