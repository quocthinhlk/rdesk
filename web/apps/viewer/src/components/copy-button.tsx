import { Button } from '@rdesk/ui';
import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { t } from '../strings/index.ts';

export function CopyButton({ text, withLabel = false }: { text: string; withLabel?: boolean }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard access denied: the text stays on screen to copy by hand.
    }
  }
  const label = copied ? t.totpSetup.copied : t.totpSetup.copy;
  return (
    <Button
      variant="outline"
      size={withLabel ? 'default' : 'icon'}
      className={withLabel ? 'flex-1' : undefined}
      onClick={() => void copy()}
      aria-label={label}
    >
      {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
      {withLabel && label}
    </Button>
  );
}
