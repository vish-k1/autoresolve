"""Render real source-code excerpts as editor-style images (file, line range)."""
import sys, os
from pygments import highlight
from pygments.lexers import get_lexer_for_filename
from pygments.formatters import ImageFormatter

ROOT, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
SNIPS = [
    ("code_login_page.png", "frontend/src/pages/LoginPage.tsx", 23, 63),
    ("code_app_routes.png", "frontend/src/App.tsx", 20, 48),
    ("code_create_route.png", "backend/app/api/routes.py", 145, 201),
    ("code_routing.png", "backend/app/services/__init__.py", 171, 213),
    ("code_status_rules.png", "backend/app/services/__init__.py", 395, 425),
    ("code_complaint_model.png", "backend/app/models/__init__.py", 108, 135),
    ("code_security.png", "backend/app/core/security.py", 1, 34),
]
for name, rel, a, b in SNIPS:
    path = os.path.join(ROOT, rel)
    lines = open(path, encoding="utf-8").read().splitlines()[a - 1:b]
    code = "\n".join(lines)
    fmt = ImageFormatter(font_name="Liberation Mono", font_size=15, line_numbers=True,
                         line_number_start=a, style="default", image_pad=14,
                         line_number_bg="#f0f0f0", line_number_fg="#888888")
    with open(os.path.join(OUT, name), "wb") as f:
        f.write(highlight(code, get_lexer_for_filename(path), fmt))
    print(name, rel, a, b)
