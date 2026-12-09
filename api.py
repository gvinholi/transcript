
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from service import process_transcript
from automation import run_extraction
from progress import get_progress


app = FastAPI(
    title="TL;DV Transcript Extractor",
    description="API de extração de transcrições",
    version="1.3.0"
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000"
    ],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"]
)


class TranscriptRequest(BaseModel):
    html: str


class MeetingRequest(BaseModel):
    url: str
    title: str = Field(
        min_length=1,
        max_length=120
    )


@app.get("/")
def root():
    return {
        "application": "Transcript Extractor",
        "version": "1.3.0",
        "status": "online"
    }


@app.get("/health")
def health():
    return {
        "status": "healthy"
    }


@app.get("/api/progress")
def extraction_progress():
    return get_progress()


@app.post("/api/extract")
def extract(request: TranscriptRequest):

    if not request.html.strip():
        raise HTTPException(
            status_code=400,
            detail="HTML não informado."
        )

    try:
        return process_transcript(request.html)

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail="Erro ao processar a transcrição."
        ) from error


@app.post("/api/meeting/extract")
def extract_meeting(request: MeetingRequest):

    try:
        return run_extraction(
            url=request.url,
            title=request.title
        )

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except RuntimeError as error:
        raise HTTPException(
            status_code=409,
            detail=str(error)
        )

    except Exception as error:
        print(f"Erro na extração: {error}")

        raise HTTPException(
            status_code=500,
            detail="Não foi possível extrair a reunião."
        )


@app.get("/api/download/{filename}")
def download_file(filename: str):

    output_dir = (
        Path(__file__).resolve().parent / "transcricoes"
    ).resolve()

    file_path = (output_dir / filename).resolve()

    if file_path.parent != output_dir:
        raise HTTPException(
            status_code=400,
            detail="Arquivo inválido."
        )

    if file_path.suffix.lower() not in {".txt", ".md"}:
        raise HTTPException(
            status_code=400,
            detail="Formato inválido."
        )

    if not file_path.is_file():
        raise HTTPException(
            status_code=404,
            detail="Arquivo não encontrado."
        )

    return FileResponse(
        path=file_path,
        filename=file_path.name,
        media_type="text/plain"
    )
