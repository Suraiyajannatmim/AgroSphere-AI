import type {Metadata} from 'next';
import {THEME_STORAGE_KEY} from '@/lib/theme';
import './globals.css';
import './ui-motion.css';
import './farmer-workspace.css';
import './competition-polish.css';
import './field-desk.css';
export const metadata:Metadata={title:'ZYNTRIX · AgroSphere AI',description:'One connected workspace for healthier crops and informed farm decisions.'};

const applySavedTheme = `try {
  if (localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)}) === 'dark') {
    document.documentElement.classList.add('dark');
  }
} catch {}`;

export default function Layout({children}:{children:React.ReactNode}) {
  return <html lang="en" suppressHydrationWarning>
    <head><script dangerouslySetInnerHTML={{__html: applySavedTheme}}/></head>
    <body>{children}</body>
  </html>;
}
