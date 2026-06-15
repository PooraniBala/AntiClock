"""DB-9: Contract & Invoicing table schema tests."""
import os
import pytest

SCHEMA_PATH = os.path.join(os.path.dirname(__file__), "..", "prisma", "schema.prisma")


@pytest.fixture
def schema():
    with open(SCHEMA_PATH) as f:
        return f.read()


def test_contract_model(schema):
    assert "model Contract {" in schema


def test_amendment_model(schema):
    assert "model Amendment {" in schema


def test_signature_model(schema):
    assert "model Signature {" in schema


def test_invoice_model(schema):
    assert "model Invoice {" in schema


def test_invoice_line_item_model(schema):
    assert "model InvoiceLineItem {" in schema


def test_payment_model(schema):
    assert "model Payment {" in schema


def test_invoice_fk_to_contract(schema):
    invoice_section = schema[schema.index("model Invoice {"):schema.index("@@map(\"invoices\")")]
    assert "contractId" in invoice_section


def test_invoice_fk_to_deal(schema):
    invoice_section = schema[schema.index("model Invoice {"):schema.index("@@map(\"invoices\")")]
    assert "dealId" in invoice_section


def test_invoice_line_item_cascade(schema):
    ili_section = schema[schema.index("model InvoiceLineItem {"):schema.index("@@map(\"invoice_line_items\")")]
    assert "onDelete: Cascade" in ili_section


def test_contract_amendment_link(schema):
    amendment_section = schema[schema.index("model Amendment {"):schema.index("@@map(\"amendments\")")]
    assert "contractId" in amendment_section


def test_invoice_number_unique(schema):
    invoice_section = schema[schema.index("model Invoice {"):schema.index("@@map(\"invoices\")")]
    assert "@unique" in invoice_section
    assert "invoiceNumber" in invoice_section
