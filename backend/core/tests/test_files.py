"""Real files of each kind, built here and read back."""
import io
import shutil
from unittest import skipUnless

from django.test import SimpleTestCase
from PIL import Image, ImageDraw, ImageFont

from core.engine import parse_resume, read_lines, skill_status
from core.extract import ReadError, read_file

CV = ['Hira Siddiqui', 'hira@example.com | +92 300 1234567', 'Experience', 'Developer, Northline', 'Jan 2020 - Dec 2022', '- Built dashboards in React', 'Education', 'BSc Computer Science', 'Skills', 'Python, SQL']


class Files(SimpleTestCase):
    def check(self, name, raw, scanned=False):
        text, seen = read_file(name, raw)
        cv = parse_resume(text)
        self.assertEqual((cv['name'], cv['email'], cv['years'], cv['education']), ('Hira Siddiqui', 'hira@example.com', 3, 2))
        self.assertEqual(skill_status(read_lines(text), 'React'), 'shown')
        self.assertEqual(seen, scanned)

    def test_word(self):
        import docx
        d = docx.Document()
        for l in CV:
            d.add_paragraph(l)
        out = io.BytesIO()
        d.save(out)
        self.check('cv.docx', out.getvalue())

    def test_word_table_columns(self):
        import docx
        d = docx.Document()
        t = d.add_table(rows=1, cols=2)
        for k, part in ((0, CV[:6]), (1, CV[6:])):
            for l in part:
                t.cell(0, k).add_paragraph(l)
        out = io.BytesIO()
        d.save(out)
        self.check('cv.docx', out.getvalue())

    def test_text_encodings(self):
        for enc in ('utf-8', 'utf-8-sig', 'utf-16', 'cp1252'):
            self.check('cv.txt', '\r\n'.join(CV).encode(enc))

    @skipUnless(shutil.which('tesseract'), 'Tesseract is not installed')
    def test_photo(self):
        im = Image.new('RGB', (1240, 900), 'white')
        for i, l in enumerate(CV):
            ImageDraw.Draw(im).text((70, 50 + i * 70), l, 'black', font=ImageFont.load_default(34))
        out = io.BytesIO()
        im.save(out, 'JPEG')
        self.check('cv.jpg', out.getvalue(), True)

    def test_bad_files(self):
        for name, raw in (('cv.exe', b'x' * 99), ('cv.pdf', b'not a pdf' * 9), ('cv.docx', b'PK\x03\x04broken'), ('cv', b'x' * 99), ('cv.txt', b'short'), ('cv.png', b'\x89PNGbroken'), ('cv.pdf', b'%PDF-1.4 broken')):
            with self.assertRaises(ReadError, msg=name):
                read_file(name, raw)
