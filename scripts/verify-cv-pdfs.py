"""Verify both generated public CVs against shared repository data."""
import importlib.util
from pathlib import Path
from pypdf import PdfReader

root = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("cv_generator", root / "scripts/generate-cv-pdfs.py")
generator = importlib.util.module_from_spec(spec)
spec.loader.exec_module(generator)
data = generator.load_resume_data()
identity = data["professionalIdentity"]
resume = data["resume"]
projects = {p["slug"]: p for p in data["projects"]}
normalize = lambda s: " ".join(s.split())
for filename, count in [("mustafa-shah-cv.pdf", 1), ("mustafa-shah-cv-extended.pdf", 2)]:
    reader = PdfReader(root / "public/downloads" / filename)
    assert len(reader.pages) == count, filename
    text = normalize(" ".join(p.extract_text() for p in reader.pages))
    expected = [data["siteMetadata"]["name"], data["siteMetadata"]["jobTitle"],
                identity["email"], identity["phone"], identity["location"],
                resume["summary"], resume["developmentNote"],
                data["experience"]["development"]["duration"]]
    for item in data["education"]:
        expected.extend([item["title"], item["status"]])
    for slug in list(resume["projectSlugs"]) + (list(resume["extendedProjectSlugs"]) if count == 2 else []):
        expected.extend([projects[slug]["name"], projects[slug]["description"]])
    for value in expected:
        assert normalize(value) in text, (filename, value)
    links = [str(a.get_object().get("/A", {}).get("/URI", "")) for p in reader.pages for a in p.get("/Annots", [])]
    for link in ["mailto:" + identity["email"], "tel:" + identity["phone"], identity["github"], identity["linkedin"], "https://mustafa-shah-tech.github.io/Portfolio/"]:
        assert link in links, (filename, link)
    assert all(link.startswith(("https://", "mailto:", "tel:")) for link in links)
    print("TASK99_PDF_PASS", filename, count, "pages; shared facts and links verified")
