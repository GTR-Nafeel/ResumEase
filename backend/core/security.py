from django.core.exceptions import PermissionDenied
from rest_framework import exceptions, permissions
from rest_framework.authentication import SessionAuthentication
from rest_framework.throttling import SimpleRateThrottle


class Session(SessionAuthentication):
    """Checks the CSRF token on every change, including signing in, not only for people already signed in."""

    def authenticate(self, request):
        self.enforce_csrf(request)
        user = getattr(request._request, 'user', None)
        return (user, None) if user and user.is_active else None

    def authenticate_header(self, request):
        return 'Session'


def kind(*kinds):
    class Kind(permissions.BasePermission):
        message = 'This account cannot do that.'

        def has_permission(self, request, view):
            return bool(request.user and request.user.is_authenticated and request.user.kind in kinds)
    return Kind


class Limit(SimpleRateThrottle):
    def __init__(self, scope=None):
        self.scope = scope or self.scope
        super().__init__()

    def get_cache_key(self, request, view):
        who = f'u{request.user.pk}' if request.user.is_authenticated else self.get_ident(request)
        return f'limit:{self.scope}:{who}'


def limit(scope):
    return type(f'Limit_{scope}', (Limit,), {'scope': scope})


class LoginLimit(Limit):
    """Counts tries for one account as well as from one address, so guessing cannot be spread out."""
    scope = 'login'

    def get_cache_key(self, request, view):
        data = request.data if isinstance(request.data, dict) else {}
        return f'limit:login:{"".join(str(data.get("email", "")).lower().split())[:120]}:{self.get_ident(request)}'


class LoginAccountLimit(LoginLimit):
    rate = '30/hour'

    def get_cache_key(self, request, view):
        data = request.data if isinstance(request.data, dict) else {}
        return f'limit:account:{"".join(str(data.get("email", "")).lower().split())[:120]}'


class Problem(exceptions.APIException):
    """Something the person can fix. The text is shown to them."""
    status_code = 400


def on_error(exc, context):
    from rest_framework.views import exception_handler  # imported late: Django REST loads this module itself
    if isinstance(exc, PermissionDenied):
        exc = exceptions.PermissionDenied()
    res = exception_handler(exc, context)
    if res is None:
        return None
    if isinstance(exc, exceptions.Throttled):
        res.data = {'error': f'Too many tries. Wait {max(1, round((exc.wait or 60) / 60))} min and try again.'}
    elif isinstance(exc, exceptions.ValidationError):
        def first(d):
            if isinstance(d, dict):
                k, v = next(iter(d.items()))
                t = first(v)
                return t if k == 'non_field_errors' else f'{k}: {t}'
            return first(d[0]) if isinstance(d, list) and d else str(d)
        res.data = {'error': first(exc.detail)}
    else:
        res.data = {'error': str(getattr(exc, 'detail', 'Something went wrong.'))}
    return res
