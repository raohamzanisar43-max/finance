"""Finance Portal — per-user assistant conversation history."""
from django.conf import settings
from django.db import models


class AssistantMessage(models.Model):
    SENDERS = [('user', 'User'), ('assistant', 'Assistant')]

    user       = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='assistant_messages')
    sender     = models.CharField(max_length=10, choices=SENDERS)
    text       = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'assistant_messages'
        ordering = ['created_at', 'id']
        indexes  = [models.Index(fields=['user', 'created_at'])]

    def __str__(self):
        return f'{self.user_id} [{self.sender}] {self.text[:40]}'
