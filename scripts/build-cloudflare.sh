#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
font_dir=/usr/share/fonts/truetype/noto
if [[ ! -f "$font_dir/NotoSans-Regular.ttf" || ! -f "$font_dir/NotoSans-Bold.ttf" ]]; then
  # Extract the distro package without requiring root privileges.
  (cd "$work" && apt-get download fonts-noto-core && dpkg-deb -x fonts-noto-core_*.deb fonts)
  font_dir="$work/fonts/usr/share/fonts/truetype/noto"
fi
python3 -m venv "$work/venv"
"$work/venv/bin/python" -m pip install --disable-pip-version-check reportlab==4.4.4 pypdf==6.4.0
"$work/venv/bin/python" scripts/generate-cv-pdfs.py --font-dir "$font_dir"
"$work/venv/bin/python" - <<'PY'
from pypdf import PdfReader
for name, count in [('mustafa-shah-cv.pdf', 1), ('mustafa-shah-cv-extended.pdf', 2)]:
    reader = PdfReader('public/downloads/' + name)
    assert len(reader.pages) == count, name
    text = ' '.join(page.extract_text() for page in reader.pages)
    assert 'Mustafa Shah' in text and 'musstafashah@gmail.com' in text, name
    links = [a.get_object().get('/A', {}).get('/URI') for page in reader.pages for a in page.get('/Annots', [])]
    assert 'mailto:musstafashah@gmail.com' in links, name
    print(name, count, 'pages; text and email link verified')
PY
PORTFOLIO_HOST=cloudflare npm run build
