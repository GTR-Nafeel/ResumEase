from django.contrib import admin
from django.urls import include, path

from core import views

urlpatterns = [path('django-admin/', admin.site.urls), path('api/', include('core.urls')), path('files/blogs/<str:name>', views.blog_image), path('health/', views.health), path('', views.app)]
