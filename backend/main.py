from fastapi import FastAPI, File, HTTPException, UploadFile
import io

app = FastAPI(title="AI Study Companion PDF & OCR Service", version="1.0.0")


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
