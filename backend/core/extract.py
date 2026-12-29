"""Turn an uploaded CV into plain text: PDF, Word, text, photos and scans."""
import contextvars
import io
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

ALLOWED = {'pdf', 'docx', 'doc', 'txt', 'md', 'jpg', 'jpeg', 'png', 'webp'}
MAX_PAGES = 20


class ReadError(Exception):
    """A problem the person can act on. The message is shown to them."""


def tidy(text):
    text = text.replace('\r\n', '\n').replace('\r', '\n').replace('\x00', '')
    text = re.sub(r'[\u00a0\t\u2000-\u200a\u202f\u3000]', ' ', text)
    text = re.sub(r'[\u200b-\u200d\ufeff\u00ad]', '', text)
    text = re.sub(r'[●▪◦‣\uf0b7\uf0a7]', '•', text)
    for a, b in (('ﬁ', 'fi'), ('ﬂ', 'fl'), ('ﬀ', 'ff'), ('ﬃ', 'ffi'), ('ﬄ', 'ffl')):
        text = text.replace(a, b)
    return re.sub(r'\n{3,}', '\n\n', text).strip()


def _rows(words):
    """Group words into printed lines."""
    rows = []
    for w in sorted(words, key=lambda w: ((w['top'] + w['bottom']) / 2, w['x0'])):
        mid = (w['top'] + w['bottom']) / 2
        if rows and abs(rows[-1]['mid'] - mid) <= max(2.5, (w['bottom'] - w['top']) * 0.35):
            rows[-1]['words'].append(w)
        else:
            rows.append({'mid': mid, 'words': [w]})
    for r in rows:
        r['words'].sort(key=lambda w: w['x0'])
        r['size'] = max(w['bottom'] - w['top'] for w in r['words'])
    return rows


def _crosses(row, x):
    """Does this line run across x, rather than leaving a gutter there?"""
    left = [w for w in row['words'] if w['x0'] < x]
    right = [w for w in row['words'] if w['x0'] >= x]
    if not left:
        return False
    edge = max(w['x1'] for w in left)
    return edge > x + 1 or (bool(right) and right[0]['x0'] - edge < row['size'] * 0.9)


def _gutter(words, width):
    """Find the empty strip between two columns, if the page has two."""
    rows = _rows(words)
    if len(rows) < 12:
        return None
    best = None
    for x in range(int(width * 0.22), int(width * 0.78), 3):
        crossing = sum(_crosses(r, x) for r in rows)
        left = sum(1 for w in words if w['x1'] <= x + 1)
        share = left / len(words)
        if crossing <= len(rows) * 0.15 and 0.15 <= share <= 0.85:
            # Both sides must hold real blocks of text, not just right-aligned dates
            r_rows = [r for r in rows if any(w['x0'] >= x for w in r['words'])]
            r_letters = sum(len(re.sub(r'[\d\W]', '', w['text'])) for w in words if w['x0'] >= x)
            if len(r_rows) < 6 or r_letters < 60:
                continue
            key = (crossing, abs(share - 0.5))
            if best is None or key < best[0]:
                best = (key, x)
    return best and best[1]


