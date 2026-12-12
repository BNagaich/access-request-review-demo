import { useEffect } from 'react';

export const APP_NAME = 'The Doorman';

export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · ${APP_NAME}`;
  }, [title]);
}
