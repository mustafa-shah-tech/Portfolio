"""Generate private CV previews from an authenticated exported narrative draft."""
import argparse
import importlib.util
import json
import tempfile
from pathlib import Path
from pypdf import PdfReader
from reportlab.pdfbase.pdfmetrics import registerFont
from reportlab.pdfbase.ttfonts import TTFont

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('cv_generator', ROOT / 'scripts/generate-cv-pdfs.py')
generator = importlib.util.module_from_spec(spec)
spec.loader.exec_module(generator)

def validate(draft):
    if not isinstance(draft, dict) or not {'summary', 'developmentNote'} <= set(draft) <= {'summary', 'developmentNote', 'sections'}:
        raise ValueError('Unexpected CV fields')
    narrative = {key: draft[key] for key in ['summary', 'developmentNote']}
    for value in narrative.values():
        if not isinstance(value, str) or not value.strip() or len(value) > 600 or any(ord(c) < 32 or ord(c) == 127 or c in '<>' for c in value):
            raise ValueError('Invalid narrative')
    sections = draft.get('sections')
    if sections is not None and (not isinstance(sections, list) or not sections or
            not all(isinstance(key, str) and key in {'experience', 'projects', 'skills', 'education', 'certificates'} for key in sections) or
            len(set(sections)) != len(sections)):
        raise ValueError('Invalid CV section selection')
    return {k: v.strip() for k, v in narrative.items()}, sections

def verify(path, pages, data, home):
    reader = PdfReader(path, strict=True)
    if len(reader.pages) != pages:
        raise ValueError('Unexpected page count')
    expected = {href for _, href in generator.contact_lines(data, home) if href}
    links = set()
    for page in reader.pages:
        for ref in page.get('/Annots', []):
            annotation = ref.get_object()
            action = annotation.get('/A', {})
            if annotation.get('/Subtype') != '/Link' or action.get('/S') != '/URI':
                raise ValueError('Unexpected PDF annotation')
            links.add(str(action.get('/URI')))
    if links != expected:
        raise ValueError('Unexpected or missing PDF link')
    if data['siteMetadata']['name'] not in reader.pages[0].extract_text():
        raise ValueError('Missing approved identity')

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('draft', type=Path)
    parser.add_argument('--font-dir', type=Path, default=Path('/usr/share/fonts/truetype/noto'))
    args = parser.parse_args()
    if args.draft.stat().st_size > 8192:
        raise ValueError('Draft too large')
    draft, sections = validate(json.loads(args.draft.read_text(encoding='utf-8')))
    data = generator.load_resume_data()
    data['resume'].update(draft)
    if sections is not None:
        data['cvSections'] = sections
    home = 'https://mustafa-shah-tech.github.io/Portfolio/'
    for weight in ('Regular', 'Bold'):
        name = 'NotoSans-' + weight
        registerFont(TTFont(name, str(args.font_dir / (name + '.ttf'))))
    # Never accept a caller-controlled output path; private temporary directory.
    with tempfile.TemporaryDirectory(prefix='portfolio-cv-check-') as work:
        work = Path(work)
        for pages, name in [(1, 'standard.pdf'), (2, 'extended.pdf')]:
            path = work / name
            generator.ResumePdf(path, pages, data, home).create()
            verify(path, pages, data, home)
        destination = Path(tempfile.mkdtemp(prefix='portfolio-cv-preview-'))
        if destination.resolve().is_relative_to(ROOT.resolve()):
            destination.rmdir()
            raise ValueError('Preview must be outside repository')
        for name in ('standard.pdf', 'extended.pdf'):
            (destination / name).write_bytes((work / name).read_bytes())
        print(destination)

if __name__ == '__main__':
    main()
