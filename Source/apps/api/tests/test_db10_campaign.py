"""DB-10: Campaign & Communication table schema tests."""
import os
import pytest

SCHEMA_PATH = os.path.join(os.path.dirname(__file__), "..", "prisma", "schema.prisma")


@pytest.fixture
def schema():
    with open(SCHEMA_PATH) as f:
        return f.read()


def test_campaign_model(schema):
    assert "model Campaign {" in schema


def test_audience_segment_model(schema):
    assert "model AudienceSegment {" in schema


def test_campaign_metric_model(schema):
    assert "model CampaignMetric {" in schema


def test_event_model(schema):
    assert "model Event {" in schema


def test_campaign_attribution_model(schema):
    assert "model CampaignAttribution {" in schema


def test_notification_model(schema):
    assert "model Notification {" in schema


def test_mention_model(schema):
    assert "model Mention {" in schema


def test_comment_model(schema):
    assert "model Comment {" in schema


def test_email_template_model(schema):
    assert "model EmailTemplate {" in schema


def test_campaign_metric_fk(schema):
    metric_section = schema[schema.index("model CampaignMetric {"):schema.index("@@map(\"campaign_metrics\")")]
    assert "campaignId" in metric_section


def test_attribution_maps_lead_and_opportunity(schema):
    attr_section = schema[schema.index("model CampaignAttribution {"):schema.index("@@map(\"campaign_attributions\")")]
    assert "leadId" in attr_section
    assert "opportunityId" in attr_section


def test_comment_polymorphic_index(schema):
    comment_section = schema[schema.index("model Comment {"):schema.index("@@map(\"comments\")")]
    assert "entityType" in comment_section
    assert "entityId" in comment_section
    assert "entityType, entityId" in comment_section
