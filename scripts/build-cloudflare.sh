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
"$work/venv/bin/python" scripts/verify-cv-pdfs.py --site-url https://portfolio.musstafashah.workers.dev/
PORTFOLIO_HOST=cloudflare npm run build
