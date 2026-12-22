"""Unit tests for PipelineContext, BaseCollectionStep, and PipelineRunner."""

import json
from pathlib import Path
from typing import Any
from unittest.mock import patch

import pytest

from bruno_populator.exceptions import BrunoPopulatorError
from bruno_populator.persona_prompts import load_persona_prompts, save_persona_prompts
from bruno_populator.pipeline.base_step import BaseCollectionStep
from bruno_populator.pipeline.context import PipelineContext
from bruno_populator.pipeline.orchestrator import PipelineRunner
from bruno_populator.steps.step_1_create_system_prompts import (
    CreateSystemPromptsStep,
    parse_persona_prompts,
    sanitize_persona_filename,
)


class MockStep(BaseCollectionStep):
    def __init__(self, step_name: str, target_dir: Path):
        self._name = step_name
        self._target_dir = target_dir
        self.preprocessed = False
        self.postprocessed = False
        self.verified = False
        self.context_set = False

    @property
    def name(self) -> str:
        return self._name

    @property
    def collection_dir(self) -> Path:
        return self._target_dir

    def get_item_key(self, item: Any) -> str:
        return str(item[0]) if isinstance(item, tuple | list) and item else str(item)

    def preprocess(self, context: PipelineContext, item: Any | None = None) -> None:
        self.preprocessed = True
        context.set_data(f"{self.name}_pre", True)

    def verify_result(
        self,
        context: PipelineContext,
        result_data: dict[str, Any] | list[Any] | None,
        item: Any | None = None,
    ) -> None:
        self.verified = True

    def set_context(
        self,
        context: PipelineContext,
        result_data: dict[str, Any] | list[Any] | None,
        item: Any | None = None,
    ) -> None:
        self.postprocessed = True
        self.context_set = True
        context.set_data(f"{self.name}_post", True)


def test_pipeline_context_embeds_app_config(tmp_path: Path):
    from bruno_populator.config import AppConfig

    data_dir = tmp_path / "test_data"
    data_dir.mkdir()
    (data_dir / "requirements.md").write_text("# Req", encoding="utf-8")
    (data_dir / "sources").mkdir()

    cfg = AppConfig(base_url="http://localhost:8080", data_dir=data_dir)
    context = PipelineContext(config=cfg)

    assert context.config == cfg
    assert context.base_url == "http://localhost:8080"
    assert context.requirements_path == (data_dir / "requirements.md").resolve()
    assert context.sources_dir == (data_dir / "sources").resolve()


