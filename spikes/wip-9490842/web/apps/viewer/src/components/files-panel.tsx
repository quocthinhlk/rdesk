import { useState } from 'react';
import { Button, Sheet, SheetTrigger, SheetContent } from '@rdesk/ui';
import { t } from '../strings/index.ts';

/** Two-tab panel: Transfer list + Browse Mac. */
export function FilesPanel() {
  const [tab, setTab] = useState<'transfers' | 'browse'>('transfers');

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="icon" aria-label={t.files.transfer}>
          <span aria-hidden>Drop</span>
        </Button>
      </SheetTrigger>
      <SheetContent className="p-4">
        <div className="flex gap-2 mb-2">
          <Button variant={tab === 'transfers' ? 'secondary' : 'outline'} onClick={() => setTab('transfers')}>
            {t.files.transfer}
          </Button>
          <Button variant={tab === 'browse' ? 'secondary' : 'outline'} onClick={() => setTab('browse')}>
            {t.files.browseMac}
          </Button>
        </div>

        {tab === 'transfers' && (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">Danh sách truyền</p>
            <p className="text-xs text-muted-foreground">Chưa có transfer nào.</p>
          </div>
        )}

        {tab === 'browse' && (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">Duyệt máy Mac</p>
            <p className="text-xs text-muted-foreground">Chức năng đưa file từ Mac.</p>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

/** Drag-drop overlay global zone. */
export function DragDropOverlay({ onDrop }: { onDrop: (files: File[]) => void }) {
  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    const files = Array.from(e.dataTransfer?.files ?? []);
    if (files.length > 0) onDrop(files);
  };

  const handleDragOver = (e: DragEvent) => {
    e.preventDefault();
    e.dataTransfer?.effectAllowed = 'copy';
  };

  const handleDragLeave = (e: DragEvent) => {
    e.preventDefault();
  };

  return (
    <div
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      className="fixed inset-0 z-20 pointer-events-auto"
    />
  );
}