# Junta el demo en un solo archivo: python empaquetar.py
import base64
r=lambda p:open(p,encoding="utf-8").read()
h=r("index.html")
for a,b in [('<link rel="stylesheet" href="estilos.css">',"<style>\n"+r("estilos.css")+"</style>"),('<script src="datos.js"></script>',"<script>\n"+r("datos.js")+"</script>"),('<script src="app.js"></script>',"<script>\n"+r("app.js")+"</script>")]:
    assert a in h; h=h.replace(a,b)
h=h.replace('src="logo.png"','src="data:image/png;base64,'+base64.b64encode(open("logo.png","rb").read()).decode()+'"')
open("demo-conmipyme.html","w",encoding="utf-8").write(h)
