"""Everything secret or different between machines comes from the environment. See .env.example."""
import os
import sys
from pathlib import Path

import dj_database_url
from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parent.parent
ROOT = BASE_DIR.parent

env_file = ROOT / '.env'
if env_file.exists():
    for line in env_file.read_text(encoding='utf8').splitlines():
        if '=' in line and not line.lstrip().startswith('#'):
            k, v = (x.strip() for x in line.split('=', 1))
            if v:  # an empty line in .env means "use the default"
                os.environ.setdefault(k, v.strip('"\''))


def flag(name, default=False):
    return os.environ.get(name, str(default)).lower() in ('1', 'true', 'yes')


TESTING = 'test' in sys.argv
DEBUG = flag('DEBUG')
SECRET_KEY = os.environ.get('SECRET_KEY', '')
if not SECRET_KEY:
    if not (DEBUG or TESTING):
        raise ImproperlyConfigured('Set SECRET_KEY in .env, or DEBUG=1 for local work.')
    SECRET_KEY = 'local-development-only-not-for-a-real-site'

SITE_URL = os.environ.get('SITE_URL', 'http://localhost:8000').rstrip('/')
ALLOWED_HOSTS = [h.strip() for h in os.environ.get('ALLOWED_HOSTS', 'localhost,127.0.0.1').split(',')]
CSRF_TRUSTED_ORIGINS = [SITE_URL] + (['http://localhost:5173', 'http://127.0.0.1:5173'] if DEBUG else [])

INSTALLED_APPS = ['django.contrib.admin', 'django.contrib.auth', 'django.contrib.contenttypes', 'django.contrib.sessions',
                  'django.contrib.messages', 'whitenoise.runserver_nostatic', 'django.contrib.staticfiles', 'rest_framework', 'core']
MIDDLEWARE = ['django.middleware.security.SecurityMiddleware', 'whitenoise.middleware.WhiteNoiseMiddleware', 'django.contrib.sessions.middleware.SessionMiddleware',
              'django.middleware.common.CommonMiddleware', 'django.middleware.csrf.CsrfViewMiddleware', 'django.contrib.auth.middleware.AuthenticationMiddleware',
              'django.contrib.messages.middleware.MessageMiddleware', 'django.middleware.clickjacking.XFrameOptionsMiddleware']
ROOT_URLCONF = 'config.urls'
WSGI_APPLICATION = 'config.wsgi.application'
TEMPLATES = [{'BACKEND': 'django.template.backends.django.DjangoTemplates', 'APP_DIRS': True, 'OPTIONS': {'context_processors': [
    'django.template.context_processors.request', 'django.contrib.auth.context_processors.auth', 'django.contrib.messages.context_processors.messages']}}]

DATA_DIR = Path(os.environ.get('DATA_DIR', BASE_DIR / 'data'))
DATA_DIR.mkdir(parents=True, exist_ok=True)
DATABASES = {'default': dj_database_url.config(default=f'sqlite:///{DATA_DIR / "db.sqlite3"}', conn_max_age=60)}
if DATABASES['default']['ENGINE'].endswith('sqlite3'):
    DATABASES['default']['OPTIONS'] = {'timeout': 20, 'transaction_mode': 'IMMEDIATE', 'init_command': 'PRAGMA journal_mode=WAL;'}
DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

AUTH_USER_MODEL = 'core.User'
AUTH_PASSWORD_VALIDATORS = [{'NAME': f'django.contrib.auth.password_validation.{n}'} for n in ('UserAttributeSimilarityValidator', 'MinimumLengthValidator', 'CommonPasswordValidator', 'NumericPasswordValidator')]
PASSWORD_RESET_TIMEOUT = 60 * 60 * 24 * 2

LANGUAGE_CODE = 'en-gb'
TIME_ZONE = os.environ.get('TIME_ZONE', 'Asia/Karachi')
USE_TZ = True

# CVs are private. They are never served by URL, only through a view that checks who is asking.
MEDIA_ROOT = DATA_DIR / 'files'
STATIC_URL = '/static/'
STATIC_ROOT = DATA_DIR / 'static'
FRONTEND = ROOT / 'dist'
if FRONTEND.exists():
    WHITENOISE_ROOT = FRONTEND
MAX_FILE = 10 * 1024 * 1024
DATA_UPLOAD_MAX_MEMORY_SIZE = 12 * 1024 * 1024

EMAIL_HOST = os.environ.get('EMAIL_HOST', '')
EMAIL_PORT = int(os.environ.get('EMAIL_PORT', 587))
EMAIL_HOST_USER = os.environ.get('EMAIL_USER', '')
EMAIL_HOST_PASSWORD = os.environ.get('EMAIL_PASSWORD', '')
EMAIL_USE_TLS = flag('EMAIL_TLS', True)
EMAIL_TIMEOUT = 20
DEFAULT_FROM_EMAIL = os.environ.get('EMAIL_FROM', EMAIL_HOST_USER or 'ResumEase <no-reply@localhost>')
CONTACT_EMAIL = os.environ.get('CONTACT_EMAIL', 'resumease@gmail.com')
# Without a mail server nothing is sent: messages wait in the outbox, marked as not sent.
MAIL_READY = bool(EMAIL_HOST) or TESTING
MAIL_IN_BACKGROUND = not TESTING

REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': ['core.security.Session'],
    'DEFAULT_PERMISSION_CLASSES': ['rest_framework.permissions.IsAuthenticated'],
    'DEFAULT_RENDERER_CLASSES': ['rest_framework.renderers.JSONRenderer'],
    'DEFAULT_PARSER_CLASSES': ['rest_framework.parsers.JSONParser'],
    'EXCEPTION_HANDLER': 'core.security.on_error',
    'DEFAULT_THROTTLE_RATES': {'login': '10/min', 'signup': '20/hour', 'reset': '6/hour', 'public': '12/min', 'upload': '240/hour', 'mail': '60/hour'},
    'NUM_PROXIES': int(os.environ.get('NUM_PROXIES', 0)),
}

SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = CSRF_COOKIE_SAMESITE = 'Lax'
SESSION_COOKIE_AGE = 60 * 60 * 24 * 14
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = 'same-origin'
X_FRAME_OPTIONS = 'DENY'
if SITE_URL.startswith('https://'):
    SESSION_COOKIE_SECURE = CSRF_COOKIE_SECURE = True
    SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
    SECURE_SSL_REDIRECT = flag('SSL_REDIRECT', True)
    SECURE_HSTS_SECONDS = 60 * 60 * 24 * 30
