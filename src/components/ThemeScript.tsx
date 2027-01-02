// Chay truoc hydration: ap theme sang/toi + mau chu dao da luu (mac dinh theo he thong / tim).
export function ThemeScript() {
  const code = `(function(){try{var t=localStorage.getItem('theme');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark')}var c=localStorage.getItem('theme-color');document.documentElement.dataset.themeColor=(c==='la'||c==='bien'||c==='sakura'||c==='rungthu'||c==='winter')?c:'tim';if(localStorage.getItem('glass')==='on'){document.documentElement.setAttribute('data-glass','on')}var fx=localStorage.getItem('seasonal');if(fx==='snow'||fx==='leaves'||fx==='rain'||fx==='sakura'){document.documentElement.setAttribute('data-seasonal',fx)}var lv=localStorage.getItem('seasonal-level');document.documentElement.dataset.fxLevel=(lv==='low'||lv==='high')?lv:'med'}catch(e){}})()`;
  return <script dangerouslySetInnerHTML={{ __html: code }} />;
}
