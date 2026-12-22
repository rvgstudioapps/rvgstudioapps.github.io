#!/usr/bin/env python3
"""Fabrique le site de RVG Studio.

Les pages légales de Tire une chaise sont produites à partir des mêmes fichiers
que l'app (JeuxDeSociete/Legal/*.md) : on modifie le texte à un seul endroit,
puis on relance :  python3 build.py
"""
import html, pathlib, re, sys

HERE = pathlib.Path(__file__).parent
LEGAL = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else HERE.parent / "JeuxDeSociete/JeuxDeSociete/Legal"
CONTACT = "contact.rvgstudio@gmail.com"

def page(title, body, root="", description=""):
    return f"""<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(description)}">
<link rel="stylesheet" href="{root}style.css">
</head>
<body>
<main>
<header class="top"><a class="brand" href="{root or './'}">RVG Studio<span class="dot">.</span></a></header>
{body}
<footer>RVG Studio · <a href="mailto:{CONTACT}">{CONTACT}</a></footer>
</main>
</body>
</html>
"""

def inline(text):
    text = html.escape(text, quote=False)
    text = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", text)
    text = re.sub(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+", lambda m: f'<a href="mailto:{m[0]}">{m[0]}</a>', text)
    text = re.sub(r"\b(cnil\.fr)\b", r'<a href="https://www.cnil.fr">\1</a>', text)
    return text

def markdown(md):
    out, in_list = [], False
    for line in (l.strip() for l in md.splitlines()):
        if not line:
            continue
        bullet = line.startswith("- ")
        if in_list and not bullet:
            out.append("</ul>"); in_list = False
        if line.startswith("# "):
            out.append(f"<h1>{inline(line[2:])}</h1>")
        elif line.startswith("## "):
            out.append(f"<h2>{inline(line[3:])}</h2>")
        elif bullet:
            if not in_list:
                out.append("<ul>"); in_list = True
            out.append(f"<li>{inline(line[2:])}</li>")
        else:
            out.append(f"<p>{inline(line)}</p>")
    if in_list:
        out.append("</ul>")
    return "\n".join(out)

def legal(name, title):
    md = (LEGAL / f"{name}.md").read_text(encoding="utf-8")
    body = '<p class="muted"><a href="tireunechaise.html">← Tire une chaise</a></p>\n' + markdown(md)
    (HERE / f"tireunechaise-{name}.html").write_text(
        page(f"{title} — Tire une chaise", body, description=f"{title} de l'application Tire une chaise."), encoding="utf-8")

legal("confidentialite", "Politique de confidentialité")
legal("conditions", "Conditions d'utilisation")
print("Pages légales mises à jour depuis", LEGAL)