def _page_text(words, width):
    if not words:
        return ''
    x = _gutter(words, width)
    line = lambda ws: ' '.join(w['text'] for w in ws)
    if x is None:
        return _lines(_rows(words), line)
    out, block = [], []
    # Names are printed large, so the column with the largest text is read first
    tall = max(words, key=lambda w: w['bottom'] - w['top'])
    sides = [lambda w: w['x0'] < x, lambda w: w['x0'] >= x]
    typical = sorted(w['bottom'] - w['top'] for w in words)[len(words) // 2]
    if tall['x0'] >= x and tall['bottom'] - tall['top'] > typical * 1.3:
        sides.reverse()

    def flush():
        if block:
            for side in sides:
                part = [w for w in block if side(w)]
                if part:
                    out.append(_lines(_rows(part), line))
            block.clear()
    for r in _rows(words):
        if _crosses(r, x):
            flush()
            out.append(line(r['words']))
        else:
            block.extend(r['words'])
    flush()
    return '\n'.join(out)


def _lines(rows, line):
    out, last = [], None
    for r in rows:
        if last is not None and r['mid'] - last > r['size'] * 2.1:
            out.append('')
        out.append(line(r['words']))
        last = r['mid']
    return '\n'.join(out)


# Collects a note each time a picture is read while handling one file
_SCANS = contextvars.ContextVar('scans', default=None)


def _repair(t):
    """Fix the misreads that come up again and again in photos of CVs."""
    t = re.sub(r'(?<=[\w.-]) ?[@©®] ?(?=[\w-]+(?:\.[\w-]+)+)', '@', t)
    t = re.sub(r'\bHTML ?[S5]{1,2}\b', 'HTML5', t)
    t = re.sub(r'\bCSS ?[S8B3]\b', 'CSS3', t)
    t = re.sub(r'\bC ?\+ ?\+(?!\w)', 'C++', t)
    return re.sub(r'(?m)^[*°«»·~] ', '- ', t)


def _ocr(image):
    import pytesseract
    if not shutil.which(pytesseract.pytesseract.tesseract_cmd):
        raise ReadError('Reading photos and scans is not set up on this server. Ask for a PDF or Word file.')
    from PIL import ImageOps
    if _SCANS.get() is not None:
        _SCANS.get().append(1)
    image = ImageOps.exif_transpose(image).convert('L')
    if image.width < 1400:
        k = 1400 / image.width
        image = image.resize((1400, int(image.height * k)))
    data = pytesseract.image_to_data(image, output_type=pytesseract.Output.DICT, timeout=60)
    words = [{'text': t, 'x0': data['left'][i], 'x1': data['left'][i] + data['width'][i], 'top': data['top'][i], 'bottom': data['top'][i] + data['height'][i], 'key': (data['block_num'][i], data['par_num'][i], data['line_num'][i])}
             for i, t in enumerate(data['text']) if t.strip() and float(data['conf'][i]) > 25]
    # Letters without tails make short boxes, so give every word the height of its printed line
    spans = {}
    for w in words:
        a, b = spans.get(w['key'], (w['top'], w['bottom']))
        spans[w['key']] = (min(a, w['top']), max(b, w['bottom']))
    for w in words:
        w['top'], w['bottom'] = spans[w['key']]
    return _repair(_page_text(words, image.width))


def _pdf(raw):
    import pdfplumber
    from pdfminer.pdfdocument import PDFPasswordIncorrect
    try:
        with pdfplumber.open(io.BytesIO(raw)) as pdf:
            pages = []
            for page in pdf.pages[:MAX_PAGES]:
                words = page.dedupe_chars().extract_words(x_tolerance_ratio=0.15, keep_blank_chars=False)
                text = _page_text(words, page.width)
                if len(re.sub(r'\W', '', text)) < 25 and page.images:
                    text = _ocr(page.to_image(resolution=200).original)
                pages.append(text)
            return '\n'.join(pages)
    except ReadError:
        raise
    except Exception as e:
        if isinstance(e, PDFPasswordIncorrect) or isinstance(getattr(e, '__cause__', None), PDFPasswordIncorrect) or 'Password' in repr(e):
            raise ReadError('Password protected. Remove the password and add it again.')
        raise ReadError('This PDF could not be opened. Export it again and retry.')


def _docx(raw):
    """Paragraphs, tables and text boxes in the order they appear, plus the page header, where names often sit."""
    import docx
    from docx.oxml.ns import qn
    try:
        d = docx.Document(io.BytesIO(raw))
    except Exception:
        raise ReadError('This Word file could not be opened. Save it again as .docx.')

    def para(p):
        out, boxes = [], []
        for el in p.iter():
            if el.tag == qn('w:txbxContent'):
                # Word stores each text box twice, once as a fallback for old versions
                if not any(a.tag.endswith('}Fallback') for a in el.iterancestors()):
                    boxes.append(el)
            inside = any(a.tag == qn('w:txbxContent') for a in el.iterancestors() if a is not p) and not any(a.tag == qn('w:txbxContent') for a in p.iterancestors())
            if inside:
                continue
            if el.tag == qn('w:t'):
                out.append(el.text or '')
            elif el.tag == qn('w:tab'):
                out.append(' ' if el.getparent().tag == qn('w:r') else '')
            elif el.tag in (qn('w:br'), qn('w:cr')):
                out.append('\n')
        lines = [''.join(out)]
        for b in boxes:
            lines += walk(b)
        return lines

    def walk(parent):
        lines = []
        for el in parent:
            if el.tag == qn('w:p'):
                lines += para(el)
            elif el.tag == qn('w:tbl'):
                for row in el.iter(qn('w:tr')):
                    cells = [[x for x in walk(c) if x.strip()] for c in row.findall(qn('w:tc'))]
                    # Short cells read as one line; long cells are columns and are read one after the other
                    if all(len(c) <= 1 for c in cells):
                        lines.append('   '.join(c[0] for c in cells if c))
                    else:
                        for c in cells:
                            lines += c
            elif el.tag == qn('w:sdt'):
                content = el.find(qn('w:sdtContent'))
                if content is not None:
                    lines += walk(content)
        return lines

    head = []
    for s in d.sections[:1]:
        for part in (s.first_page_header, s.header):
            t = [x for x in walk(part._element) if x.strip()]
            head += [x for x in t if x not in head]
    return '\n'.join(head + walk(d.element.body))


def _doc(raw):
    office = shutil.which('soffice') or shutil.which('libreoffice')
    if not office:
        raise ReadError('Old .doc files cannot be read on this server. Save it as .docx or PDF.')
    with tempfile.TemporaryDirectory() as tmp:
        src = Path(tmp) / 'cv.doc'
        src.write_bytes(raw)
        try:
            subprocess.run([office, f'-env:UserInstallation=file://{tmp}/profile', '--headless', '--convert-to', 'docx', '--outdir', tmp, str(src)], check=True, timeout=90, capture_output=True)
            return _docx((Path(tmp) / 'cv.docx').read_bytes())
        except (subprocess.SubprocessError, OSError):
            raise ReadError('This Word file could not be opened. Save it as .docx or PDF.')


def _image(raw):
    from PIL import Image
    Image.MAX_IMAGE_PIXELS = 60_000_000
    try:
        im = Image.open(io.BytesIO(raw))
        im.load()
    except Exception:
        raise ReadError('This image could not be opened. Try a JPG or PNG.')
    return _ocr(im)


def _plain(raw):
    for enc in ('utf-8-sig', 'utf-16') if raw[:2] in (b'\xff\xfe', b'\xfe\xff') else ('utf-8-sig',):
        try:
            return raw.decode(enc)
        except UnicodeDecodeError:
            pass
    return raw.decode('cp1252', errors='replace')


MAGIC = {'pdf': (b'%PDF',), 'docx': (b'PK\x03\x04',), 'doc': (b'\xd0\xcf\x11\xe0', b'{\\rtf', b'PK\x03\x04'),
         'jpg': (b'\xff\xd8',), 'jpeg': (b'\xff\xd8',), 'png': (b'\x89PNG',), 'webp': (b'RIFF',)}


def read_file(name, raw):
    """Returns (text, scanned). `scanned` means it was read from a picture and may hold misread letters."""
    kind = name.rsplit('.', 1)[-1].lower() if '.' in name else ''
    if kind not in ALLOWED:
        raise ReadError('Not a PDF, Word, image or text file.')
    if kind in MAGIC and not raw[:1024].lstrip().startswith(MAGIC[kind]):
        raise ReadError(f'This is not really a .{kind} file. Save it again and retry.')
    seen = []
    _SCANS.set(seen)
    text = {'pdf': _pdf, 'docx': _docx, 'doc': _doc, 'txt': _plain, 'md': _plain}.get(kind, _image)(raw)
    text = tidy(text)
    if len(text) < 40:
        raise ReadError('No text was found in this file. Ask for the original.')
    return text[:60_000], bool(seen)
