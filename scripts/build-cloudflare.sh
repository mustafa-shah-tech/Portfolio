#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
font_dir=/usr/share/fonts/truetype/noto
if [[ ! -f "$font_dir/NotoSans-Regular.ttf" || ! -f "$font_dir/NotoSans-Bold.ttf" ]]; then
  font_dir="$work/fonts"
  mkdir -p "$font_dir"
  for weight in Regular Bold; do
    curl --fail --location --retry 3 --output "$font_dir/NotoSans-$weight.ttf" "https://raw.githubusercontent.com/notofonts/noto-fonts/main/hinted/ttf/NotoSans/NotoSans-$weight.ttf"
  done
fi
python3 -m venv "$work/venv"
"$work/venv/bin/python" -m pip install --disable-pip-version-check reportlab==4.4.4 pypdf==6.4.0
"$work/venv/bin/python" scripts/generate-cv-pdfs.py --font-dir "$font_dir" --site-url https://portfolio.musstafashah.workers.dev/
"$work/venv/bin/python" - <<'PY'
from pypdf import PdfReader
for name, count in [('mustafa-shah-cv.pdf', 1), ('mustafa-shah-cv-extended.pdf', 2)]:
    reader = PdfReader('public/downloads/' + name)
    assert len(reader.pages) == count, name
    text = ' '.join(page.extract_text() for page in reader.pages)
    assert 'Mustafa Shah' in text and 'musstafashah@gmail.com' in text, name
    links = [a.get_object().get('/A', {}).get('/URI') for page in reader.pages for a in page.get('/Annots', [])]
    assert 'mailto:musstafashah@gmail.com' in links, name
    assert 'https://portfolio.musstafashah.workers.dev/' in links, name
    print(name, count, 'pages; text and email link verified')
PY
PORTFOLIO_HOST=cloudflare npm run build
