"""Finance Portal — Auth Service Custom Exception Handler & Utilities"""
from rest_framework.views import exception_handler
from rest_framework.response import Response
from rest_framework import status
import logging

logger = logging.getLogger(__name__)


def custom_exception_handler(exc, context):
    """Uniform JSON error responses across the Finance Portal."""
    response = exception_handler(exc, context)

    if response is not None:
        view = context.get('view', None)
        service = 'auth-service'

        error_payload = {
            'service': service,
            'status': 'error',
            'status_code': response.status_code,
            'errors': response.data,
        }
        response.data = error_payload
        logger.warning(f'[{service}] HTTP {response.status_code}: {response.data}')

    return response
