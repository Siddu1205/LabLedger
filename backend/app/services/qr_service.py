from io import BytesIO
import qrcode
from qrcode.constants import ERROR_CORRECT_M

from app.core.config import get_settings


def build_equipment_qr_url(asset_id: str) -> str:
    settings = get_settings()
    base = settings.FRONTEND_BASE_URL.rstrip("/")
    return f"{base}/equipment/{asset_id}"


def generate_equipment_qr_png(asset_id: str) -> bytes:
    """Generate a high-contrast PNG QR code pointing to the equipment detail URL."""
    qr = qrcode.QRCode(
        version=None,
        error_correction=ERROR_CORRECT_M,
        box_size=10,
        border=3,
    )
    qr.add_data(build_equipment_qr_url(asset_id))
    qr.make(fit=True)

    img = qr.make_image(fill_color="#0f172a", back_color="#ffffff")
    buffer = BytesIO()
    img.save(buffer, format="PNG")
    buffer.seek(0)
    return buffer.getvalue()
