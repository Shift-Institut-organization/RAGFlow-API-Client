"""Utilities for inspecting PDF page counts and splitting large PDF files into bounded parts."""

import logging
import math
import re
import shutil
from pathlib import Path

import pypdf

from bruno_populator.logger import get_logger

# Silence internal parser warnings so errors are cleanly handled by our own logger
logging.getLogger("pypdf").setLevel(logging.ERROR)

logger = get_logger("bruno_populator.pdf_splitter")
DEFAULT_MAX_PAGES = 20


def read_pdf(file_path: Path) -> pypdf.PdfReader | None:
    """Read and validate a PDF file. Returns PdfReader if readable, or logs an error and returns None."""
    try:
        reader = pypdf.PdfReader(str(file_path))
        # Accessing metadata/pages verifies that the file is a readable PDF
        _ = reader.metadata
        _ = len(reader.pages)
        return reader
    except Exception as exc:
        logger.error(
            f"File '{file_path.name}' has a .pdf extension but is not a readable PDF: {exc}. "
            "Something went wrong while gathering this file."
        )
        return None


def get_pdf_page_count(file_path: Path) -> int:
    """Extract page count from a local PDF file. Returns 0 if unreadable or not a PDF."""
    if not file_path.is_file():
        return 0

    if file_path.suffix.lower() == ".pdf":
        reader = read_pdf(file_path)
        if reader is not None:
            return len(reader.pages)

        # Fallback to regex in case pypdf failed on a weirdly formatted file
        try:
            content = file_path.read_bytes()
            counts = [int(m) for m in re.findall(rb"/Count\s+(\d+)", content)]
            if counts:
                return max(counts)
            pages = re.findall(rb"/Type\s*/Page\b", content)
            if pages:
                return len(pages)
        except Exception:
            pass
        return 0

    return 0


def split_pdf_file(
    file_path: Path,
    output_dir: Path,
    max_pages: int = DEFAULT_MAX_PAGES,
) -> list[Path]:
    """
    Split a PDF file into parts of at most `max_pages` pages if it exceeds the limit.
    If the file has <= max_pages, is not a PDF, or is corrupt, copies it directly to output_dir.
    """
    output_dir.mkdir(parents=True, exist_ok=True)
    dest = output_dir / file_path.name

    if file_path.suffix.lower() != ".pdf":
        if dest.resolve() != file_path.resolve():
            shutil.copy2(file_path, dest)
        return [dest]

    reader = read_pdf(file_path)
    if reader is None:
        if dest.resolve() != file_path.resolve():
            shutil.copy2(file_path, dest)
        return [dest]

    total_pages = len(reader.pages)
    if total_pages <= max_pages:
        if dest.resolve() != file_path.resolve():
            shutil.copy2(file_path, dest)
        return [dest]

    # File exceeds max_pages: split into chunks of max_pages
    num_parts = math.ceil(total_pages / max_pages)
    logger.info(
        f"Splitting '{file_path.name}' ({total_pages} pages) into {num_parts} parts (max {max_pages} pages/part)..."
    )

    generated_parts: list[Path] = []
    for start_idx in range(0, total_pages, max_pages):
        end_idx = min(start_idx + max_pages, total_pages)
        pstart = start_idx + 1
        pend = end_idx
        part_name = f"{file_path.stem}_p{pstart:03d}-{pend:03d}{file_path.suffix}"
        part_path = output_dir / part_name

        writer = pypdf.PdfWriter()
        for page_idx in range(start_idx, end_idx):
            writer.add_page(reader.pages[page_idx])

        with open(part_path, "wb") as f_out:
            writer.write(f_out)

        logger.debug(f"  Created part: '{part_path.name}' (pages {pstart}-{pend}, count: {pend - pstart + 1}).")
        generated_parts.append(part_path)

    return generated_parts


def prepare_staged_documents(
    source_files: list[Path],
    staged_dir: Path,
    max_pages: int = DEFAULT_MAX_PAGES,
    force_split: bool = False,
) -> list[Path]:
    """
    Process source files into staged_dir, splitting any PDF exceeding max_pages into compliant parts.
    Reuses existing staged files or split parts if already present in staged_dir.
    Returns a sorted list of all compliant staged file paths.
    """
    staged_dir.mkdir(parents=True, exist_ok=True)
    all_staged: list[Path] = []

    for src in source_files:
        if not src.is_file():
            continue

        direct_file = staged_dir / src.name
        parts = sorted(staged_dir.glob(f"{src.stem}_p*-*{src.suffix}"))

        if not force_split and direct_file.is_file():
            all_staged.append(direct_file)
        elif not force_split and parts:
            all_staged.extend(parts)
        else:
            parts = split_pdf_file(src, staged_dir, max_pages=max_pages)
            all_staged.extend(parts)

    return sorted(all_staged, key=lambda p: p.name)
