import { createContext, useContext } from 'react';

export const ThemeContext = createContext(undefined);

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within a CustomThemeProvider');
  return context;
}