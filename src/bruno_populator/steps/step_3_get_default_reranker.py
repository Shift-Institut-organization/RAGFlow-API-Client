"""Collection step for looking up the default reranker configured in RAGFlow."""

from typing import Any

from bruno_populator.exceptions import BrunoPopulatorError
from bruno_populator.logger import get_logger
from bruno_populator.pipeline.base_step import BaseCollectionStep
from bruno_populator.pipeline.context import PipelineContext

logger = get_logger("bruno_populator.steps.get_default_reranker")


class GetDefaultRerankerStep(BaseCollectionStep):
    """
    Collection step storing the ID of RAGFlow's default reranker as 'rerank_id' in the context.

    RAGFlow falls back to its default chat and embedding models, but uses no reranker at all if a chat has
    an empty 'rerank_id'. Model IDs differ per RAGFlow instance, so the ID has to be looked up.
    """

    @property
    def name(self) -> str:
        return "RAGFlow Get Default Reranker"

    def preprocess(self, context: PipelineContext, item: Any | None = None) -> None:
        """Nothing to prepare: the request has no parameters."""

    def _find_default_reranker(self, result_data: dict[str, Any] | list[Any] | None) -> dict[str, Any] | None:
        """Return the enabled default rerank model from the report, or None if there is none."""
        entries = self.verify_bruno_collection_results(result_data, expected_request_count=1)
        models = self.extract_value_by_key_path(entries[0], "response.data.data.models")
        for model in models if isinstance(models, list) else []:
            if model.get("model_type") == "rerank" and model.get("enable") and model.get("model_id"):
                return model
        return None

    def verify_result(
        self,
        context: PipelineContext,
        result_data: dict[str, Any] | list[Any] | None,
        item: Any | None = None,
    ) -> None:
        """Hard fail if RAGFlow has no enabled default reranker."""
        if self._find_default_reranker(result_data) is None:
            raise BrunoPopulatorError(
                f"No enabled default reranker is set in RAGFlow at '{context.base_url}'. "
                "Set a default rerank model in the RAGFlow model settings and run the pipeline again."
            )

    def set_context(
        self,
        context: PipelineContext,
        result_data: dict[str, Any] | list[Any] | None,
        item: Any | None = None,
    ) -> None:
        """Store the default reranker's model ID in the context."""
        model = self._find_default_reranker(result_data)
        context.set_data("rerank_id", str(model["model_id"]))
        logger.info(f"Using default reranker '{model.get('model_name')}' (ID: '{model['model_id']}').")
