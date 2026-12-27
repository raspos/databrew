"""Build position-specific hub covers using registered source artwork.

Run after replacing an artwork source, then commit the generated covers together
with library.json. Requires ImageMagick 7. Does not alter homepage layout.
"""
import json
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
SIZES = {'hero':(1035,666),'main':(530,546),'wide':(672,300),'compact':(522,300),'banner':(720,324)}

def magick(*args):
    subprocess.run(['magick',*map(str,args)],check=True,cwd=ROOT)

def generate(meta):
    source=meta['cover_source']
    src=source['art']
    for slot,(w,h) in SIZES.items():
        dest=meta['covers'][slot]
        (ROOT/dest).parent.mkdir(parents=True,exist_ok=True)
        if slot=='banner':
            # Retain the original typeset title, including its full safe area.
            if source.get('new_banner'):
                magick(src,'-resize','720x324^','-gravity','East','-extent','720x324',
                       '(', '-size','720x324','gradient:#101723-#10172300','-rotate','90','-flop','-resize','720x324!',')',
                       '-compose','over','-composite','-gravity','West',
                       '-fill','white','-font','Noto-Sans-CJK-KR-Bold','-pointsize','40','-annotate','+32-23','메이저의 공식',
                       '-fill','#dea96c','-draw','rectangle 32,177 88,180','-fill','#c6cbd2',
                       '-font','Noto-Sans-CJK-KR','-pointsize','20','-annotate','+32+48','우승에는 공식이 있는가',
                       '-strip','-quality','82',dest)
            else:
                dims=subprocess.check_output(['magick','identify','-format','%wx%h',str(ROOT/source['banner'])],text=True)
                if dims==f'{w}x{h}':
                    (ROOT/dest).write_bytes((ROOT/source['banner']).read_bytes())
                else:
                    magick(source['banner'],'-resize',f'{w}x{h}!','-strip','-quality','82',dest)
            continue
        args=[src]
        # Artwork from old text-bearing banners: remove the entire text region,
        # never a partial word. Titles are already rendered in the HTML cards.
        if source.get('art_panel'):
            width,height=map(int,subprocess.check_output(['magick','identify','-format','%w %h',str(ROOT/src)],text=True).split())
            x=round(width*source['art_panel'])
            args+=['-crop',f'{width-x}x{height}+{x}+0','+repage']
        gravity=source.get('gravity','Center')
        # Keep a wide scene intact when the subject spans the whole composition.
        if slot=='main' and source.get('keep_wide'):
            args+=['(','+clone','-resize',f'{w}x{h}^','-gravity','Center','-extent',f'{w}x{h}','-blur','0x22','-brightness-contrast','-15x0',')',
                   '+swap','-resize',f'{w}x{h}','-gravity','Center','-compose','over','-composite']
        else:
            args+=['-resize',f'{w}x{h}^','-gravity',gravity,'-extent',f'{w}x{h}']
        magick(*args,'-strip','-quality','78',dest)

if __name__=='__main__':
    lib=json.loads((ROOT/'hub2/library.json').read_text())
    for meta in lib['reg'].values():
        generate(meta)
