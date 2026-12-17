import argparse
import json
import os
import subprocess
from pathlib import Path

from reportlab import rl_config
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import simpleSplit
from reportlab.pdfbase.pdfmetrics import registerFont, stringWidth
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas

ROOT = Path(__file__).resolve().parents[1]
CV_DATA_MODULE = '''
import { resume, experience, education, professionalIdentity } from './src/data/profile.ts';
import { projects } from './src/data/projects.ts';
import { siteMetadata } from './src/data/site.ts';
console.log(JSON.stringify({ resume, experience, education, professionalIdentity, projects, siteMetadata }));
'''


def load_resume_data():
    result = subprocess.run(
        ['node', '--input-type=module', '-e', CV_DATA_MODULE],
        cwd=ROOT, text=True, capture_output=True, check=True,
    )
    return json.loads(result.stdout)


MARGIN = 48
WIDTH, HEIGHT = A4
INK = HexColor('#000000')
MUTED = HexColor('#222222')
ACCENT = HexColor('#000000')
RULE = HexColor('#999999')


class ResumePdf:
    def __init__(self, path, pages, data, home):
        self.resume = data['resume']
        self.experience = data['experience']
        self.education = data['education']
        self.site = data['siteMetadata']
        self.identity = data['professionalIdentity']
        self.projects = {project['slug']: project for project in data['projects']}
        self.home = home
        self.profile_links = (
            ('Portfolio', home),
            ('GitHub', self.identity['github']),
            ('LinkedIn', self.identity['linkedin']),
        )
        self.canvas = Canvas(str(path), pagesize=A4, pageCompression=1, invariant=1, lang='en')
        self.canvas.setTitle(self.site['title'])
        self.canvas.setAuthor(self.site['name'])
        self.canvas.setSubject('Professional curriculum vitae')
        self.canvas.setCreator('Mustafa Shah portfolio')
        self.pages = pages
        self.page = 1
        self.y = HEIGHT - 52

    def line(self, text, size=10, bold=False, color=INK, href=None, leading=None):
        font = 'NotoSans-Bold' if bold else 'NotoSans-Regular'
        self.canvas.setFont(font, size)
        self.canvas.setFillColor(color)
        self.canvas.drawString(MARGIN, self.y, text)
        if href is not None:
            end = MARGIN + stringWidth(text, font, size)
            self.canvas.linkURL(href, (MARGIN, self.y - 3, end, self.y + size), thickness=0)
        self.y -= leading if leading is not None else size + 4

    def body(self, text, color=INK):
        for line in simpleSplit(text, 'NotoSans-Regular', 10, WIDTH - 2 * MARGIN):
            self.line(line, color=color, leading=13)

    def section(self, title):
        self.y -= 9
        self.line(title, 10, bold=True, color=ACCENT, leading=15)
        self.canvas.setStrokeColor(RULE)
        self.canvas.setLineWidth(.45)
        self.canvas.line(MARGIN, self.y + 9, WIDTH - MARGIN, self.y + 9)
        self.y -= 3

    def header(self, continuation=False):
        self.line(self.site['name'], 27 if not continuation else 23, bold=True, leading=32)
        self.line(self.site['jobTitle'], 12, bold=True, leading=17)
        if not continuation:
            self.line(self.identity['location'], color=MUTED, leading=14)
            self.line('Email: ' + self.identity['email'], size=8.5, color=INK, href='mailto:' + self.identity['email'], leading=12)
            self.line('Phone: ' + self.identity['phone'], size=8.5, color=INK, href='tel:' + self.identity['phone'], leading=12)
            for label, href in self.profile_links:
                self.line(f'{label}: {href.removeprefix("https://")}', size=8.5, color=INK, href=href, leading=12)

    def print_projects(self, slugs, with_architecture=False):
        for slug in slugs:
            item = self.projects[slug]
            self.line(item['name'], bold=True, color=INK, leading=13)
            self.body(item['description'])
            if with_architecture:
                self.body(item['architecture'])
            self.body('Technologies: ' + ', '.join(item['stack']), color=MUTED)
            self.y -= 5

    def finish_page(self):
        if self.y < 55:
            raise ValueError(f'Page {self.page} reaches the footer. Shorten the résumé copy before exporting.')
        self.canvas.setStrokeColor(RULE)
        self.canvas.line(MARGIN, 45, WIDTH - MARGIN, 45)
        self.y = 31
        self.line(f'{self.site["name"]} | {self.page} of {self.pages}', size=9, color=MUTED)
        self.canvas.showPage()
        self.page += 1
        self.y = HEIGHT - 52

    def create(self):
        self.header()
        self.section('Professional summary')
        self.body(self.resume['summary'])
        self.section('Experience')
        self.line(self.experience['development']['title'], bold=True, leading=14)
        self.body(self.experience['development']['duration'] + ' | Project-based development', color=MUTED)
        self.body(self.resume['developmentNote'])
        if self.pages == 2:
            self.body(self.experience['laboratory']['title'] + ' | ' + self.experience['laboratory']['duration'], color=MUTED)
        self.section('Selected projects')
        self.print_projects(self.resume['projectSlugs'] if self.pages == 1 else self.resume['projectSlugs'][:3])
        self.section('Technical skills')
        for group in self.resume['skills']:
            self.body(group['title'] + ': ' + ', '.join(group['technologies']))
        self.section('Education')
        for item in self.education:
            self.body(item['title'] + ' | ' + item['status'])
        self.finish_page()
        if self.pages == 2:
            self.header(continuation=True)
            self.section('Selected projects, continued')
            self.print_projects(self.resume['projectSlugs'][3:], with_architecture=True)
            self.section('Additional projects')
            self.print_projects(self.resume['extendedProjectSlugs'], with_architecture=True)
            self.finish_page()
        self.canvas.save()


