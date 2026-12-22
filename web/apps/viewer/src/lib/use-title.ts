import { useEffect } from 'react';

/** Sets the tab title while the component is mounted; index.html holds the public one. */
export function useDocumentTitle(title: string): void {
  useEffect(() => {
    const previous = document.title;
    document.title = title;
    return () => {
      document.title = previous;
    };
  }, [title]);
}
