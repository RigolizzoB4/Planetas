"""O que está escrito nos objetos da história: os documentos da visita, o comprovante de entrega, as duas telas do celular do
comprador (a ligação da Checagem e o pagamento do dia noventa) e o adesivo da marca no capacete. Linhas de texto miúdo são barras: não há dado de ninguém aqui.
Precisa de Pillow e das duas fontes do site. Uso: python papeis.py <pasta de saída>"""
import math, random, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
FONTES = Path(__file__).resolve().parents[2] / "frontend/public/fontes"
SAI, EXO, GROTESK = sys.argv[1], str(FONTES / "exo-2.woff2"), str(FONTES / "space-grotesk.woff2"); random.seed(3)


def fonte(arquivo, tam, peso):
    f = ImageFont.truetype(arquivo, tam)
    f.set_variation_by_axes([peso]); return f


def folha(w, h):
    i = Image.new('RGB', (w, h), (240, 236, 226)); return i, ImageDraw.Draw(i)


def barra(d, x, y, larga, alto=16, cor=(150, 148, 142)):
    d.rounded_rectangle((x, y, x + larga, y + alto), alto // 2, fill=cor)


def rubrica(d, x, y, larga, alto, cor=(32, 48, 110), em_voltas=False):
    """Uma assinatura inventada: três laços e um traço ou, em_voltas, uma inicial alta e uma fila de voltas. Quem assina os documentos não é quem recebe a mercadoria."""
    if em_voltas:
        volta = lambda t: math.tau * 5.4 * t; p = [(x + larga * (.10 + .74 * t - .085 * math.sin(volta(t))), y + alto * (.60 - (.62 * math.exp(-t * 9) + .30 * (1 - .55 * t)) * math.cos(volta(t)))) for t in (k / 240 for k in range(241))]
        p += [(x + larga * (.90 + .10 * k / 9), y + alto * (.74 - .34 * (k / 9) ** 2)) for k in range(10)]; d.line(p, fill=cor, width=7, joint='curve'); return
    p = [(x + larga * (t / 90), y + alto * (.5 + .42 * math.sin(t * .30) * math.exp(-t / 70) + .16 * math.sin(t * .71 + 1))) for t in range(91)]
    d.line(p, fill=cor, width=7, joint='curve'); d.line([(x + larga * .15, y + alto * 1.02), (x + larga * .96, y + alto * .84)], fill=cor, width=6)


# os documentos que o Comercial reúne, com os vistos
i, d = folha(1240, 1754)
d.text((96, 110), 'DOCUMENTOS', font=fonte(EXO, 118, 700), fill=(28, 30, 34)); d.text((100, 244), 'da empresa', font=fonte(GROTESK, 74, 500), fill=(110, 82, 24)); d.rectangle((96, 356, 1144, 364), fill=(28, 30, 34))
for k in range(7):
    y = 440 + k * 146
    d.rounded_rectangle((100, y, 172, y + 72), 8, outline=(60, 62, 66), width=6)
    d.line([(114, y + 36), (134, y + 58), (180, y - 8)], fill=(176, 116, 18), width=15, joint='curve')
    barra(d, 216, y + 6, random.randint(420, 760), 24, (96, 96, 94)); barra(d, 216, y + 46, random.randint(520, 860))
rubrica(d, 640, 1480, 440, 130, em_voltas=True); d.rectangle((600, 1640, 1144, 1644), fill=(90, 90, 88))
i.save(f'{SAI}/documentos.png')

# o comprovante de entrega, assinado por quem recebeu
i, d = folha(1240, 1754)
d.text((96, 104), 'COMPROVANTE', font=fonte(EXO, 112, 700), fill=(28, 30, 34)); d.text((100, 232), 'de entrega', font=fonte(GROTESK, 74, 500), fill=(110, 82, 24)); d.rectangle((96, 344, 1144, 352), fill=(28, 30, 34))
for k in range(3): barra(d, 100, 410 + k * 52, (980, 900, 620)[k])
d.rectangle((100, 620, 1140, 1090), outline=(120, 118, 112), width=5)
for k in range(1, 5): d.line([(100, 620 + k * 94), (1140, 620 + k * 94)], fill=(150, 148, 142), width=4)
for x in (640, 890): d.line([(x, 620), (x, 1090)], fill=(150, 148, 142), width=4)
for k in range(5): barra(d, 128, 652 + k * 94, random.randint(260, 460), 22, (96, 96, 94)); barra(d, 676, 652 + k * 94, 130, 22); barra(d, 930, 652 + k * 94, 160, 22)
d.text((100, 1190), 'MERCADORIA RECEBIDA', font=fonte(GROTESK, 56, 700), fill=(40, 42, 46)); rubrica(d, 180, 1330, 760, 170); d.rectangle((100, 1540, 1144, 1545), fill=(90, 90, 88)); barra(d, 100, 1572, 420)
i.save(f'{SAI}/comprovante.png')


def tela(): i = Image.new('L', (750, 1580), 5); return i, ImageDraw.Draw(i)
def no_meio(d, y, texto, f, claro): d.text((375, y), texto, font=f, fill=claro, anchor='mm')


# a ligação da Checagem
i, d = tela(); no_meio(d, 210, 'Grupo B4', fonte(GROTESK, 62, 500), 190); no_meio(d, 330, 'Checagem', fonte(EXO, 142, 700), 255);
for k in range(9):  # a voz, em ondas: aqui, no alto de cada barra; quem as move é fabrica.js
    a = 40 + 120 * abs(math.sin(k * 1.1 + .6)); d.rounded_rectangle((139 + k * 54, 760 - a, 163 + k * 54, 760 + a), 12, fill=(120, 255)[k in (2, 3, 4, 5, 6)])
for x in (165, 375, 585): d.ellipse((x - 66, 1004, x + 66, 1136), outline=120, width=6)  # os botões da ligação: mudo, teclado e viva-voz
d.rounded_rectangle((152, 1034, 178, 1080), 13, fill=165); d.arc((139, 1044, 191, 1094), 0, 180, fill=165, width=6); d.line((165, 1092, 165, 1108), fill=165, width=6); d.line((137, 1038, 193, 1102), fill=165, width=7)
for k in range(9): d.ellipse((347 + k % 3 * 22, 1042 + k // 3 * 22, 359 + k % 3 * 22, 1054 + k // 3 * 22), fill=165)
d.polygon(((555, 1058), (569, 1058), (587, 1042), (587, 1098), (569, 1082), (555, 1082)), fill=165); d.arc((576, 1052, 602, 1088), -55, 55, fill=165, width=6); d.arc((576, 1038, 618, 1102), -55, 55, fill=165, width=6)
d.ellipse((375 - 92, 1330 - 92, 375 + 92, 1330 + 92), fill=235); d.arc((375 - 56, 1330 - 34, 375 + 56, 1330 + 78), 205, 335, fill=5, width=26)
i.save(f'{SAI}/chamada.png')
# o pagamento do dia noventa
i, d = tela(); no_meio(d, 230, 'Dia 90', fonte(GROTESK, 92, 700), 210)
d.ellipse((375 - 190, 640 - 190, 375 + 190, 640 + 190), fill=255); d.line([(285, 645), (350, 712), (472, 572)], fill=5, width=44, joint='curve')
no_meio(d, 990, 'Pago', fonte(EXO, 176, 700), 255); no_meio(d, 1130, 'valor cheio', fonte(GROTESK, 80, 500), 205); d.rounded_rectangle((120, 1300, 630, 1420), 60, outline=150, width=6); no_meio(d, 1358, 'para o fundo', fonte(GROTESK, 64, 600), 200)
i.save(f'{SAI}/pagamento.png')
# o adesivo do capacete: a marca branca sobre fundo escuro, como no ombro do comandante
i = Image.new('RGBA', (1024, 640), (0, 0, 0, 0)); d = ImageDraw.Draw(i); d.rounded_rectangle((4, 4, 1019, 635), 90, fill=(243, 174, 62, 255)); d.rounded_rectangle((30, 30, 993, 609), 70, fill=(24, 26, 30, 255))
marca = Image.open(FONTES.parent / 'logo-b4-branco.png').convert('RGBA'); marca = marca.crop(marca.getchannel('A').getbbox()); marca = marca.resize((760, round(760 * marca.height / marca.width)), Image.LANCZOS)
i.alpha_composite(marca, ((1024 - marca.width) // 2, (640 - marca.height) // 2)); i.save(f'{SAI}/adesivo.png')
