from playwright.sync_api import sync_playwright
import base64
f=base64.b64encode(open('/home/claude/moneypos/node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2','rb').read()).decode()
# icona: display del POS con €$ e i tre tasti colorati
svg='''<style>@font-face{font-family:A;src:url(data:font/woff2;base64,%s);font-weight:100 900;font-stretch:62%% 125%%}body{margin:0}</style>
<svg width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" fill="#0b4647"/><rect x="96" y="104" width="320" height="176" rx="26" fill="#f2fbf8"/>
<text x="256" y="246" text-anchor="middle" font-family="A" font-weight="780" font-size="154" fill="#0b4647">€$</text>
<rect x="96" y="312" width="92" height="96" rx="20" fill="#cf2e2e"/><rect x="210" y="312" width="92" height="96" rx="20" fill="#f3c02f"/><rect x="324" y="312" width="92" height="96" rx="20" fill="#1c8a45"/></svg>'''%f
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    for s in (180,192,512):
        pg=b.new_page(viewport={'width':512,'height':512},device_scale_factor=s/512); pg.set_content(svg); pg.wait_for_timeout(300); pg.screenshot(path=f'/home/claude/moneypos/icons/icon-{s}.png')

    # primo piano per l'icona adattiva Android (zona sicura: 66% centrale)
    fg=svg.replace('<rect width="512" height="512" fill="#0b4647"/>','<g transform="translate(92 92) scale(.64)">').replace('</svg>','</g></svg>').replace('body{margin:0}','body{margin:0;background:transparent}')
    pg=b.new_page(viewport={'width':512,'height':512},device_scale_factor=432/512); pg.set_content(fg); pg.wait_for_timeout(300); pg.screenshot(path='/home/claude/moneypos/android/res/drawable-nodpi/ic_fg.png',omit_background=True)