def main():
    parser = argparse.ArgumentParser(description='Generate the one- and two-page portfolio CV PDFs.')
    parser.add_argument('--font-dir', type=Path, default=Path('/usr/share/fonts/truetype/noto'),
                        help='directory with NotoSans-Regular.ttf and NotoSans-Bold.ttf')
    parser.add_argument('--output-dir', type=Path, default=ROOT / 'public' / 'downloads')
    parser.add_argument('--site-url', default='https://mustafa-shah-tech.github.io/Portfolio/')
    args = parser.parse_args()

    rl_config.useA85 = 0
    for weight in ('Regular', 'Bold'):
        name = f'NotoSans-{weight}'
        font_file = args.font_dir / f'{name}.ttf'
        if not font_file.is_file():
            parser.error(f'{font_file} is missing. Pass --font-dir with the static Noto Sans TTFs.')
        registerFont(TTFont(name, str(font_file)))

    # ReportLab uses a fixed timestamp in invariant mode unless a caller supplies SOURCE_DATE_EPOCH.
    # Use the last relevant commit's timestamp in a checkout to make repeated exports identical.
    if 'SOURCE_DATE_EPOCH' not in os.environ:
        timestamp = subprocess.run(
            ['git', 'log', '-1', '--format=%ct', '--', 'src/data/profile.ts', 'src/data/projects.ts',
             'src/data/site.ts', 'scripts/generate-cv-pdfs.py'],
            cwd=ROOT, text=True, capture_output=True,
        ).stdout.strip()
        if timestamp:
            os.environ['SOURCE_DATE_EPOCH'] = timestamp

    data = load_resume_data()
    site = args.site_url.rstrip('/') + '/'
    args.output_dir.mkdir(parents=True, exist_ok=True)
    ResumePdf(args.output_dir / 'mustafa-shah-cv.pdf', 1, data, site).create()
    ResumePdf(args.output_dir / 'mustafa-shah-cv-extended.pdf', 2, data, site).create()


if __name__ == '__main__':
    main()
