"""DB-5: Opportunity & Pipeline table schema tests."""
import os
import pytest

SCHEMA_PATH = os.path.join(os.path.dirname(__file__), "..", "prisma", "schema.prisma")


@pytest.fixture
def schema():
    with open(SCHEMA_PATH) as f:
        return f.read()


def test_pipeline_model(schema):
    assert "model Pipeline {" in schema


def test_stage_model(schema):
    assert "model Stage {" in schema


def test_opportunity_model(schema):
    assert "model Opportunity {" in schema


def test_product_model(schema):
    assert "model Product {" in schema


def test_proposal_model(schema):
    assert "model Proposal {" in schema


def test_quote_model(schema):
    assert "model Quote {" in schema


def test_quote_line_item_model(schema):
    assert "model QuoteLineItem {" in schema


def test_stage_history_model(schema):
    assert "model StageHistory {" in schema


def test_opportunity_fk_to_account(schema):
    opp_section = schema[schema.index("model Opportunity {"):schema.index("@@map(\"opportunities\")")]
    assert "accountId" in opp_section


def test_opportunity_fk_to_stage(schema):
    opp_section = schema[schema.index("model Opportunity {"):schema.index("@@map(\"opportunities\")")]
    assert "stageId" in opp_section


def test_quote_line_item_cascade(schema):
    qli_section = schema[schema.index("model QuoteLineItem {"):schema.index("@@map(\"quote_line_items\")")]
    assert "onDelete: Cascade" in qli_section