def test_api_key_is_never_saved_or_printed(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("RAGFLOW_API_KEY", "secret-key")
    ctx = PipelineContext()
    assert ctx.api_key == "secret-key"
    assert "secret-key" not in ctx.save_state(tmp_path / "state.json").read_text(encoding="utf-8")
    assert "secret-key" not in repr(ctx)


def test_prompt_files_are_the_only_source(tmp_path: Path):
    metadata = {"generated_persona_prompts": {"persona_a": "from the state"}, "dataset_id": "1"}
    assert load_persona_prompts(tmp_path, metadata) == {"persona_a": "from the state"}

    save_persona_prompts(tmp_path, metadata, {"persona_a": "first", "persona_b": "B"})
    assert metadata == {"dataset_id": "1"}
    save_persona_prompts(tmp_path, metadata, {"persona_a": "Ä"})
    assert load_persona_prompts(tmp_path, {"generated_persona_prompts": {"persona_c": "old"}}) == {"persona_a": "Ä"}


def test_pipeline_context_serialization(tmp_path: Path):
    ctx = PipelineContext(base_url="http://localhost:9380")
    ctx.set_data("key1", "val1")

    saved = ctx.save_state(tmp_path / "state.json")
    loaded = PipelineContext.load_state(saved)

    assert loaded.base_url == "http://localhost:9380"
    assert loaded.get_data("key1") == "val1"


def test_pipeline_context_save_and_load_existing_state(tmp_path: Path):
    from bruno_populator.config import AppConfig

    data_dir = tmp_path / "test_data"
    data_dir.mkdir()
    (data_dir / "requirements.md").write_text("# Req", encoding="utf-8")
    (data_dir / "sources").mkdir()

    cfg = AppConfig(data_dir=data_dir)
    ctx1 = PipelineContext(config=cfg)
    ctx1.set_data("dataset_id", "ds-999")
    ctx1.set_data("test_key", "test_val")

    # Save state to data_dir/context_state.json
    saved_path = ctx1.save_to_data_dir()
    assert saved_path.exists()
    assert saved_path.name == "context_state.json"

    # Create new context pointing to same data_dir and load existing state
    ctx2 = PipelineContext(config=cfg)
    assert ctx2.get_data("dataset_id") is None
    loaded_ok = ctx2.load_existing_state()
    assert loaded_ok is True
    assert ctx2.get_data("dataset_id") == "ds-999"
    assert ctx2.get_data("test_key") == "test_val"


def test_parse_persona_prompts_unfenced_and_fenced():
    sample_text = """Hier sind die maÃŸgeschneiderten System-Prompts:

---

# System-Prompt fÃ¼r Persona: Hannelore (Boomer-Generation)

Du bist ein KI-Simulator.
der context: {knowledge}

---

# System-Prompt fÃ¼r Persona: Marc (EntscheidungstrÃ¤ger)

Du bist ein KI-Simulator.
der context: {knowledge}
```

---

# System-Prompt: Sarah (Pflegekraft)

Du bist ein KI-Simulator.
der context: {knowledge}
"""

    parsed = parse_persona_prompts(sample_text)
    assert len(parsed) == 3

    name1, prompt1 = parsed[0]
    assert name1 == "Hannelore (Boomer-Generation)"
    assert "{knowledge}" in prompt1
    assert sanitize_persona_filename(name1) == "persona_hannelore_boomer-generation.md"

    name2, prompt2 = parsed[1]
    assert name2 == "Marc (EntscheidungstrÃ¤ger)"
    assert "{knowledge}" in prompt2

    name3, prompt3 = parsed[2]
    assert name3 == "Sarah (Pflegekraft)"
    assert "{knowledge}" in prompt3


def test_parse_persona_prompts_missing_knowledge_hard_fails():
    sample_text = """# System-Prompt fÃ¼r Persona: Hannelore
Du bist ein KI-Simulator ohne knowledge.
"""
    with pytest.raises(BrunoPopulatorError, match="No '{knowledge}' placeholder found in LLM output text"):
        parse_persona_prompts(sample_text)


def test_parse_persona_prompts_duplicate_names_increment():
    sample_text = """# System-Prompt fÃ¼r Persona: Hannelore
Du bist Hannelore 1.
der context: {knowledge}

# System-Prompt fÃ¼r Persona: Hannelore
Du bist Hannelore 2.
der context: {knowledge}
"""
    parsed = parse_persona_prompts(sample_text)
    assert len(parsed) == 2
    assert parsed[0][0] == "Hannelore"
    assert parsed[1][0] == "Hannelore 2"


@patch("bruno_populator.pipeline.orchestrator.run_bruno_collection")
def test_pipeline_runner_sequential_execution(mock_run_bruno, tmp_path: Path):
    col1 = tmp_path / "col1"
    col2 = tmp_path / "col2"
    col1.mkdir()
    col2.mkdir()

    mock_run_bruno.return_value = {"results": [{"name": "req", "status": "pass"}]}

    step1 = MockStep("Step1", col1)
    step2 = MockStep("Step2", col2)

    runner = PipelineRunner(steps=[step1, step2])
    ctx = runner.run()

    assert step1.preprocessed and step1.postprocessed
    assert step2.preprocessed and step2.postprocessed
    assert ctx.get_data("Step1_pre") is True
    assert ctx.get_data("Step2_post") is True
    assert mock_run_bruno.call_count == 2


@patch("bruno_populator.pipeline.orchestrator.run_bruno_collection")
def test_pipeline_runner_halts_on_preprocess_error(mock_run_bruno, tmp_path: Path):
    col1 = tmp_path / "col1"
    col1.mkdir()

    class FailingStep(MockStep):
        def preprocess(self, context: PipelineContext, item: Any | None = None) -> None:
            raise ValueError("Preprocessing error")

    step = FailingStep("FailingStep", col1)
    runner = PipelineRunner(steps=[step])

    with pytest.raises(BrunoPopulatorError, match="Preprocessing error"):
        runner.run()

    assert mock_run_bruno.call_count == 0


def test_base_step_load_markdown_prompt(tmp_path: Path):
    prompt_file = tmp_path / "test_prompt.md"
    prompt_file.write_text("Hello Prompt World\n", encoding="utf-8")

    loaded = BaseCollectionStep.load_markdown_prompt(prompt_file)
    assert loaded == "Hello Prompt World"


def test_base_step_load_markdown_prompt_missing_raises(tmp_path: Path):
    missing_file = tmp_path / "missing.md"
    with pytest.raises(FileNotFoundError, match="System prompt markdown file not found"):
        BaseCollectionStep.load_markdown_prompt(missing_file)


def test_base_step_inject_prompt_into_payload_valid():
    payload = {"name": "Test", "prompt_config": {"system": ""}}
    updated = BaseCollectionStep.inject_prompt_into_payload(payload, "prompt_config.system", "New System Prompt")
    assert updated["prompt_config"]["system"] == "New System Prompt"


def test_base_step_inject_prompt_into_payload_invalid_key_raises():
    payload = {"name": "Test", "prompt_config": {}}
    with pytest.raises(KeyError, match="Target key 'missing_key'"):
        BaseCollectionStep.inject_prompt_into_payload(payload, "prompt_config.missing_key", "New Prompt")


def test_base_step_load_payload_with_prompt_full_flow(tmp_path: Path):
    json_path = tmp_path / "payload.json"
    json_path.write_text(json.dumps({"name": "Chat", "prompt_config": {"system": ""}}), encoding="utf-8")

    md_path = tmp_path / "prompt.md"
    md_path.write_text("# Persona Prompt\nDu bist ein KI-Assistent.", encoding="utf-8")

    result = BaseCollectionStep.load_payload_with_prompt(
        json_path=json_path,
        prompt_path=md_path,
        key_path="prompt_config.system",
    )

    assert result["name"] == "Chat"
    assert "Du bist ein KI-Assistent." in result["prompt_config"]["system"]


def test_create_system_prompts_step_auto_creates_collection_dir(tmp_path: Path):
    prompt_file = tmp_path / "prompt.md"
    prompt_file.write_text("prompt", encoding="utf-8")
    missing_col = tmp_path / "missing_bruno_col"

    step = CreateSystemPromptsStep(collection_dir=missing_col, prompt_path=prompt_file)
    assert step.collection_dir.exists()
    assert step.collection_dir.is_dir()


def test_create_system_prompts_step_missing_prompt_raises(tmp_path: Path):
    valid_col = tmp_path / "col"
    valid_col.mkdir()
    missing_prompt = tmp_path / "missing_prompt.md"

    with pytest.raises(FileNotFoundError, match="System prompt file not found"):
        CreateSystemPromptsStep(collection_dir=valid_col, prompt_path=missing_prompt)


def test_base_step_load_script_file(tmp_path: Path):
    js_file = tmp_path / "test_after.js"
    js_file.write_text("const x = 1;\nbru.setVar('x', x);", encoding="utf-8")

    loaded = BaseCollectionStep.load_script_file(js_file)
    assert loaded == "const x = 1;\nbru.setVar('x', x);"


def test_pipeline_runner_skip_flags(tmp_path: Path, monkeypatch):
    from unittest.mock import MagicMock

    step = MagicMock(spec=BaseCollectionStep)
    step.name = "Test Step"
    step.collection_dir = tmp_path
    step.env = None
    step.exclude_tags = ["delete"]
    step.skip_preprocess = True
    step.skip_run = False
    step.skip_postprocess = True

    # Mock runner execution
    monkeypatch.setattr("bruno_populator.pipeline.orchestrator.run_bruno_collection", lambda cfg: {})

    context = PipelineContext()
    runner = PipelineRunner(steps=[step], context=context)
    runner.run()

    step.preprocess.assert_not_called()
    step.postprocess.assert_not_called()


def test_extract_value_by_key_path():
    data = [
        {
            "results": [
                {},
                {},
                {"response": {"data": {"data": {"answer": "extracted answer text"}}}},
            ]
        }
    ]

    val = BaseCollectionStep.extract_value_by_key_path(data, "[0].results[2].response.data.data.answer")
    assert val == "extracted answer text"

    # Test non-existent key path
    assert BaseCollectionStep.extract_value_by_key_path(data, "[0].results[5].response") is None
    assert BaseCollectionStep.extract_value_by_key_path(None, "[0]") is None


def test_create_system_prompts_postprocess(tmp_path: Path, monkeypatch):
    from bruno_populator.steps.step_1_create_system_prompts import (
        CreateSystemPromptsStep,
        parse_persona_prompts,
    )

    sample_answer = (
        "Hier sind die System-Prompts:\n\n"
        "# System-Prompt fÃ¼r Persona: GÃ¼nther\n"
        "```text\n"
        "Du bist GÃ¼nther.\n"
        "DEINE IDENTITÃ„T:\n"
        "- NAME: GÃ¼nther\n"
        "- ALTER: 60\n"
        "- CHARAKTER & SPRACHSTIL: Ruhig\n"
        "- PROJEKT-ROLLE: BÃ¼rger\n"
        "- HAUPTBEDÃœRFNIS: Sicherheit\n"
        "der context: {knowledge}\n"
        "```\n\n"
        "# System-Prompt fÃ¼r Persona: Sabine\n"
        "```text\n"
        "Du bist Sabine.\n"
        "DEINE IDENTITÃ„T:\n"
        "- NAME: Sabine\n"
        "- ALTER: 45\n"
        "- CHARAKTER & SPRACHSTIL: Analytisch\n"
        "- PROJEKT-ROLLE: Leitung\n"
        "- HAUPTBEDÃœRFNIS: Planung\n"
        "der context: {knowledge}\n"
        "```\n"
    )

    parsed = parse_persona_prompts(sample_answer)
    assert len(parsed) == 2
    assert parsed[0][0] == "GÃ¼nther"
    assert "Du bist GÃ¼nther." in parsed[0][1]
    assert parsed[1][0] == "Sabine"
    assert all(prompt.count("der context:") == 1 for _, prompt in parsed)

    # Test step postprocess execution
    prompt_file = tmp_path / "prompt.md"
    prompt_file.write_text("prompt", encoding="utf-8")
    col_dir = tmp_path / "col"
    col_dir.mkdir()

    step = CreateSystemPromptsStep(collection_dir=col_dir, prompt_path=prompt_file)
    context = PipelineContext()

    mock_result = [
        {
            "results": [
                {"response": {"data": {"data": {"id": "chat-gen-123"}}}},
                {"response": {"data": {"data": {"id": "doc-req-456"}}}},
                {"response": {"data": {"data": {"answer": sample_answer}}}},
            ]
        }
    ]

    step.postprocess(context, mock_result)

    persona_prompts = load_persona_prompts(context.data_dir, context.metadata)
    assert len(persona_prompts) == 2
    assert "persona_guenther" in persona_prompts
    assert "persona_sabine" in persona_prompts
    assert "Du bist GÃ¼nther." in persona_prompts["persona_guenther"]

    # Without a new run, prompts that were edited by hand are kept
    guenther = context.data_dir / "prompts" / "persona_guenther.md"
    guenther.write_text("Edited", encoding="utf-8")
    CreateSystemPromptsStep(collection_dir=col_dir, prompt_path=prompt_file, skip_run=True).postprocess(
        context, mock_result
    )
    assert guenther.read_text(encoding="utf-8") == "Edited"

    # Verify hard failure when answer is missing
    bad_result = [
        {
            "results": [
                {"response": {"data": {"data": {"id": "chat-gen-123"}}}},
                {"response": {"data": {"data": {"id": "doc-req-456"}}}},
                {"response": {"data": {"data": {}}}},
            ]
        }
    ]
    with pytest.raises(BrunoPopulatorError, match="Failed to find generated prompt answer string"):
        step.postprocess(context, bad_result)


@pytest.mark.parametrize("field", ["ALTER", "PROJEKT-ROLLE"])
@pytest.mark.parametrize("value", ["", "[UNBEKANNT]"])
def test_prompts_without_age_or_role_are_rejected(tmp_path: Path, field: str, value: str):
    values = {"ALTER": "45", "PROJEKT-ROLLE": "Leitung", field: value}
    answer = (
        "# System-Prompt für Persona: Sabine\n\nDEINE IDENTITÄT:\n- NAME: Sabine\n"
        f"- ALTER: {values['ALTER']}\n- CHARAKTER & SPRACHSTIL: Ruhig\n"
        f"- PROJEKT-ROLLE: {values['PROJEKT-ROLLE']}\n- HAUPTBEDÜRFNIS: Planung\n\nder context: {{knowledge}}\n"
    )
    data = [{"id": "chat"}, {"id": "doc"}, {"answer": answer}]
    result = [{"results": [{"response": {"data": {"data": d}}} for d in data]}]
    with pytest.raises(BrunoPopulatorError, match=f"no value for '{field}'"):
        CreateSystemPromptsStep(collection_dir=tmp_path).postprocess(PipelineContext(), result)


def test_create_dataset_postprocess_extracts_id(tmp_path: Path, monkeypatch):
    from bruno_populator.steps.step_2_create_dataset import CreateDatasetStep

    col_dir = tmp_path / "col"
    col_dir.mkdir()

    step = CreateDatasetStep(collection_dir=col_dir)
    context = PipelineContext()

    mock_result = [
        {
            "results": [
                {"response": {"data": {"data": {"id": "dataset-123-abc"}}}},
            ]
        }
    ]

    parsed_calls = []
    monkeypatch.setattr(
        "bruno_populator.steps.step_2_create_dataset.parse_documents_sequentially",
        lambda *args, **kwargs: parsed_calls.append(kwargs.get("dataset_id") or (args[1] if len(args) > 1 else None)),
    )

    step.postprocess(context, mock_result)

    assert context.get_data("dataset_id") == "dataset-123-abc"
    assert parsed_calls == ["dataset-123-abc"]

    # Verify hard failure when dataset ID is missing
    with pytest.raises(BrunoPopulatorError, match="Failed to extract created dataset ID"):
        step.postprocess(context, [{"results": [{}]}])


def test_sequential_document_parsing_all_succeed_first_try(monkeypatch):
    from bruno_populator.steps.step_2_create_dataset import parse_documents_sequentially

    context = PipelineContext()
    triggered_docs = []

    mock_docs = [
        {"id": "doc1", "name": "doc1.pdf", "run": "UNSTART", "progress_msg": ""},
        {"id": "doc2", "name": "doc2.pdf", "run": "UNSTART", "progress_msg": ""},
    ]

    def mock_fetch(ctx, ds_id):
        current_docs = []
        for d in mock_docs:
            d_copy = dict(d)
            if d["id"] in triggered_docs:
                d_copy["run"] = "DONE"
            current_docs.append(d_copy)
        return current_docs

    def mock_trigger(ctx, ds_id, doc_id):
        triggered_docs.append(doc_id)

    monkeypatch.setattr("bruno_populator.steps.step_2_create_dataset.fetch_documents_status", mock_fetch)
    monkeypatch.setattr("bruno_populator.steps.step_2_create_dataset.trigger_document_parse", mock_trigger)

    parse_documents_sequentially(context, "dataset-test", poll_interval=0.001)

    assert triggered_docs == ["doc1", "doc2"]


def test_sequential_document_parsing_retry_success(monkeypatch):
    from bruno_populator.steps.step_2_create_dataset import parse_documents_sequentially

    context = PipelineContext()
    trigger_counts: dict[str, int] = {}

    def mock_trigger(ctx, ds_id, doc_id):
        trigger_counts[doc_id] = trigger_counts.get(doc_id, 0) + 1

    def mock_fetch(ctx, ds_id):
        docs = []
        doc1_status = "DONE" if trigger_counts.get("doc1", 0) >= 1 else "UNSTART"
        docs.append({"id": "doc1", "name": "doc1.pdf", "run": doc1_status, "progress_msg": ""})

        doc2_count = trigger_counts.get("doc2", 0)
        if doc2_count == 0:
            doc2_status = "UNSTART"
            doc2_msg = ""
        elif doc2_count == 1:
            doc2_status = "FAIL"
            doc2_msg = "Temporary failure"
        else:
            doc2_status = "DONE"
            doc2_msg = ""
        docs.append({"id": "doc2", "name": "doc2.pdf", "run": doc2_status, "progress_msg": doc2_msg})

        return docs

    monkeypatch.setattr("bruno_populator.steps.step_2_create_dataset.fetch_documents_status", mock_fetch)
    monkeypatch.setattr("bruno_populator.steps.step_2_create_dataset.trigger_document_parse", mock_trigger)

    parse_documents_sequentially(context, "dataset-test", poll_interval=0.001)

    assert trigger_counts["doc1"] == 1
    assert trigger_counts["doc2"] == 2


def test_sequential_document_parsing_retry_hard_failure(monkeypatch):
    from bruno_populator.steps.step_2_create_dataset import parse_documents_sequentially

    context = PipelineContext()
    trigger_counts: dict[str, int] = {}

    def mock_trigger(ctx, ds_id, doc_id):
        trigger_counts[doc_id] = trigger_counts.get(doc_id, 0) + 1

    def mock_fetch(ctx, ds_id):
        doc1_status = "DONE" if trigger_counts.get("doc1", 0) >= 1 else "UNSTART"
        doc2_count = trigger_counts.get("doc2", 0)
        doc2_status = "FAIL" if doc2_count >= 1 else "UNSTART"

        return [
            {"id": "doc1", "name": "doc1.pdf", "run": doc1_status, "progress_msg": ""},
            {"id": "doc2", "name": "doc2.pdf", "run": doc2_status, "progress_msg": "Corrupt document"},
        ]

    monkeypatch.setattr("bruno_populator.steps.step_2_create_dataset.fetch_documents_status", mock_fetch)
    monkeypatch.setattr("bruno_populator.steps.step_2_create_dataset.trigger_document_parse", mock_trigger)

    with pytest.raises(BrunoPopulatorError, match="Document parsing failed on second attempt"):
        parse_documents_sequentially(context, "dataset-test", poll_interval=0.001)

    assert trigger_counts["doc1"] == 1
    assert trigger_counts["doc2"] == 2


def test_sequential_document_parsing_trigger_error_retry(monkeypatch):
    from bruno_populator.steps.step_2_create_dataset import parse_documents_sequentially

    context = PipelineContext()
    trigger_counts: dict[str, int] = {}

    def mock_trigger(ctx, ds_id, doc_id):
        trigger_counts[doc_id] = trigger_counts.get(doc_id, 0) + 1
        if trigger_counts[doc_id] == 1:
            raise BrunoPopulatorError("CLI execution error on attempt 1")

    def mock_fetch(ctx, ds_id):
        doc1_count = trigger_counts.get("doc1", 0)
        status = "DONE" if doc1_count >= 2 else "UNSTART"
        return [{"id": "doc1", "name": "doc1.pdf", "run": status, "progress_msg": ""}]

    monkeypatch.setattr("bruno_populator.steps.step_2_create_dataset.fetch_documents_status", mock_fetch)
    monkeypatch.setattr("bruno_populator.steps.step_2_create_dataset.trigger_document_parse", mock_trigger)

    parse_documents_sequentially(context, "dataset-test", poll_interval=0.001)
    assert trigger_counts["doc1"] == 2


def test_trigger_document_parse_api_error(tmp_path: Path, monkeypatch):
    from bruno_populator.steps.step_2_create_dataset import trigger_document_parse

    context = PipelineContext(base_url="http://localhost:9380")

    mock_error_report = [
        {
            "results": [
                {
                    "response": {
                        "status": 200,
                        "data": {
                            "code": 102,
                            "message": "Document parsing service unavailable",
                        },
                    }
                }
            ]
        }
    ]

    monkeypatch.setattr(
        "bruno_populator.steps.step_2_create_dataset.run_bruno_request",
        lambda req_file, *args, **kwargs: mock_error_report,
    )

    with pytest.raises(BrunoPopulatorError, match="RAGFlow API error starting document parsing"):
        trigger_document_parse(context, "ds-1", "doc-1", single_calls_dir=tmp_path / "single_calls")


def test_sequential_document_parsing_progress_resets_timeout(monkeypatch):
    import time

    from bruno_populator.steps.step_2_create_dataset import parse_documents_sequentially

    context = PipelineContext()
    call_count = 0

    def mock_fetch(ctx, ds_id):
        nonlocal call_count
        call_count += 1
        time.sleep(0.01)
        if call_count == 1:
            return [
                {
                    "id": "doc1",
                    "name": "doc1.pdf",
                    "run": "RUNNING",
                    "progress": 0.1,
                    "chunk_count": 1,
                    "progress_msg": "Started",
                }
            ]
        elif call_count == 2:
            return [
                {
                    "id": "doc1",
                    "name": "doc1.pdf",
                    "run": "RUNNING",
                    "progress": 0.5,
                    "chunk_count": 5,
                    "progress_msg": "Parsing",
                }
            ]
        return [
            {
                "id": "doc1",
                "name": "doc1.pdf",
                "run": "DONE",
                "progress": 1.0,
                "chunk_count": 10,
                "progress_msg": "Completed",
            }
        ]

    monkeypatch.setattr("bruno_populator.steps.step_2_create_dataset.fetch_documents_status", mock_fetch)
    monkeypatch.setattr(
        "bruno_populator.steps.step_2_create_dataset.trigger_document_parse", lambda ctx, ds, doc_id: None
    )

    parse_documents_sequentially(context, "dataset-test", poll_interval=0.001, doc_timeout=0.015)
    assert call_count >= 3


def test_sequential_document_parsing_timeout_when_no_progress(monkeypatch):
    import time

    from bruno_populator.steps.step_2_create_dataset import parse_documents_sequentially

    context = PipelineContext()
    trigger_counts: dict[str, int] = {}

    def mock_trigger(ctx, ds_id, doc_id):
        trigger_counts[doc_id] = trigger_counts.get(doc_id, 0) + 1

    def mock_fetch(ctx, ds_id):
        time.sleep(0.005)
        count = trigger_counts.get("doc1", 0)
        if count == 0:
            return [
                {
                    "id": "doc1",
                    "name": "doc1.pdf",
                    "run": "UNSTART",
                    "progress": 0.0,
                    "chunk_count": 0,
                    "progress_msg": "",
                }
            ]
        elif count == 1:
            return [
                {
                    "id": "doc1",
                    "name": "doc1.pdf",
                    "run": "RUNNING",
                    "progress": 0.1,
                    "chunk_count": 1,
                    "progress_msg": "Frozen",
                }
            ]
        return [
            {
                "id": "doc1",
                "name": "doc1.pdf",
                "run": "DONE",
                "progress": 1.0,
                "chunk_count": 10,
                "progress_msg": "Done",
            }
        ]

    monkeypatch.setattr("bruno_populator.steps.step_2_create_dataset.fetch_documents_status", mock_fetch)
    monkeypatch.setattr("bruno_populator.steps.step_2_create_dataset.trigger_document_parse", mock_trigger)

    parse_documents_sequentially(context, "dataset-test", poll_interval=0.002, doc_timeout=0.01)
    assert trigger_counts["doc1"] == 2


def test_sequential_document_parsing_recheck_completes_in_background(monkeypatch):
    import time

    from bruno_populator.steps.step_2_create_dataset import parse_documents_sequentially

    context = PipelineContext()
    trigger_counts: dict[str, int] = {}

    def mock_trigger(ctx, ds_id, doc_id):
        trigger_counts[doc_id] = trigger_counts.get(doc_id, 0) + 1

    def mock_fetch(ctx, ds_id):
        time.sleep(0.002)
        if trigger_counts.get("doc2", 0) >= 1:
            doc1_run = "DONE"
            doc1_prog = 1.0
        elif trigger_counts.get("doc1", 0) >= 1:
            doc1_run = "RUNNING"
            doc1_prog = 0.1
        else:
            doc1_run = "UNSTART"
            doc1_prog = 0.0

        doc2_run = "DONE" if trigger_counts.get("doc2", 0) >= 1 else "UNSTART"

        return [
            {
                "id": "doc1",
                "name": "doc1.pdf",
                "run": doc1_run,
                "progress": doc1_prog,
                "chunk_count": 1 if trigger_counts.get("doc1", 0) >= 1 else 0,
                "progress_msg": "",
            },
            {
                "id": "doc2",
                "name": "doc2.pdf",
                "run": doc2_run,
                "progress": 0.0,
                "chunk_count": 0,
                "progress_msg": "",
            },
        ]

    monkeypatch.setattr("bruno_populator.steps.step_2_create_dataset.fetch_documents_status", mock_fetch)
    monkeypatch.setattr("bruno_populator.steps.step_2_create_dataset.trigger_document_parse", mock_trigger)

    parse_documents_sequentially(context, "dataset-test", poll_interval=0.001, doc_timeout=0.005)

    assert trigger_counts["doc1"] == 1
    assert trigger_counts["doc2"] == 1


def test_sequential_document_parsing_recheck_running_with_progress_finishes(monkeypatch):
    import time

    from bruno_populator.steps.step_2_create_dataset import parse_documents_sequentially

    context = PipelineContext()
    trigger_counts: dict[str, int] = {}
    phase2_polls = 0

    def mock_trigger(ctx, ds_id, doc_id):
        trigger_counts[doc_id] = trigger_counts.get(doc_id, 0) + 1

    def mock_fetch(ctx, ds_id):
        nonlocal phase2_polls
        time.sleep(0.002)
        doc1_count = trigger_counts.get("doc1", 0)
        if trigger_counts.get("doc2", 0) == 0:
            doc1_run = "RUNNING" if doc1_count >= 1 else "UNSTART"
            return [
                {
                    "id": "doc1",
                    "name": "doc1.pdf",
                    "run": doc1_run,
                    "progress": 0.1 if doc1_count >= 1 else 0.0,
                    "chunk_count": 1 if doc1_count >= 1 else 0,
                    "progress_msg": "OCR" if doc1_count >= 1 else "",
                },
                {
                    "id": "doc2",
                    "name": "doc2.pdf",
                    "run": "UNSTART",
                    "progress": 0.0,
                    "chunk_count": 0,
                    "progress_msg": "",
                },
            ]

        doc2_run = "DONE"
        if phase2_polls == 0:
            doc1_run = "RUNNING"
            doc1_prog = 0.8
            phase2_polls += 1
        else:
            doc1_run = "DONE"
            doc1_prog = 1.0

        return [
            {
                "id": "doc1",
                "name": "doc1.pdf",
                "run": doc1_run,
                "progress": doc1_prog,
                "chunk_count": 5,
                "progress_msg": "Chunking",
            },
            {
                "id": "doc2",
                "name": "doc2.pdf",
                "run": doc2_run,
                "progress": 1.0,
                "chunk_count": 2,
                "progress_msg": "",
            },
        ]

    monkeypatch.setattr("bruno_populator.steps.step_2_create_dataset.fetch_documents_status", mock_fetch)
    monkeypatch.setattr("bruno_populator.steps.step_2_create_dataset.trigger_document_parse", mock_trigger)

    parse_documents_sequentially(context, "dataset-test", poll_interval=0.001, doc_timeout=0.005)

    assert trigger_counts["doc1"] == 1
    assert trigger_counts["doc2"] == 1


def test_sequential_document_parsing_all_documents_get_second_attempt_before_hard_fail(monkeypatch):
    from bruno_populator.steps.step_2_create_dataset import parse_documents_sequentially

    context = PipelineContext()
    trigger_counts: dict[str, int] = {}

    def mock_trigger(ctx, ds_id, doc_id):
        trigger_counts[doc_id] = trigger_counts.get(doc_id, 0) + 1

    def mock_fetch(ctx, ds_id):
        return [
            {"id": "doc1", "name": "doc1.pdf", "run": "FAIL", "progress_msg": "Doc 1 Error"},
            {"id": "doc2", "name": "doc2.pdf", "run": "FAIL", "progress_msg": "Doc 2 Error"},
        ]

    monkeypatch.setattr("bruno_populator.steps.step_2_create_dataset.fetch_documents_status", mock_fetch)
    monkeypatch.setattr("bruno_populator.steps.step_2_create_dataset.trigger_document_parse", mock_trigger)

    with pytest.raises(BrunoPopulatorError, match="Document parsing failed on second attempt for 2 document"):
        parse_documents_sequentially(context, "dataset-test", poll_interval=0.001, doc_timeout=0.01)

    assert trigger_counts["doc1"] == 2
    assert trigger_counts["doc2"] == 2


@patch("bruno_populator.pipeline.orchestrator.run_bruno_collection")
def test_pipeline_runner_skip_run_success(mock_run_bruno, tmp_path: Path):
    col = tmp_path / "col"
    col.mkdir()
    data_dir = tmp_path / "data"
    data_dir.mkdir()
    context = PipelineContext(data_dir=data_dir)

    class SkipRunStep(MockStep):
        def __init__(self, target_dir: Path):
            super().__init__("SkipRunStep", target_dir)
            self._skip_run = True

    step = SkipRunStep(col)
    output_json = context.get_output_json_path(step.name)
    output_json.write_text(json.dumps([{"results": [{"response": "ok"}]}]), encoding="utf-8")

    runner = PipelineRunner(steps=[step], context=context)
    ctx = runner.run()

    assert step.preprocessed and step.postprocessed
    assert mock_run_bruno.call_count == 0
    assert ctx.get_data("SkipRunStep_post") is True


@patch("bruno_populator.pipeline.orchestrator.run_bruno_collection")
def test_pipeline_runner_skip_run_hard_fails_if_output_json_missing(mock_run_bruno, tmp_path: Path):
    col = tmp_path / "col"
    col.mkdir()
    data_dir = tmp_path / "data"
    data_dir.mkdir()
    context = PipelineContext(data_dir=data_dir)

    class SkipRunStep(MockStep):
        def __init__(self, target_dir: Path):
            super().__init__("SkipRunStep", target_dir)
            self._skip_run = True

    step = SkipRunStep(col)
    runner = PipelineRunner(steps=[step], context=context)

    with pytest.raises(FileNotFoundError, match="required output JSON report not found"):
        runner.run()

    assert mock_run_bruno.call_count == 0


def test_context_get_output_json_path(tmp_path: Path):
    data_dir = tmp_path / "data"
    data_dir.mkdir()
    context = PipelineContext(data_dir=data_dir)

    assert context.get_output_json_path("Step One") == data_dir / "steps" / "Step One.json"
    assert context.get_output_json_path("Step One", "persona_a") == data_dir / "steps" / "Step One_persona_a.json"


def test_get_item_key_not_implemented_error(tmp_path: Path):
    class UnimplementedItemStep(BaseCollectionStep):
        @property
        def name(self) -> str:
            return "UnimplementedItemStep"

        def preprocess(self, context: PipelineContext, item: Any | None = None) -> None:
            pass

        def verify_result(
            self,
            context: PipelineContext,
            result_data: dict[str, Any] | list[Any] | None,
            item: Any | None = None,
        ) -> None:
            pass

        def set_context(
            self,
            context: PipelineContext,
            result_data: dict[str, Any] | list[Any] | None,
            item: Any | None = None,
        ) -> None:
            pass

    step = UnimplementedItemStep(collection_dir=tmp_path)
    with pytest.raises(NotImplementedError, match="utilizes item iteration but has not overridden get_item_key"):
        step.get_item_key("some_item")


def test_verify_result_and_set_context_not_implemented_error(tmp_path: Path):
    class UnimplementedHooksStep(BaseCollectionStep):
        @property
        def name(self) -> str:
            return "UnimplementedHooksStep"

        def preprocess(self, context: PipelineContext, item: Any | None = None) -> None:
            pass

        def verify_result(
            self,
            context: PipelineContext,
            result_data: dict[str, Any] | list[Any] | None,
            item: Any | None = None,
        ) -> None:
            return super().verify_result(context, result_data, item=item)

        def set_context(
            self,
            context: PipelineContext,
            result_data: dict[str, Any] | list[Any] | None,
            item: Any | None = None,
        ) -> None:
            return super().set_context(context, result_data, item=item)

    step = UnimplementedHooksStep(collection_dir=tmp_path)
    ctx = PipelineContext()
    with pytest.raises(NotImplementedError, match="must implement verify_result"):
        step.postprocess(ctx, {})


def test_verify_bruno_collection_results_valid_and_failures(tmp_path: Path):
    step = MockStep("TestStep", tmp_path)

    # 1. Valid report
    valid_report = [
        {
            "results": [
                {
                    "status": "pass",
                    "response": {"status": 200, "data": {"code": 0, "message": "success", "data": {"id": "123"}}},
                }
            ]
        }
    ]
    entries = step.verify_bruno_collection_results(valid_report, expected_request_count=1)
    assert len(entries) == 1

    # 2. None / Empty report
    with pytest.raises(BrunoPopulatorError, match="No result data report found"):
        step.verify_bruno_collection_results(None)

    # 3. Expected request count mismatch
    with pytest.raises(BrunoPopulatorError, match="Expected 2 request execution"):
        step.verify_bruno_collection_results(valid_report, expected_request_count=2)

    # 4. Bruno status fail
    failed_bruno = [{"results": [{"status": "fail", "error": "Connection refused", "response": {"status": 200}}]}]
    with pytest.raises(BrunoPopulatorError, match="Connection refused"):
        step.verify_bruno_collection_results(failed_bruno)

    # 5. HTTP status code failure
    failed_http = [
        {"results": [{"status": "pass", "response": {"status": 500, "statusText": "Internal Server Error"}}]}
    ]
    with pytest.raises(BrunoPopulatorError, match="status 500"):
        step.verify_bruno_collection_results(failed_http)

    # 6. RAGFlow API code != 0
    failed_api = [
        {
            "results": [
                {
                    "status": "pass",
                    "response": {
                        "status": 200,
                        "data": {"code": 102, "message": "Authentication failed", "data": None},
                    },
                }
            ]
        }
    ]
    with pytest.raises(BrunoPopulatorError, match="code=102, message='Authentication failed'"):
        step.verify_bruno_collection_results(failed_api)


def test_pipeline_runner_item_iteration(tmp_path: Path):
    col = tmp_path / "col"
    col.mkdir()
    data_dir = tmp_path / "data"
    data_dir.mkdir()
    context = PipelineContext(data_dir=data_dir)

    class IterativeStep(MockStep):
        def __init__(self, target_dir: Path, items: list | None = None):
            super().__init__("IterativeStep", target_dir)
            self._items = items

        def get_items(self, context: PipelineContext) -> list[Any] | None:
            return self._items

    valid_step = IterativeStep(col, items=["item1", "item2"])
    valid_step._skip_run = True

    # Item-specific output reports inside context.steps_dir
    report1 = context.get_output_json_path(valid_step.name, item_key="item1")
    report2 = context.get_output_json_path(valid_step.name, item_key="item2")
    report1.write_text(json.dumps([]), encoding="utf-8")
    report2.write_text(json.dumps([]), encoding="utf-8")

    runner = PipelineRunner(steps=[valid_step], context=context)
    ctx = runner.run()
    assert valid_step.preprocessed and valid_step.postprocessed
    assert ctx.get_data("IterativeStep_post") is True


def test_create_chats_step_lifecycle(tmp_path: Path):
    from bruno_populator.steps.step_4_create_chats import CreateChatsStep

    col = tmp_path / "col"
    col.mkdir()
    (col / "Create Chat.yml").write_text(
        """info:
  name: Create Chat
http:
  method: POST
  url: http://localhost:9380/api/v1/chats
  body:
    type: json
    data: |-
      {
        "name": "old",
        "dataset_ids": []
      }
""",
        encoding="utf-8",
    )

    step = CreateChatsStep(collection_dir=col)
    ctx = PipelineContext()

    # Verify single-execution preprocess/postprocess raises hard failure
    with pytest.raises(BrunoPopulatorError, match="must be executed with item iteration"):
        step.preprocess(ctx)
    with pytest.raises(BrunoPopulatorError, match="must be executed with item iteration"):
        step.postprocess(ctx, {})

    # Verify hard failure when dataset_id is missing
    with pytest.raises(BrunoPopulatorError, match="Missing required 'dataset_id'"):
        step.get_items(ctx)

    ctx.set_data("dataset_id", "dataset-xyz-789")

    # Verify hard failure when rerank_id is missing
    with pytest.raises(BrunoPopulatorError, match="Missing required 'rerank_id'"):
        step.get_items(ctx)

    ctx.set_data("rerank_id", "rerank-default-1")

    # Verify hard failure when persona prompts missing
    with pytest.raises(BrunoPopulatorError, match="No persona prompts found"):
        step.get_items(ctx)

    ctx.set_data("generated_persona_prompts", {"persona_test": "Du bist ein Test Bot."})

    items = step.get_items(ctx)
    assert items == [("persona_test", "Du bist ein Test Bot.")]

    # Test preprocess with item
    step.preprocess(ctx, item=items[0])
    yml_content = (col / "Create Chat.yml").read_text(encoding="utf-8")
    assert '"rerank_id": "rerank-default-1"' in yml_content
    assert "dataset-xyz-789" in yml_content
    assert "Du bist ein Test Bot." in yml_content

    # Test postprocess with item (verify_result + set_context)
    mock_result = [
        {
            "results": [
                {
                    "response": {
                        "data": {
                            "data": {
                                "id": "chat-111",
                                "name": "Persona: test",
                                "dataset_ids": ["ds1"],
                                "prompt_config": {"system": "System {knowledge}"},
                            }
                        }
                    }
                }
            ]
        },
    ]
    step.postprocess(ctx, mock_result, item=items[0])

    chats = ctx.get_data("created_chats")
    assert isinstance(chats, dict)
    assert chats["persona_test"] == {"chat_id": "chat-111"}

    # Reports saved before the Create Session request was removed still load
    legacy_result = [*mock_result, {"results": [{"response": {"data": {"data": {"id": "session-222"}}}}]}]
    step.postprocess(ctx, legacy_result, item=items[0])
    assert ctx.get_data("created_chats")["persona_test"] == {"chat_id": "chat-111"}


def test_get_default_reranker_step(tmp_path: Path):
    from bruno_populator.steps.step_3_get_default_reranker import GetDefaultRerankerStep

    def report(models: list[dict[str, Any]] | None, code: int = 0) -> list[dict[str, Any]]:
        data = {"models": models} if models is not None else None
        return [{"results": [{"response": {"data": {"code": code, "data": data}}}]}]

    step = GetDefaultRerankerStep(collection_dir=tmp_path / "col")
    ctx = PipelineContext(data_dir=tmp_path)
    chat = {"model_type": "chat", "model_id": "chat-1", "enable": True}
    rerank = {"model_type": "rerank", "model_id": "rerank-1", "model_name": "R", "enable": True}

    # No default reranker, or a disabled one, must not silently lead to chats without reranking
    for models in ([], [chat], [chat, {**rerank, "enable": False}]):
        with pytest.raises(BrunoPopulatorError, match="No enabled default reranker"):
            step.postprocess(ctx, report(models))
    with pytest.raises(BrunoPopulatorError, match="code=401"):
        step.postprocess(ctx, report(None, code=401))
    assert ctx.get_data("rerank_id") is None

    step.postprocess(ctx, report([chat, rerank]))
    assert ctx.get_data("rerank_id") == "rerank-1"


def test_get_pdf_page_count_pypdf(tmp_path: Path):
    import pypdf

    from bruno_populator.pdf_splitter import get_pdf_page_count

    pdf_file = tmp_path / "sample.pdf"
    writer = pypdf.PdfWriter()
    for _ in range(7):
        writer.add_blank_page(width=72, height=72)
    with open(pdf_file, "wb") as f:
        writer.write(f)

    assert get_pdf_page_count(pdf_file) == 7


def test_split_pdf_file_bounded_parts(tmp_path: Path):
    import pypdf

    from bruno_populator.pdf_splitter import get_pdf_page_count, split_pdf_file

    pdf_file = tmp_path / "large_doc.pdf"
    writer = pypdf.PdfWriter()
    for _ in range(85):
        writer.add_blank_page(width=72, height=72)
    with open(pdf_file, "wb") as f:
        writer.write(f)

    output_dir = tmp_path / "staged"
    parts = split_pdf_file(pdf_file, output_dir, max_pages=40)

    assert len(parts) == 3
    assert parts[0].name == "large_doc_p001-040.pdf"
    assert parts[1].name == "large_doc_p041-080.pdf"
    assert parts[2].name == "large_doc_p081-085.pdf"

    assert get_pdf_page_count(parts[0]) == 40
    assert get_pdf_page_count(parts[1]) == 40
    assert get_pdf_page_count(parts[2]) == 5


def test_split_pdf_file_within_limit(tmp_path: Path):
    import pypdf

    from bruno_populator.pdf_splitter import split_pdf_file

    pdf_file = tmp_path / "small_doc.pdf"
    writer = pypdf.PdfWriter()
    for _ in range(12):
        writer.add_blank_page(width=72, height=72)
    with open(pdf_file, "wb") as f:
        writer.write(f)

    output_dir = tmp_path / "staged"
    parts = split_pdf_file(pdf_file, output_dir, max_pages=40)

    assert len(parts) == 1
    assert parts[0].name == "small_doc.pdf"
    assert parts[0].exists()


def test_prepare_staged_documents(tmp_path: Path):
    import pypdf

    from bruno_populator.pdf_splitter import get_pdf_page_count, prepare_staged_documents

    src_dir = tmp_path / "sources"
    src_dir.mkdir()

    # Create one small (10 pages) and one large (55 pages) PDF
    small = src_dir / "doc_small.pdf"
    w1 = pypdf.PdfWriter()
    for _ in range(10):
        w1.add_blank_page(width=72, height=72)
    with open(small, "wb") as f:
        w1.write(f)

    large = src_dir / "doc_large.pdf"
    w2 = pypdf.PdfWriter()
    for _ in range(55):
        w2.add_blank_page(width=72, height=72)
    with open(large, "wb") as f:
        w2.write(f)

    staged_dir = tmp_path / "staged"
    staged = prepare_staged_documents([small, large], staged_dir, max_pages=40)

    # 1 small + 2 parts from large = 3 staged files
    assert len(staged) == 3
    assert all(get_pdf_page_count(p) <= 40 for p in staged)
    staged_names = [p.name for p in staged]
    assert "doc_small.pdf" in staged_names
    assert "doc_large_p001-040.pdf" in staged_names
    assert "doc_large_p041-055.pdf" in staged_names


def test_prepare_staged_documents_skips_when_up_to_date(tmp_path: Path, monkeypatch):
    import pypdf

    import bruno_populator.pdf_splitter as splitter_mod
    from bruno_populator.pdf_splitter import prepare_staged_documents

    src_dir = tmp_path / "sources"
    src_dir.mkdir()

    small = src_dir / "doc_small.pdf"
    w1 = pypdf.PdfWriter()
    for _ in range(5):
        w1.add_blank_page(width=72, height=72)
    with open(small, "wb") as f:
        w1.write(f)

    large = src_dir / "doc_large.pdf"
    w2 = pypdf.PdfWriter()
    for _ in range(45):
        w2.add_blank_page(width=72, height=72)
    with open(large, "wb") as f:
        w2.write(f)

    staged_dir = tmp_path / "staged"

    # 1. Initial run creates staged files (1 direct small + 2 parts from large = 3 files)
    staged_1 = prepare_staged_documents([small, large], staged_dir, max_pages=40)
    assert len(staged_1) == 3

    # 2. Second run skips splitting using pathlib checks
    split_calls = []
    orig_split = splitter_mod.split_pdf_file

    def spy_split(*args, **kwargs):
        split_calls.append(args)
        return orig_split(*args, **kwargs)

    monkeypatch.setattr(splitter_mod, "split_pdf_file", spy_split)

    staged_2 = prepare_staged_documents([small, large], staged_dir, max_pages=40)
    assert len(staged_2) == 3
    assert split_calls == []  # No splitting took place

    # 3. force_split=True forces re-splitting
    staged_3 = prepare_staged_documents([small, large], staged_dir, max_pages=40, force_split=True)
    assert len(staged_3) == 3
    assert len(split_calls) == 2  # Both source files split

    # 4. Adding a new file only splits the new file while reusing existing ones
    split_calls.clear()
    new_doc = src_dir / "doc_new.pdf"
    w3 = pypdf.PdfWriter()
    for _ in range(5):
        w3.add_blank_page(width=72, height=72)
    with open(new_doc, "wb") as f:
        w3.write(f)

    staged_4 = prepare_staged_documents([small, large, new_doc], staged_dir, max_pages=40)
    assert len(staged_4) == 4
    assert len(split_calls) == 1
    assert split_calls[0][0] == new_doc  # Only new_doc was processed


def test_unreadable_pdf_logs_error(tmp_path: Path, caplog: pytest.LogCaptureFixture):
    import logging

    from bruno_populator.pdf_splitter import (
        get_pdf_page_count,
        prepare_staged_documents,
        read_pdf,
    )

    # 1. HTML file disguised as .pdf - read_pdf should return None
    html_pdf = tmp_path / "fake_paper.pdf"
    html_pdf.write_text("<!DOCTYPE html><html><body>Error 404</body></html>", encoding="utf-8")

    reader = read_pdf(html_pdf)
    assert reader is None

    # 2. get_pdf_page_count should log an error
    caplog.clear()
    with caplog.at_level(logging.ERROR):
        pages = get_pdf_page_count(html_pdf)
    assert pages == 0
    assert "has a .pdf extension but is not a readable PDF" in caplog.text
    assert "Something went wrong while gathering this file" in caplog.text

    # 3. prepare_staged_documents should also log an error for the unreadable PDF
    caplog.clear()
    staged_dir = tmp_path / "staged"
    with caplog.at_level(logging.ERROR):
        prepare_staged_documents([html_pdf], staged_dir)
    assert "fake_paper.pdf" in caplog.text
    assert "has a .pdf extension but is not a readable PDF" in caplog.text
    assert "has a .pdf extension but is not a readable PDF" in caplog.text


def test_cancel_document_parse(tmp_path: Path, monkeypatch):
    from bruno_populator.steps.step_2_create_dataset import cancel_document_parse

    context = PipelineContext(base_url="http://localhost:9380")
    executed_requests = []

    def mock_run(req_file, *args, **kwargs):
        executed_requests.append(req_file.name)
        return [{"results": [{"response": {"status": 200, "data": {"code": 0}}}]}]

    monkeypatch.setattr("bruno_populator.steps.step_2_create_dataset.run_bruno_request", mock_run)

    cancel_document_parse(context, "dataset-xyz", "doc-123", single_calls_dir=tmp_path / "single_calls")
    assert executed_requests == ["Cancel Document Parse.yml"]


def test_poll_single_document_status_actively_cancels_on_timeout(monkeypatch):
    from bruno_populator.steps.step_2_create_dataset import poll_single_document_status

    context = PipelineContext()
    cancelled_docs = []

    def mock_fetch(ctx, ds_id):
        return [
            {
                "id": "doc1",
                "name": "doc1.pdf",
                "run": "RUNNING",
                "progress": 0.0,
                "chunk_count": 0,
                "progress_msg": "Stalled",
            }
        ]

    def mock_cancel(ctx, ds_id, doc_id):
        cancelled_docs.append(doc_id)

    monkeypatch.setattr("bruno_populator.steps.step_2_create_dataset.fetch_documents_status", mock_fetch)
    monkeypatch.setattr("bruno_populator.steps.step_2_create_dataset.cancel_document_parse", mock_cancel)

    success, status, msg, latest_doc = poll_single_document_status(
        context=context,
        dataset_id="ds-test",
        doc_id="doc1",
        doc_name="doc1.pdf",
        poll_interval=0.001,
        max_timeout=0.005,
    )

    assert success is False
    assert status == "CANCEL"
    assert "cancelled" in msg
    assert cancelled_docs == ["doc1"]


def test_sort_documents_by_length(tmp_path: Path):
    import pypdf

    from bruno_populator.steps.step_2_create_dataset import sort_documents_by_length

    # Create dummy PDFs with 30 pages and 10 pages
    p30 = tmp_path / "doc30.pdf"
    w1 = pypdf.PdfWriter()
    for _ in range(30):
        w1.add_blank_page(width=72, height=72)
    with open(p30, "wb") as f:
        w1.write(f)

    p10 = tmp_path / "doc10.pdf"
    w2 = pypdf.PdfWriter()
    for _ in range(10):
        w2.add_blank_page(width=72, height=72)
    with open(p10, "wb") as f:
        w2.write(f)

    docs = [
        {"id": "1", "name": "doc30.pdf", "run": "UNSTART"},
        {"id": "2", "name": "doc10.pdf", "run": "UNSTART"},
        {"id": "3", "name": "doc_running.pdf", "run": "RUNNING", "_page_count": 40},
    ]

    sorted_docs = sort_documents_by_length(docs, sources_dir=tmp_path)
    # RUNNING prioritized first, then shortest-first (10 pages, then 30 pages)
    assert [d["name"] for d in sorted_docs] == ["doc_running.pdf", "doc10.pdf", "doc30.pdf"]


def test_context_project_name_property(tmp_path: Path):
    project_dir = tmp_path / "MySpecialProject"
    project_dir.mkdir()
    (project_dir / "requirements.md").write_text("# Requirements\n", encoding="utf-8")
    (project_dir / "sources").mkdir()

    context = PipelineContext(data_dir=project_dir)
    assert context.project_name == "MySpecialProject"

    # Test metadata override
    context.set_data("project_name", "OverriddenProject")
    assert context.project_name == "OverriddenProject"


def test_step_1_create_system_prompts_duplicate_chat_error(tmp_path: Path):
    from bruno_populator.steps.step_1_create_system_prompts import CreateSystemPromptsStep

    col_dir = tmp_path / "col"
    col_dir.mkdir()
    prompt_file = tmp_path / "prompt.md"
    prompt_file.write_text("# Prompt\n", encoding="utf-8")

    project_dir = tmp_path / "TestProject"
    project_dir.mkdir()
    (project_dir / "requirements.md").write_text("# Requirements\n", encoding="utf-8")
    (project_dir / "sources").mkdir()

    step = CreateSystemPromptsStep(collection_dir=col_dir, prompt_path=prompt_file)
    context = PipelineContext(data_dir=project_dir)

    duplicate_error_result = [
        {
            "results": [
                {
                    "name": "Create Chat System Prompt",
                    "response": {
                        "data": {
                            "code": 102,
                            "message": "Duplicated chat name in creating chat.",
                        }
                    },
                },
                {"name": "Upload Document", "response": {"data": {"data": {"id": "doc1"}}}},
                {"name": "Create Persona Prompts", "response": {"data": {"data": {"answer": "answer {knowledge}"}}}},
            ]
        }
    ]

    with pytest.raises(BrunoPopulatorError, match="RAGFlow rejects duplicate names"):
        step.verify_result(context, duplicate_error_result)


def test_step_2_create_dataset_duplicate_dataset_error(tmp_path: Path):
    from bruno_populator.steps.step_2_create_dataset import CreateDatasetStep

    col_dir = tmp_path / "col"
    col_dir.mkdir()

    project_dir = tmp_path / "TestProject"
    project_dir.mkdir()
    (project_dir / "requirements.md").write_text("# Requirements\n", encoding="utf-8")
    (project_dir / "sources").mkdir()

    step = CreateDatasetStep(collection_dir=col_dir)
    context = PipelineContext(data_dir=project_dir)

    duplicate_error_result = [
        {
            "results": [
                {
                    "name": "Create Dataset",
                    "response": {
                        "data": {
                            "code": 102,
                            "message": "Duplicated dataset name in creating dataset.",
                        }
                    },
                }
            ]
        }
    ]

    with pytest.raises(BrunoPopulatorError, match="RAGFlow rejects duplicate names"):
        step.verify_result(context, duplicate_error_result)


def test_step_1_preprocess_injects_project_chat_name(tmp_path: Path):
    from bruno_populator.steps.step_1_create_system_prompts import CreateSystemPromptsStep

    col_dir = tmp_path / "col"
    col_dir.mkdir()
    prompt_file = tmp_path / "prompt.md"
    prompt_file.write_text("Test System Prompt Content", encoding="utf-8")

    chat_yml = col_dir / "Create Chat System Prompt.yml"
    chat_yml.write_text(
        """info:
  name: Create Chat System Prompt
  type: http
  seq: 1
http:
  method: POST
  url: http://localhost:9380/api/v1/chats
  body:
    type: json
    data: |-
      {
        "name": "Old Chat Name",
        "prompt_config": {
          "system": "Old System"
        }
      }
""",
        encoding="utf-8",
    )

    upload_yml = col_dir / "Upload Document.yml"
    upload_yml.write_text(
        """info:
  name: Upload Document
  type: http
  seq: 2
http:
  method: POST
  url: http://localhost:9380/api/v1/upload
  body:
    type: multipart
    multipart:
      - name: file
        type: file
        value: []
""",
        encoding="utf-8",
    )

    project_dir = tmp_path / "SmartMobility"
    project_dir.mkdir()
    (project_dir / "requirements.md").write_text("# Smart Mobility Req\n", encoding="utf-8")
    (project_dir / "sources").mkdir()

    step = CreateSystemPromptsStep(collection_dir=col_dir, prompt_path=prompt_file)
    context = PipelineContext(data_dir=project_dir)

    step.preprocess(context)

    # Read modified chat_yml
    raw_content = chat_yml.read_text(encoding="utf-8")
    assert "Create System Prompt Chats Auto - SmartMobility" in raw_content
    assert "Test System Prompt Content" in raw_content


def test_step_2_preprocess_injects_project_dataset_name(tmp_path: Path):
    from bruno_populator.steps.step_2_create_dataset import CreateDatasetStep

    col_dir = tmp_path / "col"
    col_dir.mkdir()

    dataset_yml = col_dir / "Create Dataset.yml"
    dataset_yml.write_text(
        """info:
  name: Create Dataset
  type: http
  seq: 1
http:
  method: POST
  url: http://localhost:9380/api/v1/datasets
  body:
    type: json
    data: |-
      {
        "name": "Old Dataset Name",
        "parse_type": 1
      }
""",
        encoding="utf-8",
    )

    upload_yml = col_dir / "Upload Documents.yml"
    upload_yml.write_text(
        """info:
  name: Upload Documents
  type: http
  seq: 2
http:
  method: POST
  url: http://localhost:9380/api/v1/upload
  body:
    type: multipart
    multipart:
      - name: file
        type: file
        value: []
""",
        encoding="utf-8",
    )

    project_dir = tmp_path / "AutonomousVehicles"
    project_dir.mkdir()
    (project_dir / "requirements.md").write_text("# Requirements\n", encoding="utf-8")
    sources_dir = project_dir / "sources"
    sources_dir.mkdir()
    (sources_dir / "guide.pdf").write_bytes(b"%PDF-1.4 dummy")

    step = CreateDatasetStep(collection_dir=col_dir)
    context = PipelineContext(data_dir=project_dir)

    step.preprocess(context)

    raw_content = dataset_yml.read_text(encoding="utf-8")
    assert '"name": "AutonomousVehicles"' in raw_content


def test_single_call_output_path_routing(tmp_path: Path, monkeypatch):
    """Verify that single Bruno calls route their output JSON to context.steps_dir."""
    from bruno_populator.steps.step_2_create_dataset import (
        cancel_document_parse,
        fetch_documents_status,
        trigger_document_parse,
    )

    data_dir = tmp_path / "MyProject"
    data_dir.mkdir()
    (data_dir / "requirements.md").write_text("# Requirements\n", encoding="utf-8")
    context = PipelineContext(data_dir=data_dir)

    captured_calls = []

    def mock_run(request_file_path, env=None, output_json_path=None, token=None):
        captured_calls.append(
            {
                "req_file": request_file_path.name,
                "output_json_path": output_json_path,
                "token": token,
            }
        )
        if "Get Documents" in request_file_path.name:
            return [{"results": [{"response": {"data": {"code": 0, "data": {"docs": []}}}}]}]
        return [{"results": [{"response": {"data": {"code": 0, "message": "success"}}}]}]

    monkeypatch.setattr("bruno_populator.steps.step_2_create_dataset.run_bruno_request", mock_run)

    single_calls_dir = tmp_path / "single_calls"

    # 1. Test fetch_documents_status
    docs = fetch_documents_status(context, "dataset-123", single_calls_dir=single_calls_dir)
    assert docs == []
    assert len(captured_calls) == 1
    assert captured_calls[0]["req_file"] == "Get Documents.yml"
    assert captured_calls[0]["output_json_path"] == context.get_single_call_output_path("Get Documents")
    assert captured_calls[0]["output_json_path"] == data_dir / "steps" / "RAGFlow single calls_Get_Documents.json"
    assert captured_calls[0]["token"] == context.api_key

    # 2. Test trigger_document_parse
    trigger_document_parse(context, "dataset-123", "doc-456", single_calls_dir=single_calls_dir)
    assert len(captured_calls) == 2
    assert captured_calls[1]["req_file"] == "Parse Document.yml"
    assert captured_calls[1]["output_json_path"] == context.get_single_call_output_path("Parse Document")
    assert captured_calls[1]["output_json_path"] == data_dir / "steps" / "RAGFlow single calls_Parse_Document.json"
    assert captured_calls[1]["token"] == context.api_key

    # 3. Test cancel_document_parse
    cancel_document_parse(context, "dataset-123", "doc-456", single_calls_dir=single_calls_dir)
    assert len(captured_calls) == 3
    assert captured_calls[2]["req_file"] == "Cancel Document Parse.yml"
    assert captured_calls[2]["output_json_path"] == context.get_single_call_output_path("Cancel Document Parse")
    assert (
        captured_calls[2]["output_json_path"] == data_dir / "steps" / "RAGFlow single calls_Cancel_Document_Parse.json"
    )
    assert captured_calls[2]["token"] == context.api_key


def test_fetch_documents_status_query_params(tmp_path: Path, monkeypatch):
    import yaml

    from bruno_populator.pipeline.context import PipelineContext
    from bruno_populator.steps.step_2_create_dataset import fetch_documents_status

    context = PipelineContext(base_url="http://localhost:9380")
    single_calls_dir = tmp_path / "single_calls"

    def mock_run(request_file_path, env=None, output_json_path=None, token=None):
        return [{"results": [{"response": {"data": {"code": 0, "data": {"docs": []}}}}]}]

    monkeypatch.setattr("bruno_populator.steps.step_2_create_dataset.run_bruno_request", mock_run)

    # Test with custom page, page_size, doc_id, and multiple run statuses
    fetch_documents_status(
        context,
        "dataset-abc",
        single_calls_dir=single_calls_dir,
        page_size=100,
        page=2,
        doc_id="doc-xyz",
        run_statuses=["UNSTART", "RUNNING"],
    )

    req_file = single_calls_dir / "Get Documents.yml"
    assert req_file.exists()
    content = yaml.safe_load(req_file.read_text(encoding="utf-8"))
    url = content["http"]["url"]

    assert "page_size=100" in url
    assert "page=2" in url
    assert "id=doc-xyz" in url
    assert "run=UNSTART" in url
    assert "run=RUNNING" in url


def test_fetch_all_dataset_documents_pagination(tmp_path: Path, monkeypatch):
    from bruno_populator.pipeline.context import PipelineContext
    from bruno_populator.steps.step_2_create_dataset import fetch_all_dataset_documents

    context = PipelineContext()
    single_calls_dir = tmp_path / "single_calls"

    # Simulate 3 pages: 2 full pages of 2 items, 1 partial page of 1 item = 5 items total
    pages_data = {
        1: [{"id": "d1", "name": "d1.pdf"}, {"id": "d2", "name": "d2.pdf"}],
        2: [{"id": "d3", "name": "d3.pdf"}, {"id": "d4", "name": "d4.pdf"}],
        3: [{"id": "d5", "name": "d5.pdf"}],
    }

    def mock_fetch(ctx, ds_id, single_calls_dir=None, page_size=2, page=1, **kwargs):
        return pages_data.get(page, [])

    monkeypatch.setattr("bruno_populator.steps.step_2_create_dataset.fetch_documents_status", mock_fetch)

    all_docs = fetch_all_dataset_documents(context, "dataset-test", page_size=2, single_calls_dir=single_calls_dir)
    assert len(all_docs) == 5
    assert [d["id"] for d in all_docs] == ["d1", "d2", "d3", "d4", "d5"]


def test_verify_and_report_document_statuses_valid(caplog):
    import logging

    from bruno_populator.steps.step_2_create_dataset import verify_and_report_document_statuses

    docs = [
        {"id": "d1", "name": "d1.pdf", "run": "DONE"},
        {"id": "d2", "name": "d2.pdf", "run": "UNSTART"},
        {"id": "d3", "name": "d3.pdf", "run": "RUNNING"},
        {"id": "d4", "name": "d4.pdf", "run": "FAIL"},
    ]

    with caplog.at_level(logging.INFO):
        to_parse = verify_and_report_document_statuses(docs, "dataset-1")

    assert len(to_parse) == 3
    assert [d["id"] for d in to_parse] == ["d2", "d3", "d4"]
    assert "Total=4 | DONE=1 | To Parse=3" in caplog.text


def test_verify_and_report_document_statuses_unexpected_warning(caplog):
    import logging

    from bruno_populator.steps.step_2_create_dataset import verify_and_report_document_statuses

    docs = [
        {"id": "d1", "name": "d1.pdf", "run": "DONE"},
        {"id": "d2", "name": "d2.pdf", "run": "UNSTART"},
        {"id": "d3", "name": "d3.pdf", "run": "SCHEDULE"},  # Unexpected / non-standard status
    ]

    with caplog.at_level(logging.WARNING):
        to_parse = verify_and_report_document_statuses(docs, "dataset-2")

    # Document with unexpected status is still preserved in to_parse queue so it is not lost
    assert len(to_parse) == 2
    assert [d["id"] for d in to_parse] == ["d2", "d3"]
    assert "Found 1 document(s) with unexpected/unrecognized status in dataset 'dataset-2'" in caplog.text
    assert "Document status count mismatch in dataset 'dataset-2'" in caplog.text
