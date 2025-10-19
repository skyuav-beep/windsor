import type { AppProps } from 'next/app';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from 'next-themes';
import '../styles/globals.css';

const queryClient = new QueryClient();

export default function WindsorApp({ Component, pageProps }: AppProps) {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider
        attribute="data-theme"
        defaultTheme="system"
        enableSystem
        storageKey="adminTheme"
      >
        <Component {...pageProps} />
      </ThemeProvider>
    </QueryClientProvider>
  );
}
