from django.contrib import admin
from django.contrib.auth.models import Group

from . import models as m

admin.site.site_header = 'ResumEase'
admin.site.unregister(Group)


@admin.register(m.User)
class UserAdmin(admin.ModelAdmin):
    list_display, list_filter, search_fields = ('name', 'email', 'kind', 'plan', 'verified', 'is_active', 'joined'), ('kind', 'plan', 'is_active'), ('name', 'email')
    exclude = ('password', 'resume', 'groups', 'user_permissions')
    readonly_fields = ('last_login', 'joined')


@admin.register(m.Job)
class JobAdmin(admin.ModelAdmin):
    list_display, list_filter, search_fields = ('title', 'owner', 'type', 'deadline'), ('type',), ('title', 'owner__name')


@admin.register(m.Mail)
class MailAdmin(admin.ModelAdmin):
    list_display, list_filter = ('subject', 'to', 'kind', 'status', 'created'), ('status', 'kind')
    exclude = ('body',)

    def has_change_permission(self, request, obj=None):
        return False


for x in (m.Blog, m.Category, m.Comment, m.Message, m.Subscription):
    admin.site.register(x)
