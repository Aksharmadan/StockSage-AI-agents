"""Embedding function for ChromaDB.

Prefers ``sentence-transformers`` (all-MiniLM-L6-v2) when installed; otherwise
falls back to ChromaDB's bundled ONNX default model so the memory subsystem works
without pulling in torch. Returns ``None`` if neither is available.
"""

from __future__ import annotations

from functools import lru_cache


@lru_cache(maxsize=1)
def get_embedding_function():
    # 1) sentence-transformers (spec's choice) if present.
    try:
        from chromadb.utils import embedding_functions

        return embedding_functions.SentenceTransformerEmbeddingFunction(
            model_name="all-MiniLM-L6-v2"
        )
    except Exception:
        pass

    # 2) Chroma's lightweight bundled default (onnxruntime MiniLM).
    try:
        from chromadb.utils import embedding_functions

        return embedding_functions.DefaultEmbeddingFunction()
    except Exception:
        return None
