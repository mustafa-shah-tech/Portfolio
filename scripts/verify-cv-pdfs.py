"""Verify both generated public CVs against shared repository data."""
import importlib.util
import argparse
from pathlib import Path
from pypdf import PdfReader

root = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("cv_generator", root / "scripts/generate-cv-pdfs.py")
generator = importlib.util.module_from_spec(spec)
spec.loader.exec_module(generator)
parser = argparse.ArgumentParser()
parser.add_argument('--site-url', default='https://mustafa-shah-tech.github.io/Portfolio/')
args = parser.parse_args()
data = generator.load_resume_data()
contact = generator.contact_lines(data, args.site_url)
resume = data["resume"]
sections = set(data.get('cvSections', ['experience', 'projects', 'skills', 'education']))
projects = {p["slug"]: p for p in data["projects"]}
normalize = lambda s: " ".join(s.split())
for filename, count in [("mustafa-shah-cv.pdf", 1), ("mustafa-shah-cv-extended.pdf", 2)]:
    reader = PdfReader(root / "public/downloads" / filename)
    assert len(reader.pages) == count, filename
    text = normalize(" ".join(p.extract_text() for p in reader.pages))
    expected = [data["siteMetadata"]["name"], data["siteMetadata"]["jobTitle"], resume["summary"]]
    expected.extend(label for label, _ in contact)
    if 'experience' in sections:
        expected.extend([resume["developmentNote"], data["experience"]["development"]["duration"]])
    if 'education' in sections:
        for item in data["education"]:
            expected.extend([item["title"], item["status"]])
    if 'projects' in sections:
        for slug in list(resume["projectSlugs"]) + (list(resume["extendedProjectSlugs"]) if count == 2 else []):
            expected.extend([projects[slug]["name"], projects[slug]["description"]])
    if 'certificates' in sections:
        for item in data['certificates']:
            expected.extend([item['title'], item['issuer']])
    for value in expected:
        assert normalize(value) in text, (filename, "expected CV text missing")
    links = [str(a.get_object().get("/A", {}).get("/URI", "")) for p in reader.pages for a in p.get("/Annots", [])]
    assert set(links) == {href for _, href in contact if href}, (filename, "unexpected or missing contact links")
    print("TASK99_PDF_PASS", filename, count, "pages; shared facts and links verified")
