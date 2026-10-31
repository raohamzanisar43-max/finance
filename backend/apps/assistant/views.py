"""Finance Portal — assistant API (per-user conversation, answers from live data)."""
from rest_framework import serializers, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .engine import SUGGESTIONS, answer
from .models import AssistantMessage

HISTORY_LIMIT = 50


class ChatRequestSerializer(serializers.Serializer):
    message = serializers.CharField(max_length=500, trim_whitespace=True)


def _serialize(m):
    return {'id': m.id, 'sender': m.sender, 'text': m.text, 'created_at': m.created_at.isoformat()}


class ChatView(APIView):
    """POST /api/assistant/chat/ {message} -> {reply, suggestions}"""
    permission_classes = [IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'assistant'

    def post(self, request):
        serializer = ChatRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        text = serializer.validated_data['message']

        reply, suggestions = answer(text, request.user)
        AssistantMessage.objects.create(user=request.user, sender='user', text=text)
        saved = AssistantMessage.objects.create(user=request.user, sender='assistant', text=reply)
        return Response({'reply': reply, 'message': _serialize(saved), 'suggestions': suggestions},
                        status=status.HTTP_200_OK)


class HistoryView(APIView):
    """GET (own) history, DELETE to clear it. Users can only ever see their own conversation."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        recent = list(AssistantMessage.objects.filter(user=request.user).order_by('-created_at', '-id')[:HISTORY_LIMIT])
        return Response({'messages': [_serialize(m) for m in reversed(recent)], 'suggestions': SUGGESTIONS})

    def delete(self, request):
        AssistantMessage.objects.filter(user=request.user).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
