
from pathlib import Path
from threading import Lock
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

from collector import collect_transcript
from extractor import export_transcript


BASE_DIR = Path(__file__).resolve().parent
PROFILE_DIR = BASE_DIR / "browser_profile"

browser_lock = Lock()


def validate_url(url):
    parsed = urlparse(url)

    if (
        parsed.scheme != "https"
        or parsed.netloc != "tldv.io"
        or not parsed.path.startswith("/app/meetings/")
    ):
        raise ValueError("URL de reunião inválida.")

    return url


def run_extraction(url, title):
    url = validate_url(url)

    if not browser_lock.acquire(blocking=False):
        raise RuntimeError("Já existe uma extração em andamento.")

    try:
        with sync_playwright() as playwright:
            context = playwright.chromium.launch_persistent_context(
                user_data_dir=str(PROFILE_DIR),
                headless=True,
                channel="chrome",
                viewport={
                    "width": 1920,
                    "height": 1080
                }
            )

            try:
                page = (
                    context.pages[0]
                    if context.pages
                    else context.new_page()
                )

                page.goto(
                    url,
                    wait_until="domcontentloaded",
                    timeout=60000
                )

                container = page.locator(
                    "#transcript-container"
                )

                container.wait_for(
                    state="visible",
                    timeout=60000
                )

                expected_indexes = set(
                    container.locator(
                        "p[data-index]"
                    ).evaluate_all(
                        "(elements) => elements.map(e => Number(e.dataset.index))"
                    )
                )

                transcript = collect_transcript(page)

                expected_indexes.update(
                    container.locator(
                        "p[data-index]"
                    ).evaluate_all(
                        "(elements) => elements.map(e => Number(e.dataset.index))"
                    )
                )

                collected_indexes = {
                    block["index"]
                    for block in transcript
                }

                missing = sorted(
                    expected_indexes - collected_indexes
                )

                total = len(expected_indexes)
                collected = len(
                    expected_indexes & collected_indexes
                )

                progress = round(
                    collected / total * 100, 2
                ) if total else 0

                complete = (
                    total > 0
                    and not missing
                    and expected_indexes == collected_indexes
                    and expected_indexes == set(range(total))
                )

                if not transcript:
                    raise RuntimeError(
                        "Nenhuma fala foi coletada."
                    )

                txt_path, md_path = export_transcript(
                    transcript,
                    title=title if complete else f"{title}_PARCIAL"
                )

                return {
                    "success": complete,
                    "title": title,
                    "total_blocks": total,
                    "collected_blocks": len(collected_indexes),
                    "missing_blocks": len(missing),
                    "missing_indexes": missing,
                    "progress": progress,
                    "files": {
                        "txt": txt_path.name,
                        "md": md_path.name
                    }
                }

            finally:
                context.close()

    finally:
        browser_lock.release()
