import { useEffect } from 'react';
import { useUiStore } from '../stores/useUiStore';

export function useThemeSync(): void {
  const theme = useUiStore((s) => s.theme);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);
}
