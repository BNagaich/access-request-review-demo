import { useEffect } from 'react';

export const APP_NAME = 'Access Request Review (demo)';

export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · ${APP_NAME}`;
  }, [title]);
}
