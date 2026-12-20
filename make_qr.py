"""Create the print-ready QR code for the keychain.

Usage:
    pip install "qrcode[pil]"
    python tools/make_qr.py https://YOUR-FINAL-URL/
Outputs: tools/qr-soul-power-365.png (2000 px) and tools/qr-soul-power-365.svg
Error correction level H (30%) so the code still scans on a small 3D print.
"""
import sys
import qrcode
import qrcode.image.svg

if len(sys.argv) < 2:
    sys.exit("Usage: python tools/make_qr.py https://your-final-url/")
url = sys.argv[1].strip()

qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_H, box_size=40, border=4)
qr.add_data(url)
qr.make(fit=True)
qr.make_image(fill_color="#000000", back_color="#FFFFFF").resize((2000, 2000)).save("tools/qr-soul-power-365.png")
qr.make_image(image_factory=qrcode.image.svg.SvgPathImage).save("tools/qr-soul-power-365.svg")
print("QR saved for:", url, "| version", qr.version)
