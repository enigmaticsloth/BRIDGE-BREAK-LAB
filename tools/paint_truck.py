"""Rasterize the original ochre survey lorry in its 210 × 125 sprite atlas cell."""
from math import cos, sin, tau
from pathlib import Path
from PIL import Image, ImageDraw

scale = 5
art = Image.new("RGBA", (42 * scale, 25 * scale))
brush = ImageDraw.Draw(art)


def pts(coords):
    return [(round(x * scale), round(y * scale)) for x, y in coords]


def shape(color, *coords):
    brush.polygon(pts(coords), fill=color)


def stroke(color, width, *coords):
    brush.line(pts(coords), fill=color, width=max(1, round(width * scale)), joint="curve")


def oval(color, x, y, w, h):
    brush.ellipse(pts(((x, y), (x + w, y + h))), fill=color)


# Rear faces, leaf springs, driveshaft and the small running board under the door.
shape("#485761", (1,14),(4,12.7),(31,12.3),(39,14.7),(39,17.1),(35,18.1),(3,18.3),(1,17))
stroke("#867967", .65, (4,17.5),(13,18.5),(22,18.2),(33,16.9))
shape("#746356",(1.6,11.8),(18.5,11.8),(21,10.4),(21,15.7),(2,16.3))
shape("#b28859",(1.2,12),(19.2,12),(19.1,15.8),(1.2,15.65))
for y in (12.6,14.0,15.3):
    stroke("#ddaf73",.3,(1.8,y),(18.7,y))
for x in (2.1,8.2,14.4,18.4):
    stroke("#566460",.55,(x,11.7),(x,16))
    oval("#f3cf8b",x-.18,12.4,.45,.45)
stroke("#e5c190",.65,(.9,11.7),(19.1,11.7),(21.8,10.5))

# Sloping glazing, pillars and cab sheet metal. The front grows into a rounded bonnet.
shape("#665c5b",(18.8,16.7),(19.4,8.0),(20.5,5.4),(27.8,5.2),(31.5,10.3),(36.8,10.8),
      (39,12.5),(39.6,16.4),(37,17.6),(20.2,18))
shape("#bb723e",(19.6,16.3),(20,8.0),(21.2,5.7),(27.8,5.7),(30.9,10.5),
      (36.8,11.3),(38.6,12.6),(38.6,15.7),(36.7,16.4),(20.2,17))
shape("#db9a58",(20.1,12),(29.8,11.1),(35.1,11.8),(36.2,12.6),(35.9,14.4),(20,15.5))
shape("#f4d298",(19.6,5.9),(21.8,4.3),(28.4,4.2),(29.5,5.3),(27.4,6.0),(20.1,6.6))
shape("#536978",(21,7.1),(26.9,6.7),(29.3,10.3),(20.7,10.9))
shape("#a9c8c6",(21.4,7.3),(26.4,7.1),(27.7,8.9),(21.1,9.2))
shape("#547481",(28.0,6.5),(29.2,6.1),(31.5,9.8),(30.0,10.1))
stroke("#e0b782",.4,(24.5,7),(24.3,10.5))
stroke("#885d4d",.32,(20.7,11.4),(20.6,15.6),(26.7,15.4),(27.4,11.2))
stroke("#f5cc8a",.32,(20.6,11.5),(27.1,11.1),(35.7,11.7))
stroke("#635c58",.48,(21.7,12.3),(23.1,12.3))
stroke("#899394",.46,(19.9,9.7),(18.6,8.8),(18.1,9))
oval("#475955",17.6,8.1,1.1,1.7)
shape("#696869",(36.7,12.5),(39.0,12),(39.2,15.1),(36.8,15.8))
for y in (13.1,13.7,14.3):
    stroke("#b2aaa0",.23,(37.1,y+.3),(38.9,y))
oval("#f8dea4",35.5,12.1,1.6,1.35)
stroke("#bfc2b2",.8,(35.4,16.3),(39.7,15.8))
stroke("#7e694e",.6,(20.4,16.6),(26.0,16.3))
oval("#c36d52",.7,14,1,1.3)

# Fender lips, rubber, concentric wheel rims and five painted lug nuts.
for x in (10,29):
    y=18.2
    oval("#825f4b",x-4.6,y-4.8,9.2,7.1)
    oval("#394952",x-4.25,y-4.2,8.5,8.4)
    oval("#55616a",x-3.66,y-3.72,7.32,7.42)
    oval("#3d4b53",x-3.2,y-3.1,6.4,6.2)
    oval("#b7a285",x-2.12,y-2.12,4.24,4.24)
    oval("#778183",x-1.63,y-1.63,3.26,3.26)
    oval("#e7c999",x-.68,y-.68,1.36,1.36)
    for k in range(5):
        u=x+1.15*cos(k*tau/5); v=y+1.15*sin(k*tau/5)
        oval("#e3c79a",u-.19,v-.19,.38,.38)
    stroke("#e4b776",.45,(x-4.6,y-1),(x-4.1,y-3),(x-2.3,y-4.5),(x+.7,y-4.9),(x+3,y-3.9))
art.save(Path(__file__).resolve().parents[1] / "game/art/ballast-truck.png", optimize=True)
