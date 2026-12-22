#!/usr/bin/env python3
"""Gera claro.css (modo claro) a partir das cores do modo escuro em admin.html e pro.css.
Rode de novo sempre que mudar cor nesses arquivos:  python3 gerar-claro.py
Os ajustes feitos à mão ficam em AJUSTES, no fim."""
import colorsys, re
T = '22,46,51'  # verde-petróleo escuro dos textos
FUNDO, CARTAO = '#F6EFE3', '#FFFDF9'
HEX = {'#0A0F14': FUNDO, '#EADCC8': '#162E33', '#F3EADB': '#10262A', '#0F1A20': CARTAO, '#0C171C': CARTAO, '#16343A': '#EFE5D6',
       '#0F1E22': CARTAO, '#1c2f36': '#FFFFFF', '#0f1b21': '#FBF6EE', '#0d1a1f': '#FBF6EE'}
TEXTO = {'#E3B95A': '#8A5F08', '#7FB3B8': '#245C60', '#A9D3D7': '#1F5054', '#F0A06E': '#A84A0C', '#9FDDB5': '#1E6642', '#8FD3A8': '#1E6642',
         '#F6A291': '#A53420', '#E07A35': '#AE4D0C', '#FFA08F': '#A53420', '#E08A4F': '#A84A0C', '#e58a6a': '#A53420'}
PROPS = re.compile(r'^(--|background|border|color$|box-shadow|text-shadow|fill|stroke$|outline|caret-color|filter$|color-scheme)')

def cor(v, p):
    sombra = 'shadow' in p
    texto = p in ('color', 'fill', 'stroke')
    def f(m):
        n = [float(x) for x in m.group(1).split(',')]
        r, g, b, a = n[0], n[1], n[2], (n[3] if len(n) > 3 else 1)
        if sombra:
            if max(r, g, b) < 40: return f'rgba(70,48,28,{a*.32:.3f})'
            if min(r, g, b) > 190: return f'rgba(255,255,255,{min(.9, a*2.2):.2f})'
            return m.group(0)
        if (r, g, b) == (234, 220, 200):
            if p.startswith('background') and a < .085: return 'rgba(255,255,255,.62)'  # creme fraco sobre claro ficaria cinza
            return f'rgba({T},{min(1, a*(1.18 if texto else .95)):.3f})'
        if min(r, g, b) >= 250:
            if texto: return f'rgba({T},{a})'
            if p.startswith('border'): return f'rgba({T},{a*.7:.3f})'
            return f'rgba(255,255,255,{min(.85, a*2.6+.18):.3f})'
        if max(r, g, b) < 62: return f'rgba(253,249,242,{a})'
        return m.group(0)
    v = re.sub(r'rgba?\(([\d.,\s]+)\)', f, v)
    v = v.replace('%23FFFAD5', '%23162E33')  # setinha dos seletores
    for a, b in HEX.items(): v = re.sub(a + r'\b', b, v, flags=re.I)
    if texto:
        for a, b in TEXTO.items(): v = re.sub(a + r'\b', b, v, flags=re.I)
        def escurece(m):  # texto claro que sobrou: mesma cor, bem mais escura (branco puro fica: está sobre botão)
            r, g, b = (int(m.group(1)[i:i+2], 16) / 255 for i in (0, 2, 4))
            h, l, sat = colorsys.rgb_to_hls(r, g, b)
            if l < .5 or l > .98: return m.group(0)
            return '#' + ''.join(f'{round(x*255):02X}' for x in colorsys.hls_to_rgb(h, .27, min(sat, .55)))
        v = re.sub(r'#([0-9a-fA-F]{6})\b', escurece, v)
    return v

def separa(s, c):  # separa por c fora de parênteses e aspas
    out, n, ini, asp = [], 0, 0, ''
    for i, x in enumerate(s):
        if asp: asp = '' if x == asp else asp
        elif x in '"\'': asp = x
        elif x == '(': n += 1
        elif x == ')': n -= 1
        elif x == c and n == 0: out.append(s[ini:i]); ini = i + 1
    return out + [s[ini:]]

def seletor(s):
    s = s.strip()
    if re.match(r'(:root|html)(?![\w-])', s): return re.sub(r'^(:root|html)', 'html.claro', s)
    return 'html.claro ' + s

def blocos(css):  # (cabeçalho, miolo) no nível de cima
    i = 0
    while True:
        a = css.find('{', i)
        if a < 0: return
        n, j = 1, a + 1
        while n and j < len(css): n += {'{': 1, '}': -1}.get(css[j], 0); j += 1
        yield css[i:a].strip(), css[a+1:j-1]; i = j

def tema(css):
    out = []
    for cab, corpo in blocos(css):
        cab = cab.split(';')[-1].strip()
        if cab.startswith('@'):
            if cab.startswith(('@media', '@supports')):
                d = tema(corpo)
                if d: out.append(cab + '{' + d + '}')
            continue
        ds = []
        for d in separa(corpo, ';'):
            if ':' not in d: continue
            p, v = d.split(':', 1); p = p.strip(); v = v.strip()
            # toda declaração de cor é repetida (mudada ou não), para manter a ordem e a força entre as regras
            if PROPS.match(p) and 'radius' not in p: ds.append(p + ':' + cor(v, p))
        if ds: out.append(','.join(seletor(s) for s in separa(cab, ',')) + '{' + ';'.join(ds) + '}')
    return '\n'.join(out)

AJUSTES = open('claro-ajustes.css').read()
if __name__ == '__main__':
    semc = lambda c: re.sub(r'/\*.*?\*/', '', c, flags=re.S)
    css = '\n'.join(re.findall(r'<style>(.*?)</style>', open('admin.html').read(), re.S)) + '\n' + open('pro.css').read()
    open('claro.css', 'w').write('/* Gerado por gerar-claro.py: não edite aqui. Ajustes à mão: claro-ajustes.css */\n' + tema(semc(css)) + '\n' + AJUSTES)
