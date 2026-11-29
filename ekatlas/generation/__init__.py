"""Container for upstream generation systems.

The edit-time code-generation system lives in
:mod:`ekatlas.generation.code_generation`. Its author-facing names are
re-exported here for the canonical ``ekatlas.generation`` import.
"""
from __future__ import annotations

from .code_generation import (
    AssetGenerationOptions, FileChange, FileChangeKind, GenerationError,
    GenerationRequest, GenerationResult, GenerationSession, GenerationStatus,
    asset_generation, discover, discover_file, generate, watch,
)

__all__ = [
    "AssetGenerationOptions",
    "FileChange",
    "FileChangeKind",
    "GenerationError",
    "GenerationRequest",
    "GenerationResult",
    "GenerationSession",
    "GenerationStatus",
    "asset_generation",
    "discover",
    "discover_file",
    "generate",
    "watch",
]
