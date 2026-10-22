"""Finance Portal — Custom Exception Handler"""
import logging

from rest_framework.views import exception_handler

logger = logging.getLogger(__name__)


def custom_exception_handler(exc, context):
    """Uniform JSON error responses across the Finance Portal."""
    response = exception_handler(exc, context)

    if response is not None:
        response.data = {
            'service': 'finance-portal',
            'status': 'error',
            'status_code': response.status_code,
            'errors': response.data,
        }
        logger.debug('HTTP %s: %s', response.status_code, response.data)

    return response
