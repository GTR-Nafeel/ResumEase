from django.urls import path

from . import views as v

urlpatterns = [
    path('me/', v.me), path('sign-up/', v.sign_up), path('sign-in/', v.sign_in), path('sign-out/', v.sign_out),
    path('forgot/', v.forgot), path('reset/', v.reset), path('verify/', v.verify), path('verify-again/', v.verify_again), path('account/', v.account),
    path('changes/', v.save_changes),
    path('jobs/<uuid:job_id>/cvs/', v.add_cv), path('jobs/<uuid:job_id>/apply/', v.apply), path('jobs/<uuid:job_id>/schedule/', v.schedule), path('jobs/<uuid:job_id>/results/', v.send_results),
    path('cvs/<uuid:pk>/file/', v.cv_file),
    path('publishers/', v.invite_publisher), path('subscribe/', v.subscribe), path('comments/', v.add_comment), path('contact/', v.contact),
]
