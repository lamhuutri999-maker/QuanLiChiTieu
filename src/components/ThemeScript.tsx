// Chay truoc hydration: ap theme sang/toi + mau chu dao da luu (mac dinh theo he thong / tim).
export function ThemeScript() {
  const code = `(function(){try{var t=localStorage.getItem('theme');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark')}var c=localStorage.getItem('theme-color');document.documentElement.dataset.themeColor=(c==='la'||c==='bien')?c:'tim'}catch(e){}})()`;
  return <script dangerouslySetInnerHTML={{ __html: code }} />;
}
