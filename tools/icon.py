# Icona "Euro grafico": le stanghette dell'euro sono le barre di uscite ed entrate.
from playwright.sync_api import sync_playwright
import os
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
T,W,O,G='#0b4647','#f2fbf8','#e8643f','#2fb39c'
def art(cut): return f'''<path d="M388 150A150 150 0 1 0 388 362" fill="none" stroke="{W}" stroke-width="60" stroke-linecap="round"/>
<rect x="76" y="188" width="110" height="136" fill="{cut}"/><rect x="76" y="196" width="264" height="48" rx="24" fill="{O}"/><rect x="76" y="268" width="190" height="48" rx="24" fill="{G}"/>'''
svg=lambda x:f'<style>body{{margin:0;background:transparent}}</style><svg width="512" height="512" viewBox="0 0 512 512">{x}</svg>'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--no-sandbox'])
    def shot(x,s,f):
        g=b.new_page(viewport={'width':512,'height':512},device_scale_factor=s/512); g.set_content(svg(x)); g.screenshot(path=os.path.join(R,f),omit_background=True)
    for s in (180,192,512): shot(f'<rect width="512" height="512" fill="{T}"/><g transform="translate(26 26) scale(.9)">{art(T)}</g>',s,f'icons/euro-{s}.png')
    shot(f'<g transform="translate(97 97) scale(.62)">{art(T)}</g>',432,'android/res/drawable-nodpi/ic_fg.png')
