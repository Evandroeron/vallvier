"""Rode antes de publicar: python3 versionar.py
Marca cada CSS e JS com um código do conteúdo, para o navegador nunca misturar versões."""
import hashlib, pathlib, re

raiz = pathlib.Path(__file__).parent
for pagina in (raiz / "index.html", raiz / "patrocinadores.html", raiz / "modalidades.html", raiz / "contato.html", raiz / "noticias.html", raiz / "clube.html", raiz / "escudo.html", raiz / "painel/index.html"):
    def marcar(m):
        codigo = hashlib.sha256((pagina.parent / m[2]).read_bytes()).hexdigest()[:8]
        return f'{m[1]}="{m[2]}?v={codigo}"'
    texto = pagina.read_text()
    pagina.write_text(re.sub(r'(href|src)="([^":?]+\.(?:css|js))(?:\?v=\w+)?"', marcar, texto))
