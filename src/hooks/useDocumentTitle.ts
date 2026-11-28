import { useEffect } from 'react';

export function useDocumentTitle(title: string) {
  useEffect(() => {
    const previous = document.title;
    document.title = title ? `${title} — CampusTrade` : 'CampusTrade — Student-to-Student University Marketplace';
    return () => {
      document.title = previous;
    };
  }, [title]);
}
