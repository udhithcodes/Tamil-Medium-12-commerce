import io
import os
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="AI Study Companion PDF & OCR Service", version="1.0.0")

DEFAULT_ORIGINS = [
    "https://tamil-medium-12-commerce-igsw1byi0-udhith1.vercel.app",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]

extra_origins = [
    origin.strip().rstrip("/")
    for origin in os.getenv("ALLOWED_ORIGINS", "").split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(dict.fromkeys(DEFAULT_ORIGINS + extra_origins)),
    allow_origin_regex=r"^https://tamil-medium-12-commerce(-[a-z0-9-]+)?\.vercel\.app$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/extract")
async def extract_pdf(file: UploadFile = File(...)):
    content = await file.read()
    if not content.startswith(b"%PDF-"):
        raise HTTPException(status_code=400, detail="Invalid PDF file signature")

    try:
        import fitz  # PyMuPDF
    except ImportError:
        raise HTTPException(
            status_code=501,
            detail="PyMuPDF (fitz) is not installed in this environment",
        )

    doc = fitz.open(stream=io.BytesIO(content), filetype="pdf")
    pages = []
    for index, page in enumerate(doc):
        text = page.get_text("text") or ""
        is_scanned = len(text.strip()) < 40
        used_ocr = False

        if is_scanned:
            try:
                import pytesseract
                from PIL import Image

                pix = page.get_pixmap(dpi=200)
                img = Image.open(io.BytesIO(pix.tobytes("png")))
                ocr_text = pytesseract.image_to_string(img, lang="tam+eng")
                if ocr_text.strip():
                    text = ocr_text
                    used_ocr = True
            except Exception:
                pass

        pages.append(
            {
                "pageNumber": index + 1,
                "text": text,
                "isScanned": is_scanned,
                "usedOcr": used_ocr,
            }
        )

    return {"pageCount": len(pages), "pages": pages}
