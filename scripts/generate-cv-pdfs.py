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
import { certificates } from './src/data/certificates.ts';
import { publicContactChannels, publishedCv, publicHistoryDetails, historyDates } from './src/data/portfolio-content.mjs';
const { sections: cvSections, ...narrative } = publishedCv;
const cvExperience = Object.fromEntries(Object.entries(experience).map(([key,item]) => [
    key, { ...item, duration: historyDates(key) || item.duration, note: publicHistoryDetails[key]?.note },
]));
const cvEducation = education.map((item,index) => {
    const key = 'education-' + index;
    return { ...item, dates: historyDates(key), note: publicHistoryDetails[key]?.note };
});
console.log(JSON.stringify({ resume:{ ...resume, ...narrative }, experience:cvExperience, education:cvEducation,
    professionalIdentity, projects, siteMetadata, publicContactChannels, cvSections, certificates }));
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


def contact_lines(data, home):
    identity = data['professionalIdentity']
    channels = data.get('publicContactChannels')
    if channels is None:
        channels = [
            {'id': 'location', 'value': identity['location']},
            {'id': 'email', 'value': identity['email']},
            {'id': 'whatsapp', 'value': 'https://wa.me/' + identity['phone'].removeprefix('+')},
            {'id': 'github', 'value': identity['github']},
            {'id': 'linkedin', 'value': identity['linkedin']},
        ]
        channels.insert(3, {'id': 'portfolio', 'value': home})
    else:
        channels = [*channels, {'id': 'portfolio', 'value': home}]
    rows = []
    for channel in channels:
        kind, value = channel['id'], channel['value']
        if kind == 'location':
            rows.append((value, None))
        elif kind == 'email':
            rows.append(('Email: ' + value, 'mailto:' + value))
        elif kind == 'whatsapp':
            number = '+' + value.removeprefix('https://wa.me/')
            rows.append(('Phone: ' + number, 'tel:' + number))
        elif kind in ('portfolio', 'github', 'linkedin'):
            label = {'portfolio': 'Portfolio', 'github': 'GitHub', 'linkedin': 'LinkedIn'}[kind]
            rows.append((label + ': ' + value.removeprefix('https://'), value))
    return rows


class ResumePdf:
    def __init__(self, path, pages, data, home):
        self.resume = data['resume']
        self.experience = data['experience']
        self.education = data['education']
        self.certificates = data['certificates']
        self.sections = set(data.get('cvSections', ['experience', 'projects', 'skills', 'education']))
        self.site = data['siteMetadata']
        self.projects = {project['slug']: project for project in data['projects']}
        self.home = home
        self.contact = contact_lines(data, home)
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
            for label, href in self.contact:
                if href is None:
                    self.line(label, color=MUTED, leading=14)
                else:
                    for part in simpleSplit(label, 'NotoSans-Regular', 8.5, WIDTH - 2 * MARGIN):
                        self.line(part, size=8.5, href=href, leading=12)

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

    def education_and_skills(self):
        if 'skills' in self.sections:
            self.section('Technical skills')
            for group in self.resume['skills']:
                self.body(group['title'] + ': ' + ', '.join(group['technologies']))
        if 'education' in self.sections:
            self.section('Education')
            for item in self.education:
                self.body(' | '.join(filter(None, [item['title'], item['status'], item['dates']])))
                if item.get('note'):
                    self.body(item['note'])

    def print_certificates(self):
        if 'certificates' in self.sections and self.certificates:
            self.section('Certificates')
            for item in self.certificates:
                self.body(item['title'] + ' | ' + item['issuer'])

    def create(self):
        self.header()
        self.section('Professional summary')
        self.body(self.resume['summary'])
        projects = 'projects' in self.sections
        if 'experience' in self.sections:
            self.section('Experience')
            self.line(self.experience['development']['title'], bold=True, leading=14)
            self.body(self.experience['development']['duration'] + ' | Project-based development', color=MUTED)
            self.body(self.resume['developmentNote'])
            if self.experience['development'].get('note'):
                self.body(self.experience['development']['note'])
            if self.pages == 2 and projects:
                self.body(self.experience['laboratory']['title'] + ' | ' + self.experience['laboratory']['duration'], color=MUTED)
        if projects:
            self.section('Selected projects')
            self.print_projects(self.resume['projectSlugs'] if self.pages == 1 else self.resume['projectSlugs'][:3])
        if self.pages == 1 or projects:
            self.education_and_skills()
        if self.pages == 1:
            self.print_certificates()
        self.finish_page()
        if self.pages == 2:
            self.header(continuation=True)
            if projects:
                self.section('Selected projects, continued')
                self.print_projects(self.resume['projectSlugs'][3:], with_architecture=True)
                self.section('Additional projects')
                self.print_projects(self.resume['extendedProjectSlugs'], with_architecture=True)
            else:
                if 'experience' in self.sections:
                    self.section('Additional experience')
                    self.body(self.experience['laboratory']['title'] + ' | ' + self.experience['laboratory']['duration'], color=MUTED)
                self.education_and_skills()
            self.print_certificates()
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
