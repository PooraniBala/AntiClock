"""DB-7: Ticketing, SLA & Knowledge Base table schema tests."""
import os
import pytest

SCHEMA_PATH = os.path.join(os.path.dirname(__file__), "..", "prisma", "schema.prisma")


@pytest.fixture
def schema():
    with open(SCHEMA_PATH) as f:
        return f.read()


def test_ticket_model(schema):
    assert "model Ticket {" in schema


def test_ticket_note_model(schema):
    assert "model TicketNote {" in schema


def test_sla_policy_model(schema):
    assert "model SLAPolicy {" in schema


def test_sla_tracker_model(schema):
    assert "model SLATracker {" in schema


def test_article_model(schema):
    assert "model Article {" in schema


def test_kb_category_model(schema):
    assert "model KbCategory {" in schema


def test_article_rating_model(schema):
    assert "model ArticleRating {" in schema


def test_sla_tracker_one_to_one_ticket(schema):
    """SLATracker must have @unique ticketId for 1:1 with Ticket."""
    sla_section = schema[schema.index("model SLATracker {"):schema.index("@@map(\"sla_trackers\")")]
    assert "@unique" in sla_section
    assert "ticketId" in sla_section


def test_ticket_fk_integrity(schema):
    ticket_section = schema[schema.index("model Ticket {"):schema.index("@@map(\"tickets\")")]
    assert "assigneeId" in ticket_section
    assert "accountId" in ticket_section


def test_article_has_tags_array(schema):
    article_section = schema[schema.index("model Article {"):schema.index("@@map(\"articles\")")]
    assert "tags" in article_section
    assert "String[]" in article_section
